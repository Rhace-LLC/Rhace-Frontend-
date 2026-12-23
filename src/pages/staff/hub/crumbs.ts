import type { CrumbConfig } from './types';

/** Trail labels for every role hub. One place, so a new section is one line. */
export const FRONT_DESK_CRUMBS: CrumbConfig = {
  homeLabel: 'Front desk',
  home: '/staff/frontdesk',
  sections: {
    arrivals: 'Check-ins',
    departures: 'Check-outs',
    inhouse: 'In-house',
    rooms: 'Rooms',
    extensions: 'Extensions',
    new: 'New walk-in',
    classic: 'Classic view',
  },
  detailLabels: { rooms: 'Room' },
  queryLabel: (section, search) =>
    section === 'departures' && search.get('view') === 'overdue' ? 'Overdue stays' : null,
};

export const WAITER_CRUMBS: CrumbConfig = {
  homeLabel: 'Waiter',
  home: '/staff/waiter',
  sections: {
    orders: 'Live orders',
    tables: 'My tables',
    calls: 'Calls & bills',
    booking: 'Order for a booking',
  },
};

export const VIP_CRUMBS: CrumbConfig = {
  homeLabel: 'VIP host',
  home: '/staff/vip',
  sections: { booths: 'Section map', spend: 'Minimum spend', orders: 'My orders' },
};

export const STATION_CRUMBS: Record<'kitchen' | 'bar' | 'cellar', CrumbConfig> = {
  kitchen: {
    homeLabel: 'Kitchen',
    home: '/staff/kitchen',
    sections: { queue: 'Queue', menu: '86 list' },
  },
  bar: {
    homeLabel: 'Bar',
    home: '/staff/bar',
    sections: { queue: 'Queue', menu: '86 list', stations: 'My stations' },
  },
  cellar: {
    homeLabel: 'Cellar',
    home: '/staff/cellar',
    sections: { queue: 'Queue', menu: '86 list', stations: 'My stations' },
  },
};

export const HOUSEKEEPING_CRUMBS: CrumbConfig = {
  homeLabel: 'Housekeeping',
  home: '/staff/housekeeping',
  sections: {
    rooms: 'Rooms',
    requests: 'Guest requests',
    grid: 'Room grid',
    issues: 'Reported issues',
  },
};

export const SERVICES_CRUMBS: CrumbConfig = {
  homeLabel: 'Guest services',
  home: '/staff/services',
  sections: { lane: 'Requests' },
  flatSections: ['lane'],
};

export const CASHIER_CRUMBS: CrumbConfig = {
  homeLabel: 'Cashier',
  home: '/staff/cashier',
  sections: { till: 'Till', settle: 'Orders to settle', stations: 'My stations' },
};

export const MANAGER_CRUMBS: CrumbConfig = {
  homeLabel: 'Manager',
  home: '/staff/manager',
  sections: {
    staff: 'All staff',
    shifts: 'Shifts',
    reports: 'Reports',
    activity: 'Activity',
    reservations: 'Reservations',
    inventory: 'All inventory',
    manage: 'Manage inventory',
    map: 'Reservations overview',
    canvas: 'Floor map',
    menu: 'Menu',
    drinks: 'Drinks',
    categories: 'Categories',
    addons: 'Add-ons',
    orders: 'Orders',
    requests: 'Service requests',
  },
  detailLabels: { menu: 'Item', drinks: 'Drink', inventory: 'Type' },
};
