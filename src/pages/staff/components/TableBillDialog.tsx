import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Printer, Receipt } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ordersApi } from '@/features/orders';
import { todayServiceWindow } from '@/features/orders/api/service';
import { money } from '@/features/orders/money';
import type { OrderDto } from '@/features/orders/types';
import { useRealtimeInvalidate, useSafetyPoll } from '@/realtime';
import { formatTime } from '@/utils/dateTime';

/** Orders that count toward what the table owes: not cancelled, not still waiting on the waiter. */
const BILLABLE = new Set(['placed', 'preparing', 'ready', 'served', 'completed', 'open']);

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);

function printBill(tableName: string, orders: OrderDto[], totals: { total: number; paid: number; due: number }, currency: string) {
  const rows = orders
    .flatMap((o) => (o.lines ?? []).filter((l) => l.status !== 'void'))
    .map(
      (l) =>
        `<tr><td>${l.quantity} × ${escapeHtml(l.name)}</td><td style="text-align:right">${escapeHtml(money(l.lineTotal, currency))}</td></tr>`
    )
    .join('');
  const html = `<!doctype html><html><head><title>Bill · ${escapeHtml(tableName)}</title>
<style>body{font:14px system-ui,sans-serif;max-width:320px;margin:24px auto;color:#111}h1{font-size:18px;margin:0 0 4px}
table{width:100%;border-collapse:collapse;margin:12px 0}td{padding:4px 0;vertical-align:top}
.tot td{border-top:1px solid #ccc;font-weight:600}.due td{font-size:16px}</style></head><body>
<h1>${escapeHtml(tableName)}</h1><div>${escapeHtml(new Date().toLocaleString())}</div>
<table>${rows}
<tr class="tot"><td>Total</td><td style="text-align:right">${escapeHtml(money(totals.total, currency))}</td></tr>
<tr><td>Paid</td><td style="text-align:right">${escapeHtml(money(totals.paid, currency))}</td></tr>
<tr class="tot due"><td>Balance due</td><td style="text-align:right">${escapeHtml(money(totals.due, currency))}</td></tr></table>
<script>window.onload=function(){window.print()}</script></body></html>`;
  const win = window.open('', '_blank', 'width=420,height=640');
  if (!win) return;
  win.document.write(html);
  win.document.close();
}

/**
 * The bill for one table: every order still counting toward it, what has been
 * paid and what is left. The waiter opens it when a guest asks for the bill
 * (from the notification, the Calls page or an order's menu) and brings it over.
 */
export default function TableBillDialog({
  unitId,
  tableName,
  open,
  onClose,
}: {
  unitId: string | null;
  tableName: string;
  open: boolean;
  onClose: () => void;
}) {
  useRealtimeInvalidate(
    {
      'order:created': [['table-bill']],
      'order:updated': [['table-bill']],
      'order:status': [['table-bill']],
      'payment:updated': [['table-bill']],
    },
    open
  );
  const poll = useSafetyPoll(20_000);
  const { data, isLoading, isError } = useQuery({
    queryKey: ['table-bill', unitId],
    enabled: open && Boolean(unitId),
    refetchInterval: poll,
    queryFn: async () =>
      (await ordersApi.list({ limit: 100, withLines: true, unitIds: [unitId as string], ...todayServiceWindow() }))
        .items ?? [],
  });

  const { orders, waiting, totals, currency } = useMemo(() => {
    const all = data ?? [];
    const billable = all
      .filter((o) => BILLABLE.has(o.status))
      .sort((a, b) => new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime());
    const total = billable.reduce((s, o) => s + (o.total ?? 0), 0);
    const paid = billable.reduce((s, o) => s + (o.amountPaid ?? 0), 0);
    return {
      orders: billable,
      waiting: all.filter((o) => o.status === 'awaiting_confirmation').length,
      totals: { total, paid, due: Math.max(0, total - paid) },
      currency: billable[0]?.currency ?? 'NGN',
    };
  }, [data]);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
        <DialogHeader className="gap-1">
          <DialogTitle className="type-res-h3 flex items-center gap-2 text-res-ink">
            <Receipt className="h-5 w-5 text-res-brand" aria-hidden /> Bill · {tableName}
          </DialogTitle>
          <DialogDescription className="type-res-small font-normal text-res-ink-muted">
            Everything ordered at this table today. It updates as orders and payments come in.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="h-32 animate-pulse rounded-res-md bg-res-surface" />
        ) : isError ? (
          <p className="type-res-small rounded-res-sm bg-red-50 px-3 py-2 font-medium text-red-700">
            Could not load this table&apos;s bill. Try again in a moment.
          </p>
        ) : orders.length === 0 ? (
          <p className="type-res-small rounded-res-sm bg-res-surface px-3 py-4 text-center font-normal text-res-ink-muted">
            Nothing on this table yet.
          </p>
        ) : (
          <div className="space-y-4">
            {orders.map((o) => (
              <section key={o._id} className="rounded-res-md border border-res-line">
                <header className="type-res-caption flex items-center justify-between gap-2 border-b border-res-line bg-res-surface px-3 py-1.5 font-medium text-res-ink-muted">
                  <span>
                    #{o._id.slice(-6).toUpperCase()}
                    {o.createdAt ? ` · ${formatTime(o.createdAt)}` : ''}
                    {o.guestName ? ` · ${o.guestName}` : ''}
                  </span>
                  <span>{o.paymentStatus === 'paid' ? 'Paid' : o.paymentStatus === 'partly_paid' ? 'Part paid' : 'Unpaid'}</span>
                </header>
                <ul className="divide-y divide-res-line px-3">
                  {(o.lines ?? [])
                    .filter((l) => l.status !== 'void')
                    .map((l) => (
                      <li key={l._id} className="type-res-small flex justify-between gap-3 py-2 text-res-ink">
                        <span className="min-w-0">
                          <span className="font-semibold">{l.quantity} ×</span> {l.name}
                          {l.notes ? <span className="block text-res-ink-muted">{l.notes}</span> : null}
                        </span>
                        <span className="shrink-0 font-medium">{money(l.lineTotal, o.currency)}</span>
                      </li>
                    ))}
                </ul>
              </section>
            ))}

            {waiting > 0 && (
              <p className="type-res-small rounded-res-sm bg-amber-50 px-3 py-2 font-medium text-amber-800">
                {waiting} order{waiting === 1 ? ' is' : 's are'} still waiting for you to confirm and not on this bill yet.
              </p>
            )}

            <dl className="type-res-small space-y-1 rounded-res-md bg-res-surface px-3 py-3">
              <div className="flex justify-between text-res-ink-muted">
                <dt>Total</dt>
                <dd className="font-medium text-res-ink">{money(totals.total, currency)}</dd>
              </div>
              <div className="flex justify-between text-res-ink-muted">
                <dt>Paid</dt>
                <dd className="font-medium text-res-ink">{money(totals.paid, currency)}</dd>
              </div>
              <div className="type-res-body flex justify-between border-t border-res-line pt-2 font-semibold text-res-ink">
                <dt>Balance due</dt>
                <dd>{money(totals.due, currency)}</dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={() => printBill(tableName, orders, totals, currency)}
              className="type-res-small inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-res-brand px-4 py-2.5 font-semibold text-res-ink-inverted outline-none transition-colors hover:bg-res-brand-hover focus-visible:ring-2 focus-visible:ring-res-brand"
            >
              <Printer className="h-4 w-4" /> Print bill
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
