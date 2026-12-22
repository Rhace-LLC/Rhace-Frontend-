import { useQuery } from '@tanstack/react-query';
import { hotelServiceApi, type HotelServiceItemDto } from '@/services/hotelService.service';

/**
 * Which services and amenities a service-staff member handles. Requests for the
 * chosen ones appear on their dashboard. The saved value is each service's lane
 * code (`routeTo`), so staff stay linked to a service even if it is renamed.
 */
export default function DepartmentPicker({
  value,
  onChange,
}: {
  value: string[];
  onChange: (next: string[]) => void;
}) {
  const { data, isLoading } = useQuery({
    queryKey: ['hotel-services-for-staff'],
    queryFn: () => hotelServiceApi.list(undefined, false),
  });
  const items = data ?? [];
  const toggle = (code: string) =>
    onChange(value.includes(code) ? value.filter((c) => c !== code) : [...value, code]);

  const group = (title: string, list: HotelServiceItemDto[]) =>
    list.length === 0 ? null : (
      <div className="space-y-1.5">
        <p className="type-res-small font-semibold text-res-ink-muted">{title}</p>
        <div className="flex flex-wrap gap-2">
          {list.map((item) => {
            const on = value.includes(item.routeTo);
            return (
              <button
                key={item._id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(item.routeTo)}
                className={`type-res-small cursor-pointer rounded-full border px-3 py-1.5 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-res-brand ${
                  on
                    ? 'border-res-brand bg-res-secondary text-res-brand'
                    : 'border-res-line bg-res-card text-res-ink hover:bg-res-surface'
                }`}
              >
                {item.name}
              </button>
            );
          })}
        </div>
      </div>
    );

  return (
    <fieldset className="space-y-3">
      <legend className="type-res-small mb-1.5 block font-medium text-res-ink-muted">Services and amenities</legend>
      {isLoading ? (
        <div className="h-10 animate-pulse rounded-res-sm bg-res-surface" />
      ) : items.length === 0 ? (
        <p className="type-res-small font-normal text-res-ink-muted">
          No services or amenities yet. Create them under Services, then assign them here.
        </p>
      ) : (
        <>
          {group('Amenities', items.filter((i) => i.kind === 'amenity'))}
          {group('Experiences', items.filter((i) => i.kind === 'experience'))}
        </>
      )}
    </fieldset>
  );
}
