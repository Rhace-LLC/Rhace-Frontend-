import { useCallback, useEffect, useState } from 'react';
import { useRealtimeReload } from '@/realtime';
import { toast } from 'react-toastify';
import { ConfirmModal } from '@/components/others/ConfirmModal';
import { money } from '@/features/orders/money';
import { stayService, type StayFolio } from '@/services/stay.service';
import { hotelServiceApi, type HotelServiceItemDto } from '@/services/hotelService.service';
import TakePaymentModal from './payments/TakePaymentModal';
import AddChargeModal from './payments/AddChargeModal';

const VOID_REASONS = [
  'Entered by mistake',
  'Wrong room or guest',
  'Wrong amount',
  'Duplicate charge',
  'Guest disputed the charge',
  'Item or service not delivered',
  'Complimentary / waived by manager',
];
const VOID_OTHER = 'Other';

interface Props {
  stayId: string | null;
  stayCreditLimit: number;
  guestName: string;
}

/**
 * Phase 3 front-desk folio panel: ledger entries (draft/posted/voided),
 * balance + available credit, void with reason, manual charge, offline
 * payment, room-charge ordering, and settle & close.
 */
export default function FolioPanel({ stayId, stayCreditLimit, guestName }: Props) {
  const [folio, setFolio] = useState<StayFolio | null>(null);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<HotelServiceItemDto[]>([]);
  const [busy, setBusy] = useState(false);
  const [voidReason, setVoidReason] = useState('');
  const [confirmVoid, setConfirmVoid] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [voidOther, setVoidOther] = useState('');
  const [voidingId, setVoidingId] = useState<string | null>(null);
  const [modal, setModal] = useState<'pay' | 'charge' | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!stayId) {
      setFolio(null);
      return;
    }
    try {
      if (!silent) setLoading(true);
      setFolio(await stayService.folioForStay(stayId));
    } catch {
      toast.error('Could not load the folio.');
    } finally {
      setLoading(false);
    }
  }, [stayId]);

  useEffect(() => {
    void load();
    hotelServiceApi
      .list('amenity')
      .then(setItems)
      .catch(() => null);
  }, [load]);

  useRealtimeReload(['folio:updated', 'stay:credit-limit'], () => load(true), Boolean(stayId));

  if (!stayId) {
    return (
      <p className="type-res-small font-normal text-res-ink-muted">
        Check the room in to open its folio.
      </p>
    );
  }

  const act = async (fn: () => Promise<unknown>, okMsg: string, errMsg: string) => {
    try {
      setBusy(true);
      await fn();
      toast.success(okMsg);
      await load();
    } catch (e) {
      const message =
        (e as { response?: { data?: { message?: string } } })?.response?.data?.message || errMsg;
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  const folioId = folio?.folio?._id;
  const finalVoidReason = voidReason === VOID_OTHER ? voidOther.trim() : voidReason;
  const closeVoid = () => {
    setVoidingId(null);
    setVoidReason('');
    setVoidOther('');
  };
  const balance = folio?.totals?.balance ?? 0;
  const overpaid = folio?.totals?.overpaid ?? 0;

  return (
    <div className="mt-3 space-y-3 rounded-res-md border border-res-line bg-res-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="type-res-small font-semibold text-res-ink">
          Folio · {guestName} · limit {money(stayCreditLimit)}
        </p>
        {folio?.folio && (
          <span className="type-res-small rounded-full bg-res-card px-2.5 py-1 font-semibold">
            {folio.folio.status} · due {money(balance)}
          </span>
        )}
      </div>

      {overpaid > 0 && (
        <p role="status" className="type-res-small rounded-res-sm bg-amber-50 px-3 py-2 font-medium text-amber-800">
          Overpaid by {money(overpaid)}. The guest is owed this back; a refund ticket has been opened.
        </p>
      )}

      {loading ? (
        <div className="h-24 animate-pulse rounded-res-md bg-res-card" />
      ) : !folio?.folio || folio.entries.length === 0 ? (
        <p className="type-res-small font-normal text-res-ink-muted">No folio entries yet.</p>
      ) : (
        <ul className="space-y-1.5">
          {folio.entries.map((e) => (
            <li
              key={e._id}
              className="type-res-small flex flex-wrap items-center justify-between gap-2 rounded-res-sm bg-res-card px-3 py-2"
            >
              <div className="min-w-0">
                <span className="font-semibold">
                  {e.type} · {money(Math.abs(e.amount))}
                </span>{' '}
                <span className="text-res-ink-muted">
                  {e.status}
                  {e.description ? ` · ${e.description}` : ''}
                </span>
              </div>
              {/* Drafts are outlet orders awaiting acceptance: voiding withdraws them. */}
              {(e.status === 'posted' || e.status === 'draft') &&
                (e.type === 'charge' || e.type === 'adjustment') &&
                folioId && (
                  <div className="flex items-center gap-1.5">
                    {voidingId === e._id ? (
                      <div className="flex w-56 flex-col gap-2 rounded-res-sm bg-res-card p-2.5 shadow-res-low">
                        <p className="type-res-small font-semibold text-res-ink">Void this entry?</p>
                        <select
                          value={voidReason}
                          onChange={(ev) => setVoidReason(ev.target.value)}
                          aria-label="Reason for voiding"
                          className="type-res-small rounded-full border border-res-line bg-res-surface px-3 py-1.5 outline-none"
                        >
                          <option value="">Pick a reason…</option>
                          {VOID_REASONS.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                          <option value={VOID_OTHER}>{VOID_OTHER}</option>
                        </select>
                        {voidReason === VOID_OTHER && (
                          <input
                            autoFocus
                            value={voidOther}
                            onChange={(ev) => setVoidOther(ev.target.value)}
                            placeholder="Say why"
                            className="type-res-small rounded-full border border-res-line bg-res-surface px-3 py-1.5 outline-none"
                          />
                        )}
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={closeVoid}
                            className="type-res-small rounded-full bg-res-surface px-3 py-1.5 font-semibold text-res-ink disabled:opacity-50"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={busy || !finalVoidReason}
                            onClick={() => setConfirmVoid(true)}
                            className="type-res-small rounded-full bg-red-600 px-3 py-1.5 font-semibold text-white disabled:opacity-50"
                          >
                            Void entry
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setVoidingId(e._id)}
                        className="type-res-small rounded-full bg-res-card px-3 py-1.5 font-semibold text-red-600 shadow-res-low"
                      >
                        Void
                      </button>
                    )}
                  </div>
                )}
            </li>
          ))}
        </ul>
      )}

      {folioId && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setModal('pay')}
              className="type-res-small rounded-full bg-res-brand px-4 py-2 font-semibold text-res-ink-inverted shadow-res-low"
            >
              Accept payment
            </button>
            <button
              type="button"
              onClick={() => setModal('charge')}
              className="type-res-small rounded-full bg-res-card px-4 py-2 font-semibold text-res-ink shadow-res-low"
            >
              Add charge
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmClose(true)}
              className="type-res-small rounded-full bg-slate-900 px-4 py-2 font-semibold text-white disabled:opacity-50"
            >
              Settle & close
            </button>
          </div>
        </>
      )}

      {folioId && (
        <>
          <TakePaymentModal
            open={modal === 'pay'}
            onClose={() => setModal(null)}
            onDone={() => void load(true)}
            guestName={guestName}
            initialTarget="tab"
            targets={{ currency: 'NGN', tab: { folioId, balance, overpaid } }}
          />
          <AddChargeModal
            open={modal === 'charge'}
            onClose={() => setModal(null)}
            onDone={() => void load(true)}
            stayId={stayId}
            folioId={folioId}
            guestName={guestName}
            items={items}
          />
        </>
      )}

      <ConfirmModal
        isOpen={confirmVoid}
        type="danger"
        title="Void this entry?"
        text={`It will be removed from ${guestName}'s bill. Reason: ${finalVoidReason || '—'}.`}
        confirmLabel="Yes, void it"
        onClose={() => setConfirmVoid(false)}
        onConfirm={() =>
          folioId && voidingId
            ? act(
                () => stayService.voidFolioEntry(folioId, voidingId, finalVoidReason),
                'Entry voided',
                'Could not void the entry.'
              ).finally(closeVoid)
            : undefined
        }
      />
      <ConfirmModal
        isOpen={confirmClose}
        type="warning"
        title="Settle and close this folio?"
        text={
          balance > 0
            ? `${guestName} still owes ${money(balance)}. The folio can't be closed until it is paid.`
            : `${guestName}'s bill is fully paid. No more charges or payments can be added once it is closed.`
        }
        confirmLabel="Settle & close"
        onClose={() => setConfirmClose(false)}
        onConfirm={() =>
          folioId
            ? act(
                () => stayService.closeFolio(folioId, false),
                'Folio closed',
                balance > 0
                  ? `Outstanding ${money(balance)} — settle first or force close.`
                  : 'Could not close the folio.'
              )
            : undefined
        }
      />
    </div>
  );
}
