import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, UserPlus } from 'lucide-react';
import { useQueries, useQuery } from '@tanstack/react-query';
import { floorPlanService } from '@/services/floorPlan.service';
import { frontDeskService } from '@/services/frontdesk.service';
import { roomStatusMeta } from '../components/roomStatus';
import { formatDayMonth } from '@/utils/dateTime';
import { formatFloor } from '@/features/floor-plan/domain/floorLabel';
import { formatPrice } from '@/utils/money';
import { Chips, EmptyBlock, SearchBox } from './shared';
import { useSafetyPoll } from '@/realtime';
import { useDeskRealtime } from './useDeskRealtime';

const byLabel = (a: { label: string }, b: { label: string }) =>
  a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: 'base' });

const ORDER_STATUS_LABEL: Record<string, string> = {
  awaiting_confirmation: 'Awaiting confirmation',
  placed: 'Received',
  preparing: 'Preparing',
  ready: 'Ready to deliver',
  out_for_delivery: 'On the way',
};

export default function RoomsBoard() {
  useDeskRealtime();
  const poll30 = useSafetyPoll(30_000);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');

  const plans = useQuery({
    queryKey: ['desk-plans'],
    queryFn: async () => ((await floorPlanService.list()).data?.items ?? []).filter((p) => p.vertical === 'hotel'),
  });
  const layouts = useQueries({
    queries: (plans.data ?? []).map((p) => ({
      queryKey: ['desk-layout', p._id],
      queryFn: async () => (await floorPlanService.getLayout(p._id)).data?.units ?? [],
      refetchInterval: poll30,
    })),
  });
  const inHouse = useQuery({
    queryKey: ['desk-reservations', 'inhouse-map'],
    queryFn: () => frontDeskService.listReservations({ status: 'active', limit: 200 }),
    refetchInterval: poll30,
  });

  const arrivals = useQuery({
    queryKey: ['desk-reservations', 'upcoming-map'],
    queryFn: () => frontDeskService.listReservations({ status: 'upcoming', sort: 'start', order: 'asc', limit: 200 }),
    refetchInterval: poll30,
  });
  const roomTypes = useQuery({
    queryKey: ['desk-room-types-map'],
    queryFn: () => frontDeskService.walkInRoomTypes(1),
    staleTime: 5 * 60_000,
  });
  const pendingOrders = useQuery({
    queryKey: ['desk-pending-room-orders'],
    queryFn: () => frontDeskService.pendingRoomOrders(),
    refetchInterval: poll30,
  });
  const typeName = useMemo(() => new Map((roomTypes.data ?? []).map((t) => [String(t._id), t.name])), [roomTypes.data]);
  const nextByUnit = useMemo(() => {
    const m = new Map<string, NonNullable<typeof arrivals.data>[number]>();
    for (const r of arrivals.data ?? []) {
      const key = String(r.unitId);
      const cur = m.get(key);
      if (!cur || new Date(r.start) < new Date(cur.start)) m.set(key, r);
    }
    return m;
  }, [arrivals]);
  const guestByUnit = useMemo(() => new Map((inHouse.data ?? []).map((r) => [String(r.unitId), r])), [inHouse.data]);
  const units = useMemo(() => layouts.flatMap((l) => l.data ?? []).sort(byLabel), [layouts]);
  const loading = plans.isLoading || layouts.some((l) => l.isLoading);

  const visible = units.filter((u) => {
    const guest = guestByUnit.get(String(u._id));
    if (filter === 'occupied' && !guest) return false;
    if (filter === 'ready' && !['vacant_clean', 'inspected'].includes(u.state)) return false;
    if (filter === 'dirty' && !['vacant_dirty', 'cleaning_in_progress'].includes(u.state)) return false;
    const needle = q.trim().toLowerCase();
    if (!needle) return true;
    return u.label.toLowerCase().includes(needle) || (guest?.guestName ?? '').toLowerCase().includes(needle);
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="type-res-h2 text-res-ink">Rooms</h1>
        <p className="type-res-small font-normal text-res-ink-muted">Tap a room to see the guest, their tab and everything else.</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox value={q} onChange={setQ} placeholder="Room number or guest" />
        <Chips
          value={filter}
          onChange={setFilter}
          options={[
            { id: 'all', label: 'All', count: units.length },
            { id: 'occupied', label: 'Occupied', count: guestByUnit.size },
            { id: 'ready', label: 'Ready' },
            { id: 'dirty', label: 'Needs cleaning' },
          ]}
        />
      </div>
      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-res-md bg-res-card" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyBlock title="No rooms match" hint={units.length === 0 ? 'This hotel has no rooms on a floor plan yet.' : undefined} />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {visible.map((u) => {
            const meta = roomStatusMeta(u.state);
            const guest = guestByUnit.get(String(u._id));
            const next = nextByUnit.get(String(u._id));
            const type = typeName.get(String(u.blueprint));
            const pending = pendingOrders.data?.[String(u._id)];
            const due = guest?.group
              ? Math.max(0, (guest.group.totalAmount ?? 0) - (guest.group.amountPaid ?? 0))
              : 0;
            const nights = guest
              ? Math.max(1, Math.round((new Date(guest.end).getTime() - new Date(guest.start).getTime()) / 86_400_000))
              : 0;
            const row = (label: string, value: string, strong = false) => (
              <div className="type-res-small flex gap-1.5">
                <dt className="shrink-0 font-medium text-res-ink-muted">{label}:</dt>
                <dd className={`min-w-0 break-words ${strong ? 'font-semibold text-res-ink' : 'font-normal text-res-ink'}`}>{value}</dd>
              </div>
            );
            return (
              <div
                key={u._id}
                className={`flex flex-col rounded-res-md border p-3 shadow-res-low hover:shadow-res-high ${meta.card}`}
              >
              <Link
                to={`/staff/frontdesk/rooms/${u._id}`}
                className="block flex-1 rounded-res-sm outline-none focus-visible:ring-2 focus-visible:ring-res-brand"
              >
                <div className="flex items-center justify-between">
                  <span className="type-res-h3 text-res-ink">{u.label}</span>
                  <span className={`type-res-caption rounded-full px-2 py-0.5 font-semibold ${meta.pill}`}>{meta.label}</span>
                </div>
                {pending && (
                  <p className="type-res-caption mt-1.5 inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 font-semibold text-indigo-800">
                    <ShoppingBag className="h-3 w-3" />
                    {pending.count > 1 ? `${pending.count} orders · ` : 'Order · '}
                    {ORDER_STATUS_LABEL[pending.status] ?? pending.status}
                  </p>
                )}
                <p className="type-res-small mt-0.5 font-normal text-res-ink-muted">
                  {[type, u.floorId ? formatFloor(u.floorId) : ''].filter(Boolean).join(' · ') || 'Room'}
                </p>
                <dl className="mt-2 space-y-0.5 border-t border-black/5 pt-2">
                  {guest ? (
                    <>
                      {row('Guest', guest.guestName, true)}
                      {row('Stay', `${formatDayMonth(guest.start)} → ${formatDayMonth(guest.end)} (${nights} night${nights === 1 ? '' : 's'})`)}
                      {row('Balance', due > 0 ? `${formatPrice(due, guest.group?.currency)} due` : 'Settled')}
                    </>
                  ) : next ? (
                    <>
                      {row('Next', next.guestName, true)}
                      {row('Arrives', formatDayMonth(next.start))}
                    </>
                  ) : (
                    <p className="type-res-small font-normal text-res-ink-muted">
                      {u.state === 'out_of_order_ooo' ? 'Unavailable until repaired' : 'No arrivals booked'}
                    </p>
                  )}
                </dl>
              </Link>
              {!guest && u.state !== 'out_of_order_ooo' && (
                <Link
                  to={`/staff/frontdesk/new?unit=${u._id}&room=${encodeURIComponent(u.label)}&type=${u.blueprint}`}
                  className="type-res-small mt-3 inline-flex items-center justify-center gap-1.5 rounded-full bg-res-brand px-3 py-2 font-semibold text-res-ink-inverted transition-colors outline-none hover:bg-res-brand-hover focus-visible:ring-2 focus-visible:ring-res-brand"
                >
                  <UserPlus className="h-3.5 w-3.5" /> Check in new guest
                </Link>
              )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
