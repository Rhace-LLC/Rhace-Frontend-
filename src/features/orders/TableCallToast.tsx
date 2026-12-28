import { useState } from 'react';
import { staffService } from '@/services/staff.service';

/** Toast body for a table call: the message plus a one-tap "I'm on it" that leaves an audit entry. */
export function TableCallToast({
  message,
  unitId,
  unitLabel,
  onDone,
  viewLabel,
  onView,
}: {
  message: string;
  unitId?: string;
  unitLabel?: string;
  onDone: () => void;
  /** Optional second action, e.g. "View bill". */
  viewLabel?: string;
  onView?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex items-center justify-between gap-3">
      <span>{message}</span>
      {viewLabel && onView && (
        <button
          type="button"
          onClick={() => {
            onView();
            onDone();
          }}
          className="shrink-0 rounded-full border border-res-brand px-3 py-1 text-xs font-semibold text-res-brand"
        >
          {viewLabel}
        </button>
      )}
      {unitId && (
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await staffService.reportFloorEvent({
                action: 'waiter_call_answered',
                entity: 'Table',
                entityId: unitId,
                label: unitLabel,
              });
            } catch {
              // The call is answered either way; a missed log must not block the floor.
            }
            onDone();
          }}
          className="shrink-0 rounded-full bg-res-brand px-3 py-1 text-xs font-semibold text-white"
        >
          I&apos;m on it
        </button>
      )}
    </div>
  );
}
