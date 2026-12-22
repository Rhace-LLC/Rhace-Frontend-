import { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { LockBadge } from './LockBadge';
import { isLocked, reservationsForUnit } from '../domain/reservations';
import { unitDisplayName } from '../domain/unitDisplay';
import type { InventoryBlueprint, PhysicalUnit, Reservation, Vertical } from '../domain/types';
import {
  formatFullDate,
  formatMonthYear,
  formatShortDay,
  formatWeekday,
  formatWeekdayNumber,
} from '@/utils/dateTime';

interface GrandTimelineProps {
  vertical: Vertical;
  blueprints: InventoryBlueprint[];
  units: PhysicalUnit[];
  reservations: Reservation[];
  highlightUnitId?: string | null;
  onReassign: (reservationId: string, targetUnitId: string) => void;
  /** Called when a booking bar is clicked. */
  onOpenReservation?: (reservationId: string) => void;
}

const DAY_MS = 1000 * 60 * 60 * 24;
const HOURS = Array.from({ length: 24 }, (_, i) => i);

/** Zoom level: one day by the hour, or several days at a glance. */
type TimelineView = 'day' | 'week' | 'fortnight' | 'month';

const VIEW_OPTIONS: Array<{ id: TimelineView; label: string }> = [
  { id: 'day', label: 'Day' },
  { id: 'week', label: 'Week' },
  { id: 'fortnight', label: '2 weeks' },
  { id: 'month', label: 'Month' },
];

interface TimelineColumn {
  key: string;
  date: Date;
  /** Hour columns (day view) vs whole-day columns. */
  hour?: number;
}

/** The [start, end) window and the columns that tile it for a given zoom. */
function buildRange(view: TimelineView, anchor: Date) {
  let start: Date;
  let end: Date;
  if (view === 'day') {
    start = startOfDay(anchor);
    end = new Date(start.getTime() + DAY_MS);
  } else if (view === 'month') {
    start = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
    end = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 1);
  } else {
    start = mondayOf(anchor);
    end = new Date(start);
    end.setDate(end.getDate() + (view === 'week' ? 7 : 14));
  }
  const columns: TimelineColumn[] = [];
  if (view === 'day') {
    for (const hour of HOURS) {
      columns.push({ key: String(hour), date: start, hour });
    }
  } else {
    for (
      let d = new Date(start);
      d < end;
      d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)
    ) {
      columns.push({ key: toISODate(d), date: d });
    }
  }
  return { start, end, columns };
}

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function fromISODate(iso: string): Date | null {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return null;
  const date = new Date(y, m - 1, d);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Monday of the week containing `date`. */
function mondayOf(date: Date): Date {
  const d = startOfDay(date);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

/** Mon–Sun strip for the week containing `date`. */
function weekDays(date: Date): Date[] {
  const monday = mondayOf(date);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(d.getDate() + i);
    return d;
  });
}

function overlapsWindow(reservation: Reservation, startMs: number, endMs: number) {
  return (
    new Date(reservation.start).getTime() < endMs && new Date(reservation.end).getTime() > startMs
  );
}

export function GrandTimeline({
  vertical,
  blueprints,
  units,
  reservations,
  highlightUnitId,
  onReassign,
  onOpenReservation,
}: GrandTimelineProps) {
  const [selectedISO, setSelectedISO] = useState(() => toISODate(new Date()));
  const [view, setView] = useState<TimelineView>('day');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ unitId: string; collision: boolean } | null>(null);

  const selected = fromISODate(selectedISO) ?? startOfDay(new Date());
  const days = useMemo(() => weekDays(selected), [selectedISO]);
  const range = buildRange(view, selected);
  const todayISO = toISODate(new Date());
  const isCurrent = new Date() >= range.start && new Date() < range.end;
  const unitNoun = { day: 'day', week: 'week', fortnight: '2 weeks', month: 'month' }[view];

  const shift = (delta: number) => {
    const d = new Date(selected);
    if (view === 'day') d.setDate(d.getDate() + delta);
    else if (view === 'week') d.setDate(d.getDate() + delta * 7);
    else if (view === 'fortnight') d.setDate(d.getDate() + delta * 14);
    else d.setMonth(d.getMonth() + delta, 1);
    setSelectedISO(toISODate(d));
  };

  const rangeLabel =
    view === 'day'
      ? formatFullDate(selected)
      : view === 'month'
        ? formatMonthYear(range.start)
        : `${formatShortDay(range.start)} – ${formatShortDay(new Date(range.end.getTime() - DAY_MS))}`;

  const jumpToToday = () => setSelectedISO(toISODate(new Date()));

  const dayStartMs = range.start.getTime();
  const dayEndMs = range.end.getTime();
  const spanMs = dayEndMs - dayStartMs;
  const colCount = range.columns.length;
  const gridStyle = { gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))` };
  const minWidth = view === 'day' ? 1100 : 176 + colCount * (view === 'month' ? 40 : 64);

  const groups = blueprints
    .map((blueprint) => ({
      blueprint,
      units: units.filter((u) => u.blueprintId === blueprint.id),
    }))
    .filter((group) => group.units.length > 0);

  const dragging = dragId ? (reservations.find((r) => r.id === dragId) ?? null) : null;

  const evaluate = (unit: PhysicalUnit): boolean => {
    if (!dragging) return false;
    if (unit.id === dragging.unitId) return false;
    if (unit.blueprintId !== dragging.blueprintId) return false;
    if (isLocked(unit.id)) return false;
    const conflict = reservationsForUnit(reservations, unit.id).some((r) => {
      if (r.id === dragging.id) return false;
      const rs = new Date(r.start).getTime();
      const re = new Date(r.end).getTime();
      return rs < new Date(dragging.end).getTime() && new Date(dragging.start).getTime() < re;
    });
    return !conflict;
  };

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-res-md border border-res-line bg-res-card shadow-res-low">
      <div className="flex flex-wrap items-center gap-2 border-b border-res-line px-4 py-3">
        <h2 className="type-res-h3 text-res-ink">Bookings calendar</h2>
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <div
            role="tablist"
            aria-label="Timeline zoom"
            className="flex gap-0.5 rounded-full bg-res-surface p-0.5"
          >
            {VIEW_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                role="tab"
                aria-selected={view === option.id}
                onClick={() => setView(option.id)}
                className={`type-res-small cursor-pointer rounded-full px-3 py-1.5 font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-res-brand ${
                  view === option.id
                    ? 'bg-res-brand text-res-ink-inverted shadow-res-low'
                    : 'text-res-ink-muted hover:text-res-ink'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => shift(-1)}
            aria-label={`Previous ${unitNoun}`}
            className="cursor-pointer rounded-full bg-res-surface p-2 text-res-ink transition-colors outline-none hover:text-res-brand focus-visible:ring-2 focus-visible:ring-res-brand"
          >
            <ChevronLeft size={15} />
          </button>
          <button
            type="button"
            onClick={() => shift(1)}
            aria-label={`Next ${unitNoun}`}
            className="cursor-pointer rounded-full bg-res-surface p-2 text-res-ink transition-colors outline-none hover:text-res-brand focus-visible:ring-2 focus-visible:ring-res-brand"
          >
            <ChevronRight size={15} />
          </button>
          {!isCurrent && (
            <button
              type="button"
              onClick={jumpToToday}
              className="type-res-small cursor-pointer rounded-full bg-res-surface px-3.5 py-2 font-semibold text-res-ink transition-colors outline-none hover:text-res-brand focus-visible:ring-2 focus-visible:ring-res-brand"
            >
              Today
            </button>
          )}
          <label
            className="type-res-small flex cursor-pointer items-center gap-1.5 rounded-full bg-res-surface px-3.5 py-2 font-semibold text-res-ink-muted transition-colors outline-none hover:text-res-ink focus-visible:ring-2 focus-visible:ring-res-brand"
            onClick={(e) => {
              // Open the native calendar straight away (sr-only input stays tabbable).
              const input = e.currentTarget.querySelector('input');
              try {
                (input as HTMLInputElement | null)?.showPicker?.();
              } catch {
                (input as HTMLInputElement | null)?.focus();
              }
            }}
          >
            <CalendarDays size={14} />
            Pick a date
            <input
              type="date"
              value={selectedISO}
              onChange={(e) => {
                if (e.target.value) setSelectedISO(e.target.value);
              }}
              className="sr-only"
              aria-label="Pick a date"
            />
          </label>
        </div>
        {view === 'day' && (
          <div className="hide-scrollbar -mx-1 flex w-full gap-1 overflow-x-auto px-1 py-0.5">
            {days.map((day) => {
              const iso = toISODate(day);
              const isActive = iso === selectedISO;
              const isToday = iso === toISODate(new Date());
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => setSelectedISO(iso)}
                  aria-pressed={isActive}
                  className={`type-res-small flex-1 cursor-pointer rounded-full px-2 py-1.5 whitespace-nowrap transition-all outline-none focus-visible:ring-2 focus-visible:ring-res-brand ${
                    isActive
                      ? 'bg-res-brand font-semibold text-res-ink-inverted shadow-res-low'
                      : 'font-medium text-res-ink-muted hover:bg-res-surface hover:text-res-ink'
                  } ${!isActive && isToday ? 'ring-1 ring-res-brand' : ''}`}
                >
                  {formatWeekdayNumber(day)}
                </button>
              );
            })}
          </div>
        )}
        <p className="type-res-small w-full font-normal text-res-ink-muted">{rangeLabel}</p>
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        <div style={{ minWidth }}>
          <div className="sticky top-0 z-10 flex border-b border-gray-200 bg-white">
            <div className="w-44 shrink-0 border-r border-gray-200 px-3 py-1 text-[10px] font-medium uppercase tracking-wide text-gray-400">
              Unit
            </div>
            <div className="grid flex-1" style={gridStyle}>
              {range.columns.map((col) =>
                col.hour !== undefined ? (
                  <div
                    key={col.key}
                    className="border-r border-gray-100 px-1 py-1 text-center text-[9px] text-gray-400"
                  >
                    {col.hour}:00
                  </div>
                ) : (
                  <button
                    key={col.key}
                    type="button"
                    title="Open this day"
                    onClick={() => {
                      setSelectedISO(col.key);
                      setView('day');
                    }}
                    className={`cursor-pointer border-r border-gray-100 px-0.5 py-1 text-center text-[9px] leading-tight transition-colors hover:bg-gray-50 ${
                      col.key === todayISO
                        ? 'bg-teal-50 font-semibold text-teal-700'
                        : 'text-gray-400'
                    }`}
                  >
                    <span className="block">{formatWeekday(col.date).slice(0, 3)}</span>
                    <span className="block text-[10px] text-gray-600">{col.date.getDate()}</span>
                  </button>
                )
              )}
            </div>
          </div>

          {groups.map(({ blueprint, units: groupUnits }) => {
            const isCollapsed = collapsed[blueprint.id];
            return (
              <div key={blueprint.id}>
                <button
                  onClick={() =>
                    setCollapsed((prev) => ({ ...prev, [blueprint.id]: !prev[blueprint.id] }))
                  }
                  className="flex w-full items-center gap-2 border-b border-gray-100 bg-gray-50 px-3 py-1.5 text-left text-xs font-semibold text-gray-700"
                >
                  <span>{isCollapsed ? '▸' : '▾'}</span>
                  {blueprint.name}
                  <span className="text-gray-400">({groupUnits.length})</span>
                </button>

                {!isCollapsed &&
                  groupUnits.map((unit) => {
                    const unitReservations = reservationsForUnit(reservations, unit.id).filter(
                      (r) => overlapsWindow(r, dayStartMs, dayEndMs)
                    );
                    const isDropTarget = dropTarget?.unitId === unit.id;
                    return (
                      <div
                        key={unit.id}
                        onDragOver={(event) => {
                          if (!dragging) return;
                          event.preventDefault();
                          setDropTarget({ unitId: unit.id, collision: !evaluate(unit) });
                        }}
                        onDragLeave={() => setDropTarget(null)}
                        onDrop={(event) => {
                          event.preventDefault();
                          if (dragging && evaluate(unit)) onReassign(dragging.id, unit.id);
                          setDropTarget(null);
                          setDragId(null);
                        }}
                        className={`flex border-b border-gray-100 ${
                          isDropTarget
                            ? dropTarget?.collision
                              ? 'bg-red-50'
                              : 'bg-green-50'
                            : highlightUnitId === unit.id
                              ? 'bg-teal-50'
                              : ''
                        }`}
                      >
                        <div className="flex w-44 shrink-0 items-center gap-2 border-r border-gray-200 px-3 py-2 text-xs text-gray-700">
                          <span className="truncate">
                            {unitDisplayName(unit.label, vertical, unit.id)}
                          </span>
                          {isLocked(unit.id) && <LockBadge compact />}
                        </div>
                        <div className="relative grid flex-1" style={gridStyle}>
                          {range.columns.map((col) => (
                            <div
                              key={col.key}
                              className={`border-r border-gray-100 ${
                                col.hour === undefined && col.key === todayISO
                                  ? 'bg-teal-50/50'
                                  : ''
                              }`}
                            />
                          ))}
                          {unitReservations.map((reservation) => {
                            const s = new Date(reservation.start).getTime();
                            const e = new Date(reservation.end).getTime();
                            const startClamped = Math.max(s, dayStartMs);
                            const endClamped = Math.min(e, dayEndMs);
                            const left = ((startClamped - dayStartMs) / spanMs) * 100;
                            const width = Math.max(
                              view === 'day' ? 2 : 1.5,
                              ((endClamped - startClamped) / spanMs) * 100
                            );
                            return (
                              <div
                                key={reservation.id}
                                draggable
                                role="button"
                                tabIndex={0}
                                onClick={() => onOpenReservation?.(reservation.id)}
                                onKeyDown={(event) => {
                                  if (event.key === 'Enter' || event.key === ' ') {
                                    event.preventDefault();
                                    onOpenReservation?.(reservation.id);
                                  }
                                }}
                                onDragStart={(event) => {
                                  event.dataTransfer.setData('text/res', reservation.id);
                                  setDragId(reservation.id);
                                }}
                                onDragEnd={() => {
                                  setDragId(null);
                                  setDropTarget(null);
                                }}
                                className={`absolute top-1 h-6 cursor-pointer overflow-hidden rounded px-1 text-[9px] text-white ${
                                  reservation.status === 'active' ? 'bg-teal-600' : 'bg-sky-500'
                                }`}
                                style={{ left: `${left}%`, width: `${width}%` }}
                                title={`${reservation.guestName} · ${reservation.partySize} pax`}
                              >
                                {reservation.guestName}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
