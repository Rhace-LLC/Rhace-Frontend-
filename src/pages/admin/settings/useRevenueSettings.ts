import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { useWebSocket } from '@/contexts/WebSocketContext';
import {
  getRevenueSettings,
  updateRevenueSettings,
  type RevenueSettings,
} from '@/services/admin.service';
import {
  changesBetween,
  formFrom,
  parsePlatform,
  selectableBearers,
  type RevenueForm,
} from './revenue';

const errorStatus = (err: unknown) => (err as { response?: { status?: number } })?.response?.status;
const errorMessage = (err: unknown) =>
  (err as { response?: { data?: { message?: string } } })?.response?.data?.message;

/**
 * One draft of the money settings, shared by every section so that switching
 * sections keeps unsaved edits. Saved through the superadmin-only
 * PUT /settings/revenue with optimistic concurrency.
 */
export function useRevenueSettings() {
  const { subscribe, unsubscribe } = useWebSocket();
  const [data, setData] = useState<RevenueSettings | null>(null);
  const [form, setForm] = useState<RevenueForm | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const apply = useCallback((next: RevenueSettings) => {
    setData(next);
    setForm(formFrom(next));
  }, []);

  const load = useCallback(async () => {
    try {
      apply((await getRevenueSettings()).data);
      setLoadError(null);
    } catch (err) {
      setLoadError(
        errorStatus(err) === 503
          ? 'Revenue settings are not set up. Payments are blocked until they are.'
          : "We couldn't load the settings."
      );
    }
  }, [apply]);

  useEffect(() => {
    void load();
  }, [load]);

  const changes = data && form ? changesBetween(data, form) : [];

  // Someone else saved: reload. Our own save also raises this event, so only
  // act when the version really moved.
  const latest = useRef({ version: data?.version, dirty: false, saving });
  latest.current = { version: data?.version, dirty: changes.length > 0, saving };
  useEffect(() => {
    subscribe('revenue_settings_updated', () => {
      void getRevenueSettings().then(({ data: next }) => {
        if (latest.current.saving || next.version === latest.current.version) return;
        if (latest.current.dirty) {
          toast.info('Someone else changed these settings. Showing the latest values.');
        }
        apply(next);
      });
    });
    return () => unsubscribe('revenue_settings_updated');
  }, [subscribe, unsubscribe, apply]);

  const parsed = parsePlatform(form?.platform ?? '');
  const bearers = data && form ? selectableBearers(data, form.provider, form.fallback) : [];

  /** Why the draft cannot be saved, or null. */
  const problem = !form
    ? null
    : 'error' in parsed
      ? `Commission: ${parsed.error}`
      : !bearers.includes(form.bearer)
        ? 'Choose who pays the card fee: the current choice does not work with these providers.'
        : form.access === 'some' && form.cohort.length === 0
          ? 'Pick at least one venue for monthly plans.'
          : null;

  const save = async () => {
    if (!data || !form || !('value' in parsed)) return false;
    try {
      setSaving(true);
      const res = await updateRevenueSettings({
        platformPercentage: parsed.value,
        feeBearer: form.bearer,
        activeProvider: form.provider,
        providerFallback: form.fallback,
        stripeEnabled: form.stripe,
        subscriptionEnabled: form.access === 'all',
        subscriptionCohort: form.access === 'off' ? [] : form.cohort,
        version: data.version,
      });
      // The PUT response is partial; show it, then refetch the full view.
      apply({ ...data, ...res.data });
      toast.success('Saved. This applies to new payments.');
      await load();
      return true;
    } catch (err) {
      if (errorStatus(err) === 409) {
        toast.error('Someone else changed these settings. Showing the latest values.');
        await load();
        return true;
      }
      toast.error(errorMessage(err) ?? 'Could not save the settings.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  return {
    data,
    form,
    loadError,
    saving,
    changes,
    parsed,
    bearers,
    problem,
    load,
    save,
    update: (patch: Partial<RevenueForm>) => setForm((f) => (f ? { ...f, ...patch } : f)),
    discard: () => data && setForm(formFrom(data)),
  };
}
