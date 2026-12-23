import {
  Banknote,
  CheckCircle2,
  Clock,
  DoorOpen,
  Hourglass,
  Phone,
  StickyNote,
  User,
  type LucideIcon,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { money } from '@/features/orders/money';
import type { OrderDto, OrderLineDto } from '@/features/orders/types';
import { formatDateTime, formatRelative } from '@/utils/dateTime';

const PAYMENT_LABEL: Record<string, string> = {
  unpaid: 'Unpaid',
  partly_paid: 'Partly paid',
  paid: 'Paid',
  pay_later: 'Pay later',
};

const LINE_STATE: Record<string, string> = {
  queued: 'Waiting',
  preparing: 'Preparing',
  ready: 'Ready',
  served: 'Served',
};

/** Which team makes each kind of item, so "waiting on" names a team a waiter can chase. */
const STATION: Record<string, string> = {
  dish: 'Kitchen',
  drink: 'Bar',
  bottle_set: 'Bar & cellar',
  hotel_service: 'Guest services',
};
const stationOf = (line: OrderLineDto) => STATION[line.itemType] ?? 'Kitchen';

const isDone = (line: OrderLineDto) => line.prepStatus === 'ready' || line.prepStatus === 'served';

const LINE_PILL: Record<string, string> = {
  queued: 'bg-amber-50 text-amber-700',
  preparing: 'bg-res-brand text-res-ink-inverted',
  ready: 'bg-res-secondary text-res-brand',
  served: 'bg-res-secondary text-res-brand',
};

interface StationProgress {
  station: string;
  total: number;
  done: number;
  preparing: number;
}

/** One row per team: how much of its part is finished. */
function progressByStation(lines: OrderLineDto[]): StationProgress[] {
  const map = new Map<string, StationProgress>();
  for (const line of lines) {
    const station = stationOf(line);
    const row = map.get(station) ?? { station, total: 0, done: 0, preparing: 0 };
    row.total += 1;
    if (isDone(line)) row.done += 1;
    else if (line.prepStatus === 'preparing') row.preparing += 1;
    map.set(station, row);
  }
  return [...map.values()];
}

function Row({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-res-brand" aria-hidden />
      <div className="min-w-0">
        <dt className="type-res-caption font-normal text-res-ink-muted">{label}</dt>
        <dd className="type-res-small font-medium text-res-ink">{value}</dd>
      </div>
    </div>
  );
}

/** Everything about one order, read-only: who, where, what, and what is owed. */
export default function WaiterOrderDetails({
  order,
  tableName,
  statusLabel,
  sourceLabel,
  onClose,
}: {
  order: OrderDto | null;
  tableName: string;
  statusLabel: string;
  sourceLabel: string;
  onClose: () => void;
}) {
  const lines = (order?.lines ?? []).filter((l) => l.status !== 'void');
  return (
    <Dialog open={Boolean(order)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto">
        {order && (
          <>
            <DialogHeader className="gap-1">
              <DialogTitle className="type-res-h3 text-res-ink">
                {sourceLabel} · #{order._id.slice(-6).toUpperCase()}
              </DialogTitle>
              <DialogDescription className="type-res-small font-normal text-res-ink-muted">
                <span className="font-semibold text-res-ink">{statusLabel}</span> ·{' '}
                {PAYMENT_LABEL[order.paymentStatus] ?? order.paymentStatus}
              </DialogDescription>
            </DialogHeader>

            <dl className="grid gap-3 rounded-res-md bg-res-surface p-4 sm:grid-cols-2">
              <Row icon={DoorOpen} label="Table" value={order.tableLabel || tableName} />
              <Row icon={User} label="Guest" value={order.guestName || 'Guest'} />
              {order.guestPhone && <Row icon={Phone} label="Phone" value={order.guestPhone} />}
              <Row
                icon={Clock}
                label="Placed"
                value={`${formatDateTime(order.createdAt)} · ${formatRelative(order.createdAt)}`}
              />
            </dl>

            <Tracking order={order} lines={lines} />

            <section aria-label="Items">
              <h4 className="type-res-small mb-2 font-semibold text-res-ink">
                Items ({lines.length})
              </h4>
              {lines.length === 0 ? (
                <p className="type-res-small font-normal text-res-ink-muted">No items on this order.</p>
              ) : (
                <ul className="divide-y divide-res-line rounded-res-md border border-res-line">
                  {lines.map((line) => (
                    <li key={line._id} className="flex items-start justify-between gap-3 px-4 py-3">
                      <div className="min-w-0">
                        <p className="type-res-body font-medium text-res-ink">
                          {line.quantity}× {line.name}
                        </p>
                        {line.addons?.length > 0 && (
                          <p className="type-res-small font-normal text-res-ink-muted">
                            + {line.addons.map((a) => a.name).join(', ')}
                          </p>
                        )}
                        {line.notes && (
                          <p className="type-res-small font-normal text-res-ink-muted">“{line.notes}”</p>
                        )}
                        <span
                          className={`type-res-caption mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${
                            LINE_PILL[line.prepStatus ?? 'queued'] ?? 'bg-res-surface text-res-ink-muted'
                          }`}
                        >
                          {stationOf(line)} · {LINE_STATE[line.prepStatus ?? 'queued'] ?? line.prepStatus}
                        </span>
                      </div>
                      <span className="type-res-body shrink-0 font-semibold text-res-ink">
                        {money(line.lineTotal)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {order.notes && (
              <div className="flex items-start gap-2 rounded-res-md bg-amber-50 px-4 py-3">
                <StickyNote className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden />
                <p className="type-res-small font-normal text-res-ink">
                  <span className="font-semibold">Order note: </span>
                  {order.notes}
                </p>
              </div>
            )}

            <section aria-label="Totals" className="space-y-1.5 border-t border-res-line pt-3">
              <Total label="Subtotal" value={money(order.subtotal)} />
              {order.discount > 0 && <Total label="Discount" value={`− ${money(order.discount)}`} />}
              {(order.fees ?? []).map((fee) => (
                <Total key={fee.label} label={fee.label} value={money(fee.amount)} />
              ))}
              <Total label="Total" value={money(order.total)} strong />
              {order.minimumDepositCredit > 0 && (
                <Total label="Deposit credit" value={`− ${money(order.minimumDepositCredit)}`} />
              )}
              <Total label="Paid" value={money(order.amountPaid)} />
              <div className="flex items-center justify-between rounded-res-md bg-res-secondary px-3 py-2">
                <span className="type-res-small flex items-center gap-1.5 font-semibold text-res-brand">
                  <Banknote className="h-4 w-4" aria-hidden /> Balance due
                </span>
                <span className="type-res-body font-semibold text-res-brand">{money(order.balance)}</span>
              </div>
            </section>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Total({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="type-res-small font-normal text-res-ink-muted">{label}</span>
      <span className={`type-res-small text-res-ink ${strong ? 'font-semibold' : 'font-medium'}`}>
        {value}
      </span>
    </div>
  );
}

/** Who is still working on this order. Tells the waiter which team to chase. */
function Tracking({ order, lines }: { order: OrderDto; lines: OrderLineDto[] }) {
  if (lines.length === 0) return null;
  const finished = ['served', 'completed', 'delivered'].includes(order.status);
  const progress = progressByStation(lines);
  const holding = finished ? [] : progress.filter((p) => p.done < p.total);

  let banner: { tone: string; icon: LucideIcon; text: string };
  if (order.status === 'cancelled') {
    banner = { tone: 'bg-res-surface text-res-ink-muted', icon: Hourglass, text: 'This order was cancelled.' };
  } else if (order.status === 'awaiting_confirmation' || order.status === 'open') {
    banner = {
      tone: 'bg-amber-50 text-amber-700',
      icon: Hourglass,
      text: 'Not sent to the kitchen or bar yet. Confirm the order first.',
    };
  } else if (finished) {
    banner = { tone: 'bg-res-secondary text-res-brand', icon: CheckCircle2, text: 'Everything has been served.' };
  } else if (holding.length === 0) {
    banner = {
      tone: 'bg-res-secondary text-res-brand',
      icon: CheckCircle2,
      text: 'Every team is done. Ready to serve.',
    };
  } else {
    banner = {
      tone: 'bg-amber-50 text-amber-700',
      icon: Hourglass,
      text: `Waiting on ${holding.map((p) => p.station).join(' and ')}`,
    };
  }
  const Icon = banner.icon;

  return (
    <section aria-label="Order tracking" className="space-y-2">
      <h4 className="type-res-small font-semibold text-res-ink">Tracking</h4>
      <div className={`flex items-center gap-2 rounded-res-md px-4 py-3 ${banner.tone}`}>
        <Icon className="h-4 w-4 shrink-0" aria-hidden />
        <p className="type-res-small font-semibold">{banner.text}</p>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2">
        {progress.map((p) => {
          const complete = finished || p.done === p.total;
          return (
            <li
              key={p.station}
              className="flex items-center justify-between gap-3 rounded-res-md border border-res-line px-4 py-3"
            >
              <div>
                <p className="type-res-small font-semibold text-res-ink">{p.station}</p>
                <p className="type-res-caption font-normal text-res-ink-muted">
                  {complete ? p.total : p.done} of {p.total} item{p.total === 1 ? '' : 's'} done
                </p>
              </div>
              <span
                className={`type-res-small rounded-full px-2.5 py-0.5 font-semibold ${
                  complete
                    ? 'bg-res-secondary text-res-brand'
                    : p.preparing > 0
                      ? 'bg-res-brand text-res-ink-inverted'
                      : 'bg-amber-50 text-amber-700'
                }`}
              >
                {complete ? 'Done' : p.preparing > 0 ? 'Preparing' : 'Waiting'}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
