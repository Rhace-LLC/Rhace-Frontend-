import { Navigate, Outlet, useLocation, useOutletContext } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import Breadcrumb from './Breadcrumb';
import type { CrumbConfig } from './types';

/**
 * Shell shared by every role hub: a role guard, the breadcrumb, then the routed
 * page. The guard is a courtesy; every write is still authorised server-side.
 */
export default function HubLayout({
  roles,
  crumbs,
  wide,
}: {
  roles: string[];
  crumbs: CrumbConfig;
  /** Drop the vertical rhythm for full-screen boards. */
  wide?: boolean;
}) {
  const { staff } = useAuth();
  const { pathname, search } = useLocation();
  // Pass the staff layout's context (shift state) on to the pages below.
  const context = useOutletContext();
  if (!staff?.role || !roles.includes(staff.role)) return <Navigate to="/staff" replace />;
  return (
    <div className={wide ? 'space-y-3' : 'space-y-5'}>
      <Breadcrumb config={crumbs} pathname={pathname} search={search} />
      <Outlet context={context} />
    </div>
  );
}
