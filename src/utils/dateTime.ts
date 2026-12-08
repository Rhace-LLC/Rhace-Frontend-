/**
 * The one place dates and times become text.
 *
 * Pick the formatter by what the reader needs, not by what the data is:
 * - receipts and detail views: `formatTimestamp`      "1 December 2026, 1:34pm"
 * - tables and logs:           `formatDateTime`       "1 Dec 2026, 1:34pm"
 * - live boards and feeds:     `formatWhen`           "Today, 1:33pm"
 *   with an age beside it:     `formatRelative`       "4 minutes ago"
 * - stays and bookings:        `formatDateRange` / `formatDateTimeRange`
 *
 * Strings are assembled here rather than by the browser locale, so every device
 * shows the same thing. Times use the viewer's zone unless `timeZone` is given.
 */

export type DateInput = Date | string | number | null | undefined;

export interface FormatOptions {
  /** IANA zone, e.g. `LAGOS` for money records. Defaults to the viewer's zone. */
  timeZone?: string;
  /** Returned when the value is missing or unparsable. */
  fallback?: string;
  /** Reference point for "today" and "ago"; defaults to now. */
  now?: Date;
}

/** Billing and settlement dates are Lagos dates wherever they are read from. */
export const LAGOS = 'Africa/Lagos';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

interface Parts {
  year: number;
  /** 0–11 */
  month: number;
  day: number;
  hour: number;
  minute: number;
}

/** `2026-12-01` or `2026-12`: a calendar date, which no time zone should shift. */
const CALENDAR_DATE = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/;

export function parseDate(value: DateInput): Date | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'string') {
    const match = CALENDAR_DATE.exec(value);
    if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3] ?? 1), 12);
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

const zoneFormatters = new Map<string, Intl.DateTimeFormat>();

function partsOf(date: Date, timeZone?: string): Parts {
  if (!timeZone) {
    return {
      year: date.getFullYear(),
      month: date.getMonth(),
      day: date.getDate(),
      hour: date.getHours(),
      minute: date.getMinutes(),
    };
  }
  let formatter = zoneFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      hourCycle: 'h23',
    });
    zoneFormatters.set(timeZone, formatter);
  }
  const found: Record<string, number> = {};
  for (const part of formatter.formatToParts(date)) found[part.type] = Number(part.value);
  return {
    year: found.year,
    month: found.month - 1,
    day: found.day,
    hour: found.hour,
    minute: found.minute,
  };
}

/** Parses once and hands the calendar parts to `render`; otherwise the fallback. */
function withParts(
  value: DateInput,
  options: FormatOptions,
  render: (parts: Parts) => string
): string {
  const date = parseDate(value);
  if (!date) return options.fallback ?? '—';
  const dateOnly = typeof value === 'string' && CALENDAR_DATE.test(value);
  return render(partsOf(date, dateOnly ? undefined : options.timeZone));
}

const short = (name: string) => name.slice(0, 3);
const weekdayOf = (p: Parts) => WEEKDAYS[new Date(Date.UTC(p.year, p.month, p.day)).getUTCDay()];
const dayNumber = (p: Parts) => Date.UTC(p.year, p.month, p.day) / 86_400_000;
const timeText = (hour: number, minute: number) =>
  `${hour % 12 || 12}:${String(minute).padStart(2, '0')}${hour < 12 ? 'am' : 'pm'}`;
const dayMonth = (p: Parts) => `${p.day} ${short(MONTHS[p.month])}`;
const dateText = (p: Parts) => `${dayMonth(p)} ${p.year}`;

// ─── Times ───────────────────────────────────────────────────────────────────

/** "1:34pm" */
export const formatTime = (value: DateInput, options: FormatOptions = {}) =>
  withParts(value, options, (p) => timeText(p.hour, p.minute));

/** "1:00pm – 2:30pm" */
export const formatTimeRange = (start: DateInput, end: DateInput, options: FormatOptions = {}) =>
  `${formatTime(start, options)} – ${formatTime(end, options)}`;

/** Wall-clock strings such as opening hours: "13:30" or "1:30 PM" → "1:30pm". */
export function formatClock(value?: string | null, fallback = ''): string {
  if (!value) return fallback;
  const match = /^\s*(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap]\.?m\.?)?\s*$/i.exec(value);
  if (!match) return value;
  let hour = Number(match[1]);
  if (match[3]) hour = (hour % 12) + (match[3].toLowerCase().startsWith('p') ? 12 : 0);
  return timeText(hour % 24, Number(match[2]));
}

/** "9:00am – 11:00pm" */
export const formatClockRange = (open?: string | null, close?: string | null) =>
  [formatClock(open), formatClock(close)].filter(Boolean).join(' – ');

// ─── Date keys (data, not display) ───────────────────────────────────────────

/**
 * `YYYY-MM-DD` for APIs and date inputs. Never use `toISOString()` for this: it
 * gives the UTC day, which is still yesterday just after midnight in Lagos.
 */
export function toDateKey(value: Date = new Date(), timeZone?: string): string {
  const p = partsOf(value, timeZone);
  return `${p.year}-${String(p.month + 1).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

/** The venue's business day, which the server keys shifts and assignments by. */
export const todayKey = () => toDateKey(new Date(), LAGOS);

// ─── Dates ───────────────────────────────────────────────────────────────────

/** "1 Dec 2026" */
export const formatDate = (value: DateInput, options: FormatOptions = {}) =>
  withParts(value, options, dateText);

/** "1 Dec" — where the year is obvious from context. */
export const formatDayMonth = (value: DateInput, options: FormatOptions = {}) =>
  withParts(value, options, dayMonth);

/** "Tue, 1 Dec" */
export const formatShortDay = (value: DateInput, options: FormatOptions = {}) =>
  withParts(value, options, (p) => `${short(weekdayOf(p))}, ${dayMonth(p)}`);

/** "Tuesday, 1 December" — page headings. */
export const formatLongDay = (value: DateInput, options: FormatOptions = {}) =>
  withParts(value, options, (p) => `${weekdayOf(p)}, ${p.day} ${MONTHS[p.month]}`);

/** "Tuesday, 1 December 2026" */
export const formatFullDate = (value: DateInput, options: FormatOptions = {}) =>
  withParts(value, options, (p) => `${weekdayOf(p)}, ${p.day} ${MONTHS[p.month]} ${p.year}`);

/** "Tue" — timeline column heads. */
export const formatWeekday = (value: DateInput, options: FormatOptions = {}) =>
  withParts(value, options, (p) => short(weekdayOf(p)));

/** "Tue 1" — day pickers. */
export const formatWeekdayNumber = (value: DateInput, options: FormatOptions = {}) =>
  withParts(value, options, (p) => `${short(weekdayOf(p))} ${p.day}`);

/** "Dec 2026" */
export const formatMonthYear = (value: DateInput, options: FormatOptions = {}) =>
  withParts(value, options, (p) => `${short(MONTHS[p.month])} ${p.year}`);

/** "December 2026" — calendar headings. */
export const formatLongMonthYear = (value: DateInput, options: FormatOptions = {}) =>
  withParts(value, options, (p) => `${MONTHS[p.month]} ${p.year}`);

/** "Dec" */
export const formatMonth = (value: DateInput, options: FormatOptions = {}) =>
  withParts(value, options, (p) => short(MONTHS[p.month]));

// ─── Date and time together ──────────────────────────────────────────────────

/** "1 Dec 2026, 1:34pm" — tables, audit trails. */
export const formatDateTime = (value: DateInput, options: FormatOptions = {}) =>
  withParts(value, options, (p) => `${dateText(p)}, ${timeText(p.hour, p.minute)}`);

/** "1 December 2026, 1:34pm" — receipts and record detail views. */
export const formatTimestamp = (value: DateInput, options: FormatOptions = {}) =>
  withParts(
    value,
    options,
    (p) => `${p.day} ${MONTHS[p.month]} ${p.year}, ${timeText(p.hour, p.minute)}`
  );

function dayLabel(p: Parts, options: FormatOptions): string {
  const today = partsOf(options.now ?? new Date(), options.timeZone);
  const diff = dayNumber(p) - dayNumber(today);
  if (diff === 0) return 'Today';
  if (diff === -1) return 'Yesterday';
  if (diff === 1) return 'Tomorrow';
  const base = `${short(weekdayOf(p))}, ${dayMonth(p)}`;
  return p.year === today.year ? base : `${base} ${p.year}`;
}

/** "Today", "Yesterday", "Tomorrow", else "Tue, 1 Dec" (with the year if it differs). */
export const formatDayLabel = (value: DateInput, options: FormatOptions = {}) =>
  withParts(value, options, (p) => dayLabel(p, options));

/**
 * "Today, 1:33pm". With `inline`, relative words are lower-cased so the result
 * can follow a verb: "Placed today, 1:33pm".
 */
export const formatWhen = (value: DateInput, options: FormatOptions & { inline?: boolean } = {}) =>
  withParts(value, options, (p) => {
    const day = dayLabel(p, options);
    const text = options.inline && /^(Today|Yesterday|Tomorrow)$/.test(day);
    return `${text ? day.toLowerCase() : day}, ${timeText(p.hour, p.minute)}`;
  });

// ─── Ranges ──────────────────────────────────────────────────────────────────

/** "1 – 4 Dec 2026", "28 Dec 2026 – 2 Jan 2027". A missing end shows the start alone. */
export function formatDateRange(
  start: DateInput,
  end: DateInput,
  options: FormatOptions = {}
): string {
  const from = parseDate(start);
  const to = parseDate(end);
  if (!from || !to) return formatDate(from ?? to, options);
  const a = partsOf(from, options.timeZone);
  const b = partsOf(to, options.timeZone);
  if (dayNumber(a) === dayNumber(b)) return dateText(a);
  if (a.year !== b.year) return `${dateText(a)} – ${dateText(b)}`;
  if (a.month !== b.month) return `${dayMonth(a)} – ${dateText(b)}`;
  return `${a.day} – ${dateText(b)}`;
}

/** Same day: "Today, 1:00pm – 3:00pm". Otherwise both ends carry their day. */
export function formatDateTimeRange(
  start: DateInput,
  end: DateInput,
  options: FormatOptions = {}
): string {
  const from = parseDate(start);
  const to = parseDate(end);
  if (!from || !to) return formatWhen(from ?? to, options);
  const sameDay =
    dayNumber(partsOf(from, options.timeZone)) === dayNumber(partsOf(to, options.timeZone));
  return `${formatWhen(from, options)} – ${
    sameDay ? formatTime(to, options) : formatWhen(to, options)
  }`;
}

// ─── Ages and durations ──────────────────────────────────────────────────────

/** Whole minutes elapsed since `value`; 0 when missing or in the future. */
export function minutesSince(value: DateInput, now: Date = new Date()): number {
  const date = parseDate(value);
  return date ? Math.max(0, Math.floor((now.getTime() - date.getTime()) / 60_000)) : 0;
}

/** "45m", "3h 20m", "2d 4h" */
export function formatDuration(minutes: number): string {
  const total = Math.max(0, Math.floor(minutes));
  if (total < 60) return `${total}m`;
  const days = Math.floor(total / 1440);
  const hours = Math.floor((total % 1440) / 60);
  if (days) return hours ? `${days}d ${hours}h` : `${days}d`;
  return total % 60 ? `${hours}h ${total % 60}m` : `${hours}h`;
}

function distance(value: DateInput, options: FormatOptions) {
  const date = parseDate(value);
  if (!date) return null;
  const diff = (date.getTime() - (options.now ?? new Date()).getTime()) / 60_000;
  const minutes = Math.floor(Math.abs(diff));
  const [amount, unit] =
    minutes < 60
      ? [minutes, 'minute']
      : minutes < 1440
        ? [Math.floor(minutes / 60), 'hour']
        : [Math.floor(minutes / 1440), 'day'];
  return { amount, unit, future: diff > 0 };
}

/** "4 minutes ago", "in 2 hours", "just now" */
export function formatRelative(value: DateInput, options: FormatOptions = {}): string {
  const d = distance(value, options);
  if (!d) return options.fallback ?? '—';
  if (d.amount === 0) return 'just now';
  const text = `${d.amount} ${d.unit}${d.amount === 1 ? '' : 's'}`;
  return d.future ? `in ${text}` : `${text} ago`;
}

/** "4m ago", "in 2h" — dense tables and chips. */
export function formatRelativeShort(value: DateInput, options: FormatOptions = {}): string {
  const d = distance(value, options);
  if (!d) return options.fallback ?? '—';
  if (d.amount === 0) return 'just now';
  const text = `${d.amount}${d.unit[0]}`;
  return d.future ? `in ${text}` : `${text} ago`;
}
