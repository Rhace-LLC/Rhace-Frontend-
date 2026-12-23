import type { RouteObject } from 'react-router-dom';
import HubLayout from '../hub/HubLayout';
import { FRONT_DESK_CRUMBS } from '../hub/crumbs';
import Overview from './Overview';
import ReservationBoard from './ReservationBoard';
import RoomsBoard from './RoomsBoard';
import RoomPage from './RoomPage';
import WalkIn from './WalkIn';
import Extensions from './Extensions';
import FrontDeskWorkspace from '../components/FrontDeskWorkspace';

export const frontDeskRoutes: RouteObject = {
  path: '/staff/frontdesk',
  element: <HubLayout roles={['front_desk', 'manager']} crumbs={FRONT_DESK_CRUMBS} />,
  children: [
    { index: true, element: <Overview /> },
    { path: 'arrivals', element: <ReservationBoard mode="arrivals" /> },
    { path: 'departures', element: <ReservationBoard mode="departures" /> },
    { path: 'inhouse', element: <ReservationBoard mode="inhouse" /> },
    { path: 'rooms', element: <RoomsBoard /> },
    { path: 'rooms/:unitId', element: <RoomPage /> },
    { path: 'new', element: <WalkIn /> },
    { path: 'extensions', element: <Extensions /> },
    { path: 'classic', element: <FrontDeskWorkspace /> },
  ],
};
