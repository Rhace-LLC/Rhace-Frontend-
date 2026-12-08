import { useState, type ReactNode } from 'react';
import { CalendarCheck, ChevronDown, Clock, Loader2, Percent } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import type { BillingStatusDto, SubscriptionPlanDto } from '@/services/billing.service';
import { formatDate, LAGOS } from '@/utils/dateTime';
import { cn } from '@/lib/utils';
import { naira } from './money';

const day = (value?: string | null) => formatDate(value, { timeZone: LAGOS });

const buttonClass =
  'type-res-small inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full px-5 py-2.5 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50';

function Option({
  icon: Icon,
  name,
  price,
  unit,
  detail,
  current,
  selected,
  children,
}: {
  icon: typeof Percent;
  name: string;
  price: string;
  unit?: string;
  detail: string;
  current: boolean;
  selected?: boolean;
  children?: ReactNode;
}) {
  return (
    <li
      className={cn(
        'flex flex-col rounded-res-md p-4',
        current || selected ? 'bg-res-secondary ring-2 ring-res-brand' : 'bg-res-surface'
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="type-res-body flex items-center gap-2 font-semibold text-res-ink">
          <Icon className="size-5 text-res-brand" aria-hidden /> {name}
        </p>
        {current && (
          <span className="type-res-caption rounded-full bg-res-brand px-2.5 py-1 font-semibold text-res-ink-inverted">
            Current plan
          </span>
        )}
      </div>
      <p className="mt-2 text-[22px] font-bold text-res-ink">
        {price}
        {unit && <span className="type-res-small font-medium text-res-ink-muted"> {unit}</span>}
      </p>
      <p className="type-res-small mt-1 text-res-ink-muted">{detail}</p>
      {children && <div className="mt-auto pt-4">{children}</div>}
    </li>
  );
}

interface Props {
  status: BillingStatusDto;
  plans: SubscriptionPlanDto[];
  /** The venue is on a monthly plan that is still running. */
  onSubscription: boolean;
  renewing: boolean;
  currentPlanName: string;
  hasDueInvoice: boolean;
  /** Set while a venue that left a plan has to wait before rejoining. */
  cooldownUntil: Date | null;
  selected: SubscriptionPlanDto | null;
  onSelect: (planId: string) => void;
  /** Percentage cost minus plan cost per month, from the venue's own history. */
  estimate: { volume: number; saving: number } | null;
  subscribing: boolean;
  onSubscribe: () => void;
  onSwitchToPayg: () => void;
}

/**
 * Both ways of paying Rhace, side by side, so a venue can always see the other
 * one. When a switch is not possible, it says why instead of hiding the option.
 */
const PlanOptions = ({
  status,
  plans,
  onSubscription,
  renewing,
  currentPlanName,
  hasDueInvoice,
  cooldownUntil,
  selected,
  onSelect,
  estimate,
  subscribing,
  onSubscribe,
  onSwitchToPayg,
}: Props) => {
  const [accepted, setAccepted] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const { canManage, eligible, preview } = status;
  const periodEnd = status.billing?.currentPeriodEnd;

  const monthlyOpen = eligible && plans.length > 0;
  const blocked = !monthlyOpen
    ? 'Monthly billing is not open to your venue yet. Contact Rhace to turn it on.'
    : hasDueInvoice
      ? 'Pay the amount due above to finish switching.'
      : cooldownUntil
        ? `You can join a monthly plan again from ${day(cooldownUntil.toISOString())}.`
        : null;
  const canSubscribe = !onSubscription && !blocked && canManage;

  return (
    <section className="rounded-res-lg bg-res-card p-5 shadow-res-low md:p-6">
      <h2 className="type-res-h3 text-res-ink">Billing options</h2>

      <ul className="mt-4 grid gap-3 md:grid-cols-2">
        <Option
          icon={Percent}
          name="Pay as you go"
          price={`${preview.platformPercentage}%`}
          unit="per payment"
          detail="No monthly fee and no commitment."
          current={!onSubscription}
        >
          {onSubscription &&
            (renewing ? (
              canManage && (
                <button
                  type="button"
                  onClick={onSwitchToPayg}
                  className={cn(buttonClass, 'bg-white text-res-ink hover:text-res-brand')}
                >
                  Switch to pay as you go
                </button>
              )
            ) : (
              <p className="type-res-small font-semibold text-res-ink">
                You move to this on {day(periodEnd)}.
              </p>
            ))}
        </Option>

        {onSubscription ? (
          <Option
            icon={CalendarCheck}
            name={currentPlanName}
            price="0%"
            unit="platform fee"
            detail="A monthly price instead of a cut of each Naira payment."
            current
          />
        ) : plans.length === 0 ? (
          <Option
            icon={CalendarCheck}
            name="Monthly plan"
            price="0%"
            unit="platform fee"
            detail="A monthly price instead of a cut of each Naira payment. Pricing is not published yet."
            current={false}
          />
        ) : (
          plans.map((p) => {
            // Highlighted only when there is something to choose between.
            const chosen = canSubscribe && plans.length > 1 && selected?._id === p._id;
            return (
              <Option
                key={p._id}
                icon={CalendarCheck}
                name={p.name}
                price={naira(p.amount)}
                unit="/ month"
                detail={`0% platform fee. First ${p.minTermMonths} months upfront, then monthly.`}
                current={false}
                selected={chosen}
              >
                {canSubscribe && plans.length > 1 && (
                  <button
                    type="button"
                    aria-pressed={chosen}
                    onClick={() => onSelect(p._id)}
                    className={cn(buttonClass, 'bg-white text-res-ink hover:text-res-brand')}
                  >
                    {chosen ? 'Selected' : 'Choose this plan'}
                  </button>
                )}
              </Option>
            );
          })
        )}
      </ul>

      {!onSubscription && estimate && monthlyOpen && (
        <p
          className={cn(
            'type-res-small mt-4 font-medium',
            estimate.saving > 0 ? 'text-emerald-700' : 'text-res-ink-muted'
          )}
        >
          {estimate.saving > 0
            ? `At your usual ${naira(estimate.volume)} a month, ${selected?.name ?? 'this plan'} saves about ${naira(estimate.saving)} a month.`
            : `At your usual ${naira(estimate.volume)} a month, pay as you go costs less.`}
        </p>
      )}

      {!onSubscription && blocked && (
        <p className="type-res-small mt-4 flex items-start gap-2 text-res-ink-muted">
          <Clock className="mt-0.5 size-4 shrink-0" aria-hidden /> {blocked}
        </p>
      )}

      {canSubscribe && selected && (
        <div className="mt-5 space-y-4 border-t border-res-line pt-5">
          <div>
            <label className="type-res-small flex cursor-pointer items-start gap-3 text-res-ink">
              <Checkbox
                checked={accepted}
                onCheckedChange={(v) => setAccepted(v === true)}
                className="mt-0.5"
              />
              <span>
                I agree to the plan terms. The first {selected.minTermMonths} months are{' '}
                <strong>non-refundable</strong>.
              </span>
            </label>
            <button
              type="button"
              onClick={() => setShowTerms((v) => !v)}
              aria-expanded={showTerms}
              className="type-res-small mt-2 ml-7 inline-flex cursor-pointer items-center gap-1 font-semibold text-res-brand"
            >
              Read terms
              <ChevronDown
                className={cn('size-4 transition-transform', showTerms && 'rotate-180')}
                aria-hidden
              />
            </button>
            {showTerms && (
              <ul className="type-res-small mt-2 ml-7 list-disc space-y-1 pl-4 text-res-ink-muted">
                <li>
                  {naira(selected.amount * selected.minTermMonths)} for the first{' '}
                  {selected.minTermMonths} months, paid now and not refunded if you leave early.
                </li>
                <li>
                  Then {naira(selected.amount)} a month. Price changes are announced at least 30
                  days ahead.
                </li>
                <li>Card and transfer fees on your payments come out of your share.</li>
                <li>
                  A late renewal has {selected.graceDays} days' grace, then you move back to pay as
                  you go. After leaving, you can rejoin after {selected.cooldownDays} days.
                </li>
                <li>Terms version {status.termsVersion}.</li>
              </ul>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={!accepted || subscribing}
              onClick={onSubscribe}
              className={cn(
                buttonClass,
                'w-auto bg-res-brand text-res-ink-inverted shadow-res-low hover:bg-res-brand-hover'
              )}
            >
              {subscribing && <Loader2 className="size-4 animate-spin" aria-hidden />}
              Switch to monthly · {naira(selected.amount * selected.minTermMonths)}
            </button>
            {status.availableCredit > 0 && (
              <span className="type-res-small text-res-ink-muted">
                Your {naira(status.availableCredit)} credit is applied at checkout.
              </span>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

export default PlanOptions;
