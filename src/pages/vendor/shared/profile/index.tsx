import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  Check,
  CreditCard,
  Image as ImageIcon,
  Store,
  type LucideIcon,
} from 'lucide-react';
import { toast } from 'react-toastify';
import DashboardPageHeader from '@/components/dashboard/DashboardPageHeader';
import { useAuth } from '@/contexts/AuthContext';
import {
  PROFILE_QUERY_KEY,
  vendorProfileService,
  type ProfileResponse,
  type ProfileSection,
  type VenueType,
} from '@/services/vendorProfile.service';
import { BrandStep, BusinessStep, PayoutStep, VenueStep } from './steps';
import { useVendorProfile } from './useVendorProfile';

const STEPS: Array<{ id: ProfileSection; title: string; icon: LucideIcon }> = [
  { id: 'brand', title: 'Brand & photos', icon: ImageIcon },
  { id: 'business', title: 'Business details', icon: Building2 },
  { id: 'payout', title: 'Payout account', icon: CreditCard },
  { id: 'venue', title: 'Venue details', icon: Store },
];

const TYPE_CHOICES: Array<[VenueType, string]> = [
  ['hotel', 'Hotel'],
  ['restaurant', 'Restaurant'],
  ['club', 'Club'],
];

/**
 * The vendor profile: what used to be the onboarding wizard. Four steps that
 * each save on their own, so a vendor can stop and come back at any time.
 */
const VendorProfilePage = () => {
  const { setVendor } = useAuth();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const { data, isLoading, isError } = useVendorProfile();

  const requested = params.get('step') as ProfileSection | null;
  const [step, setStep] = useState<ProfileSection>(
    STEPS.some((s) => s.id === requested) ? (requested as ProfileSection) : 'brand'
  );

  const apply = (next: ProfileResponse) => {
    queryClient.setQueryData(PROFILE_QUERY_KEY, next);
    setVendor(next.vendor as never);
  };

  const goTo = (id: ProfileSection) => {
    setStep(id);
    setParams(id === 'brand' ? {} : { step: id }, { replace: true });
  };

  const save = useMutation({
    mutationFn: ({ section, body }: { section: ProfileSection; body: Record<string, unknown> }) =>
      vendorProfileService.save(section, body),
    onSuccess: (res, { section }) => {
      apply(res);
      toast.success('Saved');
      const at = STEPS.findIndex((s) => s.id === section);
      if (at < STEPS.length - 1) goTo(STEPS[at + 1].id);
    },
    onError: (error) => {
      toast.error(
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Could not save. Please try again.'
      );
    },
  });

  const chooseType = useMutation({
    mutationFn: (type: VenueType) => vendorProfileService.setType(type),
    onSuccess: apply,
    onError: () => toast.error('Could not set your venue type.'),
  });

  if (isLoading) {
    return <div className="p-8 text-sm text-res-ink-muted">Loading your profile…</div>;
  }
  if (isError || !data) {
    return <div className="p-8 text-sm text-red-600">Could not load your profile.</div>;
  }

  const { vendor, completion } = data;

  // Older accounts created before the venue type moved to signup.
  if (!vendor.vendorType) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8 md:px-6">
        <DashboardPageHeader
          title="What kind of venue do you run?"
          subtitle="This sets up the right tools for you. It can't be changed later."
        />
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {TYPE_CHOICES.map(([value, label]) => (
            <button
              key={value}
              type="button"
              disabled={chooseType.isPending}
              onClick={() => chooseType.mutate(value)}
              className="type-res-h3 cursor-pointer rounded-res-md bg-res-card p-8 text-res-ink shadow-res-medium transition-all hover:text-res-brand hover:shadow-res-high disabled:opacity-60"
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    );
  }

  const saving = save.isPending;
  const onSave = (section: ProfileSection) => async (body: Record<string, unknown>) => {
    try {
      await save.mutateAsync({ section, body });
      return true;
    } catch {
      return false;
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 md:px-6 lg:px-8">
      <DashboardPageHeader
        title="Profile"
        subtitle="Everything guests see about your business. Save a step at any time and come back later."
      />

      {/* Progress */}
      <div className="mt-6 rounded-res-md bg-res-card p-6 shadow-res-medium">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="type-res-h3 text-res-ink">
            {completion.isLive
              ? 'Your profile is complete'
              : `Profile ${completion.percent}% complete`}
          </p>
          {completion.isLive && (
            <span className="type-res-small rounded-full bg-res-secondary px-3 py-1 font-semibold text-res-brand">
              Live on Rhace
            </span>
          )}
        </div>
        <div
          className="mt-3 h-2 overflow-hidden rounded-full bg-res-surface"
          role="progressbar"
          aria-valuenow={completion.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Profile completion"
        >
          <div
            className="h-full rounded-full bg-res-brand transition-all"
            style={{ width: `${completion.percent}%` }}
          />
        </div>
        {!completion.isLive && (
          <ul className="type-res-small mt-3 space-y-1 text-res-ink-muted">
            {completion.missing.map((m) => (
              <li key={m.label}>
                <button
                  type="button"
                  onClick={() => goTo(m.section)}
                  className="cursor-pointer text-left hover:text-res-brand"
                >
                  • {m.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Stepper */}
      <nav aria-label="Profile steps" className="mt-6 grid grid-cols-2 gap-2 md:grid-cols-4">
        {STEPS.map(({ id, title, icon: Icon }) => {
          const done = completion.sections[id];
          const active = step === id;
          return (
            <button
              key={id}
              type="button"
              aria-current={active ? 'step' : undefined}
              onClick={() => goTo(id)}
              className={`flex cursor-pointer items-center gap-2.5 rounded-res-sm px-4 py-3 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-res-brand ${
                active
                  ? 'bg-res-brand text-res-ink-inverted shadow-res-low'
                  : 'bg-res-card text-res-ink shadow-res-low hover:text-res-brand'
              }`}
            >
              <span
                className={`flex size-7 shrink-0 items-center justify-center rounded-full ${
                  active
                    ? 'bg-white/20'
                    : done
                      ? 'bg-res-secondary text-res-brand'
                      : 'bg-res-surface text-res-ink-muted'
                }`}
              >
                {done ? (
                  <Check className="size-4" strokeWidth={2} />
                ) : (
                  <Icon className="size-4" strokeWidth={1.75} />
                )}
              </span>
              <span className="type-res-body font-semibold">{title}</span>
            </button>
          );
        })}
      </nav>

      <section className="mt-4 rounded-res-md bg-res-card p-6 shadow-res-medium md:p-8">
        {step === 'brand' && (
          <BrandStep key={vendor._id} vendor={vendor} saving={saving} onSave={onSave('brand')} />
        )}
        {step === 'business' && (
          <BusinessStep
            key={vendor._id}
            vendor={vendor}
            saving={saving}
            onSave={onSave('business')}
          />
        )}
        {step === 'payout' && (
          <PayoutStep
            key={vendor._id}
            vendor={vendor}
            saving={saving}
            onSave={onSave('payout')}
            payoutChange={data.payoutChange}
          />
        )}
        {step === 'venue' && (
          <VenueStep key={vendor._id} vendor={vendor} saving={saving} onSave={onSave('venue')} />
        )}
      </section>
    </div>
  );
};

export default VendorProfilePage;
