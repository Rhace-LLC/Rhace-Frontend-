import type { OrderDto } from '@/features/orders/types';
import { isTrackable, progressByStation } from './waiterTracking';

/**
 * A one-line read on where an order is, for the orders list: which teams are
 * done and which are still working. Nothing for orders that are already served.
 */
export default function WaiterTrackingChips({ order }: { order: OrderDto }) {
  if (!isTrackable(order)) return null;

  if (order.status === 'awaiting_confirmation') {
    return (
      <span className="type-res-caption mt-1 inline-block rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-700">
        Not sent yet · confirm to start
      </span>
    );
  }

  const progress = progressByStation(order.lines ?? []);
  if (progress.length === 0) return null;
  const allDone = progress.every((p) => p.done === p.total);

  if (allDone) {
    return (
      <span className="type-res-caption mt-1 inline-block rounded-full bg-res-secondary px-2 py-0.5 font-semibold text-res-brand">
        Everything ready to serve
      </span>
    );
  }

  return (
    <span className="mt-1 flex flex-wrap gap-1">
      {progress.map((p) => {
        const complete = p.done === p.total;
        const label = complete
          ? `${p.station} ready`
          : `${p.station} ${p.preparing > 0 ? 'preparing' : 'waiting'} · ${p.done}/${p.total}`;
        return (
          <span
            key={p.station}
            className={`type-res-caption rounded-full px-2 py-0.5 font-semibold whitespace-nowrap ${
              complete
                ? 'bg-res-secondary text-res-brand'
                : p.preparing > 0
                  ? 'bg-res-brand text-res-ink-inverted'
                  : 'bg-amber-50 text-amber-700'
            }`}
          >
            {label}
          </span>
        );
      })}
    </span>
  );
}
