import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarPlus, LogOut, Phone, Mail, UserPlus } from 'lucide-react';
import { toast } from 'react-toastify';
import { apiMessage, frontDeskService } from '@/services/frontdesk.service';
import { unitReservationService } from '@/services/unitReservation.service';
import FolioPanel from '../components/FolioPanel';
import { roomStatusMeta } from '../components/roomStatus';
import { formatPrice } from '@/utils/money';
import { formatDayMonth, formatTime, formatTimestamp } from '@/utils/dateTime';
import CheckoutDialog from './CheckoutDialog';
import TakePaymentModal from '../components/payments/TakePaymentModal';
import ExtendDialog from './ExtendDialog';
import { EmptyBlock, Pill, ghostBtn, nightsBetween, primaryBtn, reservationTone, statusLabel } from './shared';
import { useSafetyPoll } from '@/realtime';
import { useAuth } from '@/contexts/AuthContext';
import RoomItemsPanel from '@/components/rooms/RoomItemsPanel';
import RoomHistory from './RoomHistory';
import { useDeskRealtime } from './useDeskRealtime';

function Card({ title, children, aside }: { title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-res-md border border-res-line bg-res-card p-4 shadow-res-low">
      <div className="flex items-center justify-between gap-2">
        <h2 className="type-res-h3 text-res-ink">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

const Field = ({ label, value }: { label: string; value?: React.ReactNode }) => (
  <div>
    <dt className="type-res-caption font-normal text-res-ink-muted">{label}</dt>
    <dd className="type-res-body font-semibold text-res-ink">{value || '—'}</dd>
  </div>
);

export default function RoomPage() {
  useDeskRealtime();
  const poll30 = useSafetyPoll(30_000);
  const { unitId = '' } = useParams();
  const { isVendor, staff } = useAuth();
  // Owners and managers may count/replace items; the front desk can look.
  const canEditItems = isVendor || staff?.role === 'manager';
  const queryClient = useQueryClient();
  const [checkingOut, setCheckingOut] = useState(false);
  const [paying, setPaying] = useState(false);
  const [extending, setExtending] = useState(false);
  const [busy, setBusy] = useState(false);

  const q = useQuery({
    queryKey: ['desk-room', unitId],
    queryFn: () => frontDeskService.roomOverview(unitId),
    enabled: !!unitId,
    refetchInterval: poll30,
  });
  const reload = () => {
    void queryClient.invalidateQueries({ queryKey: ['desk-room', unitId] });
    void queryClient.invalidateQueries({ queryKey: ['desk-reservations'] });
    void queryClient.invalidateQueries({ queryKey: ['desk-counters'] });
  };

  if (q.isLoading) return <div className="h-64 animate-pulse rounded-res-md bg-res-card" />;
  if (q.isError || !q.data)
    return (
      <div className="space-y-3">
        <EmptyBlock title="Couldn’t load this room" hint="It may have been removed, or the connection dropped." />
      </div>
    );

  const o = q.data;
  const r = o.reservation;
  const meta = roomStatusMeta(o.unit.state);
  const currency = o.group?.currency ?? r?.currency ?? 'NGN';
  const roomDue = o.group ? Math.max(0, o.group.totalAmount - o.group.amountPaid) : 0;
  const tabDue = Math.max(0, o.folio?.totals.balance ?? 0);
  const inHouse = r?.status === 'active';
  const nights = r ? nightsBetween(r.start, r.end) : 0;

  const bpId = typeof o.unit.blueprint === 'string' ? o.unit.blueprint : o.unit.blueprint?._id;
  const checkInNewPath = `/staff/frontdesk/new?unit=${o.unit._id}&room=${encodeURIComponent(o.unit.label)}${bpId ? `&type=${bpId}` : ''}`;

  const checkIn = async () => {
    if (!r) return;
    try {
      setBusy(true);
      const res = await unitReservationService.checkIn(r._id);
      const pin = (res as { data?: { stayPin?: string } })?.data?.stayPin;
      toast.success(pin ? `Checked in · guest PIN ${pin}` : 'Checked in', { autoClose: pin ? 15000 : 5000 });
      reload();
    } catch (error) {
      toast.error(apiMessage(error) ?? 'Could not check in');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="type-res-h1 text-res-ink">Room {o.unit.label}</h1>
        <span className={`type-res-caption rounded-full px-2.5 py-0.5 font-semibold ${meta.pill}`}>{meta.label}</span>
        <div className="ml-auto flex flex-wrap gap-2">
          {!r && o.unit.state !== 'out_of_order_ooo' && (
            <Link to={checkInNewPath} className={`${primaryBtn} inline-flex items-center gap-1.5`}>
              <UserPlus className="h-4 w-4" /> Check in new guest
            </Link>
          )}
          {r && r.status === 'upcoming' && (
            <button type="button" disabled={busy} onClick={checkIn} className={primaryBtn}>
              {busy ? 'Checking in…' : 'Check in'}
            </button>
          )}
          {inHouse && r && (
            <>
              <button type="button" onClick={() => setExtending(true)} className={`${ghostBtn} inline-flex items-center gap-1.5`}>
                <CalendarPlus className="h-4 w-4" /> Extend stay
              </button>
              <button type="button" onClick={() => setCheckingOut(true)} className={`${primaryBtn} inline-flex items-center gap-1.5`}>
                <LogOut className="h-4 w-4" /> Check out
              </button>
            </>
          )}
        </div>
      </div>

      {!r ? (
        <EmptyBlock
          title="No guest in this room"
          hint={o.nextReservation ? `Next: ${o.nextReservation.guestName}, arriving ${formatDayMonth(o.nextReservation.start)}.` : 'Nothing booked yet.'}
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
          <div className="space-y-4">
            <Card title="Guest" aside={<Pill tone={reservationTone(r.status)}>{statusLabel(r.status)}</Pill>}>
              <p className="type-res-h3 text-res-ink">{r.guestName}</p>
              <div className="type-res-small flex flex-wrap gap-x-4 gap-y-1 font-normal text-res-ink-muted">
                {r.guestPhone && (
                  <a href={`tel:${r.guestPhone}`} className="inline-flex items-center gap-1 hover:underline">
                    <Phone className="h-3.5 w-3.5" /> {r.guestPhone}
                  </a>
                )}
                {r.guestEmail && (
                  <a href={`mailto:${r.guestEmail}`} className="inline-flex items-center gap-1 hover:underline">
                    <Mail className="h-3.5 w-3.5" /> {r.guestEmail}
                  </a>
                )}
              </div>
              <dl className="grid grid-cols-2 gap-3">
                <Field label="Arrives" value={`${formatDayMonth(r.start)} · ${formatTime(r.start)}`} />
                <Field label="Leaves" value={`${formatDayMonth(r.end)} · ${formatTime(r.end)}`} />
                <Field label="Nights" value={nights} />
                <Field label="Guests" value={r.partySize ?? 1} />
                <Field label="Booked via" value={r.source === 'walk_in' ? 'Walk-in' : (r.source ?? '').replace(/_/g, ' ')} />
                <Field label="ID" value={r.idType ? r.idType.replace(/_/g, ' ') : undefined} />
              </dl>
              {r.notes && <p className="type-res-small font-normal text-res-ink-muted">Notes: {r.notes}</p>}
            </Card>

            <Card title="Room bill">
              <dl className="divide-y divide-res-line">
                <div className="flex justify-between py-2"><dt className="type-res-small text-res-ink-muted">Room charge</dt><dd className="type-res-body font-semibold">{formatPrice(o.group?.totalAmount ?? 0, currency)}</dd></div>
                <div className="flex justify-between py-2"><dt className="type-res-small text-res-ink-muted">Paid</dt><dd className="type-res-body font-semibold">{formatPrice(o.group?.amountPaid ?? 0, currency)}</dd></div>
                <div className="flex justify-between py-2"><dt className="type-res-small font-semibold text-res-ink">Room balance</dt><dd className={`type-res-body font-bold ${roomDue > 0 ? 'text-res-danger' : 'text-res-ink'}`}>{formatPrice(roomDue, currency)}</dd></div>
                <div className="flex justify-between py-2"><dt className="type-res-small text-res-ink-muted">Tab (services &amp; orders)</dt><dd className="type-res-body font-semibold">{formatPrice(tabDue, currency)}</dd></div>
              </dl>
              {(o.group?.offlinePayments ?? []).length > 0 && (
                <ul className="type-res-small space-y-1 font-normal text-res-ink-muted">
                  {o.group?.offlinePayments?.map((p, i) => (
                    <li key={i}>
                      {formatPrice(p.amount, currency)} by {p.method.replace('_', ' ')}
                      {p.reference ? ` · ref ${p.reference}` : ''} · {formatTimestamp(p.at)}
                    </li>
                  ))}
                </ul>
              )}
              {roomDue > 0 && inHouse && (
                <button type="button" onClick={() => setPaying(true)} className={ghostBtn}>
                  Take payment
                </button>
              )}
            </Card>

            {o.extensions.length > 0 && (
              <Card title="Extensions">
                <ul className="space-y-2">
                  {o.extensions.map((e) => (
                    <li key={e._id} className="type-res-small flex items-center justify-between gap-2 font-normal text-res-ink">
                      <span>
                        +{e.nightsAdded} night{e.nightsAdded === 1 ? '' : 's'} to {formatDayMonth(e.requestedEnd)} · {formatPrice(e.quote.total, e.quote.currency)}
                      </span>
                      <Pill tone={e.status === 'applied' || e.status === 'approved' ? 'green' : e.status === 'requested' || e.status === 'countered' ? 'amber' : 'grey'}>{e.status}</Pill>
                    </li>
                  ))}
                </ul>
                {o.extensions.some((e) => e.status === 'requested') && (
                  <Link to="/staff/frontdesk/extensions" className="type-res-small font-semibold text-res-brand underline">
                    Review requests
                  </Link>
                )}
              </Card>
            )}
          </div>

          <div className="space-y-4">
            {o.stay ? (
              <Card title="Tab">
                <FolioPanel stayId={o.stay._id} stayCreditLimit={o.stay.creditLimit} guestName={o.stay.guestName} />
              </Card>
            ) : (
              <Card title="Tab">
                <p className="type-res-small font-normal text-res-ink-muted">The guest’s tab opens when they check in.</p>
              </Card>
            )}

            <Card title="Service requests">
              {o.requests.length === 0 ? (
                <p className="type-res-small font-normal text-res-ink-muted">No services requested.</p>
              ) : (
                <ul className="divide-y divide-res-line">
                  {o.requests.map((s) => (
                    <li key={s._id} className="flex items-center justify-between gap-2 py-2">
                      <span className="type-res-small text-res-ink">
                        {s.quantity}× {s.name}
                        {s.routeTo && !s.routeTo.startsWith('svc_') ? <span className="text-res-ink-muted"> · {s.routeTo.replace(/_/g, ' ')}</span> : null}
                      </span>
                      <Pill tone={s.prepStatus === 'served' || s.prepStatus === 'done' ? 'green' : 'amber'}>{statusLabel(s.prepStatus)}</Pill>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card title="Orders">
              {o.orders.length === 0 ? (
                <p className="type-res-small font-normal text-res-ink-muted">No orders from this room.</p>
              ) : (
                <ul className="divide-y divide-res-line">
                  {o.orders.map((ord) => (
                    <li key={ord._id} className="flex items-center justify-between gap-2 py-2">
                      <span className="type-res-small text-res-ink">
                        #{ord._id.slice(-6)} · {formatTimestamp(ord.createdAt)}
                      </span>
                      <span className="flex items-center gap-2">
                        {ord.total != null && <span className="type-res-small font-semibold">{formatPrice(ord.total, ord.currency ?? currency)}</span>}
                        <Pill>{statusLabel(ord.status)}</Pill>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}

      <Card title="Items in this room">
        <RoomItemsPanel unitId={o.unit._id} canUpdate={canEditItems} />
      </Card>

      <Card title="Room history">
        <RoomHistory unitId={o.unit._id} />
      </Card>

      <CheckoutDialog reservation={checkingOut ? r : null} onClose={() => setCheckingOut(false)} onDone={reload} />
      <TakePaymentModal
        open={paying}
        onClose={() => setPaying(false)}
        onDone={reload}
        guestName={r.guestName}
        initialTarget="room"
        targets={{
          currency,
          room: o.group && r ? { reservationId: r._id, balance: roomDue } : null,
          tab: o.folio ? { folioId: o.folio._id, balance: tabDue, overpaid: o.folio.totals.overpaid } : null,
        }}
      />
      <ExtendDialog reservation={extending ? r : null} onClose={() => setExtending(false)} onDone={reload} />
    </div>
  );
}
