import { Link, Navigate, useParams, type RouteObject } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  BedDouble,
  BellRing,
  Banknote,
  Building2,
  ClipboardList,
  ConciergeBell,
  DoorOpen,
  History,
  MapPinned,
  Receipt,
  ShoppingBag,
  Target,
  Utensils,
  UtensilsCrossed,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useTableCallAlerts } from '@/features/orders/realtime';
import { money } from '@/features/orders/money';
import { hotelServiceApi } from '@/services/hotelService.service';
import HubLayout from '../hub/HubLayout';
import HubPage from '../hub/HubPage';
import { useRoleCounters } from '../hub/useRoleCounters';
import {
  CASHIER_CRUMBS,
  HOUSEKEEPING_CRUMBS,
  MANAGER_CRUMBS,
  SERVICES_CRUMBS,
  STATION_CRUMBS,
  VIP_CRUMBS,
  WAITER_CRUMBS,
} from '../hub/crumbs';
import type { HubCard } from '../hub/types';
import WaiterWorkspace from '../components/WaiterWorkspace';
import WaiterCalls from '../components/WaiterCalls';
import VipHostWorkspace from '../components/VipHostWorkspace';
import TicketBoard from '../components/TicketBoard';
import Item86Panel from '../components/Item86Panel';
import MyStationsCard from '../components/MyStationsCard';
import HousekeepingWorkspace from '../components/HousekeepingWorkspace';
import ServiceRequestsQueue from '../components/ServiceRequestsQueue';
import TillPanel from '../components/TillPanel';
import CashierQueue from '../components/CashierQueue';
import ManagerWorkspace from '../components/ManagerWorkspace';
import type { StationConfig } from './stations';

type Counters = Record<string, number | boolean | Record<string, number>>;
const n = (c: Counters | undefined, key: string): number | undefined => {
  const v = c?.[key];
  return typeof v === 'number' ? v : undefined;
};

// ─── Waiter ──────────────────────────────────────────────────────────────────

/** Keeps table-call toasts alive on every waiter page, not just one of them. */
export function WaiterLayout() {
  useTableCallAlerts();
  return <HubLayout roles={['waiter']} crumbs={WAITER_CRUMBS} />;
}

export function WaiterHub() {
  const { data: c } = useRoleCounters<Counters>();
  const ready = n(c, 'readyToServe');
  const cards: HubCard[] = [
    {
      to: '/staff/waiter/orders',
      icon: ShoppingBag,
      title: 'Live orders',
      description: 'Orders on your tables, from placed to paid.',
      value: n(c, 'activeOrders'),
      hint: ready ? `${ready} ready to serve` : undefined,
    },
    {
      to: '/staff/waiter/tables',
      icon: MapPinned,
      title: 'My tables',
      description: 'Claim tables, see the floor map and start an order.',
      value: n(c, 'myTables'),
    },
    {
      to: '/staff/waiter/calls',
      icon: BellRing,
      title: 'Calls & bills',
      description: 'Guests asking for you right now.',
      value: n(c, 'calls'),
      hint: 'Waiting on you',
      alert: true,
    },
    {
      to: '/staff/waiter/booking',
      icon: ClipboardList,
      title: 'Order for a booking',
      description: 'Look up a booking by code and take the order.',
    },
    {
      to: '/staff/activity',
      icon: History,
      title: 'My activity',
      description: 'What you have done today.',
    },
  ];
  return <HubPage title="My floor" cards={cards} />;
}

// ─── VIP host ────────────────────────────────────────────────────────────────

export function VipHub() {
  const { data: c } = useRoleCounters<Counters>();
  const cards: HubCard[] = [
    {
      to: '/staff/vip/booths',
      icon: MapPinned,
      title: 'Section map',
      description: 'Your booths. Tap one to send bottle service.',
      value: n(c, 'myBooths'),
    },
    {
      to: '/staff/vip/spend',
      icon: Target,
      title: 'Minimum spend',
      description: 'How each booth is tracking against its minimum.',
    },
    {
      to: '/staff/vip/orders',
      icon: ShoppingBag,
      title: 'My orders',
      description: 'Live orders on your booths.',
      value: n(c, 'activeOrders'),
    },
  ];
  return <HubPage title="VIP section" cards={cards} />;
}

// ─── Kitchen, bar, cellar: land straight on the tickets ─────────────────────

/** Overview for a kitchen or bar: the queue, the 86 list and, where it applies, stations. */
export function StationHub({ cfg }: { cfg: StationConfig }) {
  const { data: c } = useRoleCounters<Counters>();
  const preparing = n(c, 'preparing');
  const late = n(c, 'late');
  const cards: HubCard[] = [
    {
      to: `/staff/${cfg.key}/queue`,
      icon: ClipboardList,
      title: 'Queue',
      description: 'Incoming tickets. Start, finish and bump them.',
      value: n(c, 'newTickets'),
      hint: c
        ? `${preparing ?? 0} preparing${late ? ` · ${late} running late` : ''}`
        : undefined,
      alert: Boolean(late),
    },
    {
      to: `/staff/${cfg.key}/menu`,
      icon: UtensilsCrossed,
      title: '86 list',
      description: 'Mark items unavailable and bring them back.',
      value: n(c, 'itemsOff'),
      hint: 'Currently off the menu',
    },
    ...(cfg.stations
      ? [
          {
            to: `/staff/${cfg.key}/stations`,
            icon: MapPinned,
            title: 'My stations',
            description: 'Claim the tables you are covering.',
          },
        ]
      : []),
  ];
  return <HubPage title={cfg.title} cards={cards} />;
}

/** The ticket board itself, full width. */
export function StationQueue({ cfg }: { cfg: StationConfig }) {
  return <TicketBoard title={cfg.title} itemTypes={cfg.itemTypes} addOnAlert={cfg.addOnAlert} />;
}

// ─── Housekeeping ────────────────────────────────────────────────────────────

export function HousekeepingHub() {
  const { data: c } = useRoleCounters<Counters>();
  const mine = n(c, 'myRooms');
  const cards: HubCard[] = [
    {
      to: '/staff/housekeeping/rooms',
      icon: BedDouble,
      title: 'Rooms',
      description: 'Rooms to clean, and the ones you hold.',
      value: n(c, 'dirty'),
      hint: mine !== undefined ? `${mine} with you` : undefined,
      alert: true,
    },
    {
      to: '/staff/housekeeping/requests',
      icon: DoorOpen,
      title: 'Guest requests',
      description: 'Amenity and service requests for housekeeping.',
      value: n(c, 'requests'),
      alert: true,
    },
    {
      to: '/staff/housekeeping/grid',
      icon: Building2,
      title: 'Room grid',
      description: 'Every room and its status.',
      hint: c ? `${n(c, 'ready') ?? 0} ready · ${n(c, 'cleaning') ?? 0} being cleaned` : undefined,
    },
    {
      to: '/staff/housekeeping/issues',
      icon: Wrench,
      title: 'Reported issues',
      description: 'Problems reported on rooms.',
      value: n(c, 'outOfOrder'),
      hint: 'Out of order',
    },
  ];
  return <HubPage title="Housekeeping" cards={cards} />;
}

// ─── Guest services ──────────────────────────────────────────────────────────

const labelOf = (code: string) =>
  code
    .split('_')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ');

function useServiceNames() {
  const { data: services } = useQuery({
    queryKey: ['hotel-services-names'],
    queryFn: () => hotelServiceApi.list(undefined, true).catch(() => []),
    staleTime: 5 * 60_000,
  });
  // A lane is either a legacy shared name ("housekeeping") or `svc_<service id>`,
  // one lane per service. Never show the raw id to a person.
  return (code: string) => {
    const hit = services?.find((s) => s.routeTo === code || `svc_${s._id}` === code);
    if (hit) return hit.name;
    return code.startsWith('svc_') ? 'Service' : labelOf(code);
  };
}

export function ServicesHub() {
  const { staff } = useAuth();
  const departments = staff?.serviceDepartments ?? [];
  const { data: c } = useRoleCounters<Counters>();
  const nameOf = useServiceNames();

  // One lane means one place to work, so skip the hub.
  if (departments.length === 1) {
    return <Navigate to={`/staff/services/lane/${departments[0]}`} replace />;
  }
  if (departments.length === 0) {
    return (
      <div className="rounded-res-md border border-res-line bg-res-card p-5 text-center shadow-res-low">
        <p className="type-res-body font-semibold text-res-ink">No services assigned yet</p>
        <p className="type-res-small font-normal text-res-ink-muted">
          Ask your manager to assign you to services so guest requests show up here.
        </p>
      </div>
    );
  }
  const by = (c?.byDepartment ?? {}) as Record<string, number>;
  const cards: HubCard[] = departments.map((code) => ({
    to: `/staff/services/lane/${code}`,
    icon: ConciergeBell,
    title: nameOf(code),
    description: 'Requests waiting for this team.',
    value: c ? (by[code] ?? 0) : undefined,
    alert: true,
  }));
  return <HubPage title="Guest services" cards={cards} />;
}

export function ServicesLane() {
  const { code } = useParams();
  const { staff } = useAuth();
  const nameOf = useServiceNames();
  if (!code || !(staff?.serviceDepartments ?? []).includes(code)) {
    return <Navigate to="/staff/services" replace />;
  }
  return (
    <div className="space-y-4">
      <h1 className="type-res-h2 flex items-center gap-2 text-res-ink">
        <ConciergeBell className="h-5 w-5 text-res-brand" /> {nameOf(code)}
      </h1>
      <section className="rounded-res-md border border-res-line bg-res-card p-4 shadow-res-low">
        <ServiceRequestsQueue routeTo={code} />
      </section>
    </div>
  );
}

// ─── Cashier ─────────────────────────────────────────────────────────────────

export function CashierHub() {
  const { data: c } = useRoleCounters<Counters>();
  const tillOpen = c?.tillOpen === true;
  const cards: HubCard[] = [
    {
      to: '/staff/cashier/till',
      icon: Banknote,
      title: 'Till',
      description: 'Open your till, record drops and close with a count.',
      value: c ? (tillOpen ? money(n(c, 'cashTaken') ?? 0) : 'Closed') : undefined,
      hint: c ? (tillOpen ? 'Cash taken this till' : 'Open your till to start') : undefined,
    },
    {
      to: '/staff/cashier/settle',
      icon: Receipt,
      title: 'Orders to settle',
      description: 'Served orders waiting to be closed out.',
      value: n(c, 'toSettle'),
      alert: true,
    },
    {
      to: '/staff/cashier/stations',
      icon: Utensils,
      title: 'My stations',
      description: 'Claim the tables you are covering.',
    },
  ];
  return <HubPage title="Cashier" cards={cards} />;
}

