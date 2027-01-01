/* eslint-disable react-refresh/only-export-components -- the method list and check sit next to the component that uses them */
import type { ReactNode } from 'react';

export type DeskMethod = 'cash' | 'pos' | 'card' | 'bank_transfer';

export const DESK_METHODS: { id: DeskMethod; label: string; referenceLabel: string; hint: string }[] = [
  { id: 'cash', label: 'Cash', referenceLabel: 'Receipt number (optional)', hint: 'Leave empty if you have no receipt number.' },
  { id: 'pos', label: 'POS', referenceLabel: 'POS receipt or terminal reference', hint: 'Printed on the POS slip.' },
  { id: 'card', label: 'Card', referenceLabel: 'Card approval code', hint: 'The approval code on the card slip.' },
  { id: 'bank_transfer', label: 'Transfer', referenceLabel: 'Transfer reference or session ID', hint: 'From the guest’s transfer receipt or the bank alert.' },
];

export const fieldCls =
  'type-res-body h-12 w-full rounded-res-md border border-res-line bg-res-card px-4 font-normal text-res-ink outline-none placeholder:text-res-ink-muted focus-visible:ring-2 focus-visible:ring-res-brand';
export const primaryFullBtn =
  'type-res-body h-12 w-full cursor-pointer rounded-res-md bg-res-brand px-4 font-semibold text-res-ink-inverted outline-none hover:bg-res-brand-hover focus-visible:ring-2 focus-visible:ring-res-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';
export const ghostFullBtn =
  'type-res-body h-12 w-full cursor-pointer rounded-res-md border border-res-line bg-res-card px-4 font-semibold text-res-ink outline-none hover:bg-res-surface focus-visible:ring-2 focus-visible:ring-res-brand disabled:cursor-not-allowed disabled:opacity-50';

/** POS, card and transfer need a reference so the account office can match them to the bank. */
export const referenceRequired = (method: DeskMethod) => method !== 'cash';

export function Labelled({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="type-res-small block font-semibold text-res-ink">{label}</span>
      {children}
      {hint && <span className="type-res-small block font-normal text-res-ink-muted">{hint}</span>}
    </label>
  );
}

/** Method chips and the reference field, the same on every screen that takes money at the desk. */
export default function PaymentFields({
  method,
  reference,
  onMethod,
  onReference,
}: {
  method: DeskMethod;
  reference: string;
  onMethod: (method: DeskMethod) => void;
  onReference: (reference: string) => void;
}) {
  const current = DESK_METHODS.find((m) => m.id === method) ?? DESK_METHODS[0];
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <span className="type-res-small block font-semibold text-res-ink">How was it paid?</span>
        <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Payment method">
          {DESK_METHODS.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={method === m.id}
              onClick={() => onMethod(m.id)}
              className={`type-res-small h-12 cursor-pointer rounded-res-md border font-semibold outline-none focus-visible:ring-2 focus-visible:ring-res-brand ${method === m.id ? 'border-res-brand bg-res-secondary text-res-brand' : 'border-res-line bg-res-card text-res-ink'}`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>
      <Labelled label={current.referenceLabel} hint={current.hint}>
        <input
          value={reference}
          onChange={(e) => onReference(e.target.value)}
          maxLength={80}
          autoComplete="off"
          required={referenceRequired(method)}
          placeholder={referenceRequired(method) ? 'Required' : 'Optional'}
          className={fieldCls}
        />
      </Labelled>
    </div>
  );
}
