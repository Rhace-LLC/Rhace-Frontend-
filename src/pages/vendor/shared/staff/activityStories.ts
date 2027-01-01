import type { ActivityCategory, StaffActivityDto } from '@/services/staff.service';
import { formatPrice } from '@/utils/money';

/** Display words for each category on the Activity page. */
export const CATEGORY_LABELS: Record<ActivityCategory, string> = {
  orders: 'Orders',
  floor: 'Floor',
  stays: 'Stays',
  service: 'Service',
  housekeeping: 'Housekeeping',
  cash: 'Cash & payments',
  team: 'Team',
  security: 'Security',
  catalogue: 'Menu & prices',
};

export const CATEGORY_ORDER = Object.keys(CATEGORY_LABELS) as ActivityCategory[];

export interface ActivityStory {
  title: string;
  lines: string[];
}

const text = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);
const naira = (v: unknown): string | undefined => (typeof v === 'number' ? formatPrice(v) : undefined);
const words = (v: string) =>
  v
    .split('_')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ');
const clean = (lines: Array<string | undefined>) => lines.filter(Boolean) as string[];

/**
 * Stories for the actions added with the consolidated feed. Returns null for
 * anything the main switch already handles (or does not know).
 */
export function describeExtraActivity(entry: StaffActivityDto): ActivityStory | null {
  const m = (entry.metadata ?? {}) as Record<string, unknown>;
  const subject = entry.subjectLabel ?? text(m.unitLabel) ?? text(m.label) ?? text(m.name);
  const target = text(m.targetName) ?? subject;
  const note = text(m.note) ? `Note: ${text(m.note)}` : undefined;

  switch (entry.action) {
    // Orders
    case 'order_accepted':
      return { title: 'Order accepted', lines: clean([subject]) };
    case 'order_rejected':
      return { title: 'Order declined', lines: clean([subject, text(m.reason)]) };
    case 'item_unavailable_cleared':
      return { title: 'Item back on the menu', lines: clean([subject]) };
    case 'item_delayed':
      return { title: 'Ticket running late', lines: clean([subject, note]) };
    case 'ticket_bumped':
      return { title: 'Ticket bumped', lines: clean([subject]) };

    // Floor
    case 'waiter_call_answered':
      return { title: 'Answered a table call', lines: clean([subject]) };
    case 'guest_arrived':
      return { title: 'Guest arrived', lines: clean([subject, note]) };

    // Stays
    case 'no_show_marked':
      return {
        title: 'Booking marked no-show',
        lines: clean([text(m.guestName) ?? subject, m.auto ? 'Marked automatically after the grace period' : undefined]),
      };
    case 'walk_in_created':
      return {
        title: 'Walk-in booked',
        lines: clean([
          text(m.guestName),
          text(m.unitLabel),
          typeof m.nights === 'number' ? `${m.nights} night${m.nights === 1 ? '' : 's'}` : undefined,
          naira(m.total),
        ]),
      };
    case 'stay_extended':
      return {
        title: 'Stay extended',
        lines: clean([
          text(m.guestName),
          typeof m.nightsAdded === 'number' ? `${m.nightsAdded} extra night${m.nightsAdded === 1 ? '' : 's'}` : undefined,
        ]),
      };
    case 'stay_shortened':
      return { title: 'Stay shortened', lines: clean([text(m.guestName)]) };
    case 'unit_moved':
      return { title: 'Guest moved rooms', lines: clean([subject]) };
    case 'unit_hold':
      return { title: 'Unit held', lines: clean([subject]) };
    case 'folio_charge':
      return { title: 'Charge added to a room bill', lines: clean([text(m.description), naira(m.amount)]) };
    case 'folio_settled':
      return { title: 'Room bill settled', lines: clean([subject, naira(m.amount)]) };
    case 'stay_order_accepted':
      return { title: 'In-stay order accepted', lines: clean([subject]) };
    case 'stay_order_rejected':
      return { title: 'In-stay order rejected', lines: clean([subject, text(m.reason)]) };

    // Service staff
    case 'service_request_accepted':
      return { title: 'Service request accepted', lines: clean([text(m.name) ?? subject]) };
    case 'service_request_started':
      return { title: 'Delivery on its way', lines: clean([subject]) };
    case 'service_request_completed':
      return {
        title: m.stage === 'ready' ? 'Service ready' : 'Service delivered',
        lines: clean([text(m.name) ?? subject]),
      };
    case 'service_request_declined':
      return { title: 'Service request declined', lines: clean([text(m.name) ?? subject, text(m.reason)]) };

    // Housekeeping
    case 'clean_started':
      return { title: 'Started cleaning', lines: clean([text(m.unitLabel) ?? subject]) };
    case 'clean_finished':
      return {
        title: 'Finished cleaning',
        lines: clean([text(m.unitLabel) ?? subject, typeof m.minutes === 'number' ? `Took ${m.minutes} min` : undefined]),
      };
    case 'issue_reported':
      return { title: 'Issue reported', lines: clean([subject, note]) };
    case 'room_item_added':
      return { title: 'Room item added', lines: clean([text(m.unitLabel), text(m.detail)]) };
    case 'room_item_updated':
      return { title: 'Room item counted', lines: clean([text(m.unitLabel), text(m.detail)]) };
    case 'room_item_replaced':
      return { title: 'Room item replaced', lines: clean([text(m.unitLabel), text(m.detail)]) };
    case 'room_item_removed':
      return { title: 'Room item removed', lines: clean([text(m.unitLabel), text(m.detail)]) };
    case 'room_item_set_aside':
      return { title: 'Room item set aside', lines: clean([text(m.unitLabel), text(m.detail)]) };
    case 'room_item_restored':
      return { title: 'Room item put back', lines: clean([text(m.unitLabel), text(m.detail)]) };
    case 'room_items_list_changed':
      return { title: 'Room type item list changed', lines: clean([text(m.detail)]) };

    // Cash
    case 'discount_applied':
      return { title: 'Discount applied', lines: clean([subject, naira(m.amount)]) };
    case 'till_opened':
      return { title: 'Till opened', lines: clean([naira(m.openingFloat) ? `Float ${naira(m.openingFloat)}` : undefined]) };
    case 'till_closed': {
      const variance = typeof m.variance === 'number' ? m.variance : undefined;
      return {
        title: 'Till closed',
        lines: clean([
          naira(m.counted) ? `Counted ${naira(m.counted)}` : undefined,
          naira(m.expected) ? `Expected ${naira(m.expected)}` : undefined,
          variance === undefined
            ? undefined
            : variance === 0
              ? 'Balanced'
              : `${variance > 0 ? 'Over' : 'Short'} by ${formatPrice(Math.abs(variance))}`,
        ]),
      };
    }
    case 'cash_drop':
      return { title: 'Cash dropped', lines: clean([naira(m.amount), text(m.note)]) };

    // Team
    case 'staff_created':
      return { title: 'Team member added', lines: clean([target, text(m.role) ? words(String(m.role)) : undefined]) };
    case 'staff_invited':
      return { title: m.resent ? 'Invitation re-sent' : 'Team member invited', lines: clean([target]) };
    case 'staff_invite_revoked':
      return { title: 'Access revoked', lines: clean([target]) };
    case 'staff_updated':
      return { title: 'Team member updated', lines: clean([target]) };
    case 'staff_role_changed':
      return {
        title: 'Role changed',
        lines: clean([target, text(m.from) && text(m.to) ? `${words(String(m.from))} → ${words(String(m.to))}` : undefined]),
      };
    case 'staff_suspended':
      return { title: 'Account suspended', lines: clean([target]) };
    case 'staff_reactivated':
      return { title: 'Account reactivated', lines: clean([target]) };
    case 'staff_removed':
      return { title: 'Team member removed', lines: clean([target]) };
    case 'shift_settings_changed':
      return {
        title: 'Shift limit changed',
        lines: clean([
          m.maxShiftHours === null
            ? 'Auto clock-out turned off'
            : typeof m.maxShiftHours === 'number'
              ? `Auto clock-out after ${m.maxShiftHours} hours`
              : undefined,
        ]),
      };
    case 'assignments_balanced':
      return { title: 'Assignments balanced', lines: clean([subject]) };

    // Security
    case 'staff_login_failed':
      return {
        title: 'Failed sign-in',
        lines: clean([target, typeof m.attempts === 'number' ? `${m.attempts} attempt${m.attempts === 1 ? '' : 's'} in 15 minutes` : undefined]),
      };
    case 'staff_password_reset':
      return { title: 'Password reset', lines: clean([target]) };
    case 'payout_changed':
      return { title: 'Payout account changed', lines: clean([text(m.bankName)]) };

    // Catalogue
    case 'menu_item_edited':
      return {
        title: 'Menu item edited',
        lines: clean([subject, Array.isArray(m.fields) ? `Changed: ${(m.fields as string[]).join(', ')}` : undefined]),
      };
    case 'price_changed':
      return {
        title: 'Price changed',
        lines: clean([subject, naira(m.from) && naira(m.to) ? `${naira(m.from)} → ${naira(m.to)}` : undefined]),
      };
    default:
      return null;
  }
}

/** Where an entry's subject lives in the vendor dashboard, or null when there is no page for it. */
/** Where each kind of entry lives inside the manager's staff workspace. */
export function managerActivityLink(entry: StaffActivityDto): string | null {
  const home = '/staff/manager';
  switch (entry.entity) {
    case 'Order':
    case 'OrderLine':
      return `${home}/orders`;
    case 'Reservation':
    case 'BookingGroup':
      return `${home}/reservations`;
    case 'Staff':
    case 'StaffShift':
    case 'StaffAssignment':
      return `${home}/staff`;
    case 'MenuItem':
      return `${home}/menu`;
    case 'Drink':
      return `${home}/drinks`;
    default:
      return null;
  }
}

export function activityLink(entry: StaffActivityDto, vertical: string | null): string | null {
  if (!vertical) return null;
  const base = `/dashboard/${vertical}`;
  switch (entry.entity) {
    case 'Order':
    case 'OrderLine':
      return `${base}/orders`;
    case 'Reservation':
    case 'BookingGroup':
      return `${base}/${vertical === 'hotel' ? 'bookings' : vertical === 'club' ? 'reservations' : 'reservation'}`;
    case 'Staff':
    case 'StaffShift':
    case 'StaffAssignment':
      return `${base}/staffs/all`;
    case 'MenuItem':
    case 'Drink':
      return vertical === 'hotel' ? null : `${base}/menu`;
    case 'Vendor':
      return entry.action === 'payout_changed' ? `${base}/payments` : `${base}/staffs/shifts`;
    default:
      return null;
  }
}
