import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

const HOME = '/staff/frontdesk';

/** Where each page sits, so the trail can show the way back. */
const CRUMBS: Record<string, { label: string }> = {
  arrivals: { label: 'Check-ins' },
  departures: { label: 'Check-outs' },
  inhouse: { label: 'In-house' },
  rooms: { label: 'Rooms' },
  extensions: { label: 'Extensions' },
  new: { label: 'New walk-in' },
  classic: { label: 'Classic view' },
};

function Breadcrumb({ pathname, search }: { pathname: string; search: string }) {
  const [section, detail] = pathname.replace(/\/+$/, '').slice(HOME.length + 1).split('/');
  const current = CRUMBS[section];
  if (!current) return null;
  const trail: { label: string; to?: string }[] = [{ label: 'Front desk', to: HOME }];
  if (detail) {
    trail.push({ label: current.label, to: `${HOME}/${section}` }, { label: section === 'rooms' ? 'Room' : 'Details' });
  } else if (section === 'departures' && new URLSearchParams(search).get('view') === 'overdue') {
    trail.push({ label: current.label, to: `${HOME}/departures` }, { label: 'Overdue stays' });
  } else {
    trail.push({ label: current.label });
  }
  return (
    <nav aria-label="Breadcrumb">
      <ol className="type-res-small flex flex-wrap items-center gap-1.5 font-normal text-res-ink-muted">
        {trail.map((item, index) => (
          <li key={item.label} className="flex items-center gap-1.5">
            {index > 0 && <ChevronRight className="h-3.5 w-3.5" aria-hidden />}
            {item.to ? (
              <Link to={item.to} className="font-semibold text-res-brand hover:underline">
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className="font-semibold text-res-ink">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Shell for the desk: a sub-nav plus a routed page. Front desk and managers only. */
export default function FrontDeskLayout() {
  const { staff } = useAuth();
  const { pathname, search } = useLocation();
  const allowed = staff?.role === 'front_desk' || staff?.role === 'manager';
  if (!allowed) return <Navigate to="/staff" replace />;
  return (
    <div className="space-y-5">
      <Breadcrumb pathname={pathname} search={search} />
      <Outlet />
    </div>
  );
}
