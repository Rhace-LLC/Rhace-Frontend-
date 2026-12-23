import { Banknote, Clock, DoorOpen, Phone, StickyNote, User, type LucideIcon } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { money } from '@/features/orders/money';
import type { OrderDto } from '@/features/orders/types';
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
                        {line.prepStatus && (
                          <span className="type-res-caption mt-1 inline-block rounded-full bg-res-surface px-2 py-0.5 font-semibold text-res-ink-muted">
                            {LINE_STATE[line.prepStatus] ?? line.prepStatus}
                          </span>
                        )}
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
