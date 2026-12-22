import { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarPlus } from 'lucide-react';
import { toast } from 'react-toastify';
import {
  guestStayApi,
  type GuestExtension,
  type GuestExtensionCheck,
  type GuestMe,
} from '@/services/stay.service';
import { cn } from '@/lib/utils';
import { formatPrice } from '@/utils/money';
import { formatDayMonth } from '@/utils/dateTime';
import * as styles from './styles';
import { Screen } from './ui';

const newKey = () =>
  globalThis.crypto?.randomUUID?.() ?? `ext-${Date.now()}-${Math.random().toString(36).slice(2)}`;

const STATUS_COPY: Record<GuestExtension['status'], string> = {
  requested: 'Waiting for the front desk',
  countered: 'The front desk offered a different date',
  approved: 'Approved',
  applied: 'Extended',
  declined: 'Not available',
  cancelled: 'Cancelled',
  expired: 'Expired',
};

const apiMessage = (error: unknown) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message;

/** Ask to stay longer: pick a date, see the price, send it to the desk. */
export default function StayExtendView({ me, refreshKey }: { me: GuestMe | null; refreshKey?: number }) {
  const [list, setList] = useState<GuestExtension[]>([]);
  const [open, setOpen] = useState(false);
  const [newEnd, setNewEnd] = useState('');
  const [note, setNote] = useState('');
  const [check, setCheck] = useState<GuestExtensionCheck | null>(null);
  const [checking, setChecking] = useState(false);
  const [busy, setBusy] = useState(false);
  const key = useRef(newKey());

  const load = useCallback(async () => {
    try {
      setList(await guestStayApi.extensions());
    } catch {
      // The card still works without history.
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const current = me?.checkoutAt ?? null;
  const pending = list.find((e) => e.status === 'requested' || e.status === 'countered');

  useEffect(() => {
    if (!newEnd || !current) return setCheck(null);
    let stale = false;
    setChecking(true);
    const handle = setTimeout(async () => {
      try {
        const base = new Date(current);
        const [y, m, d] = newEnd.split('-').map(Number);
        const next = new Date(base);
        next.setFullYear(y, m - 1, d);
        const result = await guestStayApi.checkExtension(next.toISOString());
        if (!stale) setCheck(result);
      } catch (error) {
        if (!stale) {
          setCheck(null);
          toast.error(apiMessage(error) ?? 'Could not check that date');
        }
      } finally {
        if (!stale) setChecking(false);
      }
    }, 250);
    return () => {
      stale = true;
      clearTimeout(handle);
    };
  }, [newEnd, current]);

  const send = async () => {
    if (!check) return;
    try {
      setBusy(true);
      const res = await guestStayApi.requestExtension({
        newEnd: check.requestedEnd,
        note: note.trim() || undefined,
        idempotencyKey: key.current,
      });
      toast.success(res.applied ? 'Your stay has been extended' : 'Request sent to the front desk');
      key.current = newKey();
      setOpen(false);
      setNewEnd('');
      setNote('');
      setCheck(null);
      await load();
    } catch (error) {
      toast.error(apiMessage(error) ?? 'Could not send your request');
    } finally {
      setBusy(false);
    }
  };

  const respond = async (id: string, action: 'accept' | 'cancel') => {
    try {
      setBusy(true);
      await guestStayApi.respondExtension(id, action);
      toast.success(action === 'accept' ? 'Stay extended' : 'Request cancelled');
      await load();
    } catch (error) {
      toast.error(apiMessage(error) ?? 'Could not update your request');
    } finally {
      setBusy(false);
    }
  };

  if (!me?.checkoutAt) return null;
  const minDate = me.checkoutAt.slice(0, 10);
  const ok = check?.availability === 'available';

  return (
    <Screen title="Stay longer">
      <div className={cn(styles.card, 'space-y-3 p-4')}>
        {pending ? (
          <div className="space-y-2">
            <p className="text-sm font-semibold text-res-ink">
              Until {formatDayMonth(pending.status === 'countered' && pending.counterEnd ? pending.counterEnd : pending.requestedEnd)}
              {' · '}
              {formatPrice(
                pending.status === 'countered' && pending.counterQuote?.total != null
                  ? pending.counterQuote.total
                  : pending.quote.total,
                pending.quote.currency
              )}
            </p>
            <p className="text-sm text-slate-600">{STATUS_COPY[pending.status]}</p>
            <div className="flex gap-2">
              {pending.status === 'countered' && (
                <button type="button" disabled={busy} onClick={() => void respond(pending._id, 'accept')} className={cn(styles.primaryButton, 'flex-1')}>
                  Accept new date
                </button>
              )}
              <button type="button" disabled={busy} onClick={() => void respond(pending._id, 'cancel')} className={cn(styles.secondaryButton, 'flex-1')}>
                {pending.status === 'countered' ? 'No thanks' : 'Cancel request'}
              </button>
            </div>
          </div>
        ) : !open ? (
          <>
            <p className="text-sm text-slate-600">
              Leaving {formatDayMonth(me.checkoutAt)}. Want a few more nights?
            </p>
            <button type="button" onClick={() => setOpen(true)} className={cn(styles.secondaryButton, 'w-full')}>
              <CalendarPlus className="size-4" /> Extend my stay
            </button>
            {list[0]?.status === 'declined' && (
              <p className="text-xs text-slate-600">
                Your last request wasn’t available{list[0].declineReason ? `: ${list[0].declineReason}` : ''}.
              </p>
            )}
          </>
        ) : (
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-sm font-semibold text-res-ink">New check-out date</span>
              <input type="date" min={minDate} value={newEnd} onChange={(e) => setNewEnd(e.target.value)} className={styles.field} />
            </label>
            {checking && <div className="h-14 animate-pulse rounded-res-sm bg-res-surface" />}
            {!checking && check && (
              <div className="rounded-res-sm bg-res-surface p-3 text-sm">
                {ok ? (
                  <p className="font-semibold text-res-ink">
                    +{check.nightsAdded} night{check.nightsAdded === 1 ? '' : 's'} · {formatPrice(check.total, check.currency)}
                    <span className="block font-normal text-slate-600">Added to your room bill.</span>
                  </p>
                ) : (
                  <p className="text-res-ink">
                    {check.availability === 'partial' && check.maxAvailableEnd
                      ? `Your room is free until ${formatDayMonth(check.maxAvailableEnd)} only. Try an earlier date.`
                      : 'Your room is booked for those nights. Try different dates or ask the front desk.'}
                  </p>
                )}
              </div>
            )}
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note for the front desk (optional)" maxLength={300} className={styles.field} />
            <div className="flex gap-2">
              <button type="button" onClick={() => setOpen(false)} className={cn(styles.secondaryButton, 'flex-1')}>
                Back
              </button>
              <button type="button" disabled={!ok || busy} onClick={() => void send()} className={cn(styles.primaryButton, 'flex-1')}>
                {busy ? 'Sending…' : 'Request extension'}
              </button>
            </div>
          </div>
        )}
      </div>
    </Screen>
  );
}
