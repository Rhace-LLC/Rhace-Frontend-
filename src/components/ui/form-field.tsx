import { useId, type ReactElement, type ReactNode } from 'react';
import { cloneElement } from 'react';
import { cn } from '@/lib/utils';

/** Input / textarea look from the reservation design tokens: solid surface, no border. */
export const fieldClass =
  'w-full rounded-res-sm bg-res-surface px-4 py-3 type-res-body font-medium text-res-ink placeholder:font-normal placeholder:text-res-ink-muted outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-res-brand disabled:cursor-not-allowed disabled:opacity-60';

interface FormFieldProps {
  label: ReactNode;
  /** One short line under the label that explains what the value is used for. */
  hint?: ReactNode;
  /** Shown in place of the hint when set. */
  error?: ReactNode;
  required?: boolean;
  className?: string;
  /** A single input / textarea / select; it receives the generated id. */
  children: ReactElement<{ id?: string; 'aria-describedby'?: string }>;
}

/**
 * Label + control + hint. Every form input should sit in one of these so it
 * always has a visible, clickable label.
 */
export function FormField({ label, hint, error, required, className, children }: FormFieldProps) {
  const id = useId();
  const noteId = `${id}-note`;
  const note = error ?? hint;
  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={id} className="type-res-body block font-semibold text-res-ink">
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </label>
      {cloneElement(children, { id, 'aria-describedby': note ? noteId : undefined })}
      {note && (
        <p
          id={noteId}
          className={cn('type-res-small', error ? 'text-red-600' : 'text-res-ink-muted')}
        >
          {note}
        </p>
      )}
    </div>
  );
}
