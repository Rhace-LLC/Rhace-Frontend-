import type { ReactNode } from 'react';
import { Minus, Plus, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import * as styles from './styles';

/**
 * Guest stay building blocks: solid tactile surfaces, 44px touch targets and
 * text no smaller than 12px (guests use this one-handed, on a phone).
 */

export const Screen = ({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) => (
  <section className="space-y-4" aria-label={title}>
    <div className="flex items-end justify-between gap-3">
      <div>
        <h2 className="type-res-h2 text-res-ink">{title}</h2>
        {subtitle && <p className="mt-0.5 text-sm text-slate-600">{subtitle}</p>}
      </div>
      {action}
    </div>
    {children}
  </section>
);

export const EmptyState = ({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
}) => (
  <div className={cn(styles.card, 'px-6 py-10 text-center')}>
    <span className="mx-auto mb-3 flex size-14 items-center justify-center rounded-full bg-res-secondary">
      <Icon className="size-6 text-res-brand" />
    </span>
    <p className="type-res-h3 text-res-ink">{title}</p>
    {children && <div className="mt-1 text-sm text-slate-600">{children}</div>}
  </div>
);

export const Skeletons = ({ label }: { label: string }) => (
  <div role="status" aria-label={label} className="space-y-3">
    {[0, 1, 2].map((i) => (
      <div key={i} className="h-24 animate-pulse rounded-res-md bg-white" />
    ))}
  </div>
);

export const Chips = <T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}) => (
  <div
    role="group"
    aria-label={label}
    className="hide-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-0.5"
  >
    {options.map((option) => (
      <button
        key={option.value}
        type="button"
        aria-pressed={value === option.value}
        onClick={() => onChange(option.value)}
        className={cn(
          'h-11 shrink-0 rounded-full px-5 text-sm font-semibold transition-colors',
          styles.focusRing,
          value === option.value
            ? 'bg-res-brand text-white'
            : 'bg-white text-slate-700 shadow-res-high'
        )}
      >
        {option.label}
      </button>
    ))}
  </div>
);

/** "Add" until the item is in the cart, then − quantity +. */
export const AddControl = ({
  name,
  quantity,
  max,
  onAdd,
  onRemove,
}: {
  name: string;
  quantity: number;
  /** Per-order limit; 0 or undefined means none. */
  max?: number;
  onAdd: () => void;
  onRemove: () => void;
}) => {
  const atMax = Boolean(max) && quantity >= (max as number);
  if (quantity === 0) {
    return (
      <button
        type="button"
        onClick={onAdd}
        aria-label={`Add ${name}`}
        className={cn(styles.primaryButton, 'px-5')}
      >
        <Plus className="size-4" /> Add
      </button>
    );
  }
  return (
    <div className="flex items-center rounded-full bg-res-secondary">
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove one ${name}`}
        className={cn('flex size-11 items-center justify-center rounded-full', styles.focusRing)}
      >
        <Minus className="size-4 text-res-brand" />
      </button>
      <span aria-live="polite" className="min-w-5 text-center text-sm font-bold text-res-brand">
        {quantity}
      </span>
      <button
        type="button"
        onClick={onAdd}
        disabled={atMax}
        aria-label={`Add one more ${name}`}
        className={cn(
          'flex size-11 items-center justify-center rounded-full disabled:opacity-40',
          styles.focusRing
        )}
      >
        <Plus className="size-4 text-res-brand" />
      </button>
    </div>
  );
};

/** Full-height centred page for the screens outside the hub. */
export const CentredPage = ({ children }: { children: ReactNode }) => (
  <main className="min-h-dvh bg-res-surface">
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-4 py-8">
      {children}
    </div>
  </main>
);
