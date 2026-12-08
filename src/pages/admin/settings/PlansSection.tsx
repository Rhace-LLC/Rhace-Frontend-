import { useState } from 'react';
import { toast } from 'react-toastify';
import { CalendarPlus, Plus } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { billingService, type SubscriptionPlanDto } from '@/services/billing.service';
import { cn } from '@/lib/utils';
import PlanDialog from './PlanDialog';
import VenuePicker from './VenuePicker';
import { ACCESS, naira, type PlanAccess } from './revenue';
import type { useRevenueSettings } from './useRevenueSettings';
import { button, primaryButton, quietButton } from './buttons';
import { Choice, Panel } from './ui';

const AUDIENCE: Record<string, string> = {
  hotel: 'Hotels',
  restaurant: 'Restaurants',
  club: 'Clubs',
};

const PlansSection = ({
  plans,
  reloadPlans,
  settings,
  locked,
}: {
  /** `null` while loading. */
  plans: SubscriptionPlanDto[] | null;
  reloadPlans: () => void;
  settings: ReturnType<typeof useRevenueSettings>;
  locked: boolean;
}) => {
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState<SubscriptionPlanDto | null>(null);
  const { form, update } = settings;
  if (!form) return null;
  const offered = plans?.filter((p) => p.isActive !== false) ?? [];
  const retired = plans?.filter((p) => p.isActive === false) ?? [];

  const remove = async () => {
    if (!removing) return;
    try {
      await billingService.adminDeactivatePlan(removing._id);
      toast.success(`${removing.name} is no longer offered.`);
      setRemoving(null);
      reloadPlans();
    } catch {
      toast.error('Could not stop offering the plan.');
    }
  };

  return (
    <div className="space-y-5">
      <Panel
        title="Step 1 · Create a plan"
        intro="A fixed monthly price instead of a cut of each sale. Nobody can join until a plan exists."
        action={
          !locked && (
            <button type="button" onClick={() => setCreating(true)} className={primaryButton}>
              <Plus className="size-4" aria-hidden /> New plan
            </button>
          )
        }
      >
        {!plans ? (
          <p className="type-res-body text-slate-600">Loading plans…</p>
        ) : offered.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-res-md bg-res-surface py-8 text-center">
            <CalendarPlus className="size-6 text-res-brand" aria-hidden />
            <p className="type-res-body font-semibold text-res-ink">No plans yet</p>
          </div>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {offered.map((p) => (
              <li key={p._id} className="flex flex-col rounded-res-md bg-res-surface p-4">
                <p className="type-res-h3 text-res-ink">{p.name}</p>
                <p className="mt-2 text-[28px] leading-none font-bold text-res-ink">
                  {naira(p.amount)}
                  <span className="type-res-small font-medium text-slate-600"> / month</span>
                </p>
                <p className="type-res-small mt-2 text-slate-600">
                  {AUDIENCE[p.vertical ?? ''] ?? 'All venues'} · {p.minTermMonths} months upfront ·{' '}
                  {p.graceDays} days to pay late · {p.cooldownDays}-day wait after leaving
                </p>
                {!locked && (
                  <button
                    type="button"
                    onClick={() => setRemoving(p)}
                    className={cn(button, 'mt-3 self-start px-0 text-red-700')}
                  >
                    Stop offering
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {retired.length > 0 && (
          <p className="type-res-small mt-3 text-slate-600">
            No longer offered: {retired.map((p) => `${p.name} (${naira(p.amount)})`).join(', ')}
          </p>
        )}
      </Panel>

      <Panel
        title="Step 2 · Choose who can join"
        intro="Closing this never ends a plan a venue is already on."
      >
        <div role="radiogroup" aria-label="Who can join" className="grid gap-3 md:grid-cols-3">
          {(Object.keys(ACCESS) as PlanAccess[]).map((value) => (
            <Choice
              key={value}
              name="plan-access"
              title={ACCESS[value].label}
              description={ACCESS[value].description}
              checked={form.access === value}
              disabled={locked}
              onChange={() => update({ access: value })}
            />
          ))}
        </div>
        {form.access === 'some' && (
          <div className="mt-5">
            <VenuePicker
              selected={form.cohort}
              onChange={(cohort) => update({ cohort })}
              disabled={locked}
            />
          </div>
        )}
      </Panel>

      {creating && <PlanDialog onClose={() => setCreating(false)} onCreated={reloadPlans} />}

      <AlertDialog open={!!removing} onOpenChange={(open) => !open && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Stop offering {removing?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              New venues can no longer choose it. Venues already on it keep their price. This cannot
              be undone; create a new plan to offer it again.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className={quietButton}>Keep offering</AlertDialogCancel>
            <button
              type="button"
              onClick={() => void remove()}
              className={cn(button, 'bg-red-600 text-white')}
            >
              Stop offering
            </button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default PlansSection;
