import { useRealtimeInvalidate } from '@/realtime';

const reservations = [['desk-reservations'], ['desk-counters'], ['desk-room'], ['staff-counters']];
const room = [['desk-room']];
const units = [['desk-layout'], ['desk-room'], ['staff-counters']];
const extensions = [['desk-extensions'], ['desk-room'], ['desk-counters'], ['staff-counters']];
const orders = [['desk-room'], ['desk-pending-room-orders'], ['staff-counters']];

/**
 * Keeps every front-desk screen live. Call it once per desk page; all pages
 * share one socket, and a burst of events becomes one refetch.
 */
export function useDeskRealtime(): void {
  useRealtimeInvalidate({
    'unit:created': units,
    'unit:updated': units,
    'unit:deleted': units,
    'unit:status': units,
    'reservation:created': reservations,
    'reservation:updated': reservations,
    'reservation:cancelled': reservations,
    'availability:invalidated': [['frontdesk', 'walkin-room-types'], ['desk-room-types-map']],
    'order:created': orders,
    'order:updated': orders,
    'order:status': orders,
    'order:accepted': orders,
    'order:rejected': orders,
    'order:deleted': orders,
    'request:created': room,
    'folio:updated': room,
    'stay:closed': reservations,
    'stay:credit-limit': room,
    'extension:requested': extensions,
    'extension:updated': extensions,
  });
}
