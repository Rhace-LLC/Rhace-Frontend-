import { Link } from 'react-router-dom';
import { ArrowRight, UserRound } from 'lucide-react';

/**
 * Settings pages used to hold the logo, photos and business details. Those
 * live in Profile now; this points people there so nothing seems to be missing.
 */
export function MovedToProfileNote({
  vendorType,
}: {
  vendorType: 'hotel' | 'restaurant' | 'club';
}) {
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-res-md bg-res-secondary p-5">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-res-sm bg-res-card">
        <UserRound className="size-[18px] text-res-brand" strokeWidth={1.75} />
      </span>
      <p className="type-res-body min-w-[220px] flex-1 text-res-ink">
        <span className="font-semibold">Looking for your logo, photos or business details?</span>{' '}
        They now live in your Profile.
      </p>
      <Link
        to={`/dashboard/${vendorType}/profile`}
        className="type-res-body inline-flex items-center gap-2 rounded-full bg-res-brand px-5 py-2.5 font-semibold text-res-ink-inverted shadow-res-low transition-colors hover:bg-res-brand-hover"
      >
        Open Profile <ArrowRight className="size-4" strokeWidth={1.75} />
      </Link>
    </div>
  );
}
