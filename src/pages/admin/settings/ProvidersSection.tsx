import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  getProviderCoverage,
  type PaymentProviderInfo,
  type ProviderCoverage,
  type RevenueSettings,
} from '@/services/admin.service';
import { cn } from '@/lib/utils';
import { ngnProviders } from './revenue';
import type { useRevenueSettings } from './useRevenueSettings';
import { Choice, Panel, ToggleRow } from './ui';

const ready = (p: PaymentProviderInfo) =>
  `${p.vendorCoverage.ready} of ${p.vendorCoverage.total} venues set up to be paid through it`;

/** Which venues are not set up on a provider yet, loaded when asked for. */
function MissingVenues({ provider }: { provider: PaymentProviderInfo }) {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<ProviderCoverage['missing'] | null>(null);
  const [failed, setFailed] = useState(false);
  const missing = provider.vendorCoverage.total - provider.vendorCoverage.ready;
  if (missing <= 0) return null;

  const toggle = async () => {
    setOpen(!open);
    if (open || list) return;
    try {
      setList((await getProviderCoverage(provider.id)).data.missing);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  };

  return (
    <div className="mt-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => void toggle()}
        className="type-res-small inline-flex cursor-pointer items-center gap-1 font-semibold text-res-brand outline-none focus-visible:ring-2 focus-visible:ring-res-brand"
      >
        {missing} venue{missing === 1 ? '' : 's'} not set up on {provider.label}
        <ChevronDown className={cn('size-3.5', open && 'rotate-180')} aria-hidden />
      </button>
      {open && (
        <ul className="type-res-small mt-2 max-h-56 divide-y divide-res-line overflow-y-auto rounded-res-sm bg-res-card ring-1 ring-res-line">
          {failed && <li className="p-3 text-red-700">Couldn't load the list.</li>}
          {!failed && !list && <li className="p-3 text-slate-600">Loading…</li>}
          {list?.map((v) => (
            <li key={v.id} className="p-3">
              <p className="font-semibold text-res-ink">{v.businessName}</p>
              <p className="text-slate-600">
                {v.bankName ?? 'Unknown bank'} · {v.lastError || 'not attempted yet'}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const ProvidersSection = ({
  data,
  settings,
  locked,
}: {
  data: RevenueSettings;
  settings: ReturnType<typeof useRevenueSettings>;
  locked: boolean;
}) => {
  const { form, update } = settings;
  if (!form) return null;
  const stripe = data.providers.find((p) => p.id === 'stripe');

  return (
    <div className="space-y-5">
      <Panel
        title="Naira payments"
        intro="The company that collects payments from customers. Changing it affects new payments only."
      >
        <div
          role="radiogroup"
          aria-label="Naira payment provider"
          className="grid gap-3 md:grid-cols-2"
        >
          {ngnProviders(data).map((p) => (
            <div key={p.id}>
              <Choice
                name="provider"
                title={p.label}
                description={
                  p.configured ? ready(p) : 'Its keys have not been added to the server.'
                }
                badge={p.id === data.activeProvider ? 'In use' : undefined}
                checked={form.provider === p.id}
                disabled={locked || !p.configured}
                onChange={() => update({ provider: p.id })}
              />
              <MissingVenues provider={p} />
            </div>
          ))}
        </div>
        <div className="mt-4">
          <ToggleRow
            title="Use a backup if a venue isn't set up"
            description="Takes the payment through another provider instead of stopping the customer at checkout."
            checked={form.fallback}
            onChange={(fallback) => update({ fallback })}
            disabled={locked}
          />
        </div>
      </Panel>

      {stripe && (
        <Panel title="Foreign-currency payments" intro="Handled by Stripe, separately from naira.">
          <ToggleRow
            title={`Accept ${stripe.currencies.join(', ') || 'foreign currencies'}`}
            description={
              stripe.configured
                ? `${ready(stripe)}. Turning this off does not cancel payments already started.`
                : 'Not connected yet: Stripe keys have to be added to the server first.'
            }
            checked={form.stripe}
            onChange={(on) => update({ stripe: on })}
            disabled={locked || !stripe.configured}
          >
            <MissingVenues provider={stripe} />
          </ToggleRow>
        </Panel>
      )}
    </div>
  );
};

export default ProvidersSection;
