import { useEffect, useRef, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, Info, OctagonAlert, type LucideIcon } from 'lucide-react';

export type ConfirmType = 'danger' | 'warning' | 'info';

export interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Runs when the person confirms. May be async; the buttons lock while it runs. */
  onConfirm: () => void | Promise<unknown>;
  /** danger = destructive/irreversible, warning = sensitive, info = plain "are you sure". */
  type?: ConfirmType;
  title: string;
  /** The explanation under the title. */
  text?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Externally controlled busy state (otherwise inferred from an async onConfirm). */
  loading?: boolean;
  /** Extra content between the text and the buttons (e.g. a summary or a field). */
  children?: ReactNode;
  /** Disable the confirm button without closing (e.g. a required field is empty). */
  confirmDisabled?: boolean;
}

const STYLES: Record<
  ConfirmType,
  { icon: LucideIcon; badge: string; button: string; defaultLabel: string }
> = {
  danger: {
    icon: OctagonAlert,
    badge: 'bg-red-100 text-red-700',
    button: 'bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-500',
    defaultLabel: 'Delete',
  },
  warning: {
    icon: AlertTriangle,
    badge: 'bg-amber-100 text-amber-700',
    button: 'bg-amber-600 text-white hover:bg-amber-700 focus-visible:ring-amber-500',
    defaultLabel: 'Continue',
  },
  info: {
    icon: Info,
    badge: 'bg-res-secondary text-res-brand',
    button:
      'bg-res-brand text-res-ink-inverted hover:bg-res-brand-hover focus-visible:ring-res-brand',
    defaultLabel: 'Confirm',
  },
};

/** Reusable "are you sure?" dialog. See `useConfirm` for the promise-style wrapper. */
export function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  type = 'warning',
  title,
  text,
  confirmLabel,
  cancelLabel = 'Cancel',
  loading = false,
  children,
  confirmDisabled = false,
}: ConfirmModalProps) {
  const style = STYLES[type];
  const Icon = style.icon;
  const cancelRef = useRef<HTMLButtonElement>(null);
  const busyRef = useRef(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busyRef.current) onClose();
    };
    window.addEventListener('keydown', onKey);
    // Focus the safe option first so Enter never confirms by accident.
    cancelRef.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const handleConfirm = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    try {
      await onConfirm();
    } finally {
      busyRef.current = false;
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => !loading && onClose()}
            className="fixed inset-0 bg-res-scrim"
            aria-hidden="true"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            role="alertdialog"
            aria-modal="true"
            aria-label={title}
            className="relative z-10 w-full max-w-md overflow-hidden rounded-res-lg bg-res-card p-6 shadow-res-high"
          >
            <div className="flex items-start gap-4">
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${style.badge}`}
              >
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1 space-y-1.5">
                <h3 className="type-res-h3 text-res-ink">{title}</h3>
                {text && (
                  <div className="type-res-small font-normal text-res-ink-muted">{text}</div>
                )}
              </div>
            </div>
            {children && <div className="mt-4">{children}</div>}
            <div className="mt-6 flex justify-end gap-2">
              <button
                ref={cancelRef}
                type="button"
                disabled={loading}
                onClick={onClose}
                className="type-res-small cursor-pointer rounded-full border border-res-line bg-res-card px-4 py-2.5 font-semibold text-res-ink outline-none transition-colors hover:text-res-brand focus-visible:ring-2 focus-visible:ring-res-brand disabled:opacity-50"
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                disabled={loading || confirmDisabled}
                onClick={() => void handleConfirm()}
                className={`type-res-small cursor-pointer rounded-full px-5 py-2.5 font-semibold shadow-res-low outline-none transition-colors focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50 ${style.button}`}
              >
                {loading ? 'Working…' : (confirmLabel ?? style.defaultLabel)}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export default ConfirmModal;
