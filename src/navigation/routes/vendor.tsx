/* eslint-disable react-refresh/only-export-components */
import { lazy, Suspense } from 'react';
import type { ReactNode } from 'react';
import TableQrPage from '@/pages/vendor/shared/tableqr';
import { Navigate, useParams, type RouteObject } from 'react-router-dom';

import VendorProfilePage from '@/pages/vendor/shared/profile';
import { useAuth } from '@/contexts/AuthContext';

// Vendor Dashboard
import VendorDashboard from '@/pages/vendor/restaurant/dashboard';
import PaymentDashboard from '@/pages/vendor/shared/payments';
import { PaymentsTabRedirect } from '@/pages/vendor/shared/payments/components/PaymentsTabs';
import PaymentSettingsPage from '@/pages/vendor/shared/payments/PaymentSettings';
import CreateMenuItem from '@/pages/vendor/restaurant/menu/items/create';
import MenuDashboard from '@/pages/vendor/restaurant/menu';
import RestaurantSettings from '@/pages/vendor/restaurant/settings';
import RestaurantTableManagement from '@/pages/vendor/restaurant/tables';
import RestaurantFloorLayout from '@/pages/vendor/restaurant/tables/layout';
import StaffManagementSystem from '@/pages/vendor/shared/staff';
import VendorReservationsPage from '@/pages/vendor/shared/reservations';
import VendorOrdersPage from '@/pages/vendor/shared/orders';
import CategoriesPage from '@/pages/vendor/shared/catalog/CategoriesPage';
import AddOnsPage from '@/pages/vendor/shared/catalog/AddOnsPage';

// Staff Pages (individual tabs as standalone pages)
import AllStaffPage, {
  ShiftManagerPage,
  ReportsPage,
  ActivityPage,
} from '@/pages/vendor/shared/staff';

// Vendor - Club
import BottleServiceManager from '@/pages/vendor/club/drinks/add';
import ClubDashboard from '@/pages/vendor/club/dashboard';
import { DrinksTable } from '@/pages/vendor/club/drinks';
import ManageTables from '@/pages/vendor/club/tables';
import ClubFloorLayout from '@/pages/vendor/club/tables/layout';

// Vendor - Hotel
import AddRooms from '@/pages/vendor/hotel/rooms/add';
import HotelDashboard from '@/pages/vendor/hotel/dashboard';
import NotificationsPage from '@/pages/notifications';
import RoomsManagement from '@/pages/vendor/hotel/rooms';
import HotelRoomLayout from '@/pages/vendor/hotel/rooms/layout';
import HotelSettings from '@/pages/vendor/hotel/settings';
import ClubSettings from '@/pages/vendor/club/settings';
import HotelServicesPage from '@/pages/vendor/hotel/services';
import ServiceBookingsPage from '@/pages/vendor/hotel/services/bookings';
import HotelOutletsPage from '@/pages/vendor/hotel/outlets';
import HotelZonesPage from '@/pages/vendor/hotel/zones';
import HotelOrderingRulesPage from '@/pages/vendor/hotel/ordering-rules';
import HotelOutletOrdersPage from '@/pages/vendor/hotel/outlet-orders';
import BillingPage from '@/pages/vendor/shared/billing';
// Integrations is hidden for now: restore this import, its three routes and the sidebar links.
// import IntegrationsPage from '@/pages/vendor/shared/integrations';
import LinkedHotelsPage from '@/pages/vendor/restaurant/linked-hotels';

// Prototype (mock-backed) — lazy so the canvas engine stays out of the main bundle.
const PrototypeManageTableRestaurant = lazy(
  () => import('@/pages/vendor/prototype/restaurant/ManageTableRestaurant')
);
const PrototypeFloorPlanRestaurant = lazy(
  () => import('@/pages/vendor/prototype/restaurant/FloorPlanRestaurant')
);
const PrototypeManageTableClub = lazy(
  () => import('@/pages/vendor/prototype/club/ManageTableClub')
);
const PrototypeFloorPlanClub = lazy(() => import('@/pages/vendor/prototype/club/FloorPlanClub'));
const PrototypeManageRoomHotel = lazy(
  () => import('@/pages/vendor/prototype/hotel/ManageRoomHotel')
);
const BlueprintFormPage = lazy(() => import('@/features/floor-plan/components/BlueprintFormPage'));
const PrototypeFloorPlanHotel = lazy(() => import('@/pages/vendor/prototype/hotel/FloorPlanHotel'));
const PrototypeInventoryRestaurant = lazy(
  () => import('@/pages/vendor/prototype/restaurant/InventoryRestaurant')
);
const PrototypeInventoryClub = lazy(() => import('@/pages/vendor/prototype/club/InventoryClub'));
const PrototypeInventoryHotel = lazy(() => import('@/pages/vendor/prototype/hotel/InventoryHotel'));
const PrototypeTimelineRestaurant = lazy(
  () => import('@/pages/vendor/prototype/restaurant/TimelineRestaurant')
);
const PrototypeTimelineClub = lazy(() => import('@/pages/vendor/prototype/club/TimelineClub'));
const PrototypeTimelineHotel = lazy(() => import('@/pages/vendor/prototype/hotel/TimelineHotel'));

function PrototypeFallback() {
  return (
    <div className="flex h-[60vh] items-center justify-center text-sm text-gray-500">Loading…</div>
  );
}

function withSuspense(node: ReactNode) {
  return <Suspense fallback={<PrototypeFallback />}>{node}</Suspense>;
}

const dashboardRestaurantRoutes: RouteObject[] = [
  { path: 'restaurant', element: <VendorDashboard /> },
  { path: 'restaurant/payments', element: <PaymentDashboard /> },
  { path: 'restaurant/payments/transactions', element: <PaymentsTabRedirect tab="transactions" /> },
  { path: 'restaurant/refunds', element: <PaymentsTabRedirect tab="refunds" /> },
  { path: 'restaurant/settlements', element: <PaymentsTabRedirect tab="settlements" /> },
  { path: 'restaurant/billing', element: <BillingPage /> },
  // { path: 'restaurant/integrations', element: <IntegrationsPage /> },
  { path: 'restaurant/staffs', element: <StaffManagementSystem /> },
  { path: 'restaurant/staffs/all', element: <AllStaffPage /> },
  { path: 'restaurant/staffs/shifts', element: <ShiftManagerPage /> },
  { path: 'restaurant/staffs/reports', element: <ReportsPage /> },
  { path: 'restaurant/staffs/activity', element: <ActivityPage /> },
  { path: 'restaurant/reservation', element: <VendorReservationsPage vertical="restaurant" /> },
  { path: 'restaurant/orders', element: <VendorOrdersPage /> },
  { path: 'restaurant/menu', element: <MenuDashboard /> },
  { path: 'restaurant/menu/categories', element: <CategoriesPage kind="menu" /> },
  { path: 'restaurant/menu/addons', element: <AddOnsPage /> },
  { path: 'restaurant/menu/drinks', element: <DrinksTable vertical="restaurant" /> },
  { path: 'restaurant/menu/drink-categories', element: <CategoriesPage kind="drink" /> },
  { path: 'restaurant/menu/item/new', element: <CreateMenuItem /> },
  { path: 'restaurant/menu/items/:id/edit', element: <CreateMenuItem /> },
  { path: 'restaurant/table-qr', element: <TableQrPage /> },
  { path: 'restaurant/tables', element: <RestaurantTableManagement /> },
  { path: 'restaurant/tables/layout', element: <RestaurantFloorLayout /> },
  {
    path: 'restaurant/table',
    element: withSuspense(<PrototypeManageTableRestaurant />),
  },
  {
    path: 'restaurant/table/layouts',
    element: withSuspense(<PrototypeFloorPlanRestaurant />),
  },
  { path: 'restaurant/inventory/new', element: withSuspense(<BlueprintFormPage vertical="restaurant" />) },
  { path: 'restaurant/inventory/:blueprintId/edit', element: withSuspense(<BlueprintFormPage vertical="restaurant" />) },
  {
    path: 'restaurant/inventory',
    element: withSuspense(<PrototypeInventoryRestaurant />),
  },
  {
    path: 'restaurant/inventory/:blueprintId',
    element: withSuspense(<PrototypeInventoryRestaurant />),
  },
  {
    path: 'restaurant/timeline',
    element: withSuspense(<PrototypeTimelineRestaurant />),
  },
  { path: 'restaurant/settings', element: <RestaurantSettings /> },
  { path: 'restaurant/notifications', element: <NotificationsPage /> },
  { path: 'restaurant/profile', element: <VendorProfilePage /> },
  { path: 'restaurant/settings/payments', element: <PaymentSettingsPage /> },
  { path: 'restaurant/linked-hotels', element: <LinkedHotelsPage /> },
];

const hotelVendorRoutes: RouteObject[] = [
  { path: 'hotel', element: <HotelDashboard /> },
  { path: 'hotel/bookings', element: <VendorReservationsPage vertical="hotel" /> },
  { path: 'hotel/orders', element: <VendorOrdersPage /> },
  { path: 'hotel/rooms', element: <RoomsManagement /> },
  { path: 'hotel/rooms/layout', element: <HotelRoomLayout /> },
  { path: 'hotel/room', element: withSuspense(<PrototypeManageRoomHotel />) },
  {
    path: 'hotel/room/layouts',
    element: withSuspense(<PrototypeFloorPlanHotel />),
  },
  { path: 'hotel/inventory/new', element: withSuspense(<BlueprintFormPage vertical="hotel" />) },
  { path: 'hotel/inventory/:blueprintId/edit', element: withSuspense(<BlueprintFormPage vertical="hotel" />) },
  { path: 'hotel/inventory', element: withSuspense(<PrototypeInventoryHotel />) },
  {
    path: 'hotel/inventory/:blueprintId',
    element: withSuspense(<PrototypeInventoryHotel />),
  },
  { path: 'hotel/timeline', element: withSuspense(<PrototypeTimelineHotel />) },
  { path: 'hotel/payments', element: <PaymentDashboard /> },
  { path: 'hotel/payments/transactions', element: <PaymentsTabRedirect tab="transactions" /> },
  { path: 'hotel/refunds', element: <PaymentsTabRedirect tab="refunds" /> },
  { path: 'hotel/settlements', element: <PaymentsTabRedirect tab="settlements" /> },
  { path: 'hotel/billing', element: <BillingPage /> },
  // { path: 'hotel/integrations', element: <IntegrationsPage /> },
  { path: 'hotel/staffs', element: <StaffManagementSystem /> },
  { path: 'hotel/staffs/all', element: <AllStaffPage /> },
  { path: 'hotel/staffs/shifts', element: <ShiftManagerPage /> },
  { path: 'hotel/staffs/reports', element: <ReportsPage /> },
  { path: 'hotel/staffs/activity', element: <ActivityPage /> },
  { path: 'hotel/profile', element: <VendorProfilePage /> },
  { path: 'hotel/settings', element: <HotelSettings /> },
  { path: 'hotel/notifications', element: <NotificationsPage /> },
  { path: 'hotel/settings/payments', element: <PaymentSettingsPage /> },
  { path: 'hotel/services', element: <HotelServicesPage /> },
  { path: 'hotel/services/categories', element: <CategoriesPage kind="service" /> },
  { path: 'hotel/services/bookings', element: <ServiceBookingsPage /> },
  { path: 'hotel/outlets', element: <HotelOutletsPage /> },
  { path: 'hotel/zones', element: <HotelZonesPage /> },
  { path: 'hotel/ordering-rules', element: <HotelOrderingRulesPage /> },
  { path: 'hotel/outlet-orders', element: <HotelOutletOrdersPage /> },
];

const clubVendorRoutes: RouteObject[] = [
  { path: 'club', element: <ClubDashboard /> },
  { path: 'club/drinks', element: <DrinksTable vertical="club" /> },
  { path: 'club/drinks/categories', element: <CategoriesPage kind="drink" /> },
  { path: 'club/addons', element: <AddOnsPage /> },
  { path: 'club/table-qr', element: <TableQrPage /> },
  { path: 'club/tables', element: <ManageTables /> },
  { path: 'club/tables/layout', element: <ClubFloorLayout /> },
  { path: 'club/table', element: withSuspense(<PrototypeManageTableClub />) },
  {
    path: 'club/table/layouts',
    element: withSuspense(<PrototypeFloorPlanClub />),
  },
  { path: 'club/inventory/new', element: withSuspense(<BlueprintFormPage vertical="club" />) },
  { path: 'club/inventory/:blueprintId/edit', element: withSuspense(<BlueprintFormPage vertical="club" />) },
  { path: 'club/inventory', element: withSuspense(<PrototypeInventoryClub />) },
  {
    path: 'club/inventory/:blueprintId',
    element: withSuspense(<PrototypeInventoryClub />),
  },
  { path: 'club/timeline', element: withSuspense(<PrototypeTimelineClub />) },
  { path: 'club/reservations', element: <VendorReservationsPage vertical="club" /> },
  { path: 'club/orders', element: <VendorOrdersPage /> },
  { path: 'club/payments', element: <PaymentDashboard /> },
  { path: 'club/payments/transactions', element: <PaymentsTabRedirect tab="transactions" /> },
  { path: 'club/refunds', element: <PaymentsTabRedirect tab="refunds" /> },
  { path: 'club/settlements', element: <PaymentsTabRedirect tab="settlements" /> },
  { path: 'club/billing', element: <BillingPage /> },
  // { path: 'club/integrations', element: <IntegrationsPage /> },
  { path: 'club/staffs', element: <StaffManagementSystem /> },
  { path: 'club/staffs/all', element: <AllStaffPage /> },
  { path: 'club/staffs/shifts', element: <ShiftManagerPage /> },
  { path: 'club/staffs/reports', element: <ReportsPage /> },
  { path: 'club/staffs/activity', element: <ActivityPage /> },
  { path: 'club/add-drinks', element: <BottleServiceManager /> },
  { path: 'club/settings', element: <ClubSettings /> },
  { path: 'club/notifications', element: <NotificationsPage /> },
  { path: 'club/profile', element: <VendorProfilePage /> },
  { path: 'club/settings/payments', element: <PaymentSettingsPage /> },
  { path: 'club/linked-hotels', element: <LinkedHotelsPage /> },
];

// Routes that render outside the vendor dashboard shell.
export const vendorStandaloneRoutes: RouteObject[] = [
  // The onboarding wizard is now the Profile page; keep old links working.
  { path: '/auth/vendor/onboarding', element: <OnboardingRedirect /> },
  { path: '/dashboard/hotel/addrooms', element: <AddRooms /> },
];

function OnboardingRedirect() {
  const { vendor } = useAuth();
  const type = vendor?.vendorType;
  return <Navigate replace to={type ? `/dashboard/${type}/profile` : '/auth/vendor/login'} />;
}

function BlueprintRedirect({ to }: { to: string }) {
  const { blueprintId } = useParams();
  return <Navigate replace to={`${to}/${blueprintId ?? ''}`} />;
}

// These pages used to live under a "/prototype" suffix. Keep saved links and bookmarks working.
const legacyPrototypeRedirects: RouteObject[] = ['restaurant', 'hotel', 'club'].flatMap((v) => {
  const section = v === 'hotel' ? 'room' : 'table';
  const base = `/dashboard/${v}`;
  return [
    { path: `${v}/${section}/prototype`, element: <Navigate replace to={`${base}/${section}`} /> },
    { path: `${v}/${section}/layouts/prototype`, element: <Navigate replace to={`${base}/${section}/layouts`} /> },
    { path: `${v}/inventory/prototype`, element: <Navigate replace to={`${base}/inventory`} /> },
    { path: `${v}/inventory/prototype/:blueprintId`, element: <BlueprintRedirect to={`${base}/inventory`} /> },
    { path: `${v}/timeline/prototype`, element: <Navigate replace to={`${base}/timeline`} /> },
  ];
});

// Routes rendered inside the VendorLayout shell.
export const vendorDashboardRoutes: RouteObject[] = [
  ...dashboardRestaurantRoutes,
  ...hotelVendorRoutes,
  ...clubVendorRoutes,
  ...legacyPrototypeRedirects,
];
