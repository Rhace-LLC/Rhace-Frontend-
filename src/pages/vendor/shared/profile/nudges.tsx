import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Sparkles, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useVendorProfile } from './useVendorProfile';

const dashboardBase = (vendorType?: string) => `/dashboard/${vendorType ?? 'restaurant'}`;

/**
 * Banner for the top of each dashboard overview: progress, the next missing
 * step, and a way in. Disappears once the profile is complete.
 */
export function ProfileBanner() {
  const { vendor } = useAuth();
  const { data } = useVendorProfile(Boolean(vendor));
  const [dismissed, setDismissed] = useState(false);

  if (!data || data.completion.isLive || dismissed) return null;
  const { completion } = data;
  const next = completion.missing[0];
  const base = dashboardBase(data.vendor.vendorType);

  return (
    <div className="flex flex-wrap items-center gap-4 rounded-res-md bg-res-secondary p-5 shadow-res-low">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-res-sm bg-res-card">
        <Sparkles className="size-[18px] text-res-brand" strokeWidth={1.75} />
      </span>
      <div className="min-w-[220px] flex-1">
        <p className="type-res-h3 text-res-ink">
          Finish your profile to go live
          <span className="type-res-small ml-2 font-semibold text-res-brand">
            {completion.percent}%
          </span>
        </p>
        <p className="type-res-small text-res-ink-muted">
          {next ? `Next: ${next.label.toLowerCase()}` : 'Almost there'}
        </p>
        <div
          className="mt-2 h-1.5 max-w-sm overflow-hidden rounded-full bg-res-card"
          role="progressbar"
          aria-valuenow={completion.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Profile completion"
        >
          <div
            className="h-full rounded-full bg-res-brand"
            style={{ width: `${completion.percent}%` }}
          />
        </div>
      </div>
      <Link
        to={`${base}/profile${next ? `?step=${next.section}` : ''}`}
        className="type-res-body inline-flex items-center gap-2 rounded-full bg-res-brand px-5 py-2.5 font-semibold text-res-ink-inverted shadow-res-low transition-colors hover:bg-res-brand-hover"
      >
        Continue <ArrowRight className="size-4" strokeWidth={1.75} />
      </Link>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Hide for now"
        className="cursor-pointer rounded-full p-1.5 text-res-ink-muted transition-colors hover:text-res-ink"
      >
        <X className="size-4" />
      </button>
    </div>
  );
}

const welcomeKey = (vendorId: string) => `rhace.profileWelcomeSeen.${vendorId}`;

/**
 * One-time pop-up on a vendor's first dashboard visit. Never shown on the
 * Profile page itself, never blocks anything, and always has "Later".
 */
export function ProfileWelcomeModal() {
  const { vendor } = useAuth();
  const { pathname } = useLocation();
  const vendorId = vendor?._id ?? vendor?.id;
  const { data } = useVendorProfile(Boolean(vendorId));
  const [open, setOpen] = useState(false);

  const onProfilePage = pathname.endsWith('/profile');

  useEffect(() => {
    if (!vendorId || !data || data.completion.isLive || onProfilePage) return;
    if (localStorage.getItem(welcomeKey(vendorId))) return;
    setOpen(true);
  }, [vendorId, data, onProfilePage]);

  if (!open || !data) return null;

  const close = () => {
    if (vendorId) localStorage.setItem(welcomeKey(vendorId), '1');
    setOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-res-scrim p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-welcome-title"
        className="w-full max-w-md rounded-res-md bg-res-card p-8 text-center shadow-res-high"
      >
        <span className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-res-secondary">
          <Sparkles className="size-6 text-res-brand" strokeWidth={1.75} />
        </span>
        <h2 id="profile-welcome-title" className="type-res-h2 text-res-ink">
          Welcome to Rhace
        </h2>
        <p className="type-res-body mt-2 text-res-ink-muted">
          Your account is ready. Complete your profile (photos, details and payout account) so
          guests can find and book you. It only takes a few minutes, and you can save and come back
          any time.
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link
            to={`${dashboardBase(data.vendor.vendorType)}/profile`}
            onClick={close}
            className="type-res-body inline-flex items-center justify-center rounded-full bg-res-brand px-6 py-2.5 font-semibold text-res-ink-inverted shadow-res-low transition-colors hover:bg-res-brand-hover"
          >
            Complete my profile
          </Link>
          <button
            type="button"
            onClick={close}
            className="type-res-body cursor-pointer rounded-full bg-res-surface px-6 py-2.5 font-semibold text-res-ink transition-colors hover:text-res-brand"
          >
            Later
          </button>
        </div>
      </div>
    </div>
  );
}

/** Small "60%" chip for menus; renders nothing once the profile is complete. */
export function ProfileProgressChip() {
  const { vendor } = useAuth();
  const { data } = useVendorProfile(Boolean(vendor));
  if (!data || data.completion.isLive) return null;
  return (
    <span className="type-res-small ml-auto rounded-full bg-res-secondary px-2 py-0.5 font-semibold text-res-brand">
      {data.completion.percent}%
    </span>
  );
}
