import type { RouteObject } from 'react-router-dom';

import StaffProtectedRoute from '@/components/StaffProtectedRoute';
import StaffLayout from '@/pages/staff/layout';
import StaffHome from '@/pages/staff';
import StaffWorkspace from '@/pages/staff/workspace';
import NotificationsPage from '@/pages/notifications';
import MyActivityPage from '@/pages/staff/MyActivity';
import { frontDeskRoutes } from '@/pages/staff/frontdesk';
import { roleHubRoutes } from '@/pages/staff/hubs';

/** Staff workspace app (role-gated). Rendered outside the vendor dashboard shell. */
export const staffRoutes: RouteObject[] = [
  {
    element: <StaffProtectedRoute />,
    children: [
      {
        element: <StaffLayout />,
        children: [
          { path: '/staff', element: <StaffHome /> },
          // Static, so it wins over /staff/:role.
          { path: '/staff/notifications', element: <NotificationsPage /> },
          { path: '/staff/activity', element: <MyActivityPage /> },
          // Nested desk pages; static prefix, so it wins over /staff/:role.
          frontDeskRoutes,
          // One hub per role, each with its own sub-pages.
          ...roleHubRoutes,
          { path: '/staff/:role', element: <StaffWorkspace /> },
        ],
      },
    ],
  },
];
