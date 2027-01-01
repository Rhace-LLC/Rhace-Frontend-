import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuth } from '@/contexts/AuthContext';
import { apiMessage } from '@/services/frontdesk.service';
import { stayService } from '@/services/stay.service';
import type { HotelServiceItemDto } from '@/services/hotelService.service';
import { money } from '@/features/orders/money';
import { Labelled, fieldCls, ghostFullBtn, primaryFullBtn } from './PaymentFields';

/** Add something to the guest's tab: a service from the price list, or (managers) a one-off charge. */
export default function AddChargeModal({
  open,
  onClose,
  onDone,
  stayId,
  folioId,
  guestName,
  items,
}: {
  open: boolean;
  onClose: () => void;
  onDone: () => void;
  stayId: string;
  folioId: string;
  guestName: string;
  items: HotelServiceItemDto[];
}) {
  const { isVendor, staff } = useAuth();
  const isManager = isVendor || staff?.role === 'manager';
  const [mode, setMode] = useState<'service' | 'other'>('service');
  const [pickId, setPickId] = useState('');
  const [qty, setQty] = useState('1');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMode('service');
    setPickId('');
    setQty('1');
    setAmount('');
    setReason('');
  }, [open]);

  const item = items.find((i) => i._id === pickId);
  const quantity = Math.max(1, Math.floor(Number(qty) || 1));
  const canSubmit = !busy && (mode === 'service' ? Boolean(item) : Number(amount) > 0 && reason.trim().length >= 3);

  const submit = async () => {
    if (!canSubmit) return;
    setBusy(true);
    try {
      if (mode === 'service' && item) {
        await stayService.staffCheckout(stayId, {
          items: [{ itemType: 'hotel_service', itemId: item._id, quantity }],
          fulfillment: { mode: 'room' },
          guestName,
          idempotencyKey: `desk-${stayId}-${Date.now()}`,
        });
        toast.success(`Charged to ${guestName}`);
      } else {
        await stayService.manualFolioEntry(folioId, { amount: Number(amount), description: reason.trim() });
        toast.success('Charge posted');
      }
      onDone();
      onClose();
    } catch (error) {
      toast.error(apiMessage(error) ?? 'Could not post the charge');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md rounded-res-lg border-res-line bg-res-card p-5 shadow-res-high">
        <DialogHeader>
          <DialogTitle className="type-res-h3 text-res-ink">Add a charge · {guestName}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          {isManager && (
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Kind of charge">
              {(
                [
                  ['service', 'A service'],
                  ['other', 'Something else'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={mode === id}
                  onClick={() => setMode(id)}
                  className={`type-res-small h-12 cursor-pointer rounded-res-md border font-semibold outline-none focus-visible:ring-2 focus-visible:ring-res-brand ${mode === id ? 'border-res-brand bg-res-secondary text-res-brand' : 'border-res-line bg-res-card text-res-ink'}`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {mode === 'service' ? (
            <>
              <Labelled label="Service">
                <select value={pickId} onChange={(e) => setPickId(e.target.value)} className={fieldCls}>
                  <option value="">Choose a service…</option>
                  {items.map((i) => (
                    <option key={i._id} value={i._id}>
                      {i.name} · {money(i.price)}
                    </option>
                  ))}
                </select>
              </Labelled>
              <Labelled label="How many">
                <input value={qty} onChange={(e) => setQty(e.target.value.replace(/\D/g, ''))} inputMode="numeric" className={fieldCls} />
              </Labelled>
              {item && (
                <p className="type-res-small rounded-res-md bg-res-surface px-4 py-3 font-semibold text-res-ink">
                  Total {money(item.price * quantity)}
                </p>
              )}
            </>
          ) : (
            <>
              <Labelled label="Amount">
                <input
                  value={amount}
                  onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))}
                  inputMode="decimal"
                  placeholder="0"
                  className={fieldCls}
                />
              </Labelled>
              <Labelled label="What is it for?">
                <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason for the charge" className={fieldCls} />
              </Labelled>
            </>
          )}

          <div className="space-y-2">
            <button type="submit" disabled={!canSubmit} className={primaryFullBtn}>
              {busy ? 'Working…' : 'Post charge'}
            </button>
            <button type="button" onClick={onClose} className={ghostFullBtn}>
              Cancel
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
