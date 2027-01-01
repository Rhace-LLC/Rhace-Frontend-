import type { OrderDto, OrderItemType } from '../types';
import { money } from '../money';

/** What kind of thing a line is, in words a guest would use. */
const lineKindLabel = (type: OrderItemType | string): 'Food order' | 'Drink order' | 'Bottle service' | 'Service request' => {
  switch (type) {
    case 'dish':
      return 'Food order';
    case 'drink':
      return 'Drink order';
    case 'bottle_set':
      return 'Bottle service';
    default:
      return 'Service request';
  }
};

const STATUS_LABEL: Record<string, string> = {
  open: 'Received',
  awaiting_confirmation: 'Waiting for confirmation',
  placed: 'Received',
  preparing: 'Being prepared',
  ready: 'Ready',
  served: 'Served',
  out_for_delivery: 'On the way',
  delivered: 'Delivered',
  completed: 'Completed',
  cancelled: 'Cancelled',
  rejected: 'Declined',
};

const TIME = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Labels for one order: a mixed order shows each kind once. */
function orderKinds(order: OrderDto): string[] {
  return [...new Set((order.lines ?? []).map((l) => lineKindLabel(l.itemType)))];
}

/**
 * Everything ordered or requested on a booking, one block per order, each labelled
 * (food order, drink order, service request) with its status and subtotal.
 */
export default function ReservationOrders({
  orders,
  total,
  variant = 'card',
}: {
  orders: OrderDto[];
  /** Overall total to show at the bottom. Defaults to the sum of the orders. */
  total?: number;
  variant?: 'card' | 'plain';
}) {
  const shown = orders.filter((o) => (o.lines ?? []).length > 0);
  if (!shown.length) return null;
  const itemCount = shown.reduce((sum, o) => sum + (o.lines ?? []).reduce((n, l) => n + (l.quantity ?? 0), 0), 0);
  const grand = total ?? shown.reduce((sum, o) => sum + (o.total ?? 0), 0);
  const currency = shown[0]?.currency;

  return (
    <div className={variant === 'card' ? 'space-y-3' : 'space-y-3 rounded-res-md bg-res-surface p-4'}>
      <div className="flex items-center justify-between gap-2">
        <h2 className={variant === 'card' ? 'type-res-h3 text-res-ink' : 'type-res-body font-semibold text-res-ink'}>
          All orders and service requests
        </h2>
        <span className="type-res-small rounded-full bg-res-surface px-2.5 py-1 font-semibold text-res-ink-muted">
          {itemCount} {itemCount === 1 ? 'item' : 'items'}
        </span>
      </div>

      {shown.map((order) => (
        <section key={order._id} className="rounded-res-md bg-res-surface p-3">
          <header className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {orderKinds(order).map((kind) => (
                <span
                  key={kind}
                  className={`type-res-small rounded-full px-2.5 py-0.5 font-semibold ${kind === 'Service request' ? 'bg-sky-100 text-sky-800' : 'bg-res-secondary text-res-brand'}`}
                >
                  {kind}
                </span>
              ))}
            </div>
            <span className="type-res-small font-normal text-res-ink-muted">
              {STATUS_LABEL[order.status] ?? order.status}
              {order.createdAt ? ` · ${TIME.format(new Date(order.createdAt))}` : ''}
            </span>
          </header>
          <ul>
            {(order.lines ?? []).map((line) => (
              <li
                key={line._id}
                className="type-res-body flex justify-between gap-2 border-b border-res-line py-2 font-normal text-res-ink first:pt-0 last:border-0 last:pb-0"
              >
                <span className="min-w-0">
                  <span className="font-semibold">{line.quantity} × </span>
                  <span className="line-clamp-1">{line.name}</span>
                  {line.addons?.length > 0 && (
                    <span className="type-res-small block font-normal text-res-ink-muted">
                      + {line.addons.map((a) => a.name).join(', ')}
                    </span>
                  )}
                </span>
                <span className="shrink-0 font-semibold">{money(line.lineTotal, currency)}</span>
              </li>
            ))}
          </ul>
          <p className="type-res-small mt-2 flex justify-between border-t border-res-line pt-2 font-medium text-res-ink-muted">
            <span>Subtotal</span>
            <span className="text-res-ink">{money(order.total ?? 0, currency)}</span>
          </p>
        </section>
      ))}

      <div className="flex items-center justify-between">
        <span className="type-res-small font-medium text-res-ink-muted">All orders and services</span>
        <span className={variant === 'card' ? 'type-res-h3 text-res-ink' : 'type-res-body font-semibold text-res-ink'}>
          {money(grand, currency)}
        </span>
      </div>
    </div>
  );
}
