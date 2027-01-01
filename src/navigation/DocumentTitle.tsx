import { useEffect } from 'react';
import { matchPath, useLocation } from 'react-router-dom';

/**
 * Keeps the browser tab title in sync with the current route, e.g.
 * "Orders | Rhace Partner". The area suffix tells tabs from different
 * apps apart (public site, vendor dashboard, admin, staff).
 *
 * Rules are checked top to bottom and the first match wins, so specific
 * paths go before broad ones (`/dashboard/admin` before `/dashboard/:vertical`).
 */

type Params = Record<string, string | undefined>;
type TitleRule = [pattern: string, title: string | ((params: Params) => string)];

const PUBLIC = 'Rhace';
const PARTNER = 'Rhace Partner';
const ADMIN = 'Rhace Admin';
const STAFF = 'Rhace Staff';

const humanize = (slug = '') =>
  slug
    .split(/[-_]/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

const ADMIN_RULES: TitleRule[] = [
  ['/dashboard/admin', 'Admin Dashboard'],
  ['/dashboard/admin/vendors/*', 'Vendors'],
  ['/dashboard/admin/users', 'Users'],
  ['/dashboard/admin/reservations', 'Reservations'],
  ['/dashboard/admin/payments', 'Payments'],
  ['/dashboard/admin/reports', 'Reports'],
  ['/dashboard/admin/reviews', 'Reviews'],
  ['/dashboard/admin/settings', 'Settings'],
];

/** Vendor dashboard pages, relative to /dashboard/:vertical (restaurant | hotel | club). */
const VENDOR_PAGES: TitleRule[] = [
  ['', (p) => (p.vertical ? `${p.vertical[0].toUpperCase()}${p.vertical.slice(1)} Dashboard` : 'Dashboard')],
  ['payments', 'Payments'],
  ['payments/transactions', 'Transactions'],
  ['refunds', 'Refunds'],
  ['settlements', 'Settlements'],
  ['billing', 'Billing'],
  ['integrations', 'Integrations'],
  ['staffs', 'Staff'],
  ['staffs/all', 'All Staff'],
  ['staffs/shifts', 'Shifts'],
  ['staffs/reports', 'Staff Reports'],
  ['staffs/activity', 'Staff Activity'],
  ['reservation', 'Reservations'],
  ['reservations', 'Reservations'],
  ['bookings', 'Bookings'],
  ['orders', 'Orders'],
  ['menu', 'Menu'],
  ['menu/categories', 'Menu Categories'],
  ['menu/addons', 'Add-ons'],
  ['addons', 'Add-ons'],
  ['menu/drinks', 'Drinks'],
  ['drinks', 'Drinks'],
  ['menu/drink-categories', 'Drink Categories'],
  ['drinks/categories', 'Drink Categories'],
  ['add-drinks', 'Bottle Service'],
  ['menu/item/new', 'New Menu Item'],
  ['menu/items/:id/edit', 'Edit Menu Item'],
  ['table-qr', 'Table QR codes'],
  ['tables', 'Tables'],
  ['tables/layout', 'Floor Layout'],
  ['table', 'Tables'],
  ['table/layouts', 'Table Layouts'],
  ['rooms', 'Rooms'],
  ['rooms/layout', 'Room Layout'],
  ['room', 'Rooms'],
  ['room/layouts', 'Room Layouts'],
  ['inventory', 'Inventory'],
  ['inventory/new', 'Add inventory'],
  ['inventory/:blueprintId/edit', 'Edit inventory'],
  ['inventory/:blueprintId', 'Inventory'],
  ['timeline', 'Timeline'],
  ['settings', 'Settings'],
  ['settings/payments', 'Payment Settings'],
  ['profile', 'Profile'],
  ['notifications', 'Notifications'],
  ['linked-hotels', 'Linked Hotels'],
  ['services', 'Services'],
  ['services/categories', 'Service Categories'],
  ['services/bookings', 'Service Bookings'],
  ['outlets', 'Outlets'],
  ['zones', 'Zones'],
  ['ordering-rules', 'Ordering Rules'],
  ['outlet-orders', 'Outlet Orders'],
];

const STAFF_RULES: TitleRule[] = [
  ['/auth/staff', 'Staff Login'],
  ['/auth/staff/login', 'Staff Login'],
  ['/auth/staff/forgot-password', 'Forgot Password'],
  ['/auth/staff/reset-password', 'Reset Password'],
  ['/staff', 'Staff Home'],
  ['/staff/notifications', 'Notifications'],
  ['/staff/:role', ({ role }) => `${humanize(role)} Workspace`],
];

const PARTNER_PUBLIC_RULES: TitleRule[] = [
  ['/auth/vendor', 'Vendor Login'],
  ['/auth/vendor/login', 'Vendor Login'],
  ['/auth/vendor/signup', 'Vendor Sign Up'],
  ['/auth/vendor/forgot-password', 'Forgot Password'],
  ['/auth/vendor/reset-password', 'Reset Password'],
  ['/auth/vendor/otp', 'Verify Account'],
  ['/auth/vendor/onboarding', 'Profile'],
  ['/dashboard/hotel/addrooms', 'Add Rooms'],
  ['/vendor-staff/accept-invite', 'Accept Invite'],
];

const PUBLIC_RULES: TitleRule[] = [
  ['/', 'Book Restaurants, Hotels & Clubs'],
  ['/about', 'About'],
  ['/contact', 'Contact'],
  ['/faq', 'Help Center'],
  ['/terms', 'Terms'],
  ['/cookies', 'Cookie Policy'],
  ['/privacy-policy', 'Privacy Policy'],
  ['/partner', 'Partner with Rhace'],
  ['/discover', 'Discover'],
  ['/search', 'Search'],
  ['/auth/user/signup', 'Sign Up'],
  ['/auth/user/login', 'Login'],
  ['/auth/user/forgot-password', 'Forgot Password'],
  ['/auth/user/reset-password', 'Reset Password'],
  ['/auth/user/otp', 'Verify Account'],
  ['/auth/admin/login', 'Admin Login'],
  ['/menus/:id', 'Menu'],
  ['/restaurants/confirmation/:id', 'Booking Confirmed'],
  ['/clubs/confirmation/:id', 'Booking Confirmed'],
  ['/hotels/confirmation/:id', 'Booking Confirmed'],
  ['/restaurants/:id/reserve/:blueprintId', 'Reserve a Table'],
  ['/clubs/:id/reserve/:blueprintId', 'Reserve a Table'],
  ['/hotels/:id/reserve/:blueprintId', 'Reserve a Room'],
  ['/restaurants/:id', 'Restaurant'],
  ['/clubs/:id', 'Club'],
  ['/hotels/:id', 'Hotel'],
  ['/paystack/callback', 'Confirming Payment'],
  ['/payment/callback', 'Confirming Payment'],
  ['/q/:token', 'Opening…'],
  ['/t/:token', 'Order from your table'],
  ['/stay/resume', 'Your Stay'],
  ['/stay/:token', 'Your Stay'],
  ['/stay-payment/complete', 'Payment Complete'],
  // Signed-in user pages
  ['/bookings', 'My Bookings'],
  ['/bookings/:id', 'Booking Details'],
  ['/orders', 'My Orders'],
  ['/favorites', 'Favorites'],
  ['/preorder/:reservationId', 'Pre-order'],
  ['/order/:vendorId', 'Order'],
  ['/payments', 'Payments'],
  ['/notifications', 'Notifications'],
  ['/account-settings', 'Account Settings'],
  ['/book-reservation', 'Book a Reservation'],
];

const SECTIONS: { rules: TitleRule[]; suffix: string }[] = [
  { rules: ADMIN_RULES, suffix: ADMIN },
  { rules: STAFF_RULES, suffix: STAFF },
  { rules: PARTNER_PUBLIC_RULES, suffix: PARTNER },
  {
    rules: VENDOR_PAGES.map(([sub, title]) => [
      `/dashboard/:vertical${sub ? `/${sub}` : ''}`,
      title,
    ]),
    suffix: PARTNER,
  },
  { rules: PUBLIC_RULES, suffix: PUBLIC },
];

export function titleForPath(pathname: string): string {
  for (const { rules, suffix } of SECTIONS) {
    for (const [pattern, title] of rules) {
      const match = matchPath({ path: pattern, end: true }, pathname);
      if (match) {
        const page = typeof title === 'function' ? title(match.params) : title;
        return `${page} | ${suffix}`;
      }
    }
  }
  // Unknown path: name the area if we can tell, else the generic 404 title.
  if (pathname.startsWith('/dashboard/admin')) return ADMIN;
  if (pathname.startsWith('/dashboard')) return PARTNER;
  if (pathname.startsWith('/staff')) return STAFF;
  return `Page Not Found | ${PUBLIC}`;
}

export function DocumentTitle() {
  const { pathname } = useLocation();

  useEffect(() => {
    document.title = titleForPath(pathname);
  }, [pathname]);

  return null;
}

export default DocumentTitle;
