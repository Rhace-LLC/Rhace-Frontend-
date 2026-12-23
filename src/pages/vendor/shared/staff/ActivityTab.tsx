import { Fragment, useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  AlertTriangle,
  CalendarDays,
  ChevronDown,
  ExternalLink,
  Loader2,
  RefreshCw,
  Search,
  User,
  Users,
} from 'lucide-react';
import {
  staffService,
  type ActivityCategory,
  type ActivitySummary,
  type StaffActivityDto,
  type StaffMember,
} from '@/services/staff.service';
import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  activityLink,
  managerActivityLink,
  describeExtraActivity,
  type ActivityStory,
} from './activityStories';
import {
  formatDateRange,
  formatDayLabel,
  formatTime,
  LAGOS,
  parseDate,
  toDateKey,
  todayKey,
} from '@/utils/dateTime';

import { formatPrice } from '@/utils/money';
/* ── Plain-word helpers (vocabulary standard: no codes, ids or raw keys) ── */

const isIdLike = (value: unknown) => typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value);

const prettyWords = (value: string) =>
  value
    .split('_')
    .map((w) =>
      w.toUpperCase() === 'VIP' || w === 'vip' ? 'VIP' : w ? w[0].toUpperCase() + w.slice(1) : w
    )
    .join(' ');

const prettyRole = (role?: unknown) =>
  typeof role === 'string' && role ? prettyWords(role) : undefined;

const STATE_WORDS: Record<string, string> = {
  occupied: 'Occupied',
  vacant_dirty: 'Dirty',
  cleaning_in_progress: 'Cleaning',
  inspected: 'Inspected',
  vacant_clean: 'Ready',
  out_of_order_ooo: 'Out of order',
};

const stateWord = (state?: unknown) =>
  typeof state === 'string' && state ? (STATE_WORDS[state] ?? prettyWords(state)) : undefined;

const fmtDay = (value?: unknown): string | undefined =>
  typeof value === 'string' && parseDate(value) ? formatDayLabel(value) : undefined;

const fmtMinutes = (value?: unknown): string | undefined => {
  if (typeof value !== 'number' || value < 0) return undefined;
  const total = Math.floor(value);
  const d = Math.floor(total / 1440);
  const h = Math.floor((total % 1440) / 60);
  const m = total % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
};

const naira = (value?: unknown): string | undefined =>
  typeof value === 'number' ? formatPrice(value) : undefined;

interface ActorShape {
  name?: string;
  role?: string;
}

const actorOf = (meta: Record<string, unknown>): ActorShape | undefined => {
  const raw = meta.actor;
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const { name, role } = raw as Record<string, unknown>;
    if (typeof name === 'string' && name)
      return { name, role: typeof role === 'string' ? role : undefined };
  }
  return undefined;
};

const coveringOf = (meta: Record<string, unknown>): string | undefined => {
  const raw = meta.responsible;
  if (!Array.isArray(raw)) return undefined;
  const names = raw
    .filter((r): r is Record<string, unknown> => !!r && typeof r === 'object')
    .map((r) => {
      const name = typeof r.name === 'string' ? r.name : undefined;
      const role = prettyRole(r.role);
      if (!name) return undefined;
      return role ? `${name} (${role})` : name;
    })
    .filter(Boolean) as string[];
  return names.length ? names.join(', ') : undefined;
};

const kindOf = (meta: Record<string, unknown>, entity?: string): 'Room' | 'Table' => {
  const type = typeof meta.type === 'string' ? meta.type : entity;
  return typeof type === 'string' && type.toLowerCase() === 'room' ? 'Room' : 'Table';
};

/** Prefix the kind unless the label already carries it ("Room A1", not "Room Room A1"). */
const namedKind = (kind: 'Room' | 'Table', label?: unknown): string | undefined => {
  if (typeof label !== 'string' || !label) return undefined;
  return label.toLowerCase().startsWith(kind.toLowerCase()) ? label : `${kind} ${label}`;
};

/* ── Per-action story: title + human detail lines ── */

export type { ActivityStory };

export function describeActivity(entry: StaffActivityDto): ActivityStory {
  const meta = (entry.metadata ?? {}) as Record<string, unknown>;
  const kind = kindOf(meta, entry.entity);
  const actor = actorOf(meta);
  const covering = coveringOf(meta);
  const day = fmtDay(meta.date ?? meta.day);

  switch (entry.action) {
    case 'room_status_change': {
      const to = stateWord(meta.toState);
      const from = stateWord(meta.fromState);
      const unit = namedKind(kind, meta.unitLabel);
      const lines = [
        from && to && from !== to ? `${from} → ${to}` : undefined,
        unit !== kind ? unit : undefined,
        actor
          ? `Done by ${actor.name}${actor.role ? ` (${prettyRole(actor.role)})` : ''}`
          : undefined,
        covering ? `Covering: ${covering}` : undefined,
        typeof meta.note === 'string' && meta.note ? `Note: ${meta.note}` : undefined,
      ].filter(Boolean) as string[];
      return { title: to ? `${kind} marked ${to.toLowerCase()}` : `${kind} updated`, lines };
    }

    case 'table_assigned':
    case 'assignment_claimed': {
      const claimed = entry.action === 'assignment_claimed';
      const lines = [
        namedKind(kind, meta.label),
        [prettyRole(meta.role), day].filter(Boolean).join(' · ') || undefined,
        !claimed && meta.actorRole === 'vendor'
          ? 'Assigned by management'
          : !claimed && meta.actorRole === 'admin'
            ? 'Assigned by an admin'
            : // Only managers can assign among staff.
              !claimed && meta.actorRole === 'staff'
              ? 'Assigned by a manager'
              : undefined,
      ].filter(Boolean) as string[];
      return { title: claimed ? `${kind} claimed` : `${kind} assigned`, lines };
    }

    case 'table_unassigned':
    case 'assignment_released': {
      const reason =
        meta.reason === 'manual'
          ? 'Released by hand'
          : meta.reason === 'deleted'
            ? 'Removed'
            : meta.reason === 'released_self'
              ? 'Released'
              : undefined;
      const lines = [
        [prettyRole(meta.role), day].filter(Boolean).join(' · ') || undefined,
        reason,
      ].filter(Boolean) as string[];
      return { title: `${kind} unassigned`, lines };
    }

    case 'assignment_reassigned': {
      return { title: `${kind} reassigned`, lines: day ? [day] : [] };
    }

    case 'clock_in':
      return { title: 'Clocked in', lines: [] };

    case 'clock_out': {
      const lines = [
        meta.autoClosed && meta.maxShiftHours
          ? `Clocked out automatically at the ${meta.maxShiftHours}-hour limit`
          : undefined,
        fmtMinutes(meta.minutesWorked) ? `Worked ${fmtMinutes(meta.minutesWorked)}` : undefined,
        typeof meta.shiftsClosed === 'number' && meta.shiftsClosed > 1
          ? `${meta.shiftsClosed} shifts closed`
          : undefined,
        meta.missedClockOutFor
          ? `Missed clock-out for ${fmtDay(meta.missedClockOutFor) ?? meta.missedClockOutFor}`
          : undefined,
      ].filter(Boolean) as string[];
      return { title: 'Clocked out', lines };
    }

    case 'check_in':
    case 'check_out': {
      const inOut = entry.action === 'check_in';
      const unit = namedKind(
        meta.kind === 'Room' || meta.kind === 'Table' ? meta.kind : kindOf(meta, entry.entity),
        meta.unitLabel
      );
      const guest =
        typeof meta.guestName === 'string' && meta.guestName
          ? `${meta.guestName}${typeof meta.partySize === 'number' ? ` (${meta.partySize} guests)` : ''}`
          : undefined;
      const lines = [
        [unit, guest].filter(Boolean).join(' · ') || undefined,
        actor
          ? `Done by ${actor.name}${actor.role ? ` (${prettyRole(actor.role)})` : ''}`
          : undefined,
        covering ? `Covering: ${covering}` : undefined,
      ].filter(Boolean) as string[];
      return { title: inOut ? 'Guest checked in' : 'Guest checked out', lines };
    }

    case 'order_created':
      return { title: 'Order placed', lines: orderLines(meta) };
    case 'order_served':
      return { title: 'Order served', lines: orderLines(meta) };
    case 'order_voided':
      return { title: 'Order voided', lines: orderLines(meta) };
    case 'order_status_changed':
      return { title: 'Order updated', lines: orderLines(meta) };
    case 'order_transferred':
      return { title: 'Order handed over', lines: orderLines(meta) };
    case 'item_86':
      return {
        title: 'Item hidden',
        lines: typeof meta.name === 'string' && meta.name ? [meta.name] : [],
      };
    case 'item_ready':
      return {
        title: 'Item ready',
        lines: typeof meta.name === 'string' && meta.name ? [meta.name] : [],
      };
    case 'payment_collected': {
      const lines = [
        [
          naira(meta.amount),
          typeof meta.method === 'string'
            ? prettyWords(meta.method.replace(/^offline_/, ''))
            : undefined,
        ]
          .filter(Boolean)
          .join(' · ') || undefined,
        typeof meta.guestName === 'string' && meta.guestName ? `From ${meta.guestName}` : undefined,
      ].filter(Boolean) as string[];
      return { title: 'Payment collected', lines };
    }
    case 'refund': {
      const lines = [
        [naira(meta.amount), typeof meta.reason === 'string' ? meta.reason : undefined]
          .filter(Boolean)
          .join(' · ') || undefined,
      ].filter(Boolean) as string[];
      return { title: 'Refund issued', lines };
    }

    default: {
      const extra = describeExtraActivity(entry);
      if (extra) return extra;
      // Unknown future actions: curated known keys only — never raw dumps.
      const lines = orderLines(meta);
      return { title: prettyWords(entry.action), lines };
    }
  }
}

/** Shared curated lines for order-ish payloads; skips ids, objects and nulls. */
function orderLines(meta: Record<string, unknown>): string[] {
  const amount =
    naira(meta.amount ?? meta.total ?? meta.price) ??
    (typeof meta.lineTotal === 'number' ? naira(meta.lineTotal) : undefined);
  const lines = [
    typeof meta.name === 'string' && meta.name ? meta.name : undefined,
    typeof meta.label === 'string' && meta.label ? meta.label : undefined,
    [amount, typeof meta.status === 'string' ? prettyWords(meta.status) : undefined]
      .filter(Boolean)
      .join(' · ') || undefined,
  ].filter(Boolean) as string[];
  return lines;
}

const activityName = (value: StaffActivityDto['staff'], fallback?: string) =>
  typeof value === 'object' && value ? value.name || 'Staff' : fallback || 'Staff';

const PAGE = 200;
const weekAgoKey = () => toDateKey(new Date(Date.now() - 6 * 24 * 60 * 60 * 1000), LAGOS);

const ROLE_OPTIONS = [
  'manager',
  'waiter',
  'chef',
  'bartender',
  'bar_staff',
  'vip_host',
  'front_desk',
  'housekeeping',
  'service_staff',
  'cashier',
  'staff',
];

/** `mine` shows only the signed-in staff member's own entries (no team filters). */
export function ActivityTab({ onRefresh, mine = false }: { onRefresh?: () => void; mine?: boolean }) {
  const location = useLocation();
  const vertical = /^\/dashboard\/(hotel|restaurant|club)\b/.exec(location.pathname)?.[1] ?? null;
  const inManagerApp = location.pathname.startsWith('/staff/manager');
  const [category, setCategory] = useState<ActivityCategory | 'all'>('all');
  const [attention, setAttention] = useState(false);
  const [role, setRole] = useState('all');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [summary, setSummary] = useState<ActivitySummary | null>(null);
  const [from, setFrom] = useState(weekAgoKey);
  const [to, setTo] = useState(todayKey);
  const [limit, setLimit] = useState(PAGE);
  const [total, setTotal] = useState(0);
  const [staffId, setStaffId] = useState('all');
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [activity, setActivity] = useState<StaffActivityDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFetching, setIsFetching] = useState(false);

  const load = useCallback(async () => {
    try {
      setIsFetching(true);
      const params = {
        from,
        to,
        staffId: staffId === 'all' ? undefined : staffId,
        category: category === 'all' ? undefined : category,
        severity: attention ? 'sensitive' : undefined,
        role: role === 'all' ? undefined : role,
        q: query || undefined,
        limit,
      };
      const res = await (mine ? staffService.getMyActivity(params) : staffService.getActivity(params));
      setActivity(res.docs || []);
      setTotal(res.total ?? 0);
      if (!mine) {
        // Counts ignore the category/attention chips so they stay a stable menu.
        const counts = await staffService.getActivitySummary({
          from,
          to,
          staffId: params.staffId,
          role: params.role,
          q: params.q,
        });
        setSummary(counts);
      }
    } catch (error) {
      console.error(error);
      toast.error('Failed to load activity');
    } finally {
      setIsFetching(false);
      setIsLoading(false);
    }
  }, [from, to, staffId, limit, category, attention, role, query, mine]);

  useEffect(() => {
    if (mine) return;
    staffService
      .getStaff({ limit: 200 })
      .then((res) => setStaff(res.docs || []))
      .catch(() => undefined);
  }, [mine]);

  // Search waits for a pause in typing.
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setLimit(PAGE);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    load();
  }, [load]);

  /** Keeps the range the right way round: moving one end drags the other. */
  const pickDate = (end: 'From' | 'To', value: string) => {
    if (!value) return;
    if (end === 'From') {
      setFrom(value);
      if (value > to) setTo(value);
    } else {
      setTo(value);
      if (value < from) setFrom(value);
    }
    setLimit(PAGE);
  };

  const handleRefresh = () => {
    load();
    onRefresh?.();
  };

  if (isLoading) {
    return (
      <div className="space-y-5">
        <div className="h-20 w-full animate-pulse rounded-res-lg bg-res-card shadow-res-low" />
        <div className="h-96 w-full animate-pulse rounded-res-lg bg-res-card shadow-res-low" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Filters */}
      <section className="rounded-res-lg bg-res-card p-4 shadow-res-low md:p-5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
          {(
            [
              ['From', from],
              ['To', to],
            ] as const
          ).map(([label, value]) => (
            <label
              key={label}
              className="flex items-center gap-2 rounded-full bg-res-surface px-4 py-2.5 sm:w-52"
            >
              <CalendarDays className="h-4 w-4 shrink-0 text-res-ink-muted" />
              <span className="type-res-small font-semibold text-res-ink-muted">{label}</span>
              <input
                type="date"
                value={value}
                onChange={(e) => pickDate(label, e.target.value)}
                className="type-res-body w-full bg-transparent font-normal text-res-ink outline-none"
              />
            </label>
          ))}
          {!mine && (
          <span className="relative inline-flex items-center sm:w-56">
            <User className="pointer-events-none absolute left-4 h-4 w-4 text-res-ink-muted" />
            <select
              value={staffId}
              onChange={(e) => setStaffId(e.target.value)}
              aria-label="Filter by team member"
              className="w-full cursor-pointer appearance-none rounded-full bg-res-surface py-2.5 pr-9 pl-10 type-res-small font-semibold text-res-ink outline-none focus-visible:ring-2 focus-visible:ring-res-brand"
            >
              <option value="all">Everyone</option>
              {staff.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-res-ink-muted" />
          </span>
          )}
          {!mine && (
            <span className="relative inline-flex items-center sm:w-48">
              <Users className="pointer-events-none absolute left-4 h-4 w-4 text-res-ink-muted" />
              <select
                value={role}
                onChange={(e) => {
                  setRole(e.target.value);
                  setLimit(PAGE);
                }}
                aria-label="Filter by role"
                className="w-full cursor-pointer appearance-none rounded-full bg-res-surface py-2.5 pr-9 pl-10 type-res-small font-semibold text-res-ink outline-none focus-visible:ring-2 focus-visible:ring-res-brand"
              >
                <option value="all">Every role</option>
                {ROLE_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {prettyWords(r)}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-res-ink-muted" />
            </span>
          )}
          <label className="flex items-center gap-2 rounded-full bg-res-surface px-4 py-2.5 sm:w-56">
            <Search className="h-4 w-4 shrink-0 text-res-ink-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search a room, table or person"
              aria-label="Search activity"
              className="type-res-small w-full bg-transparent font-normal text-res-ink outline-none placeholder:text-res-ink-muted"
            />
          </label>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isFetching}
            className="type-res-small flex cursor-pointer items-center gap-1.5 rounded-full bg-res-surface px-4 py-2.5 font-semibold text-res-ink transition-colors outline-none hover:text-res-brand focus-visible:ring-2 focus-visible:ring-res-brand disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isFetching ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Refresh
          </button>
        </div>
      </section>

      {/* What happened, by kind */}
      {!mine && summary && (
        <section className="rounded-res-lg bg-res-card p-4 shadow-res-low md:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCategory('all');
                setLimit(PAGE);
              }}
              aria-pressed={category === 'all'}
              className={`type-res-small cursor-pointer rounded-full px-3.5 py-2 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-res-brand ${
                category === 'all' ? 'bg-res-brand text-white' : 'bg-res-surface text-res-ink hover:text-res-brand'
              }`}
            >
              Everything · {summary.total}
            </button>
            {CATEGORY_ORDER.filter((c) => summary.byCategory[c] > 0 || category === c).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setCategory(category === c ? 'all' : c);
                  setLimit(PAGE);
                }}
                aria-pressed={category === c}
                className={`type-res-small cursor-pointer rounded-full px-3.5 py-2 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-res-brand ${
                  category === c ? 'bg-res-brand text-white' : 'bg-res-surface text-res-ink hover:text-res-brand'
                }`}
              >
                {CATEGORY_LABELS[c]} · {summary.byCategory[c]}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setAttention((v) => !v);
                setLimit(PAGE);
              }}
              aria-pressed={attention}
              className={`type-res-small ml-auto flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-res-brand ${
                attention ? 'bg-amber-500 text-white' : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Needs attention · {summary.sensitive}
            </button>
          </div>
        </section>
      )}

      {/* Feed */}
      <section className="rounded-res-lg bg-res-card p-4 shadow-res-low md:p-5">
        <h2 className="type-res-h3 text-res-ink">
          Activity · {from === to ? formatDayLabel(from) : formatDateRange(from, to)}
        </h2>
        <p className="type-res-small mt-0.5 font-normal text-res-ink-muted">
          What the team did, in plain words.
        </p>

        <div className="mt-4">
          {activity.length === 0 ? (
            <div className="rounded-res-md bg-res-surface px-6 py-12 text-center">
              <p className="type-res-h3 text-res-ink">Nothing recorded</p>
              <p className="type-res-small mx-auto mt-1 max-w-xs font-normal text-res-ink-muted">
                {category !== 'all' || attention || role !== 'all' || query || staffId !== 'all'
                  ? 'Nothing matches these filters. Clear a filter or widen the dates.'
                  : 'No team events in these dates. Pick other dates or another member.'}
              </p>
            </div>
          ) : (
            <ul className="relative space-y-2.5 pl-5 before:absolute before:top-2 before:bottom-2 before:left-[5px] before:w-0.5 before:rounded-full before:bg-res-line">
              {activity.map((entry, index) => {
                const story = describeActivity(entry);
                const link = mine
                  ? null
                  : inManagerApp
                    ? managerActivityLink(entry)
                    : activityLink(entry, vertical);
                const sensitive = entry.severity === 'sensitive';
                // Newest first: a day heading wherever the venue's day changes.
                const day = toDateKey(new Date(entry.at), LAGOS);
                const newDay =
                  index === 0 || day !== toDateKey(new Date(activity[index - 1].at), LAGOS);
                return (
                  <Fragment key={entry._id}>
                    {newDay && (
                      <li className="type-res-small pt-2 font-semibold text-res-ink">
                        {formatDayLabel(day)}
                      </li>
                    )}
                    <li className="relative">
                      <span
                        className={`absolute top-4 -left-5 h-2.5 w-2.5 rounded-full ring-4 ring-res-card ${
                          sensitive ? 'bg-amber-500' : 'bg-res-brand'
                        }`}
                      />
                      <div className="rounded-res-md border border-res-line bg-res-card p-3.5 shadow-res-low">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="type-res-body font-semibold text-res-ink">
                            {story.title}{' '}
                            <span className="font-normal text-res-ink-muted">
                              · {activityName(entry.staff, entry.staffName)}
                            </span>
                          </p>
                          <span className="type-res-small flex shrink-0 items-center gap-2 font-medium text-res-ink-muted tabular-nums">
                            {sensitive && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                                Needs attention
                              </span>
                            )}
                            {formatTime(entry.at)}
                          </span>
                        </div>
                        {story.lines.length > 0 && (
                          <ul className="type-res-small mt-1.5 space-y-0.5 font-normal text-res-ink-muted">
                            {story.lines.map((line, i) => (
                              <li key={i}>{line}</li>
                            ))}
                          </ul>
                        )}
                        {link && (
                          <Link
                            to={link}
                            className="type-res-small mt-2 inline-flex items-center gap-1 font-semibold text-res-brand hover:underline"
                          >
                            Open <ExternalLink className="h-3 w-3" />
                          </Link>
                        )}
                      </div>
                    </li>
                  </Fragment>
                );
              })}
            </ul>
          )}
          {total > activity.length && (
            <button
              type="button"
              onClick={() => setLimit((current) => current + PAGE)}
              disabled={isFetching}
              className="type-res-small mt-3 w-full cursor-pointer rounded-full bg-res-surface px-4 py-2.5 font-semibold text-res-ink hover:text-res-brand focus-visible:ring-2 focus-visible:ring-res-brand disabled:opacity-50"
            >
              Show older ({total - activity.length} more)
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
