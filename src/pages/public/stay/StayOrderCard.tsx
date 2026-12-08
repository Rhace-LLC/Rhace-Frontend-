import { useId, useState } from 'react';
import {
  Check,
  ChefHat,
  ChevronDown,
  ClipboardCheck,
  Clock,
  ConciergeBell,
  HandPlatter,
  PackageCheck,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { priceLabel, money } from '@/features/orders/money';
import type { OrderDto } from '@/features/orders/types';
import { formatWhen } from '@/utils/dateTime';
import { cn } from '@/lib/utils';
import * as styles from './styles';
import {
  isFinished,
  isStopped,
  reachedStep,
  statusHeadline,
  STEP_IDS,
  stepLabel,
  timeline,
  type StepId,
} from './orderProgress';

const stepIcon = (step: StepId, food: boolean): LucideIcon =>
  ({
    confirmed: ClipboardCheck,
    preparing: food ? ChefHat : ConciergeBell,
    onTheWay: HandPlatter,
    delivered: PackageCheck,
  })[step];

/** Four labelled stages; filled up to where the order has got. */
const Tracker = ({ order }: { order: OrderDto }) => {
  const food = Boolean(order.vendorLink);
  const reached = reachedStep(order.status);
  return (
    <ol aria-label="Order progress" className="mt-4 grid grid-cols-4">
      {STEP_IDS.map((step, i) => {
        const Icon = stepIcon(step, food);
        const done = i <= reached;
        // Before confirmation the first step is what the guest is waiting on.
        const current = i === Math.max(reached, 0);
        return (
          <li
            key={step}
            aria-current={current ? 'step' : undefined}
            className="relative flex flex-col items-center gap-1.5 text-center"
          >
            {i > 0 && (
              <span
                aria-hidden
                className={cn(
                  'absolute top-5 right-1/2 h-0.5 w-full -translate-y-1/2',
                  done ? 'bg-res-brand' : 'bg-slate-200'
                )}
              />
            )}
            <span
              className={cn(
                // Above the connector that the next step draws back to this one.
                'relative z-10 flex size-10 items-center justify-center rounded-full',
                done ? 'bg-res-brand text-white' : 'bg-slate-100 text-slate-500',
                current && 'ring-4 ring-res-secondary'
              )}
            >
              <Icon className="size-5" aria-hidden />
            </span>
            <span className={cn('text-xs', current ? 'font-bold text-res-ink' : 'text-slate-600')}>
              {stepLabel(step, food)}
              <span className="sr-only">{done ? ', done' : ', not yet'}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
};

const Details = ({ order }: { order: OrderDto }) => {
  const where = order.fulfillment?.locationLabel;
  const facts = [
    ['Going to', where],
    ['Requested for', formatWhen(order.fulfillment?.scheduledFor, { fallback: '' })],
    [
      'Restaurant replies by',
      order.status === 'awaiting_confirmation' ? formatWhen(order.acceptBy, { fallback: '' }) : '',
    ],
    ['Order number', `#${order._id.slice(-6).toUpperCase()}`],
  ].filter((row): row is [string, string] => Boolean(row[1]));

  return (
    <div className="space-y-4 pt-3">
      <ol className="space-y-3">
        {timeline(order).map((entry) => (
          <li key={entry.label} className="flex items-center gap-3 text-sm">
            <span
              aria-hidden
              className={cn(
                'flex size-5 shrink-0 items-center justify-center rounded-full',
                entry.done ? 'bg-res-brand text-white' : 'border-2 border-slate-200'
              )}
            >
              {entry.done && <Check className="size-3" strokeWidth={3} />}
            </span>
            <span className={entry.done ? 'font-semibold text-res-ink' : 'text-slate-500'}>
              {entry.label}
              <span className="sr-only">{entry.done ? ', done' : ', not yet'}</span>
            </span>
            {entry.at && (
              <span className="ml-auto text-xs text-slate-600">{formatWhen(entry.at)}</span>
            )}
          </li>
        ))}
      </ol>

      <dl className="space-y-1 rounded-res-sm bg-res-surface p-3 text-xs">
        {facts.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3">
            <dt className="text-slate-600">{label}</dt>
            <dd className="text-right font-semibold text-res-ink">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
};

const Lines = ({ order }: { order: OrderDto }) => (
  <>
    <ul className="mt-3 space-y-1">
      {order.lines?.map((l) => (
        <li key={l._id} className="flex justify-between gap-2 text-sm text-slate-700">
          <span>
            {l.quantity}× {l.name}
          </span>
          <span>{priceLabel(l.lineTotal ?? 0)}</span>
        </li>
      ))}
    </ul>
    {(order.fees ?? []).length > 0 && (
      <p className="mt-1 text-xs text-slate-600">
        Includes {(order.fees ?? []).map((f) => `${f.label} ${money(f.amount)}`).join(', ')}
      </p>
    )}
  </>
);

/**
 * One order. A current order shows its tracker; a past one stays compact. Both
 * open for the full history.
 */
const StayOrderCard = ({
  order,
  paying,
  onPay,
}: {
  order: OrderDto;
  paying: boolean;
  onPay: () => void;
}) => {
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  const past = isFinished(order);
  const stopped = isStopped(order);
  const outstanding = Math.max(
    0,
    (order.total ?? 0) - (order.minimumDepositCredit ?? 0) - (order.amountPaid ?? 0)
  );
  const items = (order.lines ?? []).reduce((n, l) => n + (l.quantity ?? 0), 0);
  const StatusIcon = stopped ? XCircle : past ? PackageCheck : Clock;

  return (
    <li className={cn(styles.card, 'p-4')}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="type-res-h3 text-res-ink">{order.outletName || 'Hotel services'}</p>
          <p className="text-xs text-slate-600">
            {formatWhen(order.createdAt, { fallback: '' })} · {items} item{items === 1 ? '' : 's'}
          </p>
        </div>
        <p
          className={cn(
            'shrink-0 text-base font-bold',
            stopped ? 'text-slate-500 line-through' : 'text-res-ink'
          )}
        >
          {priceLabel(order.total ?? 0)}
        </p>
      </div>

      <p
        role={past ? undefined : 'status'}
        className={cn(
          'mt-2 flex items-center gap-1.5 text-sm font-semibold',
          order.status === 'rejected' ? 'text-red-700' : 'text-res-brand'
        )}
      >
        <StatusIcon className="size-4 shrink-0" aria-hidden />
        {statusHeadline(order)}
      </p>
      {order.status === 'rejected' && (
        <p className="mt-1 text-xs text-slate-600">
          {order.rejectReason || 'The restaurant could not take this order.'}{' '}
          {order.settlementMethod === 'online' && (order.amountPaid ?? 0) > 0
            ? `A refund of ${money(order.amountPaid)} has been opened. The front desk will pay it back by cash or transfer.`
            : 'Nothing was charged.'}
        </p>
      )}

      {!past && (
        <>
          <Tracker order={order} />
          <Lines order={order} />
        </>
      )}

      {outstanding > 0 && !stopped && order.settlementMethod === 'online' && (
        <button
          type="button"
          disabled={paying}
          onClick={onPay}
          className={cn(styles.primaryButton, 'mt-3 w-full')}
        >
          {order.cart && order.status === 'open'
            ? 'Complete payment'
            : `Pay ${money(outstanding)} online`}
        </button>
      )}
      {outstanding > 0 && !stopped && order.settlementMethod !== 'online' && (
        <p className="mt-2 text-xs text-slate-600">On your room tab · {money(order.balance)} due</p>
      )}

      <button
        type="button"
        aria-expanded={open}
        aria-controls={detailsId}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'mt-3 flex min-h-11 w-full items-center justify-between border-t border-res-line pt-2 text-sm font-semibold text-res-ink',
          styles.focusRing
        )}
      >
        {open ? 'Hide details' : past ? 'View details' : 'Track in detail'}
        <ChevronDown
          className={cn('size-4 transition-transform', open && 'rotate-180')}
          aria-hidden
        />
      </button>
      <div id={detailsId} hidden={!open}>
        {past && <Lines order={order} />}
        <Details order={order} />
      </div>
    </li>
  );
};

export default StayOrderCard;
