import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { roomItemsService, type RoomHistoryItem } from '@/services/roomItems.service';
import { formatTimestamp } from '@/utils/dateTime';
import { useSafetyPoll } from '@/realtime';

const FILTERS: { id: 'all' | RoomHistoryItem['category']; label: string }[] = [
  { id: 'all', label: 'Everything' },
  { id: 'stay', label: 'Stays' },
  { id: 'room', label: 'Room status' },
  { id: 'housekeeping', label: 'Housekeeping & items' },
  { id: 'billing', label: 'Billing' },
  { id: 'orders', label: 'Orders' },
];

/** Newest-first timeline of everything that happened to one room. */
export default function RoomHistory({ unitId }: { unitId: string }) {
  const poll = useSafetyPoll(60_000);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['id']>('all');
  const q = useInfiniteQuery({
    queryKey: ['desk-room-history', unitId],
    queryFn: ({ pageParam }) => roomItemsService.history(unitId, { before: pageParam, limit: 30 }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextBefore ?? undefined,
    refetchInterval: poll,
  });
  const all = q.data?.pages.flatMap((p) => p.items) ?? [];
  const items = filter === 'all' ? all : all.filter((i) => i.category === filter);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            aria-pressed={filter === f.id}
            className={`type-res-small cursor-pointer rounded-full px-3 py-1.5 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-res-brand ${filter === f.id ? 'bg-res-brand text-res-ink-inverted' : 'bg-res-surface text-res-ink hover:text-res-brand'}`}
          >
            {f.label}
          </button>
        ))}
      </div>
      {q.isLoading ? (
        <div className="h-24 animate-pulse rounded-res-md bg-res-surface" />
      ) : q.isError ? (
        <p className="type-res-small text-res-ink-muted">Couldn’t load the history.</p>
      ) : items.length === 0 ? (
        <p className="type-res-small font-normal text-res-ink-muted">
          {all.length ? 'Nothing under this filter yet — load older entries below.' : 'No history yet.'}
        </p>
      ) : (
        <ol className="divide-y divide-res-line">
          {items.map((i) => (
            <li key={i.id} className="py-2.5">
              <p className="type-res-small font-semibold text-res-ink">{i.title}</p>
              {i.detail && <p className="type-res-small font-normal text-res-ink">{i.detail}</p>}
              <p className="type-res-caption font-normal text-res-ink-muted">
                {formatTimestamp(i.at)}
                {i.actor?.name ? ` · ${i.actor.name}${i.actor.role ? ` (${i.actor.role})` : ''}` : ''}
                {i.guest ? ` · guest ${i.guest}` : ''}
              </p>
            </li>
          ))}
        </ol>
      )}
      {q.hasNextPage && (
        <button type="button" disabled={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()} className="type-res-small cursor-pointer rounded-full bg-res-surface px-4 py-2 font-semibold text-res-ink hover:text-res-brand disabled:opacity-50">
          {q.isFetchingNextPage ? 'Loading…' : 'Load older'}
        </button>
      )}
    </div>
  );
}
