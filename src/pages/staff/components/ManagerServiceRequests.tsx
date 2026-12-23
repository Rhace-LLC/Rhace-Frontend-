import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { hotelServiceApi } from '@/services/hotelService.service';
import ServiceRequestsQueue from './ServiceRequestsQueue';

/**
 * Every guest service request across the hotel, newest first, with a filter per
 * service. Managers see what each team is holding and can move a request along.
 */
export default function ManagerServiceRequests() {
  const [lane, setLane] = useState<string | undefined>(undefined);
  const { data: services } = useQuery({
    queryKey: ['hotel-services-names'],
    queryFn: () => hotelServiceApi.list(undefined, true).catch(() => []),
    staleTime: 5 * 60_000,
  });

  // A lane is one service (`svc_<id>`) or a legacy shared name; list each once.
  const lanes = [...new Map((services ?? []).map((s) => [s.routeTo, s.name])).entries()];

  return (
    <div className="space-y-4">
      {lanes.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Service">
          {[[undefined, 'All services'] as const, ...lanes].map(([code, name]) => (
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
              {name}
            </button>
          ))}
        </div>
      )}
      <section className="rounded-res-md border border-res-line bg-res-card p-4 shadow-res-low">
        <ServiceRequestsQueue routeTo={lane} />
      </section>
    </div>
  );
}
