import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  apiMessage,
  frontDeskService,
  type DeskReservation,
  type ExtensionCheck,
} from '@/services/frontdesk.service';
import { formatPrice } from '@/utils/money';
import { formatDayMonth } from '@/utils/dateTime';
import { ConfirmModal } from '@/components/others/ConfirmModal';
import { ghostBtn, inputCls, primaryBtn } from './shared';

const dateKey = (iso: string) => iso.slice(0, 10);

/** Desk-initiated extension: pick a new check-out date, see the live quote, apply. */
export default function ExtendDialog({
  reservation,
  onClose,
  onDone,
}: {
  reservation: DeskReservation | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [newEnd, setNewEnd] = useState('');
  const [check, setCheck] = useState<ExtensionCheck | null>(null);
  const [checking, setChecking] = useState(false);
  const [busy, setBusy] = useState(false);
  // The form hides while the confirmation shows, so focus is never fought over.
  const [confirming, setConfirming] = useState(false);
  const [override, setOverride] = useState('');
  const [reason, setReason] = useState('');

  useEffect(() => {
    setNewEnd('');
    setCheck(null);
    setOverride('');
    setReason('');
  }, [reservation?._id]);

  useEffect(() => {
    if (!reservation || !newEnd) return setCheck(null);
    let stale = false;
    setChecking(true);
    const handle = setTimeout(async () => {
      try {
        // Keep the original check-out time; only the date moves.
        const end = new Date(reservation.end);
        const [y, m, d] = newEnd.split('-').map(Number);
        const next = new Date(end);
        next.setFullYear(y, m - 1, d);
        const result = await frontDeskService.checkExtension(reservation._id, next.toISOString());
        if (!stale) setCheck(result);
      } catch (error) {
        if (!stale) {
          setCheck(null);
          toast.error(apiMessage(error) ?? 'Could not check availability');
        }
      } finally {
        if (!stale) setChecking(false);
      }
    }, 250);
    return () => {
      stale = true;
      clearTimeout(handle);
    };
  }, [newEnd, reservation]);

  if (!reservation) return null;
  const minDate = dateKey(reservation.end);
  const ok = check?.availability === 'available';

  const apply = async () => {
    if (!check) return;
    try {
      setBusy(true);
      await frontDeskService.extend(reservation._id, {
        newEnd: check.requestedEnd,
        ...(override ? { totalOverride: Number(override), reason: reason.trim() } : {}),
      });
      toast.success(`Stay extended to ${formatDayMonth(check.requestedEnd)}`);
      onDone();
      onClose();
    } catch (error) {
      toast.error(apiMessage(error) ?? 'Could not extend the stay');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Dialog open={!confirming} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-w-md rounded-res-lg border-res-line bg-res-card shadow-res-high">
          <DialogHeader>
            <DialogTitle className="type-res-h3 text-res-ink">
              Extend {reservation.guestName}’s stay
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="type-res-small font-normal text-res-ink-muted">
              Currently leaving {formatDayMonth(reservation.end)}.
            </p>
            <label className="block space-y-1">
              <span className="type-res-small font-semibold text-res-ink">New check-out date</span>
              <input
                type="date"
                min={minDate}
                value={newEnd}
                onChange={(e) => setNewEnd(e.target.value)}
                className={inputCls}
              />
            </label>

            {checking && <div className="h-16 animate-pulse rounded-res-md bg-res-surface" />}
            {!checking && check && (
              <div className="space-y-1 rounded-res-md bg-res-surface p-3">
                {ok ? (
                  <>
                    <p className="type-res-body font-semibold text-res-ink">
                      +{check.nightsAdded} night{check.nightsAdded === 1 ? '' : 's'} ·{' '}
                      {formatPrice(check.total, check.currency)}
                    </p>
                    <p className="type-res-small font-normal text-res-ink-muted">
                      {formatPrice(check.rate, check.currency)} per night. Added to the room bill.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="type-res-body font-semibold text-res-danger">
                      {check.availability === 'partial'
                        ? 'Room is free only part of that time'
                        : 'Room is booked for those nights'}
                    </p>
                    <p className="type-res-small font-normal text-res-ink-muted">
                      {check.reason ?? ''}
                      {check.maxAvailableEnd
                        ? ` Latest possible check-out: ${formatDayMonth(check.maxAvailableEnd)}.`
                        : ''}
                    </p>
                    {check.alternatives.length > 0 && (
                      <p className="type-res-small font-normal text-res-ink-muted">
                        Similar rooms free: {check.alternatives.map((a) => a.label).join(', ')}
                      </p>
                    )}
                  </>
                )}
              </div>
            )}

            {ok && (
              <details className="type-res-small">
                <summary className="cursor-pointer font-semibold text-res-brand">
                  Change the price
                </summary>
                <div className="mt-2 space-y-2">
                  <input
                    type="number"
                    min={0}
                    className={inputCls}
                    placeholder="Total for the extra nights"
                    value={override}
                    onChange={(e) => setOverride(e.target.value)}
                  />
                  <input
                    className={inputCls}
                    placeholder="Reason (required)"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </div>
              </details>
            )}

            <div className="flex justify-end gap-2">
              <button type="button" onClick={onClose} className={ghostBtn}>
                Cancel
              </button>
              <button
                type="button"
                disabled={!ok || busy || (override !== '' && !reason.trim())}
                onClick={() => setConfirming(true)}
                className={primaryBtn}
              >
                {busy ? 'Extending…' : 'Extend stay'}
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      <ConfirmModal
        isOpen={confirming}
        type="warning"
        title="Extend this stay?"
        text={
          check
            ? `${reservation.guestName} will stay until ${formatDayMonth(check.requestedEnd)}. ${check.nightsAdded} extra night${check.nightsAdded === 1 ? '' : 's'} (${formatPrice(override ? Number(override) : check.total, check.currency)}) will be added to their bill.`
            : undefined
        }
        confirmLabel="Yes, extend stay"
        onConfirm={apply}
        onClose={() => setConfirming(false)}
      />
    </>
  );
}
