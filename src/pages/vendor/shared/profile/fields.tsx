import type { ReactNode } from 'react';

/** A pill the vendor can switch on or off (days, cuisines…). */
export function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`type-res-body cursor-pointer rounded-full px-4 py-2 font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-res-brand ${
        active
          ? 'bg-res-brand text-res-ink-inverted'
          : 'bg-res-surface text-res-ink hover:bg-res-secondary'
      }`}
    >
      {children}
    </button>
  );
}

/** Heading + helper line that opens each step. */
export function StepIntro({ title, text }: { title: string; text: string }) {
  return (
    <div className="mb-6">
      <h2 className="type-res-h3 text-res-ink">{title}</h2>
      <p className="type-res-small mt-0.5 text-res-ink-muted">{text}</p>
    </div>
  );
}

/** Step footer: the save button. */
export function StepActions({
  saving,
  onSave,
  saveLabel,
  disabled,
}: {
  saving: boolean;
  onSave: () => void;
  saveLabel: string;
  disabled?: boolean;
}) {
  return (
    <div className="mt-8 flex justify-end">
      <button
        type="button"
        onClick={onSave}
        disabled={saving || disabled}
        className="type-res-body inline-flex cursor-pointer items-center gap-2 rounded-full bg-res-brand px-6 py-2.5 font-semibold text-res-ink-inverted shadow-res-low transition-all outline-none hover:bg-res-brand-hover hover:shadow-res-medium focus-visible:ring-2 focus-visible:ring-res-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {saving ? (
          <>
            <span className="size-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
            Saving…
          </>
        ) : (
          saveLabel
        )}
      </button>
    </div>
  );
}
