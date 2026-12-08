import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { CalendarCheck, CreditCard, Eye, Percent, type LucideIcon } from 'lucide-react';
import { toast } from 'react-toastify';
import DashboardPageHeader from '@/components/dashboard/DashboardPageHeader';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useAuth } from '@/contexts/AuthContext';
import type { RevenueSettings } from '@/services/admin.service';
import { billingService, type SubscriptionPlanDto } from '@/services/billing.service';
import { formatTimestamp } from '@/utils/dateTime';
import { cn } from '@/lib/utils';
import CommissionSection from './CommissionSection';
import PlansSection from './PlansSection';
import ProvidersSection from './ProvidersSection';
import { ACCESS, accessOf, BEARERS, percent, providerLabel, type Change } from './revenue';
import { useRevenueSettings } from './useRevenueSettings';
import { primaryButton, quietButton } from './buttons';

type SectionId = Change['section'];

/** What each tile says about the saved settings. */
function summaries(data: RevenueSettings, plans: SubscriptionPlanDto[] | null) {
  const offered = plans?.filter((p) => p.isActive !== false).length;
  const tiles: { id: SectionId; icon: LucideIcon; title: string; value: string; note: string }[] = [
    {
      id: 'fees',
      icon: Percent,
      title: 'Commission',
      value: percent(data.platformPercentage),
      note: `of each sale · card fee paid by ${BEARERS[data.feeBearer].label.toLowerCase()}`,
    },
    {
      id: 'providers',
      icon: CreditCard,
      title: 'Payment providers',
      value: providerLabel(data, data.activeProvider),
      note: `for naira · foreign currency ${data.stripeEnabled ? 'on' : 'off'}`,
    },
    {
      id: 'plans',
      icon: CalendarCheck,
      title: 'Monthly plans',
      value: offered === undefined ? '…' : `${offered} plan${offered === 1 ? '' : 's'}`,
      note: `open to: ${ACCESS[accessOf(data)].label.toLowerCase()}`,
    },
  ];
  return tiles;
}

/**
 * Platform settings: three money topics, one at a time. Commission, providers
 * and plan access share one draft and one save bar; plans themselves are
 * created and retired straight away.
 */
export default function Settings() {
  const { admin } = useAuth();
  const locked = admin?.role !== 'superadmin';
  const settings = useRevenueSettings();
  const { data, changes, problem, saving } = settings;
  const [params, setParams] = useSearchParams();
  const [plans, setPlans] = useState<SubscriptionPlanDto[] | null>(null);
  const [confirming, setConfirming] = useState(false);

  const loadPlans = useCallback(() => {
    billingService.adminListPlans().then(
      (res) => setPlans(res.data),
      () => toast.error("We couldn't load the plans.")
    );
  }, []);
  useEffect(loadPlans, [loadPlans]);

  const wanted = params.get('section');
  const section: SectionId = wanted === 'providers' || wanted === 'plans' ? wanted : 'fees';

  return (
    <div className="space-y-5 p-4 pb-28 md:p-6 md:pb-28">
      <DashboardPageHeader
        title="Settings"
        subtitle="How Rhace gets paid. Changes apply to new payments only."
      />

      {locked && (
        <p className="type-res-body flex items-center gap-3 rounded-res-md bg-res-secondary p-4 text-res-ink">
          <Eye className="size-4 shrink-0 text-res-brand" aria-hidden />
          You can look but not change anything. Only a super admin can edit these settings.
        </p>
      )}

      {!data ? (
        <div className="rounded-res-lg bg-res-card p-10 text-center shadow-res-high">
          <p className="type-res-body text-slate-600">
            {settings.loadError ?? 'Loading settings…'}
          </p>
          {settings.loadError && (
            <button
              type="button"
              onClick={() => void settings.load()}
              className={cn(primaryButton, 'mt-4')}
            >
              Try again
            </button>
          )}
        </div>
      ) : (
        <>
          <nav aria-label="Settings sections" className="grid gap-3 md:grid-cols-3">
            {summaries(data, plans).map(({ id, icon: Icon, title, value, note }) => {
              const active = section === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setParams({ section: id }, { replace: true })}
                  className={cn(
                    'flex cursor-pointer items-center gap-4 rounded-res-md p-4 text-left shadow-res-high outline-none focus-visible:ring-2 focus-visible:ring-res-brand',
                    active ? 'bg-res-brand text-white' : 'bg-res-card text-res-ink'
                  )}
                >
                  <span
                    className={cn(
                      'flex size-11 shrink-0 items-center justify-center rounded-full',
                      active ? 'bg-white/15' : 'bg-res-secondary text-res-brand'
                    )}
                  >
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="type-res-small flex items-center gap-2 font-semibold">
                      {title}
                      {changes.some((c) => c.section === id) && (
                        <span className="type-res-caption rounded-full bg-amber-300 px-2 py-0.5 text-amber-950">
                          Not saved
                        </span>
                      )}
                    </span>
                    <span className="type-res-h2 block">{value}</span>
                    <span
                      className={cn(
                        'type-res-small block',
                        active ? 'text-white/80' : 'text-slate-600'
                      )}
                    >
                      {note}
                    </span>
                  </span>
                </button>
              );
            })}
          </nav>

          {section === 'fees' && (
            <CommissionSection data={data} settings={settings} locked={locked || saving} />
          )}
          {section === 'providers' && (
            <ProvidersSection data={data} settings={settings} locked={locked || saving} />
          )}
          {section === 'plans' && (
            <PlansSection
              plans={plans}
              reloadPlans={loadPlans}
              settings={settings}
              locked={locked || saving}
            />
          )}

          <p className="type-res-small text-slate-600">
            {data.source !== 'db'
              ? "These are the server's starting values. Nothing has been saved from this page yet."
              : data.updatedAt &&
                `Last changed ${formatTimestamp(data.updatedAt)}${data.updatedByName ? ` by ${data.updatedByName}` : ''}.`}
          </p>
        </>
      )}

      {changes.length > 0 && !locked && (
        <div className="sticky bottom-20 z-20 flex flex-wrap items-center justify-between gap-3 rounded-res-lg bg-res-ink p-3 pl-5 text-white shadow-lg md:bottom-4">
          <p role="status" className="type-res-body">
            {problem ?? `${changes.length} change${changes.length === 1 ? '' : 's'} not saved`}
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={settings.discard} className={quietButton}>
              Discard
            </button>
            <button
              type="button"
              disabled={!!problem || saving}
              onClick={() => setConfirming(true)}
              className={primaryButton}
            >
              Review and save
            </button>
          </div>
        </div>
      )}

      <AlertDialog open={confirming} onOpenChange={(open) => !saving && setConfirming(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Save these changes?</AlertDialogTitle>
            <AlertDialogDescription>
              This changes how money is collected and shared. Payments already started are not
              affected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <ul className="type-res-body divide-y divide-res-line rounded-res-sm bg-res-surface px-4">
            {changes.map((c) => (
              <li key={c.label} className="flex flex-wrap justify-between gap-2 py-3">
                <span className="text-slate-600">{c.label}</span>
                <span className="font-semibold text-res-ink">
                  {c.from} → {c.to}
                </span>
              </li>
            ))}
          </ul>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving} className={quietButton}>
              Go back
            </AlertDialogCancel>
            <button
              type="button"
              disabled={saving}
              onClick={() => void settings.save().then((done) => done && setConfirming(false))}
              className={primaryButton}
            >
              {saving ? 'Saving…' : 'Confirm and save'}
            </button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
