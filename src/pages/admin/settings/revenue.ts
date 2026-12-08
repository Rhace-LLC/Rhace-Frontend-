/** Rules and wording for the platform money settings. Mirrors the server rules. */
import type { FeeBearer, PaymentProviderId, RevenueSettings } from '@/services/admin.service';

export const MAX_PLATFORM_PERCENTAGE = 30;
export const EXAMPLE_AMOUNT = 100_000;
const FEE_BEARERS: FeeBearer[] = ['customer', 'vendor', 'platform', 'split'];

export const BEARERS: Record<FeeBearer, { label: string; description: string }> = {
  customer: {
    label: 'The customer',
    description: 'Added on top, so the venue and Rhace each keep their full share.',
  },
  vendor: { label: 'The venue', description: "Taken out of the venue's share." },
  platform: { label: 'Rhace', description: "Taken out of Rhace's share." },
  split: {
    label: 'Half each',
    description: 'Venue and Rhace pay half each. Works only with Monnify alone, no backup.',
  },
};

/** Who may join a monthly plan. */
export type PlanAccess = 'off' | 'some' | 'all';

export const ACCESS: Record<PlanAccess, { label: string; description: string }> = {
  off: { label: 'Nobody', description: 'No new venue can switch to a monthly plan.' },
  some: { label: 'Chosen venues', description: 'Only the venues you pick below can switch.' },
  all: { label: 'Every venue', description: 'Any venue can switch from its Billing page.' },
};

export interface RevenueForm {
  platform: string;
  bearer: FeeBearer;
  provider: PaymentProviderId;
  fallback: boolean;
  stripe: boolean;
  access: PlanAccess;
  cohort: string[];
}

export const accessOf = (data: RevenueSettings): PlanAccess =>
  data.subscriptionEnabled ? 'all' : data.subscriptionCohort?.length ? 'some' : 'off';

export const formFrom = (data: RevenueSettings): RevenueForm => ({
  platform: String(data.platformPercentage),
  bearer: data.feeBearer,
  // Stripe is chosen by currency, never as the naira provider.
  provider: data.activeProvider === 'stripe' ? 'paystack' : data.activeProvider,
  fallback: data.providerFallback,
  stripe: data.stripeEnabled,
  access: accessOf(data),
  cohort: data.subscriptionCohort ?? [],
});

export function parsePlatform(raw: string): { value: number } | { error: string } {
  if (raw.trim() === '') return { error: 'Enter a percentage.' };
  const value = Number(raw);
  if (!Number.isFinite(value)) return { error: 'Enter a number.' };
  if (value < 0 || value > MAX_PLATFORM_PERCENTAGE)
    return { error: `Must be between 0 and ${MAX_PLATFORM_PERCENTAGE}.` };
  if (Math.round(value * 100) !== value * 100) return { error: 'At most 2 decimal places.' };
  return { value };
}

export const percent = (n: number) => `${Math.round(n * 100) / 100}%`;

export const naira = (n: number) =>
  `₦${Number(n || 0).toLocaleString('en-NG', { maximumFractionDigits: 2 })}`;

/** Local-card estimate: 1.5% + ₦100 (₦100 waived under ₦2,500), capped at ₦2,000. */
const estimateGatewayFee = (amount: number) =>
  Math.min(amount * 0.015 + (amount >= 2500 ? 100 : 0), 2000);

export function splitExample(amount: number, platformPct: number, bearer: FeeBearer) {
  const fee = estimateGatewayFee(amount);
  const share = (whoPays: FeeBearer) =>
    bearer === whoPays ? fee : bearer === 'split' ? fee / 2 : 0;
  return {
    fee,
    customerPays: amount + (bearer === 'customer' ? fee : 0),
    vendorNet: (amount * (100 - platformPct)) / 100 - share('vendor'),
    platformNet: (amount * platformPct) / 100 - share('platform'),
  };
}

export const ngnProviders = (data: RevenueSettings) =>
  data.providers.filter((p) => (p.currencies ?? ['NGN']).includes('NGN'));

export const providerLabel = (data: RevenueSettings, id: PaymentProviderId | undefined) =>
  data.providers.find((p) => p.id === id)?.label ?? id ?? '—';

/**
 * Same rule as the server: without gateway parity only "customer"; otherwise
 * the bearers every provider a payment could be routed to can settle.
 */
export function selectableBearers(
  data: RevenueSettings,
  active: PaymentProviderId,
  fallback: boolean
): FeeBearer[] {
  if (!data.gatewayBearerParity) return ['customer'];
  const routable = ngnProviders(data).filter((p) => p.id === active || (fallback && p.configured));
  return FEE_BEARERS.filter((b) => routable.every((p) => p.supportedFeeBearers.includes(b)));
}

export interface Change {
  section: 'fees' | 'providers' | 'plans';
  label: string;
  from: string;
  to: string;
}

const onOff = (on: boolean) => (on ? 'On' : 'Off');

/** What saving would change, in plain words. Empty means nothing to save. */
export function changesBetween(data: RevenueSettings, form: RevenueForm): Change[] {
  const before = formFrom(data);
  const parsed = parsePlatform(form.platform);
  const out: Change[] = [];
  const add = (section: Change['section'], label: string, from: string, to: string) =>
    out.push({ section, label, from, to });

  if (!('value' in parsed) || parsed.value !== data.platformPercentage)
    add('fees', 'Rhace commission', percent(data.platformPercentage), `${form.platform || '—'}%`);
  if (form.bearer !== data.feeBearer)
    add('fees', 'Card fee paid by', BEARERS[data.feeBearer].label, BEARERS[form.bearer].label);
  if (form.provider !== data.activeProvider)
    add(
      'providers',
      'Naira provider',
      providerLabel(data, data.activeProvider),
      providerLabel(data, form.provider)
    );
  if (form.fallback !== data.providerFallback)
    add('providers', 'Backup provider', onOff(data.providerFallback), onOff(form.fallback));
  if (form.stripe !== data.stripeEnabled)
    add('providers', 'Foreign currency', onOff(data.stripeEnabled), onOff(form.stripe));
  if (form.access !== before.access)
    add('plans', 'Who can join monthly', ACCESS[before.access].label, ACCESS[form.access].label);
  else if (
    form.access === 'some' &&
    [...form.cohort].sort().join() !== [...before.cohort].sort().join()
  )
    add('plans', 'Chosen venues', `${before.cohort.length}`, `${form.cohort.length}`);
  return out;
}
