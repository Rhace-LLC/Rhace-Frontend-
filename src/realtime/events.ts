/** Event names the server pushes. Keep in step with Rhace-Backend/src/realtime/events.ts. */
export const ORDER_EVENTS = [
  'order:created',
  'order:updated',
  'order:deleted',
  'order:accepted',
  'order:rejected',
  'order:status',
] as const;

export const UNIT_EVENTS = ['unit:created', 'unit:updated', 'unit:deleted', 'unit:status'] as const;

export const RESERVATION_EVENTS = [
  'reservation:created',
  'reservation:updated',
  'reservation:cancelled',
  'availability:invalidated',
] as const;

export const FOLIO_EVENTS = ['folio:updated', 'stay:closed', 'stay:credit-limit'] as const;
export const EXTENSION_EVENTS = ['extension:requested', 'extension:updated'] as const;
export const ASSIGNMENT_EVENTS = ['assignment:updated', 'staff:clocked'] as const;
export const STAFF_EVENTS = ['staff:changed', 'staff:clocked', 'assignment:updated'] as const;
export const MENU_EVENTS = ['menu:changed', 'item:availability'] as const;
export const CATALOG_EVENTS = ['service:changed', 'catalog:changed'] as const;
export const TABLE_EVENTS = ['table:bill_requested', 'table:waiter_called'] as const;

/** Everything that can change a room's state, guest or assignment. */
export const ROOM_BOARD_EVENTS = [...UNIT_EVENTS, ...RESERVATION_EVENTS, ...ASSIGNMENT_EVENTS] as const;

export const BOOKING_EVENTS = ['booking:updated'] as const;

export const ORDERING_EVENTS = ['ordering:changed', 'outlet:changed'] as const;
export const PAYMENT_EVENTS = ['payment:updated', 'payout:updated'] as const;
export const ADMIN_EVENTS = ['admin:user', 'admin:vendor', 'admin:reservation', 'payment_update', 'payout_update', 'payment_needs_review', 'user_update', 'dashboard_refresh'] as const;
