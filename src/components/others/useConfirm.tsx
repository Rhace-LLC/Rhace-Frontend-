import { useCallback, useRef, useState, type ReactNode } from 'react';
import { ConfirmModal, type ConfirmType } from './ConfirmModal';

export interface ConfirmOptions {
  type?: ConfirmType;
  title: string;
  text?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
}

/**
 * Promise-style confirmation, a drop-in for `window.confirm`:
 *
 *   const { confirm, confirmDialog } = useConfirm();
 *   if (!(await confirm({ type: 'danger', title: 'Delete dish?' }))) return;
 *   ...
 *   return (<>…{confirmDialog}</>);
 */
export function useConfirm() {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  // Keep the last content so the exit animation doesn't flash an empty dialog.
  const lastOptions = useRef<ConfirmOptions | null>(null);
  if (options) lastOptions.current = options;
  const shown = options ?? lastOptions.current;
  const resolver = useRef<((value: boolean) => void) | null>(null);

  const settle = useCallback((value: boolean) => {
    resolver.current?.(value);
    resolver.current = null;
    setOptions(null);
  }, []);

  const confirm = useCallback(
    (next: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        resolver.current?.(false);
        resolver.current = resolve;
        setOptions(next);
      }),
    []
  );

  const confirmDialog = (
    <ConfirmModal
      isOpen={!!options}
      type={shown?.type}
      title={shown?.title ?? ''}
      text={shown?.text}
      confirmLabel={shown?.confirmLabel}
      cancelLabel={shown?.cancelLabel}
      onConfirm={() => settle(true)}
      onClose={() => settle(false)}
    />
  );

  return { confirm, confirmDialog };
}
