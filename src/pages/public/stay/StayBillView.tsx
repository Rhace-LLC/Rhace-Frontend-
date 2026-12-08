import { useState } from 'react';
import { toast } from 'react-toastify';
import { ReceiptText, RefreshCcw } from 'lucide-react';
import { money, priceLabel } from '@/features/orders/money';
import { guestStayApi, type StayFolio } from '@/services/stay.service';
import { cn } from '@/lib/utils';
import * as styles from './styles';
import { EmptyState, Screen } from './ui';
import { formatWhen } from '@/utils/dateTime';

const TYPE_LABEL: Record<string, string> = {
  charge: 'Charge',
  fee: 'Fee',
  payment: 'Payment',
  adjustment: 'Adjustment',
  reversal: 'Reversal',
};

const STATUS: Record<string, { label: string; className: string }> = {
  posted: { label: 'Posted', className: 'bg-emerald-100 text-emerald-800' },
  voided: { label: 'Voided', className: 'bg-slate-100 text-slate-600' },
  draft: { label: 'Pending', className: 'bg-amber-100 text-amber-900' },
};

/** Live tab dashboard ("My Bill") with online settlement (Phase 6). */
const StayBillView = ({
  folio,
  roomToken,
  onRefresh,
}: {
  folio: StayFolio | null;
  roomToken: string;
  onRefresh: () => void;
}) => {
  const totals = folio?.totals;
  const due = totals?.balance ?? 0;
  const [partial, setPartial] = useState('');
  const [showPartial, setShowPartial] = useState(false);
  const [paying, setPaying] = useState(false);
  const canPay = Boolean(folio?.folio) && folio?.folio?.status !== 'closed' && due > 0;

  const settle = async (amount?: number) => {
    if (amount !== undefined && (!Number.isFinite(amount) || amount < 1 || amount > due)) {
      toast.error(`Enter an amount between ${money(1)} and ${money(due)}.`);
      return;
    }
    try {
      setPaying(true);
      const intent = await guestStayApi.folioPay(roomToken, amount);
      window.location.href = intent.authorization_url;
    } catch (e) {
      toast.error(
        (e as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Could not start the payment.'
      );
      setPaying(false);
    }
  };

  return (
    <Screen
      title="Bill"
      subtitle="Everything on your room tab"
      action={
        <button
          type="button"
          onClick={onRefresh}
          aria-label="Refresh bill"
          className={cn(
            'flex size-11 items-center justify-center rounded-full bg-white shadow-res-high',
            styles.focusRing
          )}
        >
          <RefreshCcw className="size-4 text-res-ink" />
        </button>
      }
    >
      <div className="rounded-res-lg bg-res-ink p-5 text-white">
        <p className="text-sm text-slate-300">Balance due</p>
        <p className="mt-1 text-4xl font-bold tracking-tight">{money(due)}</p>
        <dl className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-res-sm bg-white/10 p-3">
            <dt className="text-xs text-slate-300">Paid</dt>
            <dd className="text-base font-semibold">{money(totals?.postedPayments ?? 0)}</dd>
          </div>
          <div className="rounded-res-sm bg-white/10 p-3">
            <dt className="text-xs text-slate-300">Credit left</dt>
            <dd className="text-base font-semibold">{money(totals?.availableCredit ?? 0)}</dd>
          </div>
        </dl>
        {(totals?.draftCharges ?? 0) > 0 && (
          <p className="mt-3 text-xs text-slate-300">
            {money(totals?.draftCharges ?? 0)} awaiting restaurant confirmation (not due yet)
          </p>
        )}
        {canPay && (
          <div className="mt-4 space-y-2">
            <button
              type="button"
              disabled={paying}
              onClick={() => void settle()}
              className="h-12 w-full rounded-full bg-white text-sm font-semibold text-res-ink outline-none focus-visible:ring-2 focus-visible:ring-res-accent disabled:opacity-60"
            >
              {paying ? 'Opening payment…' : `Settle ${money(due)} now`}
            </button>
            {showPartial ? (
              <div className="flex gap-2">
                <input
                  value={partial}
                  onChange={(e) => setPartial(e.target.value)}
                  inputMode="decimal"
                  aria-label="Amount to pay"
                  placeholder="Amount"
                  className="h-11 min-w-0 flex-1 rounded-full bg-white/10 px-4 text-base text-white outline-none placeholder:text-slate-300 focus-visible:ring-2 focus-visible:ring-res-accent"
                />
                <button
                  type="button"
                  disabled={paying || !partial}
                  onClick={() => void settle(Number(partial))}
                  className="h-11 rounded-full border border-white/50 px-5 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-res-accent disabled:opacity-60"
                >
                  Pay part
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowPartial(true)}
                className="h-11 w-full text-sm text-slate-200 underline outline-none focus-visible:ring-2 focus-visible:ring-res-accent"
              >
                Pay part of it instead
              </button>
            )}
          </div>
        )}
      </div>

      {!folio?.folio || folio.entries.length === 0 ? (
        <EmptyState icon={ReceiptText} title="Nothing on your tab yet" />
      ) : (
        <ul className={cn(styles.card, 'divide-y divide-res-line px-4')}>
          {folio.entries.map((e) => {
            const status = STATUS[e.status] ?? STATUS.draft;
            const when = formatWhen(e.postedAt, { fallback: '' });
            return (
              <li key={e._id} className="py-3">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-semibold text-res-ink">
                    {e.description || (TYPE_LABEL[e.type] ?? e.type)}
                  </p>
                  <p
                    className={cn(
                      'shrink-0 text-sm font-bold',
                      e.amount < 0 ? 'text-emerald-700' : 'text-res-ink',
                      e.status === 'voided' && 'text-slate-500 line-through'
                    )}
                  >
                    {e.amount < 0 ? '−' : ''}
                    {priceLabel(Math.abs(e.amount))}
                  </p>
                </div>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  <span className={cn('rounded-full px-2 py-0.5 font-semibold', status.className)}>
                    {status.label}
                  </span>
                  {TYPE_LABEL[e.type] ?? e.type}
                  {when && ` · ${when}`}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </Screen>
  );
};

export default StayBillView;
