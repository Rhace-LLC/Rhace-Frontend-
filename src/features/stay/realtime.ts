import { guestChannel, useRealtime } from '@/realtime';

export type GuestRealtimeEvent =
  | 'folio:updated'
  | 'order:created'
  | 'order:updated'
  | 'order:accepted'
  | 'order:rejected'
  | 'order:status'
  | 'stay:credit-limit'
  | 'extension:updated';

/**
 * Guest realtime: the stay socket joins `stay:<stayId>` (server-side from the
 * guest JWT) and refreshes the bill/orders on folio and order events. The
 * callback receives the event name and payload so the hub can tell the
 * guest when a restaurant confirms or declines.
 */
export function useGuestRealtime(onEvent: (event: GuestRealtimeEvent, payload: unknown) => void) {
  useRealtime(GUEST_EVENTS, (event, payload) => onEvent(event as GuestRealtimeEvent, payload), true, guestChannel);
  useRealtime(
    ['stay:closed'],
    () => {
      try {
        sessionStorage.removeItem('rhace_guest_token');
      } catch {
        // ignore
      }
      window.location.reload();
    },
    true,
    guestChannel
  );
}

const GUEST_EVENTS: GuestRealtimeEvent[] = [
  'folio:updated',
  'order:created',
  'order:updated',
  'order:accepted',
  'order:rejected',
  'order:status',
  'stay:credit-limit',
  'extension:updated',
];
