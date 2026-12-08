/** Building blocks for the settings page (reservation design tokens). */
import { useId, type ReactNode } from 'react';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

export const Panel = ({
  title,
  intro,
  action,
  children,
}: {
  title: string;
  intro?: string;
  action?: ReactNode;
  children: ReactNode;
}) => (
  <section className="rounded-res-lg bg-res-card p-5 shadow-res-high md:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <h2 className="type-res-h3 text-res-ink">{title}</h2>
        {intro && <p className="type-res-body mt-1 max-w-prose text-slate-600">{intro}</p>}
      </div>
      {action}
    </div>
    <div className="mt-5">{children}</div>
  </section>
);

/** A radio button drawn as a card, so the whole card is the target. */
export const Choice = ({
  name,
  checked,
  onChange,
  disabled,
  title,
  description,
  badge,
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  title: string;
  description: string;
  badge?: string;
}) => (
  <label
    className={cn(
      'flex items-start gap-3 rounded-res-md p-4 has-focus-visible:ring-2 has-focus-visible:ring-res-brand',
      checked ? 'bg-res-secondary ring-2 ring-res-brand' : 'bg-res-surface',
      disabled ? 'cursor-not-allowed' : 'cursor-pointer'
    )}
  >
    <input
      type="radio"
      name={name}
      checked={checked}
      onChange={onChange}
      disabled={disabled}
      className="mt-0.5 size-4 shrink-0 accent-res-brand"
    />
    <span className="min-w-0">
      <span className="type-res-body flex flex-wrap items-center gap-2 font-semibold text-res-ink">
        {title}
        {badge && (
          <span className="type-res-caption rounded-full bg-white px-2 py-0.5 font-semibold text-slate-600">
            {badge}
          </span>
        )}
      </span>
      <span className="type-res-small mt-1 block text-slate-600">{description}</span>
    </span>
  </label>
);

export const ToggleRow = ({
  title,
  description,
  checked,
  onChange,
  disabled,
  children,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  children?: ReactNode;
}) => {
  const id = useId();
  return (
    <div className="rounded-res-md bg-res-surface p-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <label htmlFor={id} className="type-res-body font-semibold text-res-ink">
            {title}
          </label>
          <p className="type-res-small mt-1 text-slate-600">{description}</p>
        </div>
        <Switch
          id={id}
          checked={checked}
          onCheckedChange={onChange}
          disabled={disabled}
          className="data-[state=checked]:bg-res-brand"
        />
      </div>
      {children}
    </div>
  );
};
