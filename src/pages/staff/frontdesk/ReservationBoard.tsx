import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { LogIn, LogOut, Phone, RefreshCw, UserPlus } from 'lucide-react';
import { unitReservationService } from '@/services/unitReservation.service';
import {
  apiMessage,
  frontDeskService,
  type DeskReservation,
  type ReservationListParams,
} from '@/services/frontdesk.service';
import { formatPrice } from '@/utils/money';
import { formatTime, formatDayMonth } from '@/utils/dateTime';
import CheckoutDialog from './CheckoutDialog';
import { useSafetyPoll } from '@/realtime';
import { useDeskRealtime } from './useDeskRealtime';
import {
  Chips,
  DayStrip,
  EmptyBlock,
  Pill,
  SearchBox,
  SortSelect,
  dayLabel,
  ghostBtn,
  nightsBetween,
  primaryBtn,
  reservationTone,
  statusLabel,
  useDeskParams,
} from './shared';

export type BoardMode = 'arrivals' | 'departures' | 'inhouse';

const COPY: Record<BoardMode, { title: string; blurb: string }> = {
  arrivals: { title: 'Check-ins', blurb: 'Guests arriving on the selected day.' },
  departures: { title: 'Check-outs', blurb: 'Guests leaving on the selected day. Settle the bill, then check out.' },
  inhouse: { title: 'In-house guests', blurb: 'Everyone currently staying.' },
};

const SORTS: Record<BoardMode, Array<{ id: string; label: string }>> = {
  arrivals: [
    { id: 'time', label: 'Arrival time' },
    { id: 'name', label: 'Guest name' },
    { id: 'room', label: 'Room' },
    { id: 'booked', label: 'Recently booked' },
  ],
  departures: [
    { id: 'time', label: 'Departure time' },
    { id: 'name', label: 'Guest name' },
    { id: 'room', label: 'Room' },
  ],
  inhouse: [
    { id: 'room', label: 'Room' },
    { id: 'name', label: 'Guest name' },
    { id: 'time', label: 'Leaving soonest' },
  ],
};

/** Natural order: 2 < 10, "204" < "1001". */
const byRoom = (a: DeskReservation, b: DeskReservation) =>
  (a.unitLabel ?? '').localeCompare(b.unitLabel ?? '', undefined, { numeric: true });

export default function ReservationBoard({ mode }: { mode: BoardMode }) {
  useDeskRealtime();
  const poll30 = useSafetyPoll(30_000);
  const defaults = { sort: mode === 'inhouse' ? 'room' : 'time', view: mode === 'departures' ? 'due' : 'all' };
  const { date, q, sort, view, patch } = useDeskParams(defaults);
  const queryClient = useQueryClient();
  const [checkingOut, setCheckingOut] = useState<DeskReservation | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Debounce the search box into the URL.
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onSearch = (value: string) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => patch({ q: value.trim() || null }), 300);
  };
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const counters = useQuery({
    queryKey: ['desk-counters', date],
    queryFn: () => frontDeskService.counters(date),
    refetchInterval: poll30,
  });

  const params = useMemo<ReservationListParams>(() => {
    const base: ReservationListParams = { search: q || undefined, limit: 200 };
    const order = sort === 'booked' ? 'desc' : 'asc';
    const sortField =
      sort === 'name' ? 'guestName' : sort === 'booked' ? 'createdAt' : mode === 'departures' || (mode === 'inhouse' && sort === 'time') ? 'end' : 'start';
    if (mode === 'arrivals') {
      const status =
        view === 'expected'
          ? 'upcoming,pending_payment'
          : view === 'in'
            ? 'active,completed'
            : view === 'noshow'
              ? 'no_show'
              : view === 'cancelled'
                ? 'cancelled'
                : 'upcoming,pending_payment,active,completed,no_show';
      return { ...base, date, dateField: 'start', status, sort: sortField, order };
    }
    if (mode === 'departures') {
      if (view === 'overdue') {
        return { ...base, status: 'active', dateField: 'end', to: new Date().toISOString(), sort: 'end', order: 'asc' };
      }
      const status = view === 'out' ? 'completed' : view === 'due' ? 'active' : 'active,completed';
      return { ...base, date, dateField: 'end', status, sort: sortField, order };
    }
    return { ...base, status: 'active', sort: sortField, order };
  }, [mode, date, q, sort, view]);

  const list = useQuery({
    queryKey: ['desk-reservations', mode, params],
    queryFn: () => frontDeskService.listReservations(params),
    refetchInterval: poll30,
  });

  const rows = useMemo(() => {
    const items = list.data ?? [];
    return sort === 'room' ? [...items].sort(byRoom) : items;
  }, [list.data, sort]);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['desk-reservations'] });
    void queryClient.invalidateQueries({ queryKey: ['desk-counters'] });
  };

  const checkIn = async (r: DeskReservation) => {
    try {
      setBusyId(r._id);
      const result = await unitReservationService.checkIn(r._id);
      const pin = (result as { data?: { stayPin?: string } })?.data?.stayPin;
      toast.success(
        pin
          ? `${r.guestName} checked into room ${r.unitLabel ?? ''} · guest PIN ${pin}`
          : `${r.guestName} checked into room ${r.unitLabel ?? ''}`,
        { autoClose: pin ? 15000 : 5000 }
      );
      refresh();
    } catch (error) {
      toast.error(apiMessage(error) ?? 'Could not check in');
    } finally {
      setBusyId(null);
    }
  };

  const c = counters.data;
  const chips =
    mode === 'arrivals'
      ? [
          { id: 'all', label: 'All', count: c ? c.arrivals.total - c.arrivals.cancelled : undefined },
          { id: 'expected', label: 'Expected', count: c?.arrivals.expected },
          { id: 'in', label: 'Checked in', count: c?.arrivals.checkedIn },
          { id: 'noshow', label: 'No-show', count: c?.arrivals.noShow },
          { id: 'cancelled', label: 'Cancelled', count: c?.arrivals.cancelled },
        ]
      : mode === 'departures'
        ? [
            { id: 'due', label: 'Due out', count: c?.departures.due },
            { id: 'overdue', label: 'Overdue', count: c?.departures.overdue },
            { id: 'out', label: 'Checked out', count: c?.departures.checkedOut },
            { id: 'all', label: 'All', count: c?.departures.total },
          ]
        : [];

  const overdueView = mode === 'departures' && view === 'overdue';
  const showDates = mode !== 'inhouse' && !overdueView;
  const heading = overdueView
    ? {
        title: 'Overdue stays',
        blurb: 'Guests still in their room past their check-out time. Settle up, extend or check them out.',
      }
    : COPY[mode];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="type-res-h2 text-res-ink">{heading.title}</h1>
          <p className="type-res-small font-normal text-res-ink-muted">
            {heading.blurb}
            {showDates && ` · ${dayLabel(date)}`}
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={refresh} className={ghostBtn} aria-label="Refresh">
            <RefreshCw className="h-4 w-4" />
          </button>
          <Link to="/staff/frontdesk/new" className={`${primaryBtn} inline-flex items-center gap-1.5`}>
            <UserPlus className="h-4 w-4" /> New walk-in
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {showDates && <DayStrip date={date} onChange={(d) => patch({ date: d })} />}
        <SearchBox value={q} onChange={onSearch} />
        <SortSelect value={sort} options={SORTS[mode]} onChange={(s) => patch({ sort: s })} />
      </div>

      {chips.length > 0 && (
        <Chips value={view} options={chips} onChange={(id) => patch({ view: id })} />
      )}

      {list.isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-res-md bg-res-card" />
          ))}
        </div>
      ) : list.isError ? (
        <EmptyBlock title="Couldn’t load guests" hint="Check your connection and try again." />
      ) : rows.length === 0 ? (
        <EmptyBlock
          title={q ? `No guests match “${q}”` : overdueView ? 'No overdue stays' : `No ${COPY[mode].title.toLowerCase()} here`}
          hint={
            q
              ? 'Try a different name, phone number or room.'
              : overdueView
                ? 'Everyone has left on time.'
                : showDates
                  ? 'Pick another day above.'
                  : undefined
          }
        />
      ) : (
        <ul className="space-y-2">
          {rows.map((r) => (
            <GuestRow
              key={r._id}
              r={r}
              mode={mode}
              busy={busyId === r._id}
              onCheckIn={() => checkIn(r)}
              onCheckOut={() => setCheckingOut(r)}
            />
          ))}
        </ul>
      )}

      <CheckoutDialog reservation={checkingOut} onClose={() => setCheckingOut(null)} onDone={refresh} />
    </div>
  );
}

function GuestRow({
  r,
  mode,
  busy,
  onCheckIn,
  onCheckOut,
}: {
  r: DeskReservation;
  mode: BoardMode;
  busy: boolean;
  onCheckIn: () => void;
  onCheckOut: () => void;
}) {
  const due = r.group ? Math.max(0, (r.group.totalAmount ?? 0) - (r.group.amountPaid ?? 0)) : 0;
  const nights = nightsBetween(r.start, r.end);
  const overdue = r.status === 'active' && new Date(r.end).getTime() < Date.now();
  const canIn = r.status === 'upcoming' || r.status === 'no_show';
  const canOut = r.status === 'active';
  const room = r.unitId ? (
    <Link
      to={`/staff/frontdesk/rooms/${r.unitId}`}
      className="type-res-h3 rounded-res-sm bg-res-secondary px-3 py-1.5 text-res-brand outline-none hover:underline focus-visible:ring-2 focus-visible:ring-res-brand"
    >
      {r.unitLabel ?? 'Room'}
    </Link>
  ) : (
    <span className="type-res-small rounded-res-sm bg-res-surface px-3 py-1.5 text-res-ink-muted">No room</span>
  );

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-res-md border border-res-line bg-res-card p-3 shadow-res-low sm:p-4">
      <div className="min-w-[64px]">{room}</div>
      <div className="min-w-0 flex-1">
        <p className="type-res-body flex flex-wrap items-center gap-2 font-semibold text-res-ink">
          {r.guestName}
          {r.source === 'walk_in' && <Pill tone="blue">Walk-in</Pill>}
          {overdue && <Pill tone="red">Overdue</Pill>}
        </p>
        <p className="type-res-small font-normal text-res-ink-muted">
          {mode === 'departures' || mode === 'inhouse'
            ? `Leaves ${formatDayMonth(r.end)} · ${formatTime(r.end)}`
            : `Arrives ${formatDayMonth(r.start)} · ${formatTime(r.start)}`}
          {' · '}
          {nights} night{nights === 1 ? '' : 's'} · {r.partySize ?? 1} guest{(r.partySize ?? 1) === 1 ? '' : 's'}
          {r.guestPhone && (
            <>
              {' · '}
              <a href={`tel:${r.guestPhone}`} className="inline-flex items-center gap-1 hover:underline">
                <Phone className="h-3 w-3" />
                {r.guestPhone}
              </a>
            </>
          )}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Pill tone={reservationTone(r.status)}>{statusLabel(r.status)}</Pill>
        {due > 0 ? (
          <Pill tone="amber">Owes {formatPrice(due, r.group?.currency ?? r.currency)}</Pill>
        ) : r.group ? (
          <Pill tone="green">Paid</Pill>
        ) : null}
      </div>
      <div className="flex gap-2">
        {canIn && mode !== 'departures' && (
          <button type="button" disabled={busy} onClick={onCheckIn} className={`${primaryBtn} inline-flex items-center gap-1.5`}>
            <LogIn className="h-4 w-4" />
            {busy ? 'Checking in…' : 'Check in'}
          </button>
        )}
        {canOut && mode !== 'arrivals' && (
          <button type="button" disabled={busy} onClick={onCheckOut} className={`${primaryBtn} inline-flex items-center gap-1.5`}>
            <LogOut className="h-4 w-4" /> Check out
          </button>
        )}
        {r.unitId && (
          <Link to={`/staff/frontdesk/rooms/${r.unitId}`} className={ghostBtn}>
            Open
          </Link>
        )}
      </div>
    </li>
  );
}
