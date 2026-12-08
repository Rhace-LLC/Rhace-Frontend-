import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { getVendorOverview, type AdminVendorDto } from '@/services/admin.service';
import { typeOf } from '../vendors/vendorStage';

/** Pick venues by name; the saved value is their IDs. */
const VenuePicker = ({
  selected,
  onChange,
  disabled,
}: {
  selected: string[];
  onChange: (ids: string[]) => void;
  disabled: boolean;
}) => {
  const [venues, setVenues] = useState<AdminVendorDto[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    getVendorOverview().then(setVenues, () => setFailed(true));
  }, []);

  if (failed)
    return <p className="type-res-small text-red-700">Couldn't load the list of venues.</p>;
  if (!venues) return <p className="type-res-small text-slate-600">Loading venues…</p>;

  const needle = search.trim().toLowerCase();
  const shown = venues.filter((v) => v.businessName.toLowerCase().includes(needle));
  // A saved ID with no matching venue must stay visible, or it could never be removed.
  const unknown = selected.filter((id) => !venues.some((v) => v._id === id));

  const toggle = (id: string) =>
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  const row = (id: string, name: string, detail: string) => (
    <li key={id}>
      <label className="flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-res-surface">
        <input
          type="checkbox"
          checked={selected.includes(id)}
          onChange={() => toggle(id)}
          disabled={disabled}
          className="size-4 accent-res-brand"
        />
        <span className="type-res-body min-w-0 flex-1 truncate font-semibold text-res-ink">
          {name}
        </span>
        <span className="type-res-small text-slate-600">{detail}</span>
      </label>
    </li>
  );

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="type-res-body font-semibold text-res-ink">
          {selected.length} venue{selected.length === 1 ? '' : 's'} chosen
        </p>
        <label className="relative w-full sm:w-64">
          <span className="sr-only">Search venues</span>
          <Search
            className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-500"
            aria-hidden
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search venues"
            className="type-res-body h-11 w-full rounded-full bg-res-surface pr-4 pl-9 outline-none focus-visible:ring-2 focus-visible:ring-res-brand"
          />
        </label>
      </div>
      <ul className="mt-3 max-h-72 divide-y divide-res-line overflow-y-auto rounded-res-sm ring-1 ring-res-line">
        {unknown.map((id) => row(id, `Unknown venue (${id.slice(-6)})`, 'No longer on Rhace'))}
        {shown.map((v) => row(v._id, v.businessName || 'Unnamed business', typeOf(v).label))}
        {!shown.length && !unknown.length && (
          <li className="type-res-small p-4 text-slate-600">No venues match.</li>
        )}
      </ul>
    </div>
  );
};

export default VenuePicker;
