import { useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { BedDouble, Check, Copy, Users } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { apiMessage, frontDeskService, type WalkInResult, type WalkInRoomType } from '@/services/frontdesk.service';
import { formatPrice } from '@/utils/money';
import { ghostBtn, inputCls, primaryBtn } from './shared';

const newKey = () =>
  globalThis.crypto?.randomUUID?.() ?? `walkin-${Date.now()}-${Math.random().toString(36).slice(2)}`;

const Label = ({ text, children }: { text: string; children: React.ReactNode }) => (
  <label className="block space-y-1">
    <span className="type-res-small font-semibold text-res-ink">{text}</span>
    {children}
  </label>
);

/** Walk-in onboarding: stay → guest → payment, then the guest is checked in. */
export default function WalkIn() {
  const { staff } = useAuth();
  const navigate = useNavigate();
  // Opened from a specific room ("Check in new guest") → that room is pre-picked.
  const [params] = useSearchParams();
  const presetUnit = params.get('unit') ?? '';
  const presetRoom = params.get('room') ?? '';
  const [step, setStep] = useState(0);
  const [blueprintId, setBlueprintId] = useState(params.get('type') ?? '');
  const [nights, setNights] = useState(1);
  const blueprints = useQuery({
    queryKey: ['frontdesk', 'walkin-room-types', staff?.vendor, nights],
    queryFn: () => frontDeskService.walkInRoomTypes(nights),
    enabled: !!staff?.vendor,
    staleTime: 15_000,
  });
  const rooms: WalkInRoomType[] = blueprints.data ?? [];
  const [partySize, setPartySize] = useState(1);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [mode, setMode] = useState<'pay_now' | 'deposit' | 'pay_at_checkout'>('pay_now');
  const [method, setMethod] = useState<'cash' | 'pos' | 'transfer'>('cash');
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [rateOn, setRateOn] = useState(false);
  const [rate, setRate] = useState('');
  const [rateReason, setRateReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<WalkInResult | null>(null);
  // One key per attempt, so a double click or a retry never books twice.
  const key = useRef(newKey());

  const bp = rooms.find((r) => r._id === blueprintId);
  const currency = bp?.currency ?? 'NGN';
  const base = (bp?.basePrice ?? 0) * nights;
  const total = rateOn && rate !== '' ? Number(rate) : base;

  const stayOk = !!bp && bp.availableUnits > 0 && nights >= 1;
  const guestOk = name.trim().length > 1 && phone.trim().length >= 7;
  const payOk =
    (mode === 'pay_at_checkout' || (Number(amount || (mode === 'pay_now' ? total : 0)) > 0)) &&
    (!rateOn || (rate !== '' && rateReason.trim().length > 2));

  const steps = ['Stay', 'Guest', 'Payment'];

  const submit = async () => {
    if (!bp) return;
    try {
      setBusy(true);
      const paid = mode === 'pay_now' ? total : Number(amount);
      const res = await frontDeskService.walkIn({
        blueprintId: bp._id,
        unitId: presetUnit || undefined,
        nights,
        partySize,
        notes: notes.trim() || undefined,
        guest: {
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim() || undefined,
        },
        payment:
          mode === 'pay_at_checkout'
            ? { mode }
            : { mode, method, amount: paid, reference: reference.trim() || undefined },
        rateOverride: rateOn ? { total: Number(rate), reason: rateReason.trim() } : undefined,
        checkInNow: true,
        idempotencyKey: key.current,
      });
      setResult(res);
    } catch (error) {
      toast.error(apiMessage(error) ?? 'Could not check the guest in');
    } finally {
      setBusy(false);
    }
  };

  const summary = useMemo(
    () => (bp ? `${bp.name} · ${nights} night${nights === 1 ? '' : 's'} · ${formatPrice(total, currency)}` : ''),
    [bp, nights, total, currency]
  );

  if (result) {
    const r = result.reservation;
    return (
      <div className="mx-auto max-w-lg space-y-4 rounded-res-lg border border-res-line bg-res-card p-6 text-center shadow-res-low">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
          <Check className="h-6 w-6" />
        </span>
        <h1 className="type-res-h2 text-res-ink">{r?.guestName ?? name} is checked in</h1>
        <p className="type-res-body font-normal text-res-ink-muted">
          Room {r?.unitLabel ?? ''} · {summary}
        </p>
        {result.stayPin && (
          <div className="rounded-res-md bg-res-surface p-4">
            <p className="type-res-small font-normal text-res-ink-muted">Guest PIN for the stay app</p>
            <p className="type-res-h1 tracking-[0.3em] text-res-ink">{result.stayPin}</p>
            <button
              type="button"
              onClick={() => void navigator.clipboard?.writeText(result.stayPin ?? '').then(() => toast.success('PIN copied'))}
              className="type-res-small mt-1 inline-flex items-center gap-1 font-semibold text-res-brand"
            >
              <Copy className="h-3.5 w-3.5" /> Copy
            </button>
          </div>
        )}
        <div className="flex justify-center gap-2">
          {r?.unitId && (
            <button type="button" onClick={() => navigate(`/staff/frontdesk/rooms/${r.unitId}`)} className={primaryBtn}>
              Open room
            </button>
          )}
          <button type="button" onClick={() => navigate(0)} className={ghostBtn}>
            Another walk-in
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="type-res-h2 text-res-ink">New walk-in</h1>
        <p className="type-res-small font-normal text-res-ink-muted">{presetUnit ? `Checking a guest into Room ${presetRoom || 'selected'}.` : 'Check a guest in now. We pick a free room of the type you choose.'}</p>
      </div>

      <ol className="flex gap-2" aria-label="Steps">
        {steps.map((label, i) => (
          <li
            key={label}
            aria-current={i === step ? 'step' : undefined}
            className={`type-res-small flex-1 rounded-full px-3 py-1.5 text-center font-semibold ${i === step ? 'bg-res-brand text-res-ink-inverted' : i < step ? 'bg-res-secondary text-res-brand' : 'bg-res-card text-res-ink-muted'}`}
          >
            {i + 1}. {label}
          </li>
        ))}
      </ol>

      <div className="space-y-4 rounded-res-lg border border-res-line bg-res-card p-5 shadow-res-low">
        {step === 0 && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Label text="Nights">
                <input type="number" min={1} max={60} value={nights} onChange={(e) => setNights(Math.max(1, Number(e.target.value) || 1))} className={inputCls} />
              </Label>
              <Label text="Guests">
                <input type="number" min={1} max={20} value={partySize} onChange={(e) => setPartySize(Math.max(1, Number(e.target.value) || 1))} className={inputCls} />
              </Label>
            </div>
            <div className="space-y-2">
              <span className="type-res-small font-semibold text-res-ink">Room type</span>
              {blueprints.isLoading ? (
                <div className="h-28 animate-pulse rounded-res-md bg-res-surface" />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {rooms.map((r) => {
                    const full = r.availableUnits < 1;
                    const picked = blueprintId === r._id;
                    return (
                      <button
                        key={r._id}
                        type="button"
                        disabled={full}
                        onClick={() => setBlueprintId(r._id)}
                        aria-pressed={picked}
                        className={`overflow-hidden rounded-res-md border text-left outline-none focus-visible:ring-2 focus-visible:ring-res-brand disabled:cursor-not-allowed ${picked ? 'border-res-brand ring-1 ring-res-brand' : 'border-res-line hover:bg-res-surface'} ${full ? 'opacity-60' : ''}`}
                      >
                        <div className="relative h-32 bg-res-surface">
                          {r.images[0] ? (
                            <img src={r.images[0]} alt={r.name} loading="lazy" className="h-full w-full object-cover" />
                          ) : (
                            <span className="flex h-full items-center justify-center text-res-ink-muted">
                              <BedDouble className="h-8 w-8" aria-hidden />
                            </span>
                          )}
                          <span
                            className={`type-res-small absolute right-2 top-2 rounded-full px-2 py-0.5 font-semibold ${full ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}
                          >
                            {full ? 'Fully booked' : `${r.availableUnits} of ${r.totalUnits} available`}
                          </span>
                        </div>
                        <div className="space-y-1 p-3">
                          <div className="flex items-start justify-between gap-2">
                            <span className="type-res-body font-semibold text-res-ink">{r.name}</span>
                            <span className="type-res-small shrink-0 font-semibold text-res-brand">
                              {formatPrice(r.basePrice, r.currency)}
                              <span className="font-normal text-res-ink-muted"> / night</span>
                            </span>
                          </div>
                          {r.description && (
                            <p className="type-res-small line-clamp-2 font-normal text-res-ink-muted">{r.description}</p>
                          )}
                          <p className="type-res-small flex items-center gap-1 font-normal text-res-ink-muted">
                            <Users className="h-3.5 w-3.5" aria-hidden />
                            {r.maxCapacity && r.maxCapacity !== r.capacity ? `${r.capacity}–${r.maxCapacity}` : (r.capacity ?? 1)} guests
                            {r.amenities.length > 0 && ` · ${r.amenities.slice(0, 3).join(', ')}`}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                  {rooms.length === 0 && <p className="type-res-small text-res-ink-muted">No room types yet. Add some under Inventory.</p>}
                </div>
              )}
              <p className="type-res-small font-normal text-res-ink-muted">
                Availability is for {nights} night{nights === 1 ? '' : 's'} starting now.
              </p>
            </div>
            {bp && <p className="type-res-body font-semibold text-res-ink">Room total: {formatPrice(base, currency)}</p>}
          </>
        )}

        {step === 1 && (
          <>
            <Label text="Full name">
              <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} autoComplete="off" />
            </Label>
            <div className="grid gap-3 sm:grid-cols-2">
              <Label text="Phone">
                <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" className={inputCls} />
              </Label>
              <Label text="Email (optional)">
                <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" className={inputCls} />
              </Label>
            </div>
            <Label text="Notes (optional)">
              <input value={notes} onChange={(e) => setNotes(e.target.value)} className={inputCls} />
            </Label>
          </>
        )}

        {step === 2 && (
          <>
            <p className="type-res-body font-semibold text-res-ink">{summary}</p>
            <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Payment">
              {(
                [
                  ['pay_now', 'Pay in full now'],
                  ['deposit', 'Part payment'],
                  ['pay_at_checkout', 'Pay at check-out'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={mode === id}
                  onClick={() => setMode(id)}
                  className={`type-res-small rounded-res-md border px-3 py-2.5 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-res-brand ${mode === id ? 'border-res-brand bg-res-secondary text-res-brand' : 'border-res-line text-res-ink hover:bg-res-surface'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {mode !== 'pay_at_checkout' && (
              <div className="grid gap-3 sm:grid-cols-3">
                <Label text="Method">
                  <select value={method} onChange={(e) => setMethod(e.target.value as typeof method)} className={inputCls}>
                    <option value="cash">Cash</option>
                    <option value="pos">POS</option>
                    <option value="transfer">Transfer</option>
                  </select>
                </Label>
                {mode === 'deposit' && (
                  <Label text="Amount received">
                    <input type="number" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} className={inputCls} />
                  </Label>
                )}
                <Label text="Reference (optional)">
                  <input value={reference} onChange={(e) => setReference(e.target.value)} className={inputCls} />
                </Label>
              </div>
            )}
            <label className="type-res-small flex cursor-pointer items-center gap-2 font-normal text-res-ink">
              <input type="checkbox" checked={rateOn} onChange={(e) => setRateOn(e.target.checked)} /> Negotiated rate
            </label>
            {rateOn && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Label text="Total for the stay">
                  <input type="number" min={0} value={rate} onChange={(e) => setRate(e.target.value)} className={inputCls} />
                </Label>
                <Label text="Reason (required)">
                  <input value={rateReason} onChange={(e) => setRateReason(e.target.value)} className={inputCls} />
                </Label>
              </div>
            )}
            <p className="type-res-body font-semibold text-res-ink">To charge: {formatPrice(total, currency)}</p>
          </>
        )}

        <div className="flex justify-between gap-2 pt-1">
          <button type="button" disabled={step === 0 || busy} onClick={() => setStep((s) => s - 1)} className={ghostBtn}>
            Back
          </button>
          {step < 2 ? (
            <button type="button" disabled={step === 0 ? !stayOk : !guestOk} onClick={() => setStep((s) => s + 1)} className={primaryBtn}>
              Continue
            </button>
          ) : (
            <button type="button" disabled={busy || !payOk} onClick={submit} className={primaryBtn}>
              {busy ? 'Checking in…' : 'Check in guest'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
