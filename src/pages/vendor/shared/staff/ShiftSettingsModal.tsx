import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { Loader2 } from 'lucide-react';
import { Modal } from '@/components/others/RhaceModal';
import { staffService } from '@/services/staff.service';

const DEFAULT_HOURS = '12';

/** The venue's auto clock-out limit. Mounted only while open. */
export function ShiftSettingsModal({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [hours, setHours] = useState(DEFAULT_HOURS);

  useEffect(() => {
    staffService
      .getShiftSettings()
      .then(({ maxShiftHours }) => {
        setEnabled(maxShiftHours != null);
        if (maxShiftHours != null) setHours(String(maxShiftHours));
        setLoading(false);
      })
      .catch(() => {
        toast.error('Could not load shift settings');
        onClose();
      });
    // Load once per opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = Number(hours);
  const valid = !enabled || (value >= 1 && value <= 24);

  const save = async () => {
    if (!valid) return;
    try {
      setSaving(true);
      const { closed } = await staffService.updateShiftSettings(enabled ? value : null);
      toast.success(
        closed
          ? `Saved. ${closed} overdue shift${closed === 1 ? ' was' : 's were'} clocked out.`
          : 'Shift settings saved'
      );
      onSaved();
      onClose();
    } catch (error) {
      toast.error(
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ??
          'Could not save shift settings'
      );
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Staff shift settings"
      subtitle="Stop forgotten clock-ins from running on."
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="type-res-small cursor-pointer rounded-full border border-res-line bg-res-card px-4 py-2.5 font-semibold text-res-ink hover:text-res-brand"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void save()}
            disabled={loading || saving || !valid}
            className="type-res-small flex cursor-pointer items-center gap-1.5 rounded-full bg-res-brand px-5 py-2.5 font-semibold text-res-ink-inverted shadow-res-low transition-colors hover:bg-res-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {saving ? 'Saving…' : 'Save'}
          </button>
        </>
      }
    >
      {loading ? (
        <p className="type-res-body font-normal text-res-ink-muted">Loading…</p>
      ) : (
        <div className="space-y-4">
          <label className="type-res-body flex cursor-pointer items-center gap-3 font-semibold text-res-ink">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="size-4 accent-res-brand"
            />
            Clock staff out automatically
          </label>
          {enabled && (
            <label className="type-res-body block font-semibold text-res-ink">
              Max hours per shift
              <input
                type="number"
                min={1}
                max={24}
                step={0.5}
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                aria-invalid={!valid}
                className="type-res-body mt-1 h-11 w-full rounded-res-sm bg-res-surface px-3 font-medium text-res-ink outline-none focus-visible:ring-2 focus-visible:ring-res-brand"
              />
              <span
                className={`type-res-small mt-1 block font-medium ${valid ? 'text-res-ink-muted' : 'text-red-700'}`}
              >
                Enter between 1 and 24 hours.
              </span>
            </label>
          )}
          <p className="type-res-small rounded-res-sm bg-res-secondary p-3 font-normal text-res-ink">
            {enabled
              ? 'A shift still open after this many hours is ended at the limit, and that person’s rooms or tables are freed. Shifts already past it are clocked out when you save.'
              : 'Off: a shift stays open until the person clocks out.'}
          </p>
        </div>
      )}
    </Modal>
  );
}
