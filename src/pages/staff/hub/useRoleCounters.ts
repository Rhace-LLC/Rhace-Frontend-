import { useQuery } from '@tanstack/react-query';
import { staffService } from '@/services/staff.service';
import { useRealtimeInvalidate, useSafetyPoll } from '@/realtime';
import { todayServiceWindow } from '@/features/orders/api/service';

/**
 * Hub card numbers for the signed-in role. One request, refreshed every 30s.
 * A failed request leaves `data` undefined, so cards render without numbers
 * rather than showing a blank hub.
 */
export function useRoleCounters<T = Record<string, number | boolean>>() {
  const counted = [['staff-counters']];
  useRealtimeInvalidate(
    Object.fromEntries(
      [
        'order:created', 'order:updated', 'order:status', 'order:accepted', 'order:rejected',
        'request:created', 'assignment:updated', 'staff:clocked', 'reservation:created',
        'reservation:updated', 'reservation:cancelled', 'unit:updated', 'unit:status',
        'table:bill_requested', 'table:waiter_called', 'extension:requested', 'stay:closed',
      ].map((e) => [e, counted])
    )
  );
  const poll = useSafetyPoll(30_000);
  return useQuery({
    queryKey: ['staff-counters'],
    // The same "today" the boards use, so a card and its page count the same orders.
    queryFn: async () => (await staffService.getMyCounters(todayServiceWindow())) as T,
    refetchInterval: poll,
    retry: 1,
  });
}
