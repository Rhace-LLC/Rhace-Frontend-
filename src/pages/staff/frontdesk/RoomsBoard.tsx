import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueries, useQuery } from '@tanstack/react-query';
import { floorPlanService } from '@/services/floorPlan.service';
import { frontDeskService } from '@/services/frontdesk.service';
import { roomStatusMeta } from '../components/roomStatus';
import { formatDayMonth } from '@/utils/dateTime';
import { Chips, EmptyBlock, SearchBox } from './shared';

const byLabel = (a: { label: string }, b: { label: string }) =>
  a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: 'base' });

export default function RoomsBoard() {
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
      refetchInterval: 30_000,
    })),
  });
  const inHouse = useQuery({
    queryKey: ['desk-reservations', 'inhouse-map'],
    queryFn: () => frontDeskService.listReservations({ status: 'active', limit: 200 }),
    refetchInterval: 30_000,
  });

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
            return (
              <Link
                key={u._id}
                to={`/staff/frontdesk/rooms/${u._id}`}
                className="rounded-res-md border border-res-line bg-res-card p-3 shadow-res-low outline-none hover:shadow-res-high focus-visible:ring-2 focus-visible:ring-res-brand"
              >
                <div className="flex items-center justify-between">
                  <span className="type-res-h3 text-res-ink">{u.label}</span>
                  <span className={`type-res-caption rounded-full px-2 py-0.5 font-semibold ${meta.pill}`}>{meta.label}</span>
                </div>
                <p className="type-res-small mt-2 truncate font-normal text-res-ink-muted">
                  {guest ? `${guest.guestName} · out ${formatDayMonth(guest.end)}` : '—'}
                </p>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
