import { useRealtime } from '@/realtime';

/**
 * Socket.io client for staff ↔ unit assignment events (plan §5.2).
 *
 * The backend broadcasts `assignment:updated` to the `vendor:<id>` room on the
 * ROOT namespace (via `emitToVendor`, the same path order events use), so this
 * hook connects without a namespace suffix. Phase 0 (D1): the socket
 * authenticates with the verified access token and the server derives the
 * vendor room from the JWT — client-claimed `vendorId` joins are ignored.
 */

export interface AssignmentRealtimeMessage {
  action: 'created' | 'released' | 'reassigned' | 'updated' | 'deleted';
  assignmentId?: string;
  unitId?: string;
  staffId?: string;
  date?: string;
  reason?: string;
}

export function useAssignmentRealtime(
  vendorId: string | undefined,
  onEvent: (message: AssignmentRealtimeMessage) => void
) {
  useRealtime(
    ['assignment:updated', 'staff:clocked'],
    (_event, payload) => onEvent((payload ?? {}) as AssignmentRealtimeMessage),
    Boolean(vendorId)
  );
}
