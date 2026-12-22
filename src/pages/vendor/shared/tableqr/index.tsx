import { useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import QRCode from 'react-qr-code';
import { toast } from 'react-toastify';
import { Download, Printer, RefreshCcw, Search, Users } from 'lucide-react';
import DashboardPageHeader from '@/components/dashboard/DashboardPageHeader';
import { downloadRoomQr } from '@/features/stay/qrDownload';
import {
  apiMessage,
  tableQrService,
  type TableOrderRules,
  type TableQr,
} from '@/services/tableOrdering.service';

const card = 'rounded-res-lg border border-res-line bg-res-card shadow-res-low';
const field =
  'type-res-body h-10 w-24 rounded-res-sm border border-res-line bg-res-surface px-3 font-normal text-res-ink outline-none focus:border-res-brand';

const PRINT_CSS = `@media print {
  body * { visibility: hidden !important; }
  #table-qr-print, #table-qr-print * { visibility: visible !important; }
  #table-qr-print { position: absolute; left: 0; top: 0; width: 100%; }
  .qr-no-print { display: none !important; }
  .qr-sheet { break-inside: avoid; }
}`;

function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  hint: string;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4">
      <span>
        <span className="type-res-body block font-semibold text-res-ink">{label}</span>
        <span className="type-res-small block font-normal text-res-ink-muted">{hint}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1 size-5 shrink-0 cursor-pointer accent-[var(--color-res-brand,#0a6c6d)]"
      />
    </label>
  );
}

function Settings() {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ['table-qr-settings'], queryFn: () => tableQrService.settings() });
  const save = useMutation({
    mutationFn: (patch: Partial<TableOrderRules>) => tableQrService.updateSettings(patch),
    onSuccess: (next) => {
      queryClient.setQueryData(['table-qr-settings'], next);
      toast.success('Saved');
    },
    onError: (error) => toast.error(apiMessage(error) ?? 'Could not save'),
  });
  if (!data) return <div className="h-32 animate-pulse rounded-res-lg bg-res-card" />;

  return (
    <section className={`${card} space-y-4 p-5`}>
      <Toggle
        checked={data.enabled}
        onChange={(enabled) => save.mutate({ enabled })}
        label="Let guests order from the table"
        hint="Guests scan the code, pick a nickname and order. No account needed."
      />
      <div className={data.enabled ? 'space-y-4 border-t border-res-line pt-4' : 'pointer-events-none space-y-4 border-t border-res-line pt-4 opacity-50'}>
        <Toggle
          checked={data.requireAcceptance}
          onChange={(requireAcceptance) => save.mutate({ requireAcceptance })}
          label="A waiter confirms each order"
          hint="Orders reach the kitchen only after your waiter confirms them at the table."
        />
        <div className="flex flex-wrap gap-6">
          <label className="space-y-1">
            <span className="type-res-small block font-semibold text-res-ink">Session length (hours)</span>
            <input
              type="number"
              min={1}
              max={24}
              defaultValue={data.sessionHours}
              onBlur={(event) => {
                const value = Number(event.target.value);
                if (value !== data.sessionHours && value >= 1 && value <= 24) save.mutate({ sessionHours: value });
              }}
              className={field}
            />
          </label>
          <label className="space-y-1">
            <span className="type-res-small block font-semibold text-res-ink">Orders per guest, per hour</span>
            <input
              type="number"
              min={1}
              max={100}
              defaultValue={data.maxOrdersPerHour}
              onBlur={(event) => {
                const value = Number(event.target.value);
                if (value !== data.maxOrdersPerHour && value >= 1 && value <= 100) save.mutate({ maxOrdersPerHour: value });
              }}
              className={field}
            />
          </label>
        </div>
      </div>
    </section>
  );
}

function QrCard({
  qr,
  selected,
  onToggle,
  onRotate,
  onEnd,
}: {
  qr: TableQr;
  selected: boolean;
  onToggle: () => void;
  onRotate: () => void;
  onEnd: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const download = async () => {
    const svg = ref.current?.querySelector('svg');
    if (!svg) return;
    try {
      await downloadRoomQr(svg, qr.label, 'TABLE');
    } catch {
      toast.error(`Could not download the code for ${qr.label}`);
    }
  };

  return (
    <article
      className={`qr-sheet overflow-hidden rounded-res-lg bg-res-card shadow-res-low ring-2 ${selected ? 'ring-res-brand' : 'ring-res-line'}`}
    >
      <div className="flex items-center justify-between bg-res-brand px-4 py-3 text-res-ink-inverted">
        <div className="min-w-0">
          <p className="type-res-small font-semibold tracking-widest uppercase opacity-80">Table</p>
          <h3 className="type-res-h3 truncate">{qr.label}</h3>
        </div>
        <input
          type="checkbox"
          checked={selected}
          onChange={onToggle}
          aria-label={`Select ${qr.label}`}
          className="qr-no-print size-5 cursor-pointer accent-white"
        />
      </div>
      <div className="flex flex-col items-center gap-2 px-4 py-4">
        <div ref={ref} className="rounded-res-md bg-white p-3">
          <QRCode value={`${window.location.origin}${qr.path}`} size={140} fgColor="#0f172a" />
        </div>
        <p className="type-res-body font-semibold text-res-ink">Scan to order</p>
        <div className="qr-no-print flex w-full flex-wrap items-center justify-center gap-2 pt-1">
          <button type="button" onClick={() => void download()} className="type-res-small inline-flex cursor-pointer items-center gap-1 rounded-full border border-res-line px-3 py-1.5 font-semibold text-res-ink hover:bg-res-surface">
            <Download className="size-3.5" aria-hidden /> PNG
          </button>
          <button type="button" onClick={onRotate} className="type-res-small inline-flex cursor-pointer items-center gap-1 rounded-full border border-res-line px-3 py-1.5 font-semibold text-res-ink hover:bg-res-surface">
            <RefreshCcw className="size-3.5" aria-hidden /> Replace
          </button>
          {qr.activeSessions > 0 && (
            <button type="button" onClick={onEnd} className="type-res-small inline-flex cursor-pointer items-center gap-1 rounded-full bg-amber-50 px-3 py-1.5 font-semibold text-amber-800 hover:bg-amber-100">
              <Users className="size-3.5" aria-hidden /> {qr.activeSessions} seated · End
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

/** QR codes for every table, plus the switches for letting guests order from them. */
export default function TableQrPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['table-qr-codes'],
    queryFn: () => tableQrService.codes(),
    refetchInterval: 30_000,
  });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [term, setTerm] = useState('');

  const shown = useMemo(
    () => (data ?? []).filter((qr) => qr.label.toLowerCase().includes(term.trim().toLowerCase())),
    [data, term]
  );
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['table-qr-codes'] });

  const rotate = useMutation({
    mutationFn: (ids: string[]) => tableQrService.rotate(ids),
    onSuccess: (result) => {
      toast.success(`${result.rotated} code${result.rotated === 1 ? '' : 's'} replaced. Print the new ones.`);
      setSelected(new Set());
      void refresh();
    },
    onError: (error) => toast.error(apiMessage(error) ?? 'Could not replace the codes'),
  });
  const endSessions = useMutation({
    mutationFn: (unitId: string) => tableQrService.endSessions({ unitId }),
    onSuccess: () => {
      toast.success('Table cleared');
      void refresh();
    },
    onError: (error) => toast.error(apiMessage(error) ?? 'Could not clear the table'),
  });

  const confirmRotate = (ids: string[]) => {
    if (
      ids.length &&
      window.confirm(
        `Replace ${ids.length} code${ids.length === 1 ? '' : 's'}? The printed ones stop working and anyone seated is signed out.`
      )
    ) {
      rotate.mutate(ids);
    }
  };

  const allShownSelected = shown.length > 0 && shown.every((qr) => selected.has(qr.unitId));
  const toggleAll = () => setSelected(allShownSelected ? new Set() : new Set(shown.map((qr) => qr.unitId)));
  const toggleOne = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const printList = selected.size ? shown.filter((qr) => selected.has(qr.unitId)) : shown;

  return (
    <div className="space-y-5 p-4 md:p-6">
      <style>{PRINT_CSS}</style>
      <div className="qr-no-print space-y-5">
        <DashboardPageHeader
          title="Table QR codes"
          subtitle={'Guests scan the code on their table, pick a nickname and order from their phone.'}
        />
        <Settings />

        <div className="flex flex-wrap items-center gap-2">
          <span className="relative inline-flex items-center sm:w-64">
            <Search className="pointer-events-none absolute left-3 size-4 text-res-ink-muted" aria-hidden />
            <input
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="Find a table"
              aria-label="Find a table"
              className="type-res-body h-10 w-full rounded-full border border-res-line bg-res-card pr-3 pl-9 font-normal text-res-ink outline-none focus:border-res-brand"
            />
          </span>
          <button type="button" onClick={toggleAll} className="type-res-small cursor-pointer rounded-full border border-res-line bg-res-card px-4 py-2 font-semibold text-res-ink hover:bg-res-surface">
            {allShownSelected ? 'Clear selection' : 'Select all'}
          </button>
          <span className="type-res-small font-normal text-res-ink-muted">{selected.size} selected</span>
          <span className="ml-auto flex gap-2">
            <button
              type="button"
              disabled={selected.size === 0 || rotate.isPending}
              onClick={() => confirmRotate([...selected])}
              className="type-res-small inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-res-line bg-res-card px-4 py-2 font-semibold text-res-ink hover:bg-res-surface disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCcw className="size-4" aria-hidden /> Replace selected
            </button>
            <button
              type="button"
              disabled={printList.length === 0}
              onClick={() => window.print()}
              className="type-res-small inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-res-brand px-4 py-2 font-semibold text-res-ink-inverted disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Printer className="size-4" aria-hidden /> Print {selected.size ? 'selected' : 'all'}
            </button>
          </span>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-72 animate-pulse rounded-res-lg bg-res-card" />
          ))}
        </div>
      ) : isError ? (
        <p className="type-res-body text-res-danger">Could not load your tables.</p>
      ) : (data ?? []).length === 0 ? (
        <div className="rounded-res-lg border border-dashed border-res-line bg-res-card py-14 text-center">
          <p className="type-res-body font-semibold text-res-ink">No tables yet</p>
          <p className="type-res-small font-normal text-res-ink-muted">Add tables to your floor plan, then print their codes here.</p>
        </div>
      ) : (
        <div id="table-qr-print" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 print:grid-cols-3">
          {shown.map((qr) => (
            <div key={qr.unitId} className={selected.size && !selected.has(qr.unitId) ? 'print:hidden' : undefined}>
              <QrCard
                qr={qr}
                selected={selected.has(qr.unitId)}
                onToggle={() => toggleOne(qr.unitId)}
                onRotate={() => confirmRotate([qr.unitId])}
                onEnd={() => endSessions.mutate(qr.unitId)}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
