import { useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { roomItemsService, type RoomHistoryItem, type RoomStay } from '@/services/roomItems.service';
import { formatDayMonth, formatTimestamp } from '@/utils/dateTime';
import { useSafetyPoll } from '@/realtime';

const FILTERS: { id: 'all' | RoomHistoryItem['category']; label: string }[] = [
  { id: 'all', label: 'Everything' },
  { id: 'stay', label: 'Stays' },
  { id: 'room', label: 'Room status' },
  { id: 'housekeeping', label: 'Housekeeping & items' },
  { id: 'billing', label: 'Billing' },
  { id: 'orders', label: 'Orders' },
];

type Scope = { kind: 'all' } | { kind: 'current' } | { kind: 'stay'; id: string };

const stayRange = (s: RoomStay) =>
  `${formatDayMonth(s.checkedInAt)} to ${s.checkedOutAt ? formatDayMonth(s.checkedOutAt) : 'now'}`;

/** Newest-first timeline of everything that happened to one room, for all stays, the current one, or a past one. */
export default function RoomHistory({ unitId }: { unitId: string }) {
  const poll = useSafetyPoll(60_000);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['id']>('all');
  const [scope, setScope] = useState<Scope>({ kind: 'all' });
  const [picking, setPicking] = useState(false);

  const staysQuery = useQuery({
    queryKey: ['desk-room-stays', unitId],
    queryFn: () => roomItemsService.stays(unitId),
    refetchInterval: poll,
  });
  const stays = staysQuery.data ?? [];
  const currentStay = stays.find((s) => s.current);
  const chosen = scope.kind === 'stay' ? stays.find((s) => s.id === scope.id) : scope.kind === 'current' ? currentStay : undefined;
  const stayParam = scope.kind === 'all' ? undefined : scope.kind === 'current' ? 'current' : scope.id;

  const q = useInfiniteQuery({
    queryKey: ['desk-room-history', unitId, stayParam ?? 'all', filter],
    queryFn: ({ pageParam }) =>
      roomItemsService.history(unitId, {
        before: pageParam,
        limit: 30,
        stay: stayParam,
        category: filter === 'all' ? undefined : filter,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextBefore ?? undefined,
    refetchInterval: poll,
  });
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];

  const scopeBtn = (active: boolean) =>
    `type-res-small cursor-pointer rounded-full px-3 py-1.5 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-res-brand disabled:cursor-not-allowed disabled:opacity-50 ${active ? 'bg-res-ink text-res-ink-inverted' : 'bg-res-card text-res-ink ring-1 ring-res-line hover:text-res-brand'}`;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Which stays">
        <button type="button" aria-pressed={scope.kind === 'all'} onClick={() => { setScope({ kind: 'all' }); setPicking(false); }} className={scopeBtn(scope.kind === 'all')}>
          All stays
        </button>
        <button
          type="button"
          aria-pressed={scope.kind === 'current'}
          disabled={!currentStay}
          title={currentStay ? undefined : 'Nobody is in this room right now'}
          onClick={() => { setScope({ kind: 'current' }); setPicking(false); }}
          className={scopeBtn(scope.kind === 'current')}
        >
          Current stay
        </button>
        <button type="button" aria-expanded={picking} disabled={stays.length === 0} onClick={() => setPicking((v) => !v)} className={scopeBtn(scope.kind === 'stay' || picking)}>
          Pick a stay{stays.length ? ` (${stays.length})` : ''}
        </button>
      </div>

      {picking && (
        <ul className="max-h-64 divide-y divide-res-line overflow-auto rounded-res-md border border-res-line bg-res-card">
          {stays.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => { setScope({ kind: 'stay', id: s.id }); setPicking(false); }}
                className="type-res-small flex w-full cursor-pointer items-center justify-between gap-3 px-3 py-2.5 text-left outline-none hover:bg-res-surface focus-visible:ring-2 focus-visible:ring-res-brand"
              >
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-res-ink">{s.guestName}</span>
                  <span className="font-normal text-res-ink-muted">{stayRange(s)}</span>
                </span>
                {s.current && <span className="shrink-0 rounded-full bg-green-100 px-2 py-0.5 font-semibold text-green-800">In the room</span>}
              </button>
            </li>
          ))}
        </ul>
      )}

      {chosen && (
        <p className="type-res-small rounded-res-md bg-res-surface px-3 py-2 font-normal text-res-ink">
          Showing <span className="font-semibold">{chosen.guestName}</span> · {stayRange(chosen)}
        </p>
      )}
      {scope.kind === 'current' && !currentStay && staysQuery.isSuccess && (
        <p className="type-res-small font-normal text-res-ink-muted">Nobody is in this room now. Showing nothing.</p>
      )}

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
          {scope.kind === 'all' && filter === 'all' ? 'No history yet.' : 'Nothing here for this stay and filter.'}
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
