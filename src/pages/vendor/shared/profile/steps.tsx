import { useEffect, useState } from 'react';
import { BadgeCheck, ImageIcon, Loader2, ShieldCheck } from 'lucide-react';
import { toast } from 'react-toastify';
import TagInput from '@/components/TagInput';
import { FormField, fieldClass } from '@/components/ui/form-field';
import { BusinessLogo } from '@/pages/vendor/shared/components/BusinessInfo';
import { GalleryEditor } from '@/pages/vendor/shared/components/GalleryEditor';
import { vendorProfileService, type ProfileVendor } from '@/services/vendorProfile.service';
import { Chip, StepActions, StepIntro } from './fields';
import {
  ACCOUNT_NUMBER_REGEX,
  AGE_POLICY_OPTIONS,
  CUISINE_OPTIONS,
  DAY_OPTIONS,
  PHONE_REGEX,
  URL_REGEX,
} from './options';

export interface StepProps {
  vendor: ProfileVendor;
  saving: boolean;
  /** Save this section; resolves true when the server accepted it. */
  onSave: (body: Record<string, unknown>) => Promise<boolean>;
}

const toggle = (list: string[], value: string) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

// ─── 1. Brand & photos ──────────────────────────────────────────────────────

export function BrandStep({ vendor, saving, onSave }: StepProps) {
  const [logo, setLogo] = useState<string | null>(vendor.logo ?? null);
  const [images, setImages] = useState<string[]>(vendor.profileImages ?? []);
  const short = Math.max(0, 5 - images.length);

  return (
    <>
      <StepIntro
        title="Brand & photos"
        text="Your logo and the photos guests see first on your listing"
      />
      <div className="space-y-6">
        <div className="space-y-2">
          <p className="type-res-body font-semibold text-res-ink">Logo</p>
          <BusinessLogo value={logo} onChange={setLogo} />
        </div>
        <div className="space-y-2">
          <p className="type-res-body flex items-center gap-1.5 font-semibold text-res-ink">
            <ImageIcon className="size-4 text-res-brand" strokeWidth={1.75} /> Gallery photos
          </p>
          <GalleryEditor
            value={images}
            onChange={setImages}
            hint="High-quality photos, ideally 1200×800px."
          />
          <p
            className={`type-res-small font-medium ${short > 0 ? 'text-amber-700' : 'text-res-brand'}`}
          >
            {short > 0
              ? `Add ${short} more photo${short === 1 ? '' : 's'} to go live (${images.length} of 5)`
              : `${images.length} photos added`}
          </p>
        </div>
      </div>
      <StepActions
        saving={saving}
        saveLabel="Save & continue"
        onSave={() => void onSave({ logo, profileImages: images })}
      />
    </>
  );
}

// ─── 2. Business details ────────────────────────────────────────────────────

export function BusinessStep({ vendor, saving, onSave }: StepProps) {
  const [form, setForm] = useState({
    businessName: vendor.businessName ?? '',
    businessDescription: vendor.businessDescription ?? '',
    phone: vendor.phone ?? '',
    website: vendor.website ?? '',
    address: vendor.address ?? '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (key: keyof typeof form, value: string) => setForm((p) => ({ ...p, [key]: value }));

  const submit = () => {
    const next: Record<string, string> = {};
    if (!form.businessName.trim()) next.businessName = 'Business name is required';
    if (form.phone.trim() && !PHONE_REGEX.test(form.phone.trim())) {
      next.phone = 'Enter a valid Nigerian number, e.g. +2348012345678';
    }
    if (form.website.trim() && !URL_REGEX.test(form.website.trim())) {
      next.website = 'Start with http:// or https://';
    }
    if (form.address.trim() && form.address.trim().length < 10) {
      next.address = 'Enter the full address (at least 10 characters)';
    }
    setErrors(next);
    if (Object.keys(next).length) {
      toast.warn('Please fix the highlighted fields.');
      return;
    }
    void onSave(form);
  };

  return (
    <>
      <StepIntro title="Business details" text="What guests see on your public page" />
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <FormField label="Business name" required error={errors.businessName}>
            <input
              className={fieldClass}
              value={form.businessName}
              onChange={(e) => set('businessName', e.target.value)}
            />
          </FormField>
          <FormField
            label="Phone number"
            required
            hint="Guests and the front desk use this to reach you"
            error={errors.phone}
          >
            <input
              type="tel"
              className={fieldClass}
              placeholder="e.g. 0803 000 0000"
              value={form.phone}
              onChange={(e) => set('phone', e.target.value)}
            />
          </FormField>
        </div>
        <FormField label="Website" hint="Optional" error={errors.website}>
          <input
            type="url"
            className={fieldClass}
            placeholder="https://yourbusiness.com"
            value={form.website}
            onChange={(e) => set('website', e.target.value)}
          />
        </FormField>
        <FormField
          label="About your business"
          required
          hint="Features, ambiance and what makes you special"
        >
          <textarea
            className={`${fieldClass} min-h-[110px] resize-y`}
            placeholder="Tell guests what to expect…"
            value={form.businessDescription}
            onChange={(e) => set('businessDescription', e.target.value)}
          />
        </FormField>
        <FormField
          label="Address"
          required
          hint="Full street address, city and state"
          error={errors.address}
        >
          <textarea
            className={`${fieldClass} min-h-[84px] resize-y`}
            value={form.address}
            onChange={(e) => set('address', e.target.value)}
          />
        </FormField>
      </div>
      <StepActions saving={saving} saveLabel="Save & continue" onSave={submit} />
    </>
  );
}

// ─── 3. Payout account ──────────────────────────────────────────────────────

export function PayoutStep({ vendor, saving, onSave }: StepProps) {
  const existing = vendor.paymentDetails ?? {};
  const hasAccount = Boolean(existing.accountNumber && existing.subaccountCode);
  const [changing, setChanging] = useState(!hasAccount);
  const [banks, setBanks] = useState<Array<{ name: string; code: string }>>([]);
  const [bankCode, setBankCode] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!changing || banks.length) return;
    vendorProfileService
      .banks()
      .then(setBanks)
      .catch(() => toast.error('Could not load the bank list'));
  }, [changing, banks.length]);

  const verify = async () => {
    if (!bankCode) return setError('Select a bank');
    if (!ACCOUNT_NUMBER_REGEX.test(accountNumber.trim())) {
      return setError('Account number must be exactly 10 digits');
    }
    setError('');
    setVerifying(true);
    setAccountName('');
    try {
      setAccountName(await vendorProfileService.verifyAccount(accountNumber.trim(), bankCode));
    } catch (err) {
      const message =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Verification failed. Please check the details and try again.';
      setError(message);
    } finally {
      setVerifying(false);
    }
  };

  const save = async () => {
    const bankName = banks.find((b) => b.code === bankCode)?.name ?? '';
    const ok = await onSave({
      bankCode,
      accountNumber: accountNumber.trim(),
      accountName,
      bankName,
    });
    if (ok) setChanging(false);
  };

  return (
    <>
      <StepIntro
        title="Payout account"
        text="Where your share of every online payment is sent. We verify the account name with your bank."
      />

      {hasAccount && !changing ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-res-sm bg-res-secondary px-5 py-4">
          <div className="flex items-center gap-3">
            <BadgeCheck className="size-6 text-res-brand" strokeWidth={1.75} />
            <div>
              <p className="type-res-body font-semibold text-res-ink">{existing.accountName}</p>
              <p className="type-res-small text-res-ink-muted">
                {existing.bankName} · •••• {String(existing.accountNumber).slice(-4)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setChanging(true)}
            className="type-res-small cursor-pointer rounded-full bg-res-card px-4 py-2 font-semibold text-res-ink shadow-res-low hover:text-res-brand"
          >
            Change account
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <FormField label="Bank" required>
              <select
                className={fieldClass}
                value={bankCode}
                onChange={(e) => {
                  setBankCode(e.target.value);
                  setAccountName('');
                }}
              >
                <option value="">{banks.length ? 'Select your bank' : 'Loading banks…'}</option>
                {banks.map((b) => (
                  <option key={b.code} value={b.code}>
                    {b.name}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Account number" required hint="10 digits">
              <input
                inputMode="numeric"
                maxLength={10}
                className={fieldClass}
                placeholder="0123456789"
                value={accountNumber}
                onChange={(e) => {
                  setAccountNumber(e.target.value.replace(/\D/g, ''));
                  setAccountName('');
                }}
              />
            </FormField>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void verify()}
              disabled={verifying || !bankCode || !accountNumber}
              className="type-res-body inline-flex cursor-pointer items-center gap-2 rounded-full bg-res-surface px-5 py-2.5 font-semibold text-res-ink transition-colors hover:text-res-brand disabled:cursor-not-allowed disabled:opacity-60"
            >
              {verifying ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <ShieldCheck className="size-4" strokeWidth={1.75} />
              )}
              Verify account
            </button>
            {accountName && (
              <span className="type-res-body inline-flex items-center gap-1.5 font-semibold text-res-brand">
                <BadgeCheck className="size-4" strokeWidth={1.75} /> {accountName}
              </span>
            )}
          </div>
          {error && <p className="type-res-small text-red-600">{error}</p>}

          <StepActions
            saving={saving}
            saveLabel="Save payout account"
            disabled={!accountName}
            onSave={() => void save()}
          />
          {hasAccount && (
            <button
              type="button"
              onClick={() => setChanging(false)}
              className="type-res-small cursor-pointer font-semibold text-res-ink-muted hover:text-res-ink"
            >
              Keep my current account
            </button>
          )}
        </div>
      )}
    </>
  );
}

// ─── 4. Venue details (per type) ────────────────────────────────────────────

export function VenueStep({ vendor, saving, onSave }: StepProps) {
  const type = vendor.vendorType;
  const [form, setForm] = useState({
    priceRange: vendor.priceRange ? String(vendor.priceRange) : '',
    offer: vendor.offer ?? '',
    openingTime: vendor.openingTime ?? '',
    closingTime: vendor.closingTime ?? '',
    operatingDays: (vendor.operatingDays ?? []) as string[],
    cuisines: (vendor.cuisines ?? []) as string[],
    slots: vendor.slots ? String(vendor.slots) : '',
    categories: (vendor.categories ?? []) as string[],
    dressCode: (vendor.dressCode ?? []) as string[],
    agePolicy: (vendor.agePolicy ?? 'all-ages') as string,
    entryFee: vendor.entryFee ? String(vendor.entryFee) : '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((p) => ({ ...p, [key]: value }));

  const submit = () => {
    const next: Record<string, string> = {};
    if (form.priceRange && Number(form.priceRange) < 100) {
      next.priceRange = 'Enter a valid minimum price (₦100 or more)';
    }
    if (form.openingTime && form.closingTime && form.openingTime >= form.closingTime) {
      next.closingTime = 'Closing time must be after opening time';
    }
    setErrors(next);
    if (Object.keys(next).length) {
      toast.warn('Please fix the highlighted fields.');
      return;
    }
    const base = { priceRange: Number(form.priceRange) || 0, offer: form.offer };
    if (type === 'restaurant') {
      void onSave({
        ...base,
        openingTime: form.openingTime,
        closingTime: form.closingTime,
        operatingDays: form.operatingDays,
        cuisines: form.cuisines,
      });
    } else if (type === 'club') {
      void onSave({
        ...base,
        openingTime: form.openingTime,
        closingTime: form.closingTime,
        operatingDays: form.operatingDays,
        slots: Number(form.slots) || 0,
        categories: form.categories,
        dressCode: form.dressCode,
        agePolicy: form.agePolicy,
        entryFee: Number(form.entryFee) || 0,
      });
    } else {
      void onSave(base);
    }
  };

  const hours = (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
      <FormField label="Opening time">
        <input
          type="time"
          className={fieldClass}
          value={form.openingTime}
          onChange={(e) => set('openingTime', e.target.value)}
        />
      </FormField>
      <FormField label="Closing time" error={errors.closingTime}>
        <input
          type="time"
          className={fieldClass}
          value={form.closingTime}
          onChange={(e) => set('closingTime', e.target.value)}
        />
      </FormField>
    </div>
  );

  const days = (
    <fieldset>
      <legend className="type-res-body mb-2 font-semibold text-res-ink">Days you're open</legend>
      <div className="flex flex-wrap gap-2">
        {DAY_OPTIONS.map(([value, label]) => (
          <Chip
            key={value}
            active={form.operatingDays.includes(value)}
            onClick={() => set('operatingDays', toggle(form.operatingDays, value))}
          >
            {label}
          </Chip>
        ))}
      </div>
    </fieldset>
  );

  return (
    <>
      <StepIntro
        title="Venue details"
        text={
          type === 'hotel'
            ? 'The headline price and promotion on your listing'
            : type === 'restaurant'
              ? 'Pricing, opening hours and what you serve'
              : 'Pricing, opening hours, entry and house rules'
        }
      />
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <FormField
            label={type === 'hotel' ? 'Starting price per night (₦)' : 'Starting price (₦)'}
            required
            hint="The “from” price shown on search results"
            error={errors.priceRange}
          >
            <input
              type="number"
              min={0}
              inputMode="numeric"
              className={fieldClass}
              placeholder="e.g. 5000"
              value={form.priceRange}
              onChange={(e) => set('priceRange', e.target.value)}
            />
          </FormField>
          <FormField label="Current offer" hint="Optional promotion shown on your listing">
            <input
              className={fieldClass}
              placeholder="e.g. Weekend discount, free breakfast"
              value={form.offer}
              onChange={(e) => set('offer', e.target.value)}
            />
          </FormField>
        </div>

        {type === 'restaurant' && (
          <>
            {hours}
            {days}
            <fieldset>
              <legend className="type-res-body mb-2 font-semibold text-res-ink">
                Cuisines you serve
              </legend>
              <div className="flex flex-wrap gap-2">
                {CUISINE_OPTIONS.map(([value, label]) => (
                  <Chip
                    key={value}
                    active={form.cuisines.includes(value)}
                    onClick={() => set('cuisines', toggle(form.cuisines, value))}
                  >
                    {label}
                  </Chip>
                ))}
              </div>
            </fieldset>
          </>
        )}

        {type === 'club' && (
          <>
            {hours}
            {days}
            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              <FormField label="Capacity (slots)" hint="How many guests you can host">
                <input
                  type="number"
                  min={0}
                  className={fieldClass}
                  value={form.slots}
                  onChange={(e) => set('slots', e.target.value)}
                />
              </FormField>
              <FormField label="Entry fee (₦)" hint="Leave empty for free entry">
                <input
                  type="number"
                  min={0}
                  className={fieldClass}
                  value={form.entryFee}
                  onChange={(e) => set('entryFee', e.target.value)}
                />
              </FormField>
              <FormField label="Age policy">
                <select
                  className={fieldClass}
                  value={form.agePolicy}
                  onChange={(e) => set('agePolicy', e.target.value)}
                >
                  {AGE_POLICY_OPTIONS.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>
            <TagInput
              label="Categories"
              placeholder="e.g. Lounge, Afrobeats night"
              tags={form.categories}
              onAdd={(t) =>
                !form.categories.includes(t) && set('categories', [...form.categories, t])
              }
              onRemove={(t) =>
                set(
                  'categories',
                  form.categories.filter((c) => c !== t)
                )
              }
            />
            <TagInput
              label="Dress code"
              placeholder="e.g. Smart casual"
              tags={form.dressCode}
              onAdd={(t) => !form.dressCode.includes(t) && set('dressCode', [...form.dressCode, t])}
              onRemove={(t) =>
                set(
                  'dressCode',
                  form.dressCode.filter((c) => c !== t)
                )
              }
            />
          </>
        )}
      </div>
      <StepActions saving={saving} saveLabel="Save details" onSave={submit} />
    </>
  );
}
