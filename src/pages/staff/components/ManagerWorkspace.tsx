import { useTableCallAlerts } from '@/features/orders/realtime';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useRoleCounters } from '../hub/useRoleCounters';
import SectionCard from '../hub/SectionCard';
import {
  Activity,
  BarChart3,
  Boxes,
  ConciergeBell,
  CalendarClock,
  ChefHat,
  ClipboardList,
  LayoutGrid,
  Map,
  Martini,
  PenTool,
  Receipt,
  Users,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useManagerVertical, type VenueVertical } from './useManagerVertical';
import {
  hotelPlugin,
  nightclubPlugin,
  restaurantPlugin,
  PrototypeFloorPlanView,
  PrototypeManageView,
  PrototypeInventoryManager,
  PrototypeTimelineView,
} from '@/features/floor-plan';
import { VendorReservationsPage } from '@/pages/vendor/shared/reservations';
import { AllStaffTab } from '@/pages/vendor/shared/staff/AllStaffTab';
import DashboardPageHeader from '@/components/dashboard/DashboardPageHeader';
import { ShiftManagerTab } from '@/pages/vendor/shared/staff/ShiftManagerTab';
import { ReportsTab } from '@/pages/vendor/shared/staff/ReportsTab';
import { ActivityTab } from '@/pages/vendor/shared/staff/ActivityTab';
import { ManagerOrdersTab } from './ManagerOrdersTab';
import ManagerServiceRequests from './ManagerServiceRequests';
import HotelOutletOrdersPage from '@/pages/vendor/hotel/outlet-orders';
import MenuDashboard from '@/pages/vendor/restaurant/menu';
import CreateMenu from '@/pages/vendor/restaurant/menu/items/create';
import { DrinksTable } from '@/pages/vendor/club/drinks';
import BottleServiceManager from '@/pages/vendor/club/drinks/add';
import CategoriesPage from '@/pages/vendor/shared/catalog/CategoriesPage';
import AddOnsPage from '@/pages/vendor/shared/catalog/AddOnsPage';
import { formatLongDay } from '@/utils/dateTime';

type ManagerTab =
  | 'allStaff'
  | 'shifts'
  | 'reports'
  | 'activity'
  | 'reservations'
  | 'inventory'
  | 'manage'
  | 'map'
  | 'canvas'
  | 'menu'
  | 'menuItemNew'
  | 'menuItemEdit'
  | 'drinks'
  | 'addDrinks'
  | 'categories'
  | 'addons'
  | 'orders'
  | 'requests';

const PLUGINS = {
  hotel: hotelPlugin,
  club: nightclubPlugin,
  restaurant: restaurantPlugin,
} as const;

interface HubLink {
  tab: ManagerTab;
  title: string;
  sub: string;
  /** Wording that differs by venue type (rooms in a hotel, tables elsewhere). */
  subs?: Partial<Record<VenueVertical, string>>;
  icon: typeof Users;
  verticals: VenueVertical[];
}

const LINKS: HubLink[] = [
  {
    tab: 'allStaff',
    title: 'All staff',
    sub: 'Team members, roles and invites',
    icon: Users,
    verticals: ['hotel', 'club', 'restaurant'],
  },
  {
    tab: 'shifts',
    title: 'Shifts',
    sub: 'Rota, clock-ins and cover',
    icon: CalendarClock,
    verticals: ['hotel', 'club', 'restaurant'],
  },
  {
    tab: 'reports',
    title: 'Reports',
    sub: 'Sales, attendance and activity',
    icon: BarChart3,
    verticals: ['hotel', 'club', 'restaurant'],
  },
  {
    tab: 'activity',
    title: 'Activity',
    sub: 'What the team did, in plain words',
    icon: Activity,
    verticals: ['hotel', 'club', 'restaurant'],
  },
  {
    tab: 'reservations',
    title: 'Reservations',
    sub: 'Bookings, check-ins and payments',
    icon: ClipboardList,
    verticals: ['hotel', 'club', 'restaurant'],
  },
  {
    tab: 'inventory',
    title: 'All inventory',
    sub: 'Everything you offer, by type',
    subs: {
      hotel: 'Every room type and the rooms in it',
      club: 'Every table type and the tables in it',
      restaurant: 'Every table type and the tables in it',
    },
    icon: Boxes,
    verticals: ['hotel', 'club', 'restaurant'],
  },
  {
    tab: 'manage',
    title: 'Manage inventory',
    sub: 'Status and details, unit by unit',
    subs: {
      hotel: 'Rooms: type, housekeeping status and current guest',
      club: 'VIP tables: minimum spend, live spend and host',
      restaurant: 'Tables: capacity, meal stage and time seated',
    },
    icon: LayoutGrid,
    verticals: ['hotel', 'club', 'restaurant'],
  },
  {
    tab: 'map',
    title: 'Reservations overview',
    sub: 'Live timeline of bookings',
    icon: Map,
    verticals: ['hotel', 'club', 'restaurant'],
  },
  {
    tab: 'canvas',
    title: 'Floor map',
    sub: 'See and edit the floor map',
    icon: PenTool,
    verticals: ['hotel', 'club', 'restaurant'],
  },
  {
    tab: 'menu',
    title: 'Menu',
    sub: 'Dishes, prices and availability',
    icon: ChefHat,
    verticals: ['restaurant'],
  },
  {
    tab: 'drinks',
    title: 'Drinks',
    sub: 'Drinks, sets and availability',
    icon: Martini,
    verticals: ['restaurant', 'club'],
  },
  {
    tab: 'categories',
    title: 'Categories',
    sub: 'Menu and drink groupings',
    icon: LayoutGrid,
    verticals: ['restaurant', 'club'],
  },
  {
    tab: 'addons',
    title: 'Add-ons',
    sub: 'Extras guests can add',
    icon: ChefHat,
    verticals: ['restaurant'],
  },
  {
    tab: 'orders',
    title: 'Orders',
    sub: 'Pre-orders and table orders',
    // A hotel does not cook. Its orders are the food and drinks its guests order
    // from the linked restaurants; guest service requests have their own page.
    subs: { hotel: 'Food and drink orders from your linked restaurants' },
    icon: Receipt,
    verticals: ['hotel', 'club', 'restaurant'],
  },
  {
    tab: 'requests',
    title: 'Service requests',
    sub: 'Amenity and service requests from guests',
    icon: ConciergeBell,
    verticals: ['hotel'],
  },
];

const HOME = '/staff/manager';

/** The URL each section lives at. */
function pathForTab(tab: ManagerTab, id?: string): string {
  switch (tab) {
    case 'allStaff':
      return `${HOME}/staff`;
    case 'menuItemNew':
      return `${HOME}/menu/new`;
    case 'menuItemEdit':
      return `${HOME}/menu/${id ?? ''}`;
    case 'addDrinks':
      return `${HOME}/drinks/bottle-sets`;
    default:
      return `${HOME}/${tab}`;
  }
}

/** Read the section (and any item id) back out of the URL. */
function tabFromPath(pathname: string): { tab: ManagerTab | null; id?: string } {
  const [a, b] = pathname.replace(/\/+$/, '').slice(HOME.length + 1).split('/');
  if (!a) return { tab: null };
  if (a === 'staff') return { tab: 'allStaff' };
  if (a === 'menu' && b === 'new') return { tab: 'menuItemNew' };
  if (a === 'menu' && b) return { tab: 'menuItemEdit', id: b };
  if (a === 'drinks' && b === 'bottle-sets') return { tab: 'addDrinks' };
  return LINKS.some((l) => l.tab === a) ? { tab: a as ManagerTab } : { tab: null };
}

const SECTION_TITLES: Record<ManagerTab, string> = {
  allStaff: 'All staff',
  shifts: 'Shifts',
  reports: 'Reports',
  activity: 'Activity',
  reservations: 'Reservations',
  inventory: 'All inventory',
  manage: 'Manage inventory',
  map: 'Reservations overview',
  canvas: 'Floor map',
  menu: 'Menu',
  menuItemNew: 'Add dish',
  menuItemEdit: 'Edit dish',
  drinks: 'Drinks',
  addDrinks: 'Bottle sets',
  categories: 'Categories',
  addons: 'Add-ons',
  orders: 'Orders',
  requests: 'Service requests',
};

const VALID_TABS = new Set<string>([
  ...LINKS.map((l) => l.tab),
  'menuItemNew',
  'menuItemEdit',
  'addDrinks',
]);

/**
 * Manager hub: no ops board, no ticket queue — the venue's management
 * sections rendered right here under ?tab=, so a staff login never has to
 * enter the vendor dashboard shell (which would strand it on auth).
 */
export default function ManagerWorkspace() {
  useTableCallAlerts();
  const { staff } = useAuth();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const { data: counters } = useRoleCounters<Record<string, number>>();
  const vertical = useManagerVertical();

  // Old links used /staff/manager?tab=…; send them to the section's own page.
  const legacy = new URLSearchParams(search);
  const legacyTab = legacy.get('tab');
  const { tab, id: editId } = tabFromPath(pathname);

  const openTab = (next: ManagerTab, params?: Record<string, string>) =>
    navigate(pathForTab(next, params?.id));
  const cardValue = (tab: ManagerTab): { value?: number; hint?: string; alert?: boolean } => {
    if (!counters) return {};
    if (tab === 'allStaff') return { value: counters.onShift, hint: 'On shift now' };
    if (tab === 'shifts') return { value: counters.onShift, hint: 'Clocked in' };
    if (tab === 'activity') return { value: counters.attention, hint: 'Needs attention today', alert: true };
    if (tab === 'orders') return { value: counters.openOrders, hint: 'Open now' };
    if (tab === 'requests') return { value: counters.serviceRequests, hint: 'Waiting on a team', alert: true };
    if (tab === 'reservations') return { value: counters.pendingReservations, hint: 'Upcoming' };
    return {};
  };
  if (legacyTab && VALID_TABS.has(legacyTab)) {
    return <Navigate to={pathForTab(legacyTab as ManagerTab, legacy.get('id') ?? undefined)} replace />;
  }
  const visibleLinks = vertical ? LINKS.filter((l) => l.verticals.includes(vertical)) : [];

  return (
    <div className="space-y-5">
      {!tab ? (
        <>
          <div>
            <h1 className="type-res-h2 text-res-ink">
              {staff?.name ? `Welcome, ${staff.name.split(' ')[0]}` : 'Manager'}
            </h1>
            <p className="type-res-body mt-1 font-normal text-res-ink-muted">
              {formatLongDay(new Date())} · everything you oversee, in one place.
            </p>
          </div>

          {!vertical ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="h-28 animate-pulse rounded-res-md bg-res-card shadow-res-low"
                />
              ))}
            </div>
          ) : (
            <nav
              aria-label="Manager pages"
              className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
            >
              {visibleLinks.map((link) => (
                <SectionCard
                  key={link.tab}
                  to={pathForTab(link.tab)}
                  icon={link.icon}
                  title={link.title}
                  description={link.subs?.[vertical] ?? link.sub}
                  {...cardValue(link.tab)}
                />
              ))}
            </nav>
          )}
        </>
      ) : (
        <>
          {/* All staff draws its own header, with its buttons beside it. */}
          {tab !== 'allStaff' && !(tab === 'orders' && vertical === 'hotel') && (
            <h1 className="type-res-h2 -mt-2 text-res-ink">{SECTION_TITLES[tab]}</h1>
          )}
          {!vertical ? (
            <div className="h-64 animate-pulse rounded-res-lg bg-res-card shadow-res-low" />
          ) : (
            <>
              {tab === 'allStaff' && (
                <AllStaffTab
                  vertical={vertical}
                  header={(actions) => (
                    <DashboardPageHeader
                      title={SECTION_TITLES.allStaff}
                      subtitle="Manage your team members, roles, and invitations."
                      actions={actions}
                    />
                  )}
                />
              )}
              {tab === 'shifts' && <ShiftManagerTab vertical={vertical} />}
              {tab === 'reports' && <ReportsTab vertical={vertical} />}
              {tab === 'activity' && <ActivityTab />}
              {tab === 'reservations' && <VendorReservationsPage vertical={vertical} />}
              {tab === 'inventory' && <PrototypeInventoryManager plugin={PLUGINS[vertical]} />}
              {tab === 'manage' && (
                <PrototypeManageView
                  plugin={PLUGINS[vertical]}
                  floorPlanPath={`${HOME}/canvas`}
                  inventoryPath={`${HOME}/inventory`}
                  description={
                    LINKS.find((l) => l.tab === 'manage')?.subs?.[vertical] ?? 'Manage your inventory.'
                  }
                />
              )}
              {tab === 'map' && <PrototypeTimelineView plugin={PLUGINS[vertical]} />}
              {tab === 'canvas' && <PrototypeFloorPlanView plugin={PLUGINS[vertical]} />}
              {tab === 'menu' && (
                <MenuDashboard
                  vendorId={staff?.vendor}
                  onCreateItem={() => openTab('menuItemNew')}
                  onEditItem={(id) => openTab('menuItemEdit', { id })}
                />
              )}
              {tab === 'menuItemNew' && <CreateMenu onDone={() => openTab('menu')} />}
              {tab === 'menuItemEdit' && (
                <CreateMenu editId={editId} onDone={() => openTab('menu')} />
              )}
              {tab === 'drinks' && (
                <DrinksTable
                  vendorId={staff?.vendor}
                  vertical={vertical === 'restaurant' ? 'restaurant' : 'club'}
                  onAddBottleSet={vertical === 'club' ? () => openTab('addDrinks') : undefined}
                />
              )}
              {tab === 'addDrinks' && <BottleServiceManager vendorId={staff?.vendor} />}
              {tab === 'categories' && (
                <div className="space-y-5">
                  {vertical === 'restaurant' && <CategoriesPage kind="menu" />}
                  <CategoriesPage kind="drink" />
                </div>
              )}
              {tab === 'addons' && <AddOnsPage />}
              {tab === 'orders' &&
                (vertical === 'hotel' ? (
                  <HotelOutletOrdersPage />
                ) : (
                  <ManagerOrdersTab unitNoun="Table" />
                ))}
              {tab === 'requests' && <ManagerServiceRequests />}
            </>
          )}
        </>
      )}
    </div>
  );
}
