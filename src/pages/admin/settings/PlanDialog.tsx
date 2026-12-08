import { useState, type FormEvent } from 'react';
import { toast } from 'react-toastify';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { billingService } from '@/services/billing.service';
import { cn } from '@/lib/utils';
import { naira } from './revenue';
import { primaryButton, quietButton } from './buttons';

const VENUE_TYPES = [
  ['', 'All venues'],
  ['hotel', 'Hotels'],
  ['restaurant', 'Restaurants'],
  ['club', 'Clubs'],
];

const EMPTY = {
  name: '',
  amount: '',
  vertical: '',
  minTermMonths: '3',
  graceDays: '7',
  cooldownDays: '60',
};

const field =
  'type-res-body mt-1 h-11 w-full rounded-res-sm bg-res-surface px-3 font-medium text-res-ink outline-none focus-visible:ring-2 focus-visible:ring-res-brand';

/** Creates a monthly plan. Plans are never edited: a new price is a new plan. */
const PlanDialog = ({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) => {
  const [form, setForm] = useState(EMPTY);
  const [creating, setCreating] = useState(false);
  const amount = Number(form.amount);
  const term = Math.floor(Number(form.minTermMonths));
  const valid =
    form.name.trim() &&
    amount > 0 &&
    term >= 1 &&
    Number(form.graceDays) >= 0 &&
    Number(form.cooldownDays) >= 0;

  const create = async (event: FormEvent) => {
    event.preventDefault();
    if (!valid) return;
    setCreating(true);
    try {
      await billingService.adminCreatePlan({
        name: form.name.trim(),
        amount,
        vertical: form.vertical || null,
        minTermMonths: term,
        graceDays: Math.floor(Number(form.graceDays)),
        cooldownDays: Math.floor(Number(form.cooldownDays)),
      });
      toast.success('Plan created.');
      onCreated();
      onClose();
    } catch (err) {
      toast.error(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
          'Could not create the plan.'
      );
      setCreating(false);
    }
  };

  const input = (
    key: keyof typeof EMPTY,
    label: string,
    type = 'number',
    placeholder = '',
    hint = ''
  ) => (
    <label className="type-res-body block font-semibold text-res-ink">
      {label}
      <input
        type={type}
        min={type === 'number' ? 0 : undefined}
        placeholder={placeholder}
        value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        className={field}
      />
      {hint && <span className="type-res-small mt-1 block font-medium text-slate-600">{hint}</span>}
    </label>
  );

  return (
    <Dialog open onOpenChange={(open) => !open && !creating && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New monthly plan</DialogTitle>
        </DialogHeader>
        <form onSubmit={(e) => void create(e)} className="space-y-3">
          {input('name', 'Plan name', 'text', 'Hotel monthly')}
          <div className="grid gap-3 sm:grid-cols-2">
            {input('amount', 'Price per month (₦)')}
            <label className="type-res-body block font-semibold text-res-ink">
              Who it is for
              <select
                value={form.vertical}
                onChange={(e) => setForm({ ...form, vertical: e.target.value })}
                className={field}
              >
                {VENUE_TYPES.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            {input('minTermMonths', 'Months paid upfront')}
            {input('graceDays', 'Days allowed to pay late')}
            {input(
              'cooldownDays',
              'Wait after leaving (days)',
              'number',
              '',
              'How long a venue waits to rejoin after its plan ends. 0 means no wait.'
            )}
          </div>
          {valid && (
            <p className="type-res-small rounded-res-sm bg-res-secondary p-3 text-res-ink">
              A venue pays {naira(amount * term)} for the first {term} month{term === 1 ? '' : 's'},
              then {naira(amount)} each month.
            </p>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className={quietButton}>
              Cancel
            </button>
            <button type="submit" disabled={!valid || creating} className={cn(primaryButton)}>
              {creating ? 'Creating…' : 'Create plan'}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default PlanDialog;
