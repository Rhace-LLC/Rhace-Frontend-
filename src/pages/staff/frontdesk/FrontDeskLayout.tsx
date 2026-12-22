import { NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { frontDeskService } from '@/services/frontdesk.service';
import { todayKey } from '@/utils/dateTime';

const TABS = [
  { to: '/staff/frontdesk', label: 'Overview', end: true },
  { to: '/staff/frontdesk/arrivals', label: 'Check-ins' },
  { to: '/staff/frontdesk/departures', label: 'Check-outs' },
  { to: '/staff/frontdesk/inhouse', label: 'In-house' },
  { to: '/staff/frontdesk/rooms', label: 'Rooms' },
  { to: '/staff/frontdesk/extensions', label: 'Extensions', badge: true },
  { to: '/staff/frontdesk/classic', label: 'Classic view' },
];

/** Shell for the desk: a sub-nav plus a routed page. Front desk and managers only. */
export default function FrontDeskLayout() {
  const { staff } = useAuth();
  const { pathname } = useLocation();
  const allowed = staff?.role === 'front_desk' || staff?.role === 'manager';
  const counters = useQuery({
    queryKey: ['desk-counters', todayKey()],
    queryFn: () => frontDeskService.counters(todayKey()),
    refetchInterval: 30_000,
    enabled: allowed,
  });
  if (!allowed) return <Navigate to="/staff" replace />;
  const pending = counters.data?.pendingExtensions ?? 0;

  return (
    <div className="space-y-5">
      {/* The Overview page shows these sections as cards, so the pills only appear on the pages below it. */}
      {pathname.replace(/\/$/, '') !== '/staff/frontdesk' && (
        <nav aria-label="Front desk" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
          {TABS.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                `type-res-small flex shrink-0 items-center gap-2 rounded-full px-4 py-2 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-res-brand ${
                  isActive
                    ? 'bg-res-brand text-res-ink-inverted'
                    : 'bg-res-card text-res-ink shadow-res-low hover:bg-res-surface'
                }`
              }
            >
              {tab.label}
              {tab.badge && pending > 0 && (
                <span className="rounded-full bg-res-danger px-1.5 text-[11px] leading-5 text-white">
                  {pending}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      )}
      <Outlet />
    </div>
  );
}
