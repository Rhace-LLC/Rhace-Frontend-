// HotelSettings.tsx

import DashboardPageHeader from '@/components/dashboard/DashboardPageHeader';
import { FormField, fieldClass } from '@/components/ui/form-field';
import { Save, RotateCcw, Dog, Users, Ban, type LucideIcon } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useState, type ReactNode } from 'react';
import { toast } from 'react-toastify';
import { authService } from '@/services/auth.service';
import { MovedToProfileNote } from '@/pages/vendor/shared/profile/MovedToProfileNote';
import { PaymentSettingsLink } from '@/pages/vendor/shared/payments/components/PaymentSettingsLink';

/** A settings section: icon + title + one-line purpose, then its fields. */
const Section = ({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  children: ReactNode;
}) => (
  <section className="rounded-res-md bg-res-card p-6 shadow-res-medium md:p-8">
    <div className="mb-6 flex items-center gap-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-res-sm bg-res-secondary">
        <Icon className="size-[18px] text-res-brand" strokeWidth={1.75} />
      </span>
      <div>
        <h2 className="type-res-h3 text-res-ink">{title}</h2>
        <p className="type-res-small text-res-ink-muted">{description}</p>
      </div>
    </div>
    <div className="space-y-5">{children}</div>
  </section>
);

const HotelSettings = () => {
  const { vendor, setVendor } = useAuth();
  const [formData, setFormData] = useState<any>(vendor);
  const [isLoading, setIsLoading] = useState(false);

  const updateField = (field: string, value: unknown) => {
    setFormData((prev: any) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async () => {
    setIsLoading(true);
    try {
      const vendorId = vendor?._id || vendor?.id;
      if (!vendorId) {
        toast.error('Vendor ID not found. Please re-login.');
        return;
      }
      const user = await authService.vendorUpdate(formData, vendorId);
      setVendor(user?.vendor);
      toast.success('Successfully updated hotel settings!');
    } catch (error) {
      console.error('Error updating settings:', error);
      toast.error('Failed to update settings. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setFormData(vendor);
    toast.info('Changes have been reset');
  };

  const policyToggles = [
    {
      icon: Dog,
      label: 'Pets allowed',
      checked: formData.petPolicy !== 'no',
      onChange: (on: boolean) => updateField('petPolicy', on ? 'allowed' : 'no'),
    },
    {
      icon: Ban,
      label: 'Smoking allowed',
      checked: formData.smokingPolicy === 'allowed',
      onChange: (on: boolean) => updateField('smokingPolicy', on ? 'allowed' : 'no'),
    },
    {
      icon: Users,
      label: 'Children welcome',
      checked: formData.childrenPolicy !== 'no',
      onChange: (on: boolean) => updateField('childrenPolicy', on ? 'allowed' : 'no'),
    },
  ];

  return (
    <div className="min-h-screen">
      <div className="mx-auto max-w-5xl px-4 py-8 md:px-6 lg:px-8">
        <DashboardPageHeader
          title="Hotel settings"
          subtitle="Check-in rules, house policies and payments. Your logo, photos and business details are in Profile."
        />

        <div className="mt-6 grid gap-6">
          <MovedToProfileNote vendorType="hotel" />

          <Section
            icon={Ban}
            title="Hotel policies"
            description="Check-in rules and what guests can and cannot do"
          >
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <FormField label="Check-in time" hint="Earliest time guests can arrive">
                <input
                  type="time"
                  className={fieldClass}
                  value={formData.checkInTime || '14:00'}
                  onChange={(e) => updateField('checkInTime', e.target.value)}
                />
              </FormField>
              <FormField label="Check-out time" hint="Latest time guests must leave">
                <input
                  type="time"
                  className={fieldClass}
                  value={formData.checkOutTime || '12:00'}
                  onChange={(e) => updateField('checkOutTime', e.target.value)}
                />
              </FormField>
            </div>

            <FormField
              label="Cancellation policy"
              hint="Deadlines, fees and refund rules guests agree to when booking"
            >
              <textarea
                className={`${fieldClass} min-h-[96px] resize-y`}
                placeholder="e.g. Free cancellation up to 48 hours before check-in"
                value={formData.cancellationPolicy || ''}
                onChange={(e) => updateField('cancellationPolicy', e.target.value)}
              />
            </FormField>

            <fieldset>
              <legend className="type-res-body mb-1.5 font-semibold text-res-ink">
                House rules
              </legend>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {policyToggles.map(({ icon: Icon, label, checked, onChange }) => (
                  <label
                    key={label}
                    className="flex cursor-pointer items-center gap-2.5 rounded-res-sm bg-res-surface px-4 py-3 transition-colors has-[:checked]:bg-res-secondary"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => onChange(e.target.checked)}
                      className="size-4 cursor-pointer accent-res-brand"
                    />
                    <Icon className="size-4 text-res-brand" strokeWidth={1.75} />
                    <span className="type-res-body font-medium text-res-ink">{label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </Section>

          {/* Payment settings live on their own page */}
          <PaymentSettingsLink />

          <div className="flex justify-end gap-3 pb-8">
            <button
              type="button"
              onClick={handleReset}
              className="type-res-body inline-flex cursor-pointer items-center gap-2 rounded-full bg-res-card px-6 py-2.5 font-semibold text-res-ink shadow-res-low transition-all outline-none hover:text-res-brand hover:shadow-res-medium focus-visible:ring-2 focus-visible:ring-res-brand"
            >
              <RotateCcw className="size-4" strokeWidth={1.75} />
              Reset
            </button>
            <button
              type="button"
              disabled={isLoading}
              onClick={handleSubmit}
              className="type-res-body inline-flex cursor-pointer items-center gap-2 rounded-full bg-res-brand px-6 py-2.5 font-semibold text-res-ink-inverted shadow-res-low transition-all outline-none hover:bg-res-brand-hover hover:shadow-res-medium focus-visible:ring-2 focus-visible:ring-res-brand focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
            >
              {isLoading ? (
                <>
                  <div className="size-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Saving…
                </>
              ) : (
                <>
                  <Save className="size-4" strokeWidth={1.75} />
                  Save changes
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HotelSettings;
