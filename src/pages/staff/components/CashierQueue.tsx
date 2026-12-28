import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRealtimeReload, ORDER_EVENTS } from '@/realtime';
import { toast } from 'react-toastify';
import { Loader2, RefreshCw, Receipt } from 'lucide-react';
import { ordersApi, todayServiceWindow } from '@/features/orders/api/service';
import type { OrderDto } from '@/features/orders/types';
import { formatRelative, minutesSince } from '@/utils/dateTime';

const ageColor = (minutes: number) => {
  if (minutes >= 20) return 'border-res-danger';
  if (minutes >= 10) return 'border-amber-500';
  return 'border-res-line';
};

/** Served orders waiting to be settled. The cashier closes each one out here. */
export default function CashierQueue() {
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await ordersApi.list({ limit: 50, withLines: true, ...todayServiceWindow() });
      setOrders(res.items || []);
    } catch {
      toast.error('Failed to load orders');
    } finally {
      setLoading(false);
    }
  }, []);

  useRealtimeReload([...ORDER_EVENTS, 'folio:updated'], load);

  useEffect(() => {
    void load();
  }, [load]);

  const waiting = useMemo(() => orders.filter((o) => o.status === 'served'), [orders]);

  const settle = async (order: OrderDto) => {
    try {
      setBusyId(order._id);
      const updated = await ordersApi.updateStatus(order._id, 'completed');
      setOrders((prev) => prev.map((o) => (o._id === order._id ? { ...o, ...updated } : o)));
      toast.success('Order completed');
    } catch {
      toast.error('Failed to update order');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="type-res-h2 flex items-center gap-2 text-res-ink">
            <Receipt className="h-5 w-5 text-res-brand" /> Orders to settle
          </h1>
          <p className="type-res-small font-normal text-res-ink-muted">
            Served orders waiting for you to close them out.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="type-res-small flex cursor-pointer items-center gap-1.5 rounded-full bg-res-card px-4 py-2.5 font-semibold text-res-ink shadow-res-low outline-none hover:text-res-brand focus-visible:ring-2 focus-visible:ring-res-brand"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>

      {loading ? (
        <div className="h-32 animate-pulse rounded-res-md bg-res-card shadow-res-low" />
      ) : waiting.length === 0 ? (
        <div className="rounded-res-md border border-res-line bg-res-card p-5 text-center shadow-res-low">
          <p className="type-res-body font-semibold text-res-ink">All caught up</p>
          <p className="type-res-small font-normal text-res-ink-muted">
            Nothing is waiting to be settled.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {waiting.map((order) => (
            <div
              key={order._id}
              className={`rounded-res-md border-l-4 border bg-res-card p-4 shadow-res-low ${ageColor(
                minutesSince(order.createdAt)
              )}`}
            >
              <p className="type-res-body font-semibold text-res-ink">
                {order.guestName || order.tableLabel || `Order ${order._id.slice(-6)}`}
              </p>
              <p className="type-res-small font-normal text-res-ink-muted">
                {formatRelative(order.createdAt)} · {order.lines?.length ?? 0} item(s)
              </p>
              {order.lines && order.lines.length > 0 && (
                <ul className="type-res-small mt-2 space-y-1 text-res-ink">
                  {order.lines.slice(0, 5).map((line) => (
                    <li key={line._id}>
                      {line.quantity}× {line.name}
                    </li>
                  ))}
                </ul>
              )}
              <button
                type="button"
                disabled={busyId === order._id}
                onClick={() => void settle(order)}
                className="type-res-small mt-3 inline-flex w-full cursor-pointer items-center justify-center rounded-full bg-res-brand px-4 py-2 font-semibold text-res-ink-inverted outline-none focus-visible:ring-2 focus-visible:ring-res-brand disabled:opacity-60"
              >
                {busyId === order._id ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Mark completed'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
