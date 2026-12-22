import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ConciergeBell } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { hotelServiceApi } from '@/services/hotelService.service';
import { formatLongDay } from '@/utils/dateTime';
import ServiceRequestsQueue from './ServiceRequestsQueue';

const label = (code: string) =>
  code
    .split('_')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ');

/**
 * Dashboard for hotel service staff (spa, laundry, concierge…). The server
 * already limits the feed to the departments this person is assigned; the
 * chips only narrow it further.
 */
export default function ServiceStaffWorkspace() {
  const { staff } = useAuth();
  const departments = staff?.serviceDepartments ?? [];
  const [lane, setLane] = useState<string | undefined>(undefined);
  // Lane codes are per service; show the service name instead of the code.
  const { data: services } = useQuery({
    queryKey: ['hotel-services-names'],
    queryFn: () => hotelServiceApi.list(undefined, true).catch(() => []),
    staleTime: 5 * 60_000,
  });
  const nameOf = (code: string) => services?.find((s) => s.routeTo === code)?.name ?? label(code);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="type-res-h2 flex items-center gap-2 text-res-ink">
          <ConciergeBell className="h-6 w-6 text-res-brand" /> Guest services
        </h1>
        <p className="type-res-small font-normal text-res-ink-muted">{formatLongDay(new Date())}</p>
      </div>

      {departments.length === 0 ? (
        <div className="rounded-res-md border border-res-line bg-res-card p-5 text-center shadow-res-low">
          <p className="type-res-body font-semibold text-res-ink">No services assigned yet</p>
          <p className="type-res-small font-normal text-res-ink-muted">
            Ask your manager to assign you to services so guest requests show up here.
          </p>
        </div>
      ) : (
        <>
          {departments.length > 1 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Department">
              {[undefined, ...departments].map((code) => (
                <button
                  key={code ?? 'all'}
                  type="button"
                  aria-pressed={lane === code}
                  onClick={() => setLane(code)}
                  className={`type-res-small cursor-pointer rounded-full px-4 py-2 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-res-brand ${
                    lane === code
                      ? 'bg-res-brand text-res-ink-inverted'
                      : 'bg-res-card text-res-ink shadow-res-low hover:bg-res-surface'
                  }`}
                >
                  {code ? nameOf(code) : 'All'}
                </button>
              ))}
            </div>
          )}
          <section className="rounded-res-md border border-res-line bg-res-card p-4 shadow-res-low">
            <ServiceRequestsQueue routeTo={lane} />
          </section>
        </>
      )}
    </div>
  );
}
