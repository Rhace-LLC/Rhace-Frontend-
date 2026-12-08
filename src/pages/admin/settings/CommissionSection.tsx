import { Building2, Store, User } from 'lucide-react';
import type { FeeBearer, RevenueSettings } from '@/services/admin.service';
import {
  BEARERS,
  EXAMPLE_AMOUNT,
  MAX_PLATFORM_PERCENTAGE,
  naira,
  percent,
  splitExample,
} from './revenue';
import type { useRevenueSettings } from './useRevenueSettings';
import { Choice, Panel } from './ui';

type Props = {
  data: RevenueSettings;
  settings: ReturnType<typeof useRevenueSettings>;
  locked: boolean;
};

/** Rhace's cut and the card fee, with a worked example that updates as you type. */
const CommissionSection = ({ data, settings, locked }: Props) => {
  const { form, parsed, bearers, update } = settings;
  if (!form) return null;
  const platform = 'value' in parsed ? parsed.value : data.platformPercentage;
  const example = splitExample(EXAMPLE_AMOUNT, platform, form.bearer);

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[1fr_320px]">
      <div className="space-y-5">
        <Panel
          title="How much does Rhace keep from each sale?"
          intro="The venue gets the rest. Venues on a monthly plan pay the plan price instead."
        >
          <label className="type-res-body block font-semibold text-res-ink" htmlFor="commission">
            Rhace commission
          </label>
          <div className="mt-2 flex items-center gap-3">
            <input
              id="commission"
              type="number"
              inputMode="decimal"
              min={0}
              max={MAX_PLATFORM_PERCENTAGE}
              step={0.5}
              value={form.platform}
              onChange={(e) => update({ platform: e.target.value })}
              disabled={locked}
              aria-invalid={'error' in parsed}
              aria-describedby="commission-help"
              className="w-28 rounded-res-sm bg-res-surface px-4 py-2 text-[28px] font-bold text-res-ink outline-none focus-visible:ring-2 focus-visible:ring-res-brand disabled:opacity-60"
            />
            <span className="type-res-h2 text-res-ink">%</span>
          </div>
          <p
            id="commission-help"
            className={`type-res-small mt-2 ${'error' in parsed ? 'text-red-700' : 'text-slate-600'}`}
          >
            {'error' in parsed
              ? parsed.error
              : `Anything from 0 to ${MAX_PLATFORM_PERCENTAGE}%. The venue keeps ${percent(100 - platform)}.`}
          </p>
        </Panel>

        <Panel
          title="Who pays the card processing fee?"
          intro="The payment company charges a small fee on every payment."
        >
          <div
            role="radiogroup"
            aria-label="Who pays the card fee"
            className="grid gap-3 sm:grid-cols-2"
          >
            {(Object.keys(BEARERS) as FeeBearer[]).map((value) => (
              <Choice
                key={value}
                name="fee-bearer"
                title={BEARERS[value].label}
                description={BEARERS[value].description}
                badge={bearers.includes(value) ? undefined : 'Not available'}
                checked={form.bearer === value}
                disabled={locked || !bearers.includes(value)}
                onChange={() => update({ bearer: value })}
              />
            ))}
          </div>
          {!data.gatewayBearerParity && (
            <p className="type-res-small mt-3 text-slate-600">
              The other choices need a payment gateway update before they can be used.
            </p>
          )}
        </Panel>
      </div>

      <aside className="rounded-res-lg bg-res-brand p-6 text-white shadow-res-high xl:sticky xl:top-4">
        <p className="type-res-small text-white/80">Example</p>
        <p className="type-res-h3 mt-1">On a {naira(EXAMPLE_AMOUNT)} sale</p>
        <dl className="mt-4 space-y-3">
          {[
            { icon: User, label: 'Customer pays', value: example.customerPays },
            { icon: Store, label: 'Venue receives', value: example.vendorNet },
            { icon: Building2, label: 'Rhace keeps', value: example.platformNet },
          ].map(({ icon: Icon, label, value }) => (
            <div
              key={label}
              className="flex items-center gap-3 rounded-res-sm bg-white/10 px-3 py-3"
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              <dt className="type-res-body flex-1">{label}</dt>
              <dd className="type-res-h3 tabular-nums">{naira(value)}</dd>
            </div>
          ))}
        </dl>
        <p className="type-res-small mt-4 text-white/80">
          Card fee about {naira(example.fee)}, based on a local card. The real fee comes from the
          payment company.
        </p>
      </aside>
    </div>
  );
};

export default CommissionSection;
