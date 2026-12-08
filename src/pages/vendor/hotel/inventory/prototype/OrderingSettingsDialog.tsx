import { useState } from 'react';
import { toast } from 'react-toastify';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { stayService, type GuestOrderingSettings } from '@/services/stay.service';

const CHALLENGE_LABELS: Record<GuestOrderingSettings['challengeMode'], string> = {
  either: 'Last name or PIN',
  lastName: 'Last name only',
  pin: 'Guest PIN only',
};

const fieldClass =
  'type-res-body h-11 w-full rounded-res-sm bg-res-surface px-3 text-res-ink outline-none focus-visible:ring-2 focus-visible:ring-res-brand';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: GuestOrderingSettings;
  onSaved: (settings: GuestOrderingSettings) => void;
}

const OrderingSettingsDialog = ({ open, onOpenChange, settings, onSaved }: Props) => (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="max-h-[90vh] overflow-y-auto rounded-res-lg border-0 bg-res-card p-6">
      <DialogHeader>
        <DialogTitle className="type-res-h2 text-res-ink">Ordering settings</DialogTitle>
        <DialogDescription className="type-res-body font-normal text-slate-500">
          How guests verify themselves and order from their room.
        </DialogDescription>
      </DialogHeader>
      {/* Mounted only while open, so closing without saving discards edits. */}
      <SettingsForm
        initial={settings}
        onCancel={() => onOpenChange(false)}
        onSaved={(saved) => {
          onSaved(saved);
          onOpenChange(false);
        }}
      />
    </DialogContent>
  </Dialog>
);

const SettingsForm = ({
  initial,
  onCancel,
  onSaved,
}: {
  initial: GuestOrderingSettings;
  onCancel: () => void;
  onSaved: (settings: GuestOrderingSettings) => void;
}) => {
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  // Off by default: it overwrites limits set for individual guests.
  const [applyToActiveStays, setApplyToActiveStays] = useState(false);
  const update = (patch: Partial<GuestOrderingSettings>) => setDraft((d) => ({ ...d, ...patch }));

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const { staysUpdated = 0, ...saved } = await stayService.updateSettings({
        ...draft,
        applyToActiveStays,
      });
      onSaved(saved);
      toast.success(
        applyToActiveStays
          ? `Settings saved. Credit limit updated for ${staysUpdated} checked-in guest${staysUpdated === 1 ? '' : 's'}.`
          : 'Guest ordering settings saved'
      );
    } catch {
      toast.error('Failed to save guest ordering settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-4">
      <label className="flex items-center justify-between gap-3 rounded-res-md bg-res-surface p-4">
        <span>
          <span className="type-res-body block font-semibold text-res-ink">
            Enable guest ordering
          </span>
          <span className="type-res-small block font-normal text-slate-500">
            Guests can scan room QR codes to order and view their bill.
          </span>
        </span>
        <Switch checked={draft.enabled} onCheckedChange={(enabled) => update({ enabled })} />
      </label>

      <label className="block space-y-1.5">
        <span className="type-res-body font-semibold text-res-ink">Challenge method</span>
        <select
          value={draft.challengeMode}
          onChange={(e) =>
            update({ challengeMode: e.target.value as GuestOrderingSettings['challengeMode'] })
          }
          className={fieldClass}
        >
          {Object.entries(CHALLENGE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>

      <div className="space-y-2">
        <label className="block space-y-1.5">
          <span className="type-res-body font-semibold text-res-ink">Default credit limit (₦)</span>
          <input
            type="number"
            min={0}
            value={draft.defaultCreditLimit}
            onChange={(e) => update({ defaultCreditLimit: Number(e.target.value) })}
            className={fieldClass}
          />
          <span className="type-res-small block font-normal text-slate-500">
            Starting room-tab credit for new stays.
          </span>
        </label>
        <label className="flex items-start gap-3 rounded-res-md bg-res-surface p-3">
          <input
            type="checkbox"
            checked={applyToActiveStays}
            onChange={(e) => setApplyToActiveStays(e.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-res-brand"
          />
          <span>
            <span className="type-res-body block font-semibold text-res-ink">
              Also apply to guests currently checked in
            </span>
            <span className="type-res-small block font-normal text-slate-500">
              Replaces any limit set for an individual guest.
            </span>
          </span>
        </label>
      </div>

      <label className="block space-y-1.5">
        <span className="type-res-body font-semibold text-res-ink">
          KDS acceptance timeout (minutes)
        </span>
        <input
          type="number"
          min={1}
          value={draft.acceptanceTimeoutMins}
          onChange={(e) => update({ acceptanceTimeoutMins: Number(e.target.value) })}
          className={fieldClass}
        />
        <span className="type-res-small block font-normal text-slate-500">
          Minutes before a kitchen ticket is flagged late.
        </span>
      </label>

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="type-res-body rounded-full bg-res-surface px-5 py-2.5 font-semibold text-res-ink outline-none focus-visible:ring-2 focus-visible:ring-res-brand"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="type-res-body rounded-full bg-res-brand px-5 py-2.5 font-semibold text-res-ink-inverted outline-none hover:bg-res-brand-hover focus-visible:ring-2 focus-visible:ring-res-brand focus-visible:ring-offset-2 disabled:opacity-60"
        >
          {saving ? 'Saving…' : 'Save settings'}
        </button>
      </div>
    </form>
  );
};

export default OrderingSettingsDialog;
