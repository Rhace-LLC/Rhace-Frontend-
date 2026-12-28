import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BedDouble, CalendarPlus, Clock, LogIn, LogOut, UserPlus, Users } from 'lucide-react';
import { frontDeskService } from '@/services/frontdesk.service';
import { todayKey } from '@/utils/dateTime';
import HubPage from '../hub/HubPage';
import { primaryBtn } from './shared';
import { useSafetyPoll } from '@/realtime';
import { useDeskRealtime } from './useDeskRealtime';

export default function Overview() {
  const date = todayKey();
  useDeskRealtime();
  const poll = useSafetyPoll(30_000);
  const { data: c } = useQuery({
    queryKey: ['desk-counters', date],
    queryFn: () => frontDeskService.counters(date),
    refetchInterval: poll,
  });

  return (
    <HubPage
      title="Front desk"
      action={
        <Link to="/staff/frontdesk/new" className={`${primaryBtn} inline-flex items-center gap-1.5`}>
          <UserPlus className="h-4 w-4" /> New walk-in
        </Link>
      }
      cards={[
        {
          to: '/staff/frontdesk/arrivals',
          icon: LogIn,
          title: 'Check-ins',
          description: 'Guests arriving. Search, sort and check them in.',
          value: c?.arrivals.expected,
          hint: c
            ? `${c.arrivals.checkedIn} already in${c.arrivals.noShow ? ` · ${c.arrivals.noShow} no-show` : ''}`
            : undefined,
        },
        {
          to: '/staff/frontdesk/departures',
          icon: LogOut,
          title: 'Check-outs',
          description: 'Guests leaving. Settle the bill and check out.',
          value: c?.departures.due,
          hint: c ? `${c.departures.checkedOut} checked out` : undefined,
        },
        {
          to: '/staff/frontdesk/departures?view=overdue',
          icon: Clock,
          title: 'Overdue',
          description: 'Guests still in the room past their check-out time.',
          value: c?.departures.overdue,
          alert: true,
        },
        {
          to: '/staff/frontdesk/inhouse',
          icon: Users,
          title: 'In-house',
          description: 'Everyone staying right now.',
          value: c?.inHouse,
        },
        {
          to: '/staff/frontdesk/rooms',
          icon: BedDouble,
          title: 'Rooms',
          description: 'Every room, its status and who is in it.',
        },
        {
          to: '/staff/frontdesk/extensions',
          icon: CalendarPlus,
          title: 'Extensions',
          description: 'Guests asking to stay longer.',
          value: c?.pendingExtensions,
          hint: 'Waiting on you',
          alert: true,
        },
      ]}
    />
  );
}
