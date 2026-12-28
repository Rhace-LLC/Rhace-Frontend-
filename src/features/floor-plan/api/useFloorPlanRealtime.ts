import { useQueryClient } from '@tanstack/react-query';
import { useRealtime } from '@/realtime';
import { floorPlanKeys } from './keys';

/**
 * Socket.io client for the backend `/floor-plan` namespace (D5).
 * Authenticates with the verified access token (Phase 0 D1); the server
 * derives `vendor:<id>` rooms from the JWT and validates `planId` against
 * the caller's vendor. Legacy `vendorId`-in-auth joins are no longer honored.
 */

export interface FloorPlanSocketMessage {
  event: string;
  payload: Record<string, unknown> & { floorPlanId?: string };
  at?: string;
}

const FLOOR_PLAN_EVENTS = [
  'reservation:created',
  'reservation:updated',
  'reservation:cancelled',
  'lock:acquired',
  'lock:released',
  'availability:invalidated',
  'unit:updated',
  'unit:created',
  'unit:deleted',
  'plan:updated',
  'structure:updated',
  'structure:created',
  'structure:deleted',
];

export function useFloorPlanRealtime(options: {
  vendorId?: string;
  planId?: string;
  onEvent?: (message: FloorPlanSocketMessage) => void;
}) {
  // Floor-plan events are also sent to the vendor room, so the app's shared
  // socket already receives them; no separate /floor-plan connection.
  useRealtime(
    FLOOR_PLAN_EVENTS,
    (event, payload) => options.onEvent?.({ event, payload: (payload ?? {}) as FloorPlanSocketMessage['payload'] }),
    Boolean(options.vendorId)
  );
}

/** Subscribes to floor-plan events and invalidates React Query caches. */
export function useFloorPlanRealtimeInvalidation(vendorId?: string, planId?: string) {
  const queryClient = useQueryClient();

  useFloorPlanRealtime({
    vendorId,
    planId,
    onEvent: (message) => {
      if (!message?.event) return;
      const floorPlanId = message.payload?.floorPlanId;
      if (floorPlanId) {
        queryClient.invalidateQueries({ queryKey: floorPlanKeys.detail(String(floorPlanId)) });
      } else {
        queryClient.invalidateQueries({ queryKey: floorPlanKeys.all });
      }
    },
  });
}
