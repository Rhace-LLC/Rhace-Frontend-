import { ActivityTab } from '@/pages/vendor/shared/staff/ActivityTab';

/** A staff member's own trail: everything the system has attributed to them. */
export default function MyActivityPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="type-res-h2 text-res-ink">My activity</h1>
        <p className="type-res-small mt-0.5 font-normal text-res-ink-muted">
          What the system has recorded under your name.
        </p>
      </div>
      <ActivityTab mine />
    </div>
  );
}
