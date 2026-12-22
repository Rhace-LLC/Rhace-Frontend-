/* eslint-disable react-refresh/only-export-components -- shared desk helpers + small components; HMR full reload is fine here */
import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { todayKey } from '@/utils/dateTime';

// ─── Day arithmetic (calendar keys, no time zones involved) ──────────────────

export const shiftDateKey = (key: string, days: number): string => {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

export const dayLabel = (key: string): string => {
  const today = todayKey();
  if (key === today) return 'Today';
  if (key === shiftDateKey(today, -1)) return 'Yesterday';
  if (key === shiftDateKey(today, 1)) return 'Tomorrow';
  return new Date(`${key}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
};

/**
 * List state lives in the URL (`?date=&q=&sort=&view=`) so a refresh, the back
 * button and a shared link all land on the same screen.
 */
export function useDeskParams(defaults: { sort: string; view: string }) {
  const [params, setParams] = useSearchParams();
  const date = params.get('date') || todayKey();
  const q = params.get('q') ?? '';
  const sort = params.get('sort') || defaults.sort;
  const view = params.get('view') || defaults.view;

  const patch = useCallback(
    (next: Record<string, string | null>) => {
      setParams(
        (current) => {
          const copy = new URLSearchParams(current);
          for (const [key, value] of Object.entries(next)) {
            if (value === null || value === '') copy.delete(key);
            else copy.set(key, value);
          }
          return copy;
        },
        { replace: true }
      );
    },
    [setParams]
  );

  return useMemo(() => ({ date, q, sort, view, patch }), [date, q, sort, view, patch]);
}

// ─── Controls ────────────────────────────────────────────────────────────────

export function DayStrip({ date, onChange }: { date: string; onChange: (key: string) => void }) {
  const today = todayKey();
  const quick = [
    { key: shiftDateKey(today, -1), label: 'Yesterday' },
    { key: today, label: 'Today' },
    { key: shiftDateKey(today, 1), label: 'Tomorrow' },
  ];
  const isQuick = quick.some((q) => q.key === date);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        aria-label="Previous day"
        onClick={() => onChange(shiftDateKey(date, -1))}
        className="rounded-full bg-res-card p-2 shadow-res-low outline-none hover:bg-res-surface focus-visible:ring-2 focus-visible:ring-res-brand"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <div className="flex rounded-full bg-res-card p-1 shadow-res-low">
        {quick.map((q) => (
          <button
            key={q.key}
            type="button"
            onClick={() => onChange(q.key)}
            aria-pressed={date === q.key}
            className={`type-res-small cursor-pointer rounded-full px-4 py-1.5 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-res-brand ${
              date === q.key ? 'bg-res-brand text-res-ink-inverted' : 'text-res-ink-muted'
            }`}
          >
            {q.label}
          </button>
        ))}
      </div>
      <button
        type="button"
        aria-label="Next day"
        onClick={() => onChange(shiftDateKey(date, 1))}
        className="rounded-full bg-res-card p-2 shadow-res-low outline-none hover:bg-res-surface focus-visible:ring-2 focus-visible:ring-res-brand"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
      <input
        type="date"
        value={date}
        aria-label="Pick a date"
        onChange={(e) => e.target.value && onChange(e.target.value)}
        className={`type-res-small rounded-full bg-res-card px-3 py-1.5 font-semibold text-res-ink shadow-res-low outline-none focus-visible:ring-2 focus-visible:ring-res-brand ${
          isQuick ? '' : 'ring-2 ring-res-brand'
        }`}
      />
    </div>
  );
}

export function SearchBox({
  value,
  onChange,
  placeholder = 'Search guest, phone or room',
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="relative block min-w-[220px] flex-1 sm:max-w-sm">
      <span className="sr-only">Search</span>
      <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-res-ink-muted" />
      <input
        type="search"
        defaultValue={value}
        key={value === '' ? 'empty' : 'filled'}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="type-res-small w-full rounded-full bg-res-card py-2.5 pr-4 pl-10 font-normal text-res-ink shadow-res-low outline-none placeholder:text-res-ink-muted focus-visible:ring-2 focus-visible:ring-res-brand"
      />
    </label>
  );
}

export function Chips<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: Array<{ id: T; label: string; count?: number }>;
  onChange: (id: T) => void;
}) {
  return (
    <div role="tablist" className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option.id}
          role="tab"
          aria-selected={value === option.id}
          type="button"
          onClick={() => onChange(option.id)}
          className={`type-res-small flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-res-brand ${
            value === option.id
              ? 'bg-res-brand text-res-ink-inverted'
              : 'bg-res-card text-res-ink-muted shadow-res-low'
          }`}
        >
          {option.label}
          {option.count !== undefined && (
            <span
              className={`rounded-full px-1.5 text-[11px] ${
                value === option.id ? 'bg-white/20' : 'bg-res-surface'
              }`}
            >
              {option.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

export function SortSelect({
  value,
  options,
  onChange,
}: {
  value: string;
  options: Array<{ id: string; label: string }>;
  onChange: (id: string) => void;
}) {
  return (
    <label className="type-res-small flex items-center gap-2 font-semibold text-res-ink-muted">
      Sort
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="cursor-pointer rounded-full bg-res-card px-3 py-1.5 font-semibold text-res-ink shadow-res-low outline-none focus-visible:ring-2 focus-visible:ring-res-brand"
      >
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

// ─── Small display pieces ────────────────────────────────────────────────────

const PILL_TONE: Record<string, string> = {
  green: 'bg-emerald-50 text-emerald-700',
  amber: 'bg-amber-50 text-amber-700',
  red: 'bg-red-50 text-red-700',
  blue: 'bg-sky-50 text-sky-700',
  grey: 'bg-res-surface text-res-ink-muted',
};

export function Pill({ tone = 'grey', children }: { tone?: keyof typeof PILL_TONE; children: React.ReactNode }) {
  return (
    <span className={`type-res-caption rounded-full px-2.5 py-0.5 font-semibold ${PILL_TONE[tone]}`}>
      {children}
    </span>
  );
}

export const reservationTone = (status: string): keyof typeof PILL_TONE =>
  ({
    upcoming: 'blue',
    pending_payment: 'amber',
    active: 'green',
    completed: 'grey',
    cancelled: 'red',
    no_show: 'red',
  })[status] as keyof typeof PILL_TONE;

export const statusLabel = (status: string) => status.replace(/_/g, ' ');

export function EmptyBlock({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="rounded-res-md bg-res-card px-6 py-12 text-center shadow-res-low">
      <p className="type-res-h3 text-res-ink">{title}</p>
      {hint && <p className="type-res-small mt-1 font-normal text-res-ink-muted">{hint}</p>}
    </div>
  );
}

export const nightsBetween = (start?: string, end?: string): number => {
  if (!start || !end) return 0;
  return Math.max(1, Math.round((new Date(end).getTime() - new Date(start).getTime()) / 86_400_000));
};

export const primaryBtn =
  'type-res-small cursor-pointer rounded-full bg-res-brand px-4 py-2 font-semibold text-res-ink-inverted outline-none hover:bg-res-brand-hover focus-visible:ring-2 focus-visible:ring-res-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';
export const ghostBtn =
  'type-res-small cursor-pointer rounded-full bg-res-card px-4 py-2 font-semibold text-res-ink shadow-res-low outline-none hover:bg-res-surface focus-visible:ring-2 focus-visible:ring-res-brand disabled:cursor-not-allowed disabled:opacity-50';
export const inputCls =
  'type-res-body w-full rounded-res-sm border border-res-line bg-res-card px-3 py-2.5 font-normal text-res-ink outline-none placeholder:text-res-ink-muted focus-visible:ring-2 focus-visible:ring-res-brand';
