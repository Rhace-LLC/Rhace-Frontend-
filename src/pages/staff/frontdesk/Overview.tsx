import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  BedDouble,
  CalendarPlus,
  Clock,
  LayoutGrid,
  LogIn,
  LogOut,
  UserPlus,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { frontDeskService } from '@/services/frontdesk.service';
import { formatLongDay, todayKey } from '@/utils/dateTime';
import { primaryBtn } from './shared';

interface SectionCardProps {
  to: string;
  icon: LucideIcon;
  title: string;
  description: string;
  /** Headline number, shown when the data has loaded. */
  value?: number;
  hint?: string;
  /** Highlights the card when there is something that needs attention. */
  alert?: boolean;
}

function SectionCard({ to, icon: Icon, title, description, value, hint, alert }: SectionCardProps) {
  const needsAttention = alert && Number(value) > 0;
  return (
    <Link
      to={to}
      className={`group flex flex-col gap-3 rounded-res-md border bg-res-card p-4 shadow-res-low outline-none transition-shadow hover:shadow-res-high focus-visible:ring-2 focus-visible:ring-res-brand ${
        needsAttention ? 'border-res-danger' : 'border-res-line'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={`flex h-10 w-10 items-center justify-center rounded-res-md ${
            needsAttention ? 'bg-red-50 text-res-danger' : 'bg-res-secondary text-res-brand'
          }`}
        >
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        {value !== undefined && (
          <span className={`type-res-h1 ${needsAttention ? 'text-res-danger' : 'text-res-ink'}`}>{value}</span>
        )}
      </div>
      <div className="space-y-0.5">
        <h2 className="type-res-body font-semibold text-res-ink">{title}</h2>
        <p className="type-res-small font-normal text-res-ink-muted">{description}</p>
      </div>
      <p className="type-res-small mt-auto flex items-center gap-1 font-semibold text-res-brand">
        {hint ?? 'Open'} <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
      </p>
    </Link>
  );
}

export default function Overview() {
  const date = todayKey();
  const { data: c } = useQuery({
    queryKey: ['desk-counters', date],
    queryFn: () => frontDeskService.counters(date),
    refetchInterval: 30_000,
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="type-res-h2 text-res-ink">Front desk</h1>
          <p className="type-res-small font-normal text-res-ink-muted">{formatLongDay(new Date())}</p>
        </div>
        <Link to="/staff/frontdesk/new" className={`${primaryBtn} inline-flex items-center gap-1.5`}>
          <UserPlus className="h-4 w-4" /> New walk-in
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <SectionCard
          to="/staff/frontdesk/arrivals"
          icon={LogIn}
          title="Check-ins"
          description="Guests arriving. Search, sort and check them in."
          value={c?.arrivals.expected}
          hint={c ? `${c.arrivals.checkedIn} already in${c.arrivals.noShow ? ` · ${c.arrivals.noShow} no-show` : ''}` : undefined}
        />
        <SectionCard
          to="/staff/frontdesk/departures"
          icon={LogOut}
          title="Check-outs"
          description="Guests leaving. Settle the bill and check out."
          value={c?.departures.due}
          hint={c ? `${c.departures.checkedOut} checked out` : undefined}
        />
        <SectionCard
          to="/staff/frontdesk/departures?view=overdue"
          icon={Clock}
          title="Overdue"
          description="Guests still in the room past their check-out time."
          value={c?.departures.overdue}
          alert
        />
        <SectionCard
          to="/staff/frontdesk/inhouse"
          icon={Users}
          title="In-house"
          description="Everyone staying right now."
          value={c?.inHouse}
        />
        <SectionCard
          to="/staff/frontdesk/rooms"
          icon={BedDouble}
          title="Rooms"
          description="Every room, its status and who is in it."
        />
        <SectionCard
          to="/staff/frontdesk/extensions"
          icon={CalendarPlus}
          title="Extensions"
          description="Guests asking to stay longer."
          value={c?.pendingExtensions}
          hint="Waiting on you"
          alert
        />
        <SectionCard
          to="/staff/frontdesk/classic"
          icon={LayoutGrid}
          title="Classic view"
          description="The previous front desk workspace."
        />
      </div>
    </div>
  );
}
