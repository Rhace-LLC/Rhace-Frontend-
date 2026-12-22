import DashboardPageHeader from '@/components/dashboard/DashboardPageHeader';
import { MovedToProfileNote } from '@/pages/vendor/shared/profile/MovedToProfileNote';
import { PaymentSettingsLink } from '@/pages/vendor/shared/payments/components/PaymentSettingsLink';

/**
 * Logo, photos, hours, capacity, entry fee, dress code and business details
 * all moved to Profile, so Settings only links out to payments for now.
 */
const ClubSettings = () => (
  <div className="min-h-screen">
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 md:px-6 lg:px-8">
      <DashboardPageHeader
        title="Club settings"
        subtitle="Payments and account options. Your club's details are in Profile."
      />

      <MovedToProfileNote vendorType="club" />

      {/* Payment settings live on their own page */}
      <PaymentSettingsLink />
    </div>
  </div>
);

export default ClubSettings;
