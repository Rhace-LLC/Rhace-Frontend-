import { Navigate, type RouteObject } from 'react-router-dom';
import HubLayout from '../hub/HubLayout';
import {
  CASHIER_CRUMBS,
  HOUSEKEEPING_CRUMBS,
  MANAGER_CRUMBS,
  SERVICES_CRUMBS,
  STATION_CRUMBS,
  VIP_CRUMBS,
} from '../hub/crumbs';
import WaiterWorkspace from '../components/WaiterWorkspace';
import WaiterCalls from '../components/WaiterCalls';
import VipHostWorkspace from '../components/VipHostWorkspace';
import Item86Panel from '../components/Item86Panel';
import MyStationsCard from '../components/MyStationsCard';
import HousekeepingWorkspace from '../components/HousekeepingWorkspace';
import TillPanel from '../components/TillPanel';
import CashierQueue from '../components/CashierQueue';
import ManagerWorkspace from '../components/ManagerWorkspace';
import ManagerBlueprintForm from '../components/ManagerBlueprintForm';
import {
  CashierHub,
  HousekeepingHub,
  ServicesHub,
  ServicesLane,
  StationHub,
  StationQueue,
  VipHub,
  WaiterHub,
  WaiterLayout,
} from './RoleHubs';
import { STATION_CONFIGS, type StationConfig } from './stations';

const stationRoutes = (cfg: StationConfig): RouteObject => ({
  path: `/staff/${cfg.key}`,
  element: <HubLayout roles={[cfg.role]} crumbs={STATION_CRUMBS[cfg.key]} />,
  children: [
    { index: true, element: <StationHub cfg={cfg} /> },
    { path: 'queue', element: <StationQueue cfg={cfg} /> },
    { path: 'menu', element: <Item86Panel kinds={cfg.stock} /> },
    ...(cfg.stations ? [{ path: 'stations', element: <MyStationsCard unitType="table" /> }] : []),
  ],
});

// ─── Routes ──────────────────────────────────────────────────────────────────

/**
 * Every role hub. Static prefixes, so they win over the generic `/staff/:role`
 * workspace, which is left only for roles without a hub.
 */
export const roleHubRoutes: RouteObject[] = [
  {
    path: '/staff/waiter',
    element: <WaiterLayout />,
    children: [
      { index: true, element: <WaiterHub /> },
      { path: 'orders', element: <WaiterWorkspace section="orders" /> },
      { path: 'tables', element: <WaiterWorkspace section="tables" /> },
      { path: 'booking', element: <WaiterWorkspace section="booking" /> },
      { path: 'calls', element: <WaiterCalls /> },
    ],
  },
  {
    path: '/staff/vip',
    element: <HubLayout roles={['vip_host']} crumbs={VIP_CRUMBS} />,
    children: [
      { index: true, element: <VipHub /> },
      { path: 'booths', element: <VipHostWorkspace section="booths" /> },
      { path: 'spend', element: <VipHostWorkspace section="spend" /> },
      { path: 'orders', element: <VipHostWorkspace section="orders" /> },
    ],
  },
  ...STATION_CONFIGS.map(stationRoutes),
  {
    path: '/staff/housekeeping',
    element: <HubLayout roles={['housekeeping']} crumbs={HOUSEKEEPING_CRUMBS} />,
    children: [
      { index: true, element: <HousekeepingHub /> },
      { path: 'rooms', element: <HousekeepingWorkspace section="rooms" /> },
      { path: 'requests', element: <HousekeepingWorkspace section="requests" /> },
      { path: 'grid', element: <HousekeepingWorkspace section="grid" /> },
      { path: 'issues', element: <HousekeepingWorkspace section="issues" /> },
    ],
  },
  {
    path: '/staff/services',
    element: <HubLayout roles={['service_staff']} crumbs={SERVICES_CRUMBS} />,
    children: [
      { index: true, element: <ServicesHub /> },
      // `/lane` alone is not a page; send it to the hub instead of a 404.
      { path: 'lane', element: <Navigate to="/staff/services" replace /> },
      { path: 'lane/:code', element: <ServicesLane /> },
    ],
  },
  {
    path: '/staff/cashier',
    element: <HubLayout roles={['cashier']} crumbs={CASHIER_CRUMBS} />,
    children: [
      { index: true, element: <CashierHub /> },
      { path: 'till', element: <TillPanel /> },
      { path: 'settle', element: <CashierQueue /> },
      { path: 'stations', element: <MyStationsCard unitType="table" /> },
    ],
  },
  {
    path: '/staff/manager',
    element: <HubLayout roles={['manager']} crumbs={MANAGER_CRUMBS} />,
    children: [
      { index: true, element: <ManagerWorkspace /> },
      // Add / edit a room or table type, on pages of the manager's own.
      { path: 'inventory/new', element: <ManagerBlueprintForm /> },
      { path: 'inventory/:blueprintId/edit', element: <ManagerBlueprintForm /> },
      { path: '*', element: <ManagerWorkspace /> },
    ],
  },
];
