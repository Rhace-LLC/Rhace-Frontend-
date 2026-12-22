import type { BookingPolicy, PolicyKind, Vertical } from './types';
import { formatPrice } from '@/utils/money';

/**
 * House rules for a room or table type, as structured settings instead of a flat
 * pile of labels. One rule per topic (a single turn limit, a single cancellation
 * rule…), each with its own input. The saved policy carries a readable `label`
 * for guests and the raw `value` for the system.
 */

export type RuleValue = string | number | true;

interface Unit {
  id: string;
  label: string;
  /** How many of the stored unit one of these is (e.g. 60 minutes per hour). */
  factor: number;
}

export type RuleControl =
  | { type: 'toggle' }
  | { type: 'select'; options: { value: string; label: string }[] }
  | { type: 'duration'; units: Unit[]; presets: number[]; min: number; max: number }
  | { type: 'number'; suffix: string; min: number; max: number }
  | { type: 'time' }
  | { type: 'money' }
  | { type: 'cancellation' };

export interface RuleDef {
  id: string;
  kind: PolicyKind;
  title: string;
  hint: string;
  section: 'booking' | 'venue';
  control: RuleControl;
  /** Value used when the rule is first switched on. */
  initial: RuleValue;
  label: (value: RuleValue, ctx: RuleContext) => string;
  /** Reads an older, label-only policy into this rule's value. */
  fromLegacy?: (policy: BookingPolicy, ctx: RuleContext) => RuleValue | undefined;
}

export interface RuleContext {
  currency: string;
  minimumSpend?: number;
}

// ─── Formatting ───────────────────────────────────────────────────────────────

export function formatClock(value: string): string {
  const [h, m] = value.split(':').map(Number);
  if (!Number.isFinite(h)) return value;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m || 0).padStart(2, '0')} ${suffix}`;
}

export function formatMinutes(minutes: number): string {
  if (minutes >= 60 && minutes % 60 === 0) return `${minutes / 60}-hour`;
  return `${minutes}-minute`;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function formatHours(hours: number): string {
  if (hours >= 48 && hours % 24 === 0) return plural(hours / 24, 'day');
  return plural(hours, 'hour');
}

function parseClock(text: string): string | undefined {
  const match = /(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i.exec(text);
  if (!match) return undefined;
  let hour = Number(match[1]) % 12;
  if (match[3].toLowerCase() === 'pm') hour += 12;
  return `${String(hour).padStart(2, '0')}:${match[2] ?? '00'}`;
}

function parseMinutes(text: string): number | undefined {
  const hours = /(\d+(?:\.\d+)?)\s*-?\s*(?:hour|hr)/i.exec(text);
  if (hours) return Math.round(Number(hours[1]) * 60);
  const mins = /(\d+)\s*-?\s*(?:minute|min)/i.exec(text);
  return mins ? Number(mins[1]) : undefined;
}

const labelOf = (options: { value: string; label: string }[], value: RuleValue) =>
  options.find((o) => o.value === value)?.label ?? String(value);

const pick =
  (options: { value: string; label: string }[], prefix = '') =>
  (value: RuleValue) =>
    `${prefix}${labelOf(options, value)}`;

const toggle = (id: string, title: string, label = title, hint = ''): RuleDef => ({
  id,
  kind: 'other',
  title,
  hint,
  section: 'venue',
  control: { type: 'toggle' },
  initial: true,
  label: () => label,
  fromLegacy: (p) => (p.label.trim().toLowerCase() === label.toLowerCase() ? true : undefined),
});

// ─── Option sets ──────────────────────────────────────────────────────────────

const DRESS = [
  { value: 'casual', label: 'Casual' },
  { value: 'smart_casual', label: 'Smart casual' },
  { value: 'smart', label: 'Smart' },
  { value: 'upscale', label: 'Smart / upscale' },
  { value: 'formal', label: 'Formal' },
];

const NO_SHOW = [
  { value: 'deposit_kept', label: 'Deposit is kept if the guest does not show' },
  { value: 'half', label: '50% of the booking is charged for a no-show' },
  { value: 'full', label: 'The full booking is charged for a no-show' },
];

const AGES = [
  { value: '18', label: '18+' },
  { value: '21', label: '21+' },
  { value: '25', label: '25+' },
];

const DURATION_MIN: Unit[] = [
  { id: 'min', label: 'minutes', factor: 1 },
  { id: 'hr', label: 'hours', factor: 60 },
];

// ─── Rules shared by every venue ──────────────────────────────────────────────

const cancellation: RuleDef = {
  id: 'cancellation',
  kind: 'cancellation',
  title: 'Cancellation',
  hint: 'When guests can cancel without losing their money.',
  section: 'booking',
  control: { type: 'cancellation' },
  initial: 24,
  label: (v) => (Number(v) === 0 ? 'Non-refundable' : `Free cancellation up to ${formatHours(Number(v))}`),
  fromLegacy: (p) => {
    if (/non-?\s?refund/i.test(p.label)) return 0;
    const days = /(\d+)\s*d(?:ay)?/i.exec(p.label);
    if (days) return Number(days[1]) * 24;
    const hours = /(\d+)\s*h/i.exec(p.label);
    return hours ? Number(hours[1]) : typeof p.value === 'number' ? p.value : undefined;
  },
};

const noShow: RuleDef = {
  id: 'no_show',
  kind: 'no_show',
  title: 'No-shows',
  hint: 'What happens when a guest does not turn up.',
  section: 'booking',
  control: { type: 'select', options: NO_SHOW },
  initial: 'deposit_kept',
  label: (v) => labelOf(NO_SHOW, v),
};

const idRequired = (where: string): RuleDef => ({
  id: 'id_required',
  kind: 'id_required',
  title: 'Photo ID required',
  hint: `Guests must show a valid photo ID ${where}.`,
  section: 'venue',
  control: { type: 'toggle' },
  initial: true,
  label: () => `Valid photo ID required ${where}`,
});

const bookingWindow: RuleDef = {
  id: 'booking_window',
  kind: 'booking_window',
  title: 'How far ahead guests can book',
  hint: 'Stops bookings too far in the future.',
  section: 'booking',
  control: { type: 'number', suffix: 'days ahead', min: 1, max: 730 },
  initial: 60,
  label: (v) => `Bookable up to ${plural(Number(v), 'day')} ahead`,
};

const minNotice: RuleDef = {
  id: 'min_notice',
  kind: 'min_notice',
  title: 'Minimum notice',
  hint: 'How long before the booking time a guest must reserve.',
  section: 'booking',
  control: { type: 'number', suffix: 'hours before', min: 1, max: 720 },
  initial: 2,
  label: (v) => `Book at least ${plural(Number(v), 'hour')} ahead`,
};

const holdBuffer: RuleDef = {
  id: 'hold_buffer',
  kind: 'hold_buffer',
  title: 'Late arrival grace period',
  hint: 'How long the table is held before it can be given away.',
  section: 'booking',
  control: { type: 'number', suffix: 'minutes', min: 5, max: 120 },
  initial: 15,
  label: (v) => `Table held for ${Number(v)} minutes`,
  fromLegacy: (p) => {
    const match = /(\d+)/.exec(p.label);
    return match ? Number(match[1]) : typeof p.value === 'number' ? p.value : undefined;
  },
};

const dressCode: RuleDef = {
  id: 'dress_code',
  kind: 'dress_code',
  title: 'Dress code',
  hint: 'Pick one.',
  section: 'venue',
  control: { type: 'select', options: DRESS },
  initial: 'smart_casual',
  label: (v) => pick(DRESS, 'Dress code: ')(v),
  fromLegacy: (p) => {
    const text = p.label.toLowerCase();
    if (text.includes('formal')) return 'formal';
    if (text.includes('upscale')) return 'upscale';
    if (text.includes('smart casual')) return 'smart_casual';
    if (text.includes('smart')) return 'smart';
    if (text.includes('casual')) return 'casual';
    return undefined;
  },
};

// ─── Restaurants ──────────────────────────────────────────────────────────────

const turnTime: RuleDef = {
  id: 'turn_time',
  kind: 'turn_time',
  title: 'Turn limit',
  hint: 'How long a party can keep the table. One limit only.',
  section: 'booking',
  control: { type: 'duration', units: DURATION_MIN, presets: [60, 90, 120, 150, 180], min: 15, max: 480 },
  initial: 90,
  label: (v) => `${formatMinutes(Number(v))} turn limit`,
  fromLegacy: (p) => parseMinutes(p.label) ?? (typeof p.value === 'number' ? p.value : undefined),
};

const lastSeating: RuleDef = {
  id: 'entry_time',
  kind: 'entry_time',
  title: 'Last seating',
  hint: 'The latest time a party can be seated.',
  section: 'booking',
  control: { type: 'time' },
  initial: '21:30',
  label: (v) => `Last seating at ${formatClock(String(v))}`,
  fromLegacy: (p) => parseClock(p.label),
};

const KIDS_RESTAURANT = [
  { value: 'welcome', label: 'Children welcome' },
  { value: 'high_chairs', label: 'Children welcome · high chairs and kids menu' },
  { value: 'adults', label: 'Adults only (18+)' },
];

const children = (options: { value: string; label: string }[]): RuleDef => ({
  id: 'children',
  kind: 'children',
  title: 'Children',
  hint: 'Pick one.',
  section: 'venue',
  control: { type: 'select', options },
  initial: options[0].value,
  label: (v) => labelOf(options, v),
});

// ─── Clubs ────────────────────────────────────────────────────────────────────

const minimumSpend: RuleDef = {
  id: 'minimum_spend',
  kind: 'minimum_spend',
  title: 'Minimum spend',
  hint: 'The least a table must spend on food and drink.',
  section: 'booking',
  control: { type: 'money' },
  initial: 50000,
  label: (v, ctx) => `Minimum spend ${formatPrice(Number(v), ctx.currency)}`,
  fromLegacy: (p, ctx) => (typeof p.value === 'number' ? p.value : ctx.minimumSpend || undefined),
};

const clubEntry: RuleDef = {
  id: 'entry_time',
  kind: 'entry_time',
  title: 'Entry deadline',
  hint: 'Guests arriving after this may lose the table.',
  section: 'booking',
  control: { type: 'time' },
  initial: '23:30',
  label: (v) => `Entry by ${formatClock(String(v))}`,
  fromLegacy: (p) => parseClock(p.label),
};

const clubAge: RuleDef = {
  id: 'age_limit',
  kind: 'age_limit',
  title: 'Age limit',
  hint: 'Pick one.',
  section: 'venue',
  control: { type: 'select', options: AGES },
  initial: '21',
  label: (v) => `${v}+ only`,
  fromLegacy: (p) => {
    const match = /(\d{2})\s*\+/.exec(p.label);
    return match && AGES.some((a) => a.value === match[1]) ? match[1] : undefined;
  },
};

// ─── Hotels ───────────────────────────────────────────────────────────────────

const checkIn: RuleDef = {
  id: 'check_in',
  kind: 'check_in',
  title: 'Check-in time',
  hint: 'The earliest guests can get into the room.',
  section: 'booking',
  control: { type: 'time' },
  initial: '15:00',
  label: (v) => `Check-in from ${formatClock(String(v))}`,
  fromLegacy: (p) => parseClock(p.label),
};

const checkOut: RuleDef = {
  id: 'check_out',
  kind: 'check_out',
  title: 'Check-out time',
  hint: 'When guests must leave.',
  section: 'booking',
  control: { type: 'time' },
  initial: '11:00',
  label: (v) => `Check-out by ${formatClock(String(v))}`,
  fromLegacy: (p) => parseClock(p.label),
};

const EARLY_LATE = [
  { value: 'on_request', label: 'on request' },
  { value: 'fee', label: 'for a fee' },
  { value: 'no', label: 'not available' },
];

const earlyCheckIn: RuleDef = {
  id: 'early_check_in',
  kind: 'other',
  title: 'Early check-in',
  hint: 'Whether guests can arrive before check-in time.',
  section: 'booking',
  control: { type: 'select', options: EARLY_LATE },
  initial: 'on_request',
  label: (v) => `Early check-in ${labelOf(EARLY_LATE, v)}`,
};

const lateCheckOut: RuleDef = {
  id: 'late_check_out',
  kind: 'other',
  title: 'Late check-out',
  hint: 'Whether guests can stay past check-out time.',
  section: 'booking',
  control: { type: 'select', options: EARLY_LATE },
  initial: 'on_request',
  label: (v) => `Late check-out ${labelOf(EARLY_LATE, v)}`,
};

const minStay: RuleDef = {
  id: 'min_stay',
  kind: 'min_stay',
  title: 'Minimum stay',
  hint: 'The fewest nights that can be booked.',
  section: 'booking',
  control: { type: 'number', suffix: 'nights', min: 1, max: 60 },
  initial: 2,
  label: (v) => `Minimum stay ${plural(Number(v), 'night')}`,
};

const maxStay: RuleDef = {
  id: 'max_stay',
  kind: 'max_stay',
  title: 'Maximum stay',
  hint: 'The most nights that can be booked at once.',
  section: 'booking',
  control: { type: 'number', suffix: 'nights', min: 1, max: 365 },
  initial: 30,
  label: (v) => `Maximum stay ${plural(Number(v), 'night')}`,
};

const securityDeposit: RuleDef = {
  id: 'security_deposit',
  kind: 'security_deposit',
  title: 'Refundable security deposit',
  hint: 'Held at check-in and returned at check-out if there is no damage.',
  section: 'booking',
  control: { type: 'money' },
  initial: 20000,
  label: (v, ctx) => `Refundable security deposit ${formatPrice(Number(v), ctx.currency)}`,
};

const hotelAge: RuleDef = {
  id: 'age_limit',
  kind: 'age_limit',
  title: 'Minimum age to check in',
  hint: 'The youngest age allowed to check in alone.',
  section: 'venue',
  control: { type: 'select', options: AGES },
  initial: '18',
  label: (v) => `Guests must be ${v}+ to check in`,
  fromLegacy: (p) => {
    const match = /(\d{2})\s*\+/.exec(p.label);
    return match && AGES.some((a) => a.value === match[1]) ? match[1] : undefined;
  },
};

const KIDS_HOTEL = [
  { value: 'welcome', label: 'Children welcome' },
  { value: '12plus', label: 'Children 12 and over only' },
  { value: 'adults', label: 'Adults only' },
];

const PETS = [
  { value: 'no', label: 'No pets' },
  { value: 'service', label: 'Service animals only' },
  { value: 'yes', label: 'Pets allowed' },
  { value: 'fee', label: 'Pets allowed (fee applies)' },
];

const pets: RuleDef = {
  id: 'pets',
  kind: 'pets',
  title: 'Pets',
  hint: 'Pick one.',
  section: 'venue',
  control: { type: 'select', options: PETS },
  initial: 'no',
  label: (v) => labelOf(PETS, v),
  fromLegacy: (p) => (/pets? allowed/i.test(p.label) ? 'yes' : undefined),
};

const SMOKING = [
  { value: 'none', label: 'Non-smoking' },
  { value: 'designated', label: 'Smoking in designated areas only' },
];

const smoking: RuleDef = {
  id: 'smoking',
  kind: 'smoking',
  title: 'Smoking',
  hint: 'Pick one.',
  section: 'venue',
  control: { type: 'select', options: SMOKING },
  initial: 'none',
  label: (v) => labelOf(SMOKING, v),
  fromLegacy: (p) => (/no smoking|non-?smoking/i.test(p.label) ? 'none' : undefined),
};

// ─── Per-venue sets ───────────────────────────────────────────────────────────

const RULES: Record<Vertical, RuleDef[]> = {
  restaurant: [
    turnTime,
    lastSeating,
    holdBuffer,
    minNotice,
    bookingWindow,
    cancellation,
    noShow,
    dressCode,
    children(KIDS_RESTAURANT),
    toggle('no_outside', 'No outside food or drink', 'No outside food or drink'),
    toggle('corkage', 'Corkage fee applies', 'Corkage fee applies', 'For wine or drinks guests bring themselves.'),
    toggle('service_charge', 'Service charge added', 'Service charge added to the bill'),
    toggle('whole_party', 'Whole party must be present', 'Whole party must be present to be seated'),
  ],
  club: [
    minimumSpend,
    clubEntry,
    holdBuffer,
    minNotice,
    bookingWindow,
    cancellation,
    noShow,
    clubAge,
    dressCode,
    idRequired('at the door'),
    toggle('no_outside', 'No outside drinks', 'No outside drinks'),
    toggle('bag_check', 'Bag check on entry', 'Bag check on entry'),
    toggle('whole_party', 'Whole party must be present', 'Whole party must be present to hold the table'),
    toggle('bottle_service', 'Bottle service required', 'Bottle service required'),
  ],
  hotel: [
    checkIn,
    checkOut,
    earlyCheckIn,
    lateCheckOut,
    minStay,
    maxStay,
    minNotice,
    bookingWindow,
    cancellation,
    noShow,
    securityDeposit,
    hotelAge,
    children(KIDS_HOTEL),
    pets,
    smoking,
    idRequired('at check-in'),
    toggle('no_parties', 'No parties or events', 'No parties or events'),
    toggle('quiet_hours', 'Quiet hours', 'Quiet hours 10:00 PM – 7:00 AM'),
    toggle('extra_bed', 'Extra bed on request', 'Extra bed available on request'),
  ],
};

export const rulesFor = (vertical: Vertical): RuleDef[] => RULES[vertical];

// ─── Conversion ───────────────────────────────────────────────────────────────

export interface RuleState {
  /** A rule is on when it has a value. */
  values: Record<string, RuleValue>;
  /** Free-text rules that do not fit a structured topic. */
  custom: string[];
}

const ruleId = (id: string) => `rule_${id}`;

/** Turns the saved policies back into rule settings, keeping anything unrecognised as a custom rule. */
export function rulesFromPolicies(
  vertical: Vertical,
  policies: BookingPolicy[],
  ctx: RuleContext
): RuleState {
  const defs = rulesFor(vertical);
  const values: Record<string, RuleValue> = {};
  const custom: string[] = [];

  for (const policy of policies) {
    const exact = defs.find((d) => ruleId(d.id) === policy.id);
    if (exact && policy.value !== undefined && policy.value !== '') {
      values[exact.id] = policy.value;
      continue;
    }
    if (exact && exact.control.type === 'toggle') {
      values[exact.id] = true;
      continue;
    }
    // An older label-only policy: the first rule that can read it.
    const candidates = defs.filter(
      (d) => values[d.id] === undefined && d.fromLegacy && (d.kind === policy.kind || d.kind === 'other')
    );
    let read: { def: RuleDef; value: RuleValue } | undefined;
    for (const def of candidates) {
      const value = def.fromLegacy?.(policy, ctx);
      if (value !== undefined) {
        read = { def, value };
        break;
      }
    }
    if (read) {
      values[read.def.id] = read.value;
    } else if (policy.kind !== 'other' && defs.some((d) => d.kind === policy.kind && values[d.id] !== undefined)) {
      // A second rule on a topic that is already set (e.g. "2-hour turn limit" next to
      // "90-minute turn limit"). One rule per topic: the first one wins.
      continue;
    } else if (policy.label.trim()) {
      custom.push(policy.label.trim());
    }
  }
  return { values, custom };
}

/** The policies to save: one per switched-on rule, then any custom ones. */
export function policiesFromRules(vertical: Vertical, state: RuleState, ctx: RuleContext): BookingPolicy[] {
  const policies: BookingPolicy[] = [];
  for (const def of rulesFor(vertical)) {
    const value = state.values[def.id];
    if (value === undefined) continue;
    policies.push({
      id: ruleId(def.id),
      kind: def.kind,
      label: def.label(value, ctx),
      value: value === true ? undefined : value,
    });
  }
  state.custom.forEach((label, index) =>
    policies.push({ id: `policy_custom_${index}_${label.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`, kind: 'other', label })
  );
  return policies;
}

/** Values that also live in their own fields on the room or table type. */
export function derivedFields(vertical: Vertical, state: RuleState) {
  const turn = state.values.turn_time;
  const spend = state.values.minimum_spend;
  return {
    turnTimeMinutes: vertical === 'restaurant' && typeof turn === 'number' ? turn : undefined,
    minimumSpend: vertical === 'club' && typeof spend === 'number' ? spend : 0,
  };
}
