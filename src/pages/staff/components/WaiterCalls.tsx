import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BellRing, Check } from 'lucide-react';
import { notificationService } from '@/services/notification.service';
import { staffService } from '@/services/staff.service';
import { formatRelative } from '@/utils/dateTime';

const CALL_TITLES = new Set(['Guest is calling', 'Bill requested']);

/** Table calls and bill requests still waiting for this waiter. */
export default function WaiterCalls() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['waiter-calls'],
    queryFn: async () => {
      const page = await notificationService.page({ limit: 50, status: 'unread' });
      return page.items.filter((n) => CALL_TITLES.has(n.title));
    },
    refetchInterval: 15_000,
  });

  const answer = useMutation({
    mutationFn: async (id: string) => {
      await notificationService.markRead(id);
      // A missed log must not block the floor.
      await staffService.reportFloorEvent({ action: 'waiter_call_answered' }).catch(() => undefined);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['waiter-calls'] });
      void qc.invalidateQueries({ queryKey: ['staff-counters'] });
    },
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="type-res-h2 flex items-center gap-2 text-res-ink">
          <BellRing className="h-5 w-5 text-res-brand" /> Calls & bills
        </h1>
        <p className="type-res-small font-normal text-res-ink-muted">
          Guests asking for you. Tap “I’m on it” once you are heading over.
        </p>
      </div>

      {isLoading ? (
        <div className="h-24 animate-pulse rounded-res-md bg-res-card shadow-res-low" />
      ) : !data?.length ? (
        <div className="rounded-res-md border border-res-line bg-res-card p-5 text-center shadow-res-low">
          <p className="type-res-body font-semibold text-res-ink">No one is waiting</p>
          <p className="type-res-small font-normal text-res-ink-muted">
            New calls and bill requests appear here the moment a guest taps their table.
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {data.map((n) => (
            <li
              key={n._id}
              className="flex items-center justify-between gap-3 rounded-res-md border border-res-line bg-res-card p-4 shadow-res-low"
            >
              <div className="min-w-0">
                <p className="type-res-body font-semibold text-res-ink">{n.message}</p>
                <p className="type-res-small font-normal text-res-ink-muted">
                  {n.title}
                  {n.createdAt ? ` · ${formatRelative(n.createdAt)}` : ''}
                </p>
              </div>
              <button
                type="button"
                disabled={answer.isPending}
                onClick={() => answer.mutate(n._id)}
                className="type-res-small inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-res-brand px-4 py-2 font-semibold text-res-ink-inverted outline-none focus-visible:ring-2 focus-visible:ring-res-brand disabled:opacity-60"
              >
                <Check className="h-4 w-4" /> I&apos;m on it
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
