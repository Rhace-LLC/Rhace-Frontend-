import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { Download } from 'lucide-react';
import { FIELD_CLASS, PILL_QUIET, SurfaceCard } from '@/components/dashboard/res-ui';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { money } from '@/features/orders/money';
import { frontDeskService, type DeskPaymentRow } from '@/services/frontdesk.service';
import { CARD_PAD, errorMessage, isoDay } from './shared';

const METHODS = [
  { value: '', label: 'All methods' },
  { value: 'cash', label: 'Cash' },
  { value: 'pos', label: 'POS' },
  { value: 'card', label: 'Card' },
  { value: 'bank_transfer', label: 'Transfer' },
];

/** Money taken at the front desk with its method and reference, for matching against the bank. */
export function DeskPaymentsView() {
  const [from, setFrom] = useState(isoDay(-7));
  const [to, setTo] = useState(isoDay());
  const [method, setMethod] = useState('');
  const [rows, setRows] = useState<DeskPaymentRow[] | null>(null);
  const [downloading, setDownloading] = useState(false);

  const load = useCallback(async () => {
    try {
      setRows(await frontDeskService.deskPayments({ from, to, method: method || undefined }));
    } catch (e) {
      setRows([]);
      toast.error(errorMessage(e, 'Could not load desk payments.'));
    }
  }, [from, to, method]);

  useEffect(() => {
    setRows(null);
    void load();
  }, [load]);

  const download = async () => {
    try {
      setDownloading(true);
      const blob = await frontDeskService.deskPaymentsCsv({ from, to, method: method || undefined });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `desk-payments-${from}-to-${to}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast.error(errorMessage(e, 'Could not download the file.'));
    } finally {
      setDownloading(false);
    }
  };

  const total = (rows ?? []).reduce((s, r) => s + r.amount, 0);

  return (
    <SurfaceCard className={CARD_PAD}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-md">
          <h2 className="type-res-h3 text-res-ink">Front desk payments</h2>
          <p className="type-res-small mt-0.5 font-normal text-res-ink-muted">
            Room and tab payments taken at the desk, with the reference to match against the bank or POS slip.
          </p>
        </div>
        <button type="button" disabled={downloading || !rows?.length} onClick={() => void download()} className={PILL_QUIET}>
          <Download className="size-4" strokeWidth={1.75} aria-hidden /> Download CSV
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Input aria-label="From" type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} className={`${FIELD_CLASS} h-10 w-auto`} />
        <Input aria-label="To" type="date" value={to} min={from} onChange={(e) => e.target.value && setTo(e.target.value)} className={`${FIELD_CLASS} h-10 w-auto`} />
        <select aria-label="Method" value={method} onChange={(e) => setMethod(e.target.value)} className={`${FIELD_CLASS} h-10 rounded-res-sm px-3`}>
          {METHODS.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </div>

      {!rows ? (
        <div className="mt-4 space-y-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-12 w-full rounded-res-md" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="type-res-small mt-6 text-center font-normal text-res-ink-muted">No desk payments in this range.</p>
      ) : (
        <>
          <p className="type-res-small mt-4 font-semibold text-res-ink">
            {rows.length} payment{rows.length === 1 ? '' : 's'} · {money(total)}
          </p>
          <ul className="mt-2 space-y-2">
            {rows.map((r, i) => (
              <li key={`${r.at}-${i}`} className="flex flex-wrap items-center justify-between gap-2 rounded-res-md bg-res-surface px-4 py-3">
                <div className="min-w-0">
                  <p className="type-res-body font-semibold text-res-ink">
                    {r.guest || 'Guest'}
                    <span className="font-normal text-res-ink-muted"> · {r.kind}{r.room ? ` · Room ${r.room}` : ''}</span>
                  </p>
                  <p className="type-res-caption text-res-ink-muted">
                    {new Date(r.at).toLocaleString()} · {r.method.replace('_', ' ')}
                    {r.reference ? ` · ref ${r.reference}` : ''}
                    {r.recordedBy ? ` · ${r.recordedBy}` : ''}
                  </p>
                </div>
                <p className="type-res-body font-semibold text-res-ink tabular-nums">{money(r.amount)}</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </SurfaceCard>
  );
}
