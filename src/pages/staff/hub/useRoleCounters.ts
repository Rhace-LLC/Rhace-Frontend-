import { useQuery } from '@tanstack/react-query';
import { staffService } from '@/services/staff.service';
import { todayServiceWindow } from '@/features/orders/api/service';

/**
 * Hub card numbers for the signed-in role. One request, refreshed every 30s.
 * A failed request leaves `data` undefined, so cards render without numbers
 * rather than showing a blank hub.
 */
export function useRoleCounters<T = Record<string, number | boolean>>() {
  return useQuery({
    queryKey: ['staff-counters'],
    // The same "today" the boards use, so a card and its page count the same orders.
    queryFn: async () => (await staffService.getMyCounters(todayServiceWindow())) as T,
    refetchInterval: 30_000,
    retry: 1,
  });
}
