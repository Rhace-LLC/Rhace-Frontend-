import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { toast } from 'react-toastify';
import { envConfig } from '@/envloader';
import { socketHandshakeAuth } from '@/lib/storage';
import { ordersApi } from '@/features/orders/api/service';
import {
  Banknote,
  CalendarClock,
  Clock,
  DoorOpen,
  Phone,
  StickyNote,
  Timer,
  User,
  type LucideIcon,
} from 'lucide-react';
import { money } from '@/features/orders/money';
import { formatDuration, formatRelative, formatTime, formatWhen, minutesSince } from '@/utils/dateTime';
import { hotelServiceApi, type ServiceRequestDto } from '@/services/hotelService.service';

function socketBaseUrl(): string {
  const raw = envConfig.socketUrl || (typeof window !== 'undefined' ? window.location.origin : '');
  return raw.replace(/\/+$/, '');
}

const STATUS: Record<string, { label: string; pill: string }> = {
  queued: { label: 'Waiting', pill: 'bg-amber-50 text-amber-700' },
  preparing: { label: 'In progress', pill: 'bg-res-secondary text-res-brand' },
  ready: { label: 'Ready to deliver', pill: 'bg-indigo-50 text-indigo-700' },
};

const NEXT: Record<string, { to: 'preparing' | 'ready' | 'served'; label: string }> = {
  queued: { to: 'preparing', label: 'Accept' },
  preparing: { to: 'ready', label: 'Mark ready' },
  ready: { to: 'served', label: 'Mark delivered' },
};

/**
 * Phase 2 live lane board (housekeeping, front desk, concierge, spa).
 * Loads the requests feed and refreshes on `request:created` socket events.
 */
export default function ServiceRequestsQueue({ routeTo }: { routeTo?: string }) {
  const [requests, setRequests] = useState<ServiceRequestDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setRequests(await hotelServiceApi.requestsFeed(routeTo));
    } catch {
      toast.error('Could not load service requests.');
    } finally {
      setLoading(false);
    }
  }, [routeTo]);

  useEffect(() => {
    void load();
  }, [load]);

  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  }, [load]);

  useEffect(() => {
    const socket: Socket = io(socketBaseUrl(), {
      transports: ['websocket'],
      auth: socketHandshakeAuth(),
    });
    socket.on('request:created', () => void loadRef.current());
    socket.on('order:updated', () => void loadRef.current());
    return () => {
      socket.disconnect();
    };
  }, []);

  const advance = async (r: ServiceRequestDto) => {
    const next = NEXT[r.prepStatus];
    if (!next) return;
    try {
      setBusyId(r._id);
      await ordersApi.bumpLine(r.orderId, r._id, next.to);
      await load();
    } catch {
      toast.error('Could not update the request.');
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return <div className="h-32 animate-pulse rounded-res-md bg-res-surface" />;
  }

  const open = requests
    .filter((r) => r.prepStatus !== 'served')
    // Longest wait first: that is the one to pick up next.
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  if (open.length === 0) {
    return (
      <div className="rounded-res-md bg-res-surface px-6 py-10 text-center">
        <p className="type-res-h3 text-res-ink">All caught up</p>
        <p className="type-res-small mt-1 font-normal text-res-ink-muted">
          New guest requests appear here the moment they come in.
        </p>
      </div>
    );
  }

  const count = (status: string) => open.filter((r) => r.prepStatus === status).length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        {(['queued', 'preparing', 'ready'] as const).map((status) => (
          <div key={status} className="rounded-res-md bg-res-surface px-4 py-3">
            <p className="type-res-h2 text-res-ink">{count(status)}</p>
            <p className="type-res-small font-normal text-res-ink-muted">{STATUS[status].label}</p>
          </div>
        ))}
      </div>

      <ul className="space-y-3">
        {open.map((r) => {
          const waited = minutesSince(r.createdAt);
          const status = STATUS[r.prepStatus] ?? STATUS.queued;
          const urgent = r.prepStatus !== 'ready' && waited >= 20;
          const slow = r.prepStatus !== 'ready' && waited >= 10;
          return (
            <li
              key={r._id}
              className={`overflow-hidden rounded-res-md border-l-4 bg-res-card shadow-res-medium ${
                urgent ? 'border-res-danger' : slow ? 'border-amber-500' : 'border-res-brand'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3 p-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="type-res-h3 text-res-ink">{r.name}</h3>
                    {r.quantity > 1 && (
                      <span className="type-res-small rounded-full bg-res-secondary px-2.5 py-0.5 font-semibold text-res-brand">
                        × {r.quantity}
                      </span>
                    )}
                    <span
                      className={`type-res-small rounded-full px-2.5 py-0.5 font-semibold ${status.pill}`}
                    >
                      {status.label}
                    </span>
                  </div>
                  <p
                    className={`type-res-small mt-1 flex items-center gap-1 font-semibold ${
                      urgent ? 'text-res-danger' : slow ? 'text-amber-600' : 'text-res-ink-muted'
                    }`}
                  >
                    <Timer className="h-3.5 w-3.5" aria-hidden />
                    Waiting {formatDuration(waited)}
                  </p>
                </div>

                {NEXT[r.prepStatus] && (
                  <button
                    type="button"
                    disabled={busyId === r._id}
                    onClick={() => advance(r)}
                    className="type-res-body cursor-pointer rounded-full bg-res-brand px-6 py-2.5 font-semibold text-res-ink-inverted shadow-res-low outline-none transition-colors hover:bg-res-brand-hover focus-visible:ring-2 focus-visible:ring-res-brand disabled:opacity-50"
                  >
                    {NEXT[r.prepStatus].label}
                  </button>
                )}
              </div>

              <dl className="grid gap-x-6 gap-y-3 border-t border-res-line bg-res-surface/60 px-4 py-3 sm:grid-cols-2 lg:grid-cols-4">
                <Fact icon={DoorOpen} label="Room" value={r.roomLabel ?? 'Not assigned'} strong />
                <Fact icon={User} label="Requested by" value={r.guestName ?? 'Guest'} />
                {r.guestPhone && <Fact icon={Phone} label="Phone" value={r.guestPhone} />}
                <Fact
                  icon={Clock}
                  label="Requested at"
                  value={`${formatTime(r.createdAt)} · ${formatRelative(r.createdAt)}`}
                />
                {r.scheduledFor && (
                  <Fact
                    icon={CalendarClock}
                    label="Booked for"
                    value={formatWhen(r.scheduledFor.start)}
                    strong
                  />
                )}
                {r.lineTotal ? (
                  <Fact icon={Banknote} label="Charge" value={money(r.lineTotal)} />
                ) : null}
              </dl>

              {r.notes && (
                <div className="flex items-start gap-2 border-t border-res-line px-4 py-3">
                  <StickyNote className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden />
                  <p className="type-res-small font-normal text-res-ink">
                    <span className="font-semibold">Guest note: </span>
                    {r.notes}
                  </p>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** One labelled value on a request card. */
function Fact({
  icon: Icon,
  label,
  value,
  strong,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="flex items-start gap-2">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-res-brand" aria-hidden />
      <div className="min-w-0">
        <dt className="type-res-caption font-normal text-res-ink-muted">{label}</dt>
        <dd
          className={`type-res-small truncate text-res-ink ${strong ? 'font-semibold' : 'font-medium'}`}
        >
          {value}
        </dd>
      </div>
    </div>
  );
}
