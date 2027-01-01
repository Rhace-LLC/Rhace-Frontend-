import { useState } from 'react';
import { BellRing, Check, HandPlatter, Receipt } from 'lucide-react';
import { tableChannel, useRealtimeInvalidate, useSafetyPoll } from '@/realtime';
import { toast } from 'react-toastify';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiMessage, tableGuestService, type GuestTableOrder } from '@/services/tableOrdering.service';
import { formatPrice } from '@/utils/money';
import { formatTime } from '@/utils/dateTime';

const STEPS = ['Received', 'Preparing', 'Ready', 'Served'] as const;

const stepOf = (status: string): number => {
  switch (status) {
    case 'preparing':
      return 1;
    case 'ready':
      return 2;
    case 'served':
    case 'completed':
    case 'delivered':
      return 3;
    default:
      return 0;
  }
};

function OrderCard({ order }: { order: GuestTableOrder }) {
  const cancelled = order.status === 'cancelled' || order.status === 'rejected';
  const waiting = order.status === 'awaiting_confirmation' || order.status === 'open';
  const step = stepOf(order.status);

  return (
    <article
      className={`space-y-3 rounded-res-md border bg-res-card p-4 shadow-res-low ${order.mine ? 'border-res-brand' : 'border-res-line'}`}
    >
      <header className="flex items-start justify-between gap-2">
        <div>
          <p className="type-res-body font-semibold text-res-ink">
            {order.mine ? 'You' : order.guestName} · #{order.ref}
          </p>
          <p className="type-res-small font-normal text-res-ink-muted">{order.placedAt ? formatTime(order.placedAt) : ''}</p>
        </div>
        {order.total != null && (
          <span className="type-res-body font-semibold text-res-ink">{formatPrice(order.total, order.currency)}</span>
        )}
      </header>

      <ul className="type-res-small space-y-1 font-normal text-res-ink">
        {order.lines.map((line) => (
          <li key={line.id} className="flex justify-between gap-3">
            <span>
              {line.quantity} × {line.name}
            </span>
            {line.lineTotal != null && (
              <span className="text-res-ink-muted">{formatPrice(line.lineTotal, order.currency)}</span>
            )}
          </li>
        ))}
      </ul>

      {cancelled ? (
        <p className="type-res-small rounded-res-sm bg-red-50 px-3 py-2 font-medium text-red-700">
          This order was cancelled. Ask a team member if you need help.
        </p>
      ) : waiting ? (
        <p className="type-res-small rounded-res-sm bg-amber-50 px-3 py-2 font-medium text-amber-800">
          Waiting for your waiter to confirm
        </p>
      ) : (
        <ol className="flex items-center" aria-label="Order progress">
          {STEPS.map((label, index) => (
            <li key={label} className="flex flex-1 items-center last:flex-none">
              <span className="flex flex-col items-center gap-1">
                <span
                  className={`flex size-6 items-center justify-center rounded-full text-[11px] font-semibold ${index <= step ? 'bg-res-brand text-res-ink-inverted' : 'bg-res-surface text-res-ink-muted'}`}
                >
                  {index < step ? <Check className="size-3.5" aria-hidden /> : index + 1}
                </span>
                <span className={`text-[11px] ${index === step ? 'font-semibold text-res-ink' : 'text-res-ink-muted'}`}>{label}</span>
              </span>
              {index < STEPS.length - 1 && (
                <span className={`mx-1 mb-4 h-0.5 flex-1 ${index < step ? 'bg-res-brand' : 'bg-res-line'}`} />
              )}
            </li>
          ))}
        </ol>
      )}
    </article>
  );
}

/** Everything ordered at this table, live, with the two things a guest needs from a waiter. */
export default function TableOrders({ onOrderMore }: { onOrderMore: () => void }) {
  // The table's own socket tells us when the waiter or kitchen moves an order.
  useRealtimeInvalidate({ 'order:status': [['table-guest-orders']] }, true, tableChannel);
  const poll = useSafetyPoll(6000, tableChannel);
  // Default to the guest's own orders; the whole table shows names and progress, not other people's prices.
  const [scope, setScope] = useState<'mine' | 'table'>('mine');
  const { data, isLoading } = useQuery({
    queryKey: ['table-guest-orders', scope],
    queryFn: () => tableGuestService.orders(scope),
    refetchInterval: poll,
  });
  const orders = data ?? [];

  const bill = useMutation({
    mutationFn: () => tableGuestService.requestBill(),
    onSuccess: () => toast.success('Your waiter is on the way with the bill'),
    onError: (error) => toast.error(apiMessage(error) ?? 'Could not reach your waiter'),
  });
  const call = useMutation({
    mutationFn: () => tableGuestService.callWaiter(),
    onSuccess: () => toast.success('Your waiter has been told'),
    onError: (error) => toast.error(apiMessage(error) ?? 'Could not reach your waiter'),
  });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => call.mutate()}
          disabled={call.isPending}
          className="type-res-small flex h-12 cursor-pointer items-center justify-center gap-2 rounded-res-md border border-res-line bg-res-card font-semibold text-res-ink outline-none hover:bg-res-surface focus-visible:ring-2 focus-visible:ring-res-brand disabled:opacity-60"
        >
          <BellRing className="size-4" aria-hidden /> Call a waiter
        </button>
        <button
          type="button"
          onClick={() => bill.mutate()}
          disabled={bill.isPending || orders.length === 0}
          className="type-res-small flex h-12 cursor-pointer items-center justify-center gap-2 rounded-res-md border border-res-line bg-res-card font-semibold text-res-ink outline-none hover:bg-res-surface focus-visible:ring-2 focus-visible:ring-res-brand disabled:opacity-60"
        >
          <Receipt className="size-4" aria-hidden /> Request the bill
        </button>
      </div>

      <div className="flex gap-1 rounded-full bg-res-card p-1" role="tablist" aria-label="Which orders">
        {(
          [
            ['mine', 'My orders'],
            ['table', 'Whole table'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={scope === id}
            onClick={() => setScope(id)}
            className={`type-res-small flex-1 cursor-pointer rounded-full px-3 py-1.5 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-res-brand ${scope === id ? 'bg-res-secondary text-res-brand' : 'text-res-ink-muted'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="h-40 animate-pulse rounded-res-md bg-res-surface" />
      ) : orders.length === 0 ? (
        <div className="space-y-3 rounded-res-md border border-dashed border-res-line bg-res-card px-4 py-10 text-center">
          <HandPlatter className="mx-auto size-8 text-res-ink-muted" aria-hidden />
          <p className="type-res-body font-semibold text-res-ink">
            {scope === 'mine' ? "You haven't ordered yet" : 'Nothing ordered at this table yet'}
          </p>
          <button
            type="button"
            onClick={onOrderMore}
            className="type-res-small cursor-pointer font-semibold text-res-brand underline-offset-2 hover:underline"
          >
            Browse the menu
          </button>
        </div>
      ) : (
        <>
          {orders.map((order) => (
            <OrderCard key={order.id} order={order} />
          ))}
          <button
            type="button"
            onClick={onOrderMore}
            className="type-res-body h-12 w-full cursor-pointer rounded-res-md bg-res-brand font-semibold text-res-ink-inverted outline-none focus-visible:ring-2 focus-visible:ring-res-brand focus-visible:ring-offset-2"
          >
            Order more
          </button>
          <p className="type-res-small text-center font-normal text-res-ink-muted">
            Pay your waiter at the table when you&apos;re done.
          </p>
        </>
      )}
    </div>
  );
}
