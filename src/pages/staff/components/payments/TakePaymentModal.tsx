import { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuth } from '@/contexts/AuthContext';
import { apiMessage, frontDeskService } from '@/services/frontdesk.service';
import { stayService } from '@/services/stay.service';
import { formatPrice } from '@/utils/money';
import PaymentFields, {
  Labelled,
  fieldCls,
  ghostFullBtn,
  primaryFullBtn,
  referenceRequired,
  type DeskMethod,
} from './PaymentFields';

export interface PaymentTargets {
  currency: string;
  /** The room charge of the booking. Hidden when there is nothing left to pay. */
  room?: { reservationId: string; balance: number } | null;
  /** The stay's tab (services and orders). */
  tab?: { folioId: string; balance: number; overpaid?: number } | null;
}

type Target = 'room' | 'tab';

const errorDetails = (error: unknown) =>
  (error as { response?: { status?: number; data?: { details?: { duplicateReference?: boolean; outstanding?: number } } } })?.response;

/**
 * One place to take money at the front desk: pay the room or the tab, see what is
 * owed, cannot pay more than that, and always keep the POS/card/transfer reference.
 */
export default function TakePaymentModal({
  open,
  onClose,
  onDone,
  targets,
  initialTarget,
  guestName,
}: {
  open: boolean;
  onClose: () => void;
  onDone: () => void;
  targets: PaymentTargets;
  initialTarget?: Target;
  guestName?: string;
}) {
  const { isVendor, staff } = useAuth();
  const isManager = isVendor || staff?.role === 'manager';
  const roomOwed = Math.max(0, targets.room?.balance ?? 0);
  const tabOwed = Math.max(0, targets.tab?.balance ?? 0);
  const available = useMemo(() => {
    const list: Target[] = [];
    if (targets.room && roomOwed > 0) list.push('room');
    if (targets.tab) list.push('tab');
    return list;
  }, [targets.room, targets.tab, roomOwed]);

  const [target, setTarget] = useState<Target>('room');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<DeskMethod>('cash');
  const [reference, setReference] = useState('');
  const [advance, setAdvance] = useState(false);
  const [advanceReason, setAdvanceReason] = useState('');
  const [duplicate, setDuplicate] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState<{ url: string; amount: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    const first = initialTarget && available.includes(initialTarget) ? initialTarget : (available[0] ?? 'tab');
    setTarget(first);
    setAmount('');
    setMethod('cash');
    setReference('');
    setAdvance(false);
    setAdvanceReason('');
    setDuplicate(null);
    setLink(null);
  }, [open, initialTarget, available]);

  const owed = target === 'room' ? roomOwed : tabOwed;
  const value = Number(amount);
  const over = advance && target === 'tab' ? false : value > owed + 0.005;
  const needsRef = referenceRequired(method) && !reference.trim();
  const needsReason = advance && advanceReason.trim().length < 3;
  const canSubmit = value > 0 && !over && !needsRef && !needsReason && !busy && (owed > 0 || advance);

  const submit = async (confirmDuplicate = false) => {
    if (!canSubmit) return;
    setBusy(true);
    try {
      const body = { amount: value, method, reference: reference.trim() || undefined, confirmDuplicate };
      if (target === 'room' && targets.room) {
        await frontDeskService.recordPayment(targets.room.reservationId, body);
      } else if (targets.tab) {
        await stayService.folioPayment(targets.tab.folioId, {
          ...body,
          ...(advance ? { advance: true, advanceReason: advanceReason.trim() } : {}),
        });
      }
      toast.success('Payment recorded');
      onDone();
      onClose();
    } catch (error) {
      const res = errorDetails(error);
      if (res?.status === 409 && res.data?.details?.duplicateReference) setDuplicate(apiMessage(error) ?? 'This reference was used before.');
      else toast.error(apiMessage(error) ?? 'Could not record the payment');
    } finally {
      setBusy(false);
    }
  };

  const makeLink = async () => {
    if (!targets.tab) return;
    setBusy(true);
    try {
      const made = await stayService.folioPayLink(targets.tab.folioId, value > 0 ? value : undefined);
      setLink({ url: made.authorization_url, amount: made.amount });
    } catch (error) {
      toast.error(apiMessage(error) ?? 'Could not create a payment link');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md rounded-res-lg border-res-line bg-res-card p-5 shadow-res-high">
        <DialogHeader>
          <DialogTitle className="type-res-h3 text-res-ink">Take payment{guestName ? ` · ${guestName}` : ''}</DialogTitle>
        </DialogHeader>

        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submit(false);
          }}
        >
          {targets.room && roomOwed > 0 && targets.tab && (
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="What is this payment for?">
              {(['room', 'tab'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={target === t}
                  onClick={() => {
                    setTarget(t);
                    setAmount('');
                    setAdvance(false);
                  }}
                  className={`type-res-small h-14 cursor-pointer rounded-res-md border px-2 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-res-brand ${target === t ? 'border-res-brand bg-res-secondary text-res-brand' : 'border-res-line bg-res-card text-res-ink'}`}
                >
                  {t === 'room' ? 'The room' : 'The tab'}
                  <span className="block font-normal">{formatPrice(t === 'room' ? roomOwed : tabOwed, targets.currency)} owed</span>
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between rounded-res-md bg-res-surface px-4 py-3">
            <span className="type-res-small font-normal text-res-ink-muted">{target === 'room' ? 'Room balance' : 'Tab balance'}</span>
            <span className="type-res-h3 text-res-ink">{formatPrice(owed, targets.currency)}</span>
          </div>
          {target === 'tab' && (targets.tab?.overpaid ?? 0) > 0 && (
            <p role="status" className="type-res-small rounded-res-sm bg-amber-50 px-3 py-2 font-medium text-amber-800">
              This tab is already overpaid by {formatPrice(targets.tab?.overpaid ?? 0, targets.currency)}. A refund ticket covers it.
            </p>
          )}

          <Labelled label="Amount received">
            <div className="flex gap-2">
              <input
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))}
                inputMode="decimal"
                placeholder="0"
                aria-invalid={over}
                className={`${fieldCls} flex-1`}
              />
              <button
                type="button"
                disabled={owed <= 0}
                onClick={() => setAmount(String(owed))}
                className="type-res-small h-12 shrink-0 cursor-pointer rounded-res-md border border-res-line bg-res-card px-4 font-semibold text-res-brand outline-none hover:bg-res-surface focus-visible:ring-2 focus-visible:ring-res-brand disabled:opacity-50"
              >
                Full balance
              </button>
            </div>
          </Labelled>
          {over && (
            <p role="alert" className="type-res-small rounded-res-sm bg-red-50 px-3 py-2 font-medium text-red-700">
              {owed > 0 ? `Only ${formatPrice(owed, targets.currency)} is owed here.` : 'Nothing is owed here.'} Enter that or less.
            </p>
          )}

          <PaymentFields method={method} reference={reference} onMethod={setMethod} onReference={setReference} />

          {target === 'tab' && isManager && (
            <div className="space-y-2 rounded-res-md border border-res-line p-3">
              <label className="type-res-small flex cursor-pointer items-start gap-2 font-semibold text-res-ink">
                <input type="checkbox" checked={advance} onChange={(e) => setAdvance(e.target.checked)} className="mt-1" />
                Take as an advance deposit (more than is owed)
              </label>
              {advance && (
                <input
                  value={advanceReason}
                  onChange={(e) => setAdvanceReason(e.target.value)}
                  placeholder="Why? For example: deposit for the week"
                  className={fieldCls}
                />
              )}
            </div>
          )}

          {duplicate && (
            <div role="alert" className="space-y-2 rounded-res-md bg-amber-50 p-3">
              <p className="type-res-small font-medium text-amber-800">{duplicate}</p>
              <button type="button" disabled={busy} onClick={() => void submit(true)} className={ghostFullBtn}>
                It is a different payment. Record it anyway
              </button>
            </div>
          )}

          <div className="space-y-2">
            <button type="submit" disabled={!canSubmit} className={primaryFullBtn}>
              {busy ? 'Working…' : 'Record payment'}
            </button>
            {target === 'tab' && targets.tab && tabOwed > 0 && (
              <button type="button" disabled={busy} onClick={() => void makeLink()} className={ghostFullBtn}>
                Send a payment link instead
              </button>
            )}
            <button type="button" onClick={onClose} className={ghostFullBtn}>
              Cancel
            </button>
          </div>

          {link && (
            <div className="type-res-small space-y-2 rounded-res-md bg-res-surface p-3">
              <p className="font-semibold text-res-ink">{formatPrice(link.amount, targets.currency)} link</p>
              <a href={link.url} target="_blank" rel="noreferrer" className="block truncate text-res-brand underline">
                {link.url}
              </a>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(link.url);
                  toast.success('Link copied');
                }}
                className={ghostFullBtn}
              >
                Copy link
              </button>
              <p className="font-normal text-res-ink-muted">It lands on the tab by itself once the guest pays.</p>
            </div>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
