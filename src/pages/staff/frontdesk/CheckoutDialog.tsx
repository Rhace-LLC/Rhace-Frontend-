import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { unitReservationService } from '@/services/unitReservation.service';
import {
  apiMessage,
  frontDeskService,
  type DeskReservation,
  type RoomOverview,
} from '@/services/frontdesk.service';
import { formatPrice } from '@/utils/money';
import { ghostBtn, primaryBtn } from './shared';
import TakePaymentModal from '../components/payments/TakePaymentModal';

/**
 * Check-out = settle, then leave. Shows what the guest still owes (room charge
 * and room tab), lets the desk take payment, and only then closes the stay.
 */
export default function CheckoutDialog({
  reservation,
  onClose,
  onDone,
}: {
  reservation: DeskReservation | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [overview, setOverview] = useState<RoomOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [paying, setPaying] = useState(false);
  const [force, setForce] = useState(false);

  const load = async (unitId: string) => {
    setLoading(true);
    try {
      setOverview(await frontDeskService.roomOverview(unitId));
    } catch (error) {
      toast.error(apiMessage(error) ?? 'Could not load the bill');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setOverview(null);
    setForce(false);
    setPaying(false);
    if (reservation?.unitId) void load(reservation.unitId);
  }, [reservation]);

  if (!reservation) return null;

  const group = overview?.group;
  const currency = group?.currency ?? reservation.currency ?? 'NGN';
  const roomDue = group ? Math.max(0, group.totalAmount - group.amountPaid) : 0;
  const tabDue = Math.max(0, overview?.folio?.totals.balance ?? 0);
  const totalDue = roomDue + tabDue;

  const checkOut = async () => {
    try {
      setBusy(true);
      await unitReservationService.checkOut(reservation._id);
      toast.success(`${reservation.guestName} checked out`);
      onDone();
      onClose();
    } catch (error) {
      toast.error(apiMessage(error) ?? 'Could not check out');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg rounded-res-lg border-res-line bg-res-card shadow-res-high">
        <DialogHeader>
          <DialogTitle className="type-res-h3 text-res-ink">
            Check out {reservation.guestName} · Room {reservation.unitLabel ?? ''}
          </DialogTitle>
        </DialogHeader>

        {loading || !overview ? (
          <div className="h-32 animate-pulse rounded-res-md bg-res-surface" />
        ) : (
          <div className="space-y-4">
            <dl className="divide-y divide-res-line rounded-res-md bg-res-surface px-4">
              <Row label="Room charge" value={group ? formatPrice(group.totalAmount, currency) : '—'} />
              <Row label="Paid so far" value={group ? formatPrice(group.amountPaid, currency) : '—'} />
              <Row label="Room tab (services, orders)" value={formatPrice(tabDue, currency)} />
              <Row
                strong
                label="Still to pay"
                value={formatPrice(totalDue, currency)}
              />
            </dl>

            {(roomDue > 0 || tabDue > 0) && (
              <button type="button" disabled={busy} onClick={() => setPaying(true)} className={ghostBtn}>
                Take payment
              </button>
            )}

            {tabDue > 0 && reservation.unitId && (
              <p className="type-res-small font-normal text-res-ink-muted">
                The tab can also be settled on the{' '}
                <Link
                  to={`/staff/frontdesk/rooms/${reservation.unitId}`}
                  className="font-semibold text-res-brand underline"
                >
                  room page
                </Link>
                .
              </p>
            )}

            {totalDue > 0 && (
              <label className="type-res-small flex cursor-pointer items-start gap-2 font-normal text-res-ink">
                <input
                  type="checkbox"
                  checked={force}
                  onChange={(e) => setForce(e.target.checked)}
                  className="mt-1"
                />
                Check out anyway — {formatPrice(totalDue, currency)} stays unpaid on the account.
              </label>
            )}

            <div className="flex justify-end gap-2">
              <button type="button" onClick={onClose} className={ghostBtn}>
                Cancel
              </button>
              <button
                type="button"
                disabled={busy || (totalDue > 0 && !force)}
                onClick={checkOut}
                className={primaryBtn}
              >
                {busy ? 'Working…' : 'Check out'}
              </button>
            </div>
          </div>
        )}
      </DialogContent>
      <TakePaymentModal
        open={paying}
        onClose={() => setPaying(false)}
        onDone={() => reservation.unitId && void load(reservation.unitId)}
        guestName={reservation.guestName}
        initialTarget={roomDue > 0 ? 'room' : 'tab'}
        targets={{
          currency,
          room: reservation && group ? { reservationId: reservation._id, balance: roomDue } : null,
          tab: overview?.folio ? { folioId: overview.folio._id, balance: tabDue, overpaid: overview.folio.totals.overpaid } : null,
        }}
      />
    </Dialog>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <dt className={`type-res-small ${strong ? 'font-semibold text-res-ink' : 'font-normal text-res-ink-muted'}`}>
        {label}
      </dt>
      <dd className={`type-res-body ${strong ? 'font-bold' : 'font-semibold'} text-res-ink`}>{value}</dd>
    </div>
  );
}
