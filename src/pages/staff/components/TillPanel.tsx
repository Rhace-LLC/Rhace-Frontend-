import { useCallback, useEffect, useState } from 'react';
import { useRealtimeReload, ORDER_EVENTS } from '@/realtime';
import { toast } from 'react-toastify';
import { Banknote, Loader2 } from 'lucide-react';
import { cashApi, type CashSessionDto } from '@/services/cash.service';
import { formatPrice } from '@/utils/money';
import { formatTime } from '@/utils/dateTime';
import { FormField, fieldClass } from '@/components/ui/form-field';

const apiMessage = (error: unknown, fallback: string) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message ?? fallback;

/** A cashier's till: open with a float, drop cash to the safe, close with a count. */
export default function TillPanel() {
  const [till, setTill] = useState<CashSessionDto | null>(null);
  const [closed, setClosed] = useState<CashSessionDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [float, setFloat] = useState('');
  const [drop, setDrop] = useState('');
  const [counted, setCounted] = useState('');

  const load = useCallback(async () => {
    try {
      setTill(await cashApi.current());
    } catch {
      // The panel stays closed; the cashier can still work the queue.
    } finally {
      setLoading(false);
    }
  }, []);

  useRealtimeReload(['cash:session', ...ORDER_EVENTS], load);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (fn: () => Promise<void>, fallback: string) => {
    try {
      setBusy(true);
      await fn();
    } catch (error) {
      toast.error(apiMessage(error, fallback));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <div className="h-24 animate-pulse rounded-res-lg bg-res-surface" />;

  const dropped = till?.drops.reduce((s, d) => s + d.amount, 0) ?? 0;

  return (
    <section className="rounded-res-lg bg-res-card p-4 shadow-res-low md:p-5">
      <h2 className="type-res-h3 flex items-center gap-2 text-res-ink">
        <Banknote className="h-4 w-4 text-res-brand" /> My till
      </h2>

      {!till ? (
        <div className="mt-3 space-y-3">
          <p className="type-res-small font-normal text-res-ink-muted">
            Open your till before taking cash. Count what is in the drawer and enter it as your float.
          </p>
          <div className="max-w-xs">
            <FormField label="Opening float (₦)">
              <input
                id="till-float"
                type="number"
                min={0}
                inputMode="decimal"
                value={float}
                onChange={(e) => setFloat(e.target.value)}
                className={fieldClass}
              />
            </FormField>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              run(async () => {
                setClosed(null);
                setTill(await cashApi.open(Number(float || 0)));
                setFloat('');
                toast.success('Till opened');
              }, 'Could not open the till')
            }
            className="type-res-small cursor-pointer rounded-full bg-res-brand px-5 py-2.5 font-semibold text-res-ink-inverted disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Open till'}
          </button>
          {closed && (
            <p className="type-res-small rounded-res-md bg-res-surface px-4 py-3 text-res-ink">
              Last till closed at {formatTime(closed.closedAt ?? '')}: counted {formatPrice(closed.countedCash)}, expected{' '}
              {formatPrice(closed.expectedCash)} —{' '}
              {closed.variance === 0
                ? 'balanced.'
                : `${(closed.variance ?? 0) > 0 ? 'over' : 'short'} by ${formatPrice(Math.abs(closed.variance ?? 0))}.`}
            </p>
          )}
        </div>
      ) : (
        <div className="mt-3 space-y-4">
          <p className="type-res-small font-normal text-res-ink-muted">
            Open since {formatTime(till.openedAt)} · float {formatPrice(till.openingFloat)}
            {dropped > 0 ? ` · ${formatPrice(dropped)} dropped to the safe` : ''}
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <FormField label="Cash drop (₦)" hint="Cash you moved out of the drawer.">
                <input
                  id="till-drop"
                  type="number"
                  min={0}
                  inputMode="decimal"
                  value={drop}
                  onChange={(e) => setDrop(e.target.value)}
                  className={fieldClass}
                />
              </FormField>
              <button
                type="button"
                disabled={busy || !Number(drop)}
                onClick={() =>
                  run(async () => {
                    setTill(await cashApi.drop(Number(drop)));
                    setDrop('');
                    toast.success('Cash drop recorded');
                  }, 'Could not record the drop')
                }
                className="type-res-small cursor-pointer rounded-full bg-res-surface px-4 py-2 font-semibold text-res-ink hover:text-res-brand disabled:opacity-50"
              >
                Record drop
              </button>
            </div>
            <div className="space-y-2">
              <FormField label="Cash counted at close (₦)" hint="Count the drawer, then close.">
                <input
                  id="till-count"
                  type="number"
                  min={0}
                  inputMode="decimal"
                  value={counted}
                  onChange={(e) => setCounted(e.target.value)}
                  className={fieldClass}
                />
              </FormField>
              <button
                type="button"
                disabled={busy || counted === ''}
                onClick={() =>
                  run(async () => {
                    const result = await cashApi.close(Number(counted));
                    setClosed(result);
                    setTill(null);
                    setCounted('');
                    toast.success('Till closed');
                  }, 'Could not close the till')
                }
                className="type-res-small cursor-pointer rounded-full bg-res-brand px-4 py-2 font-semibold text-res-ink-inverted disabled:opacity-50"
              >
                Close till
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
