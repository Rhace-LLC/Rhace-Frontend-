import DashboardPageHeader from '@/components/dashboard/DashboardPageHeader';
import { MovedToProfileNote } from '@/pages/vendor/shared/profile/MovedToProfileNote';
import { PaymentSettingsLink } from '@/pages/vendor/shared/payments/components/PaymentSettingsLink';

/**
 * Logo, photos, hours, cuisines and business details all moved to Profile, so
 * Settings only links out to payments for now. (The old "support email" field
 * here never saved: the API ignores email on update, and it is the sign-in
 * identity.)
 */
const RestaurantSettings = () => (
  <div className="min-h-screen">
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 md:px-6 lg:px-8">
      <DashboardPageHeader
        title="Restaurant settings"
        subtitle="Payments and account options. Your restaurant's details are in Profile."
      />

      <MovedToProfileNote vendorType="restaurant" />

      {/* Payment settings live on their own page */}
      <PaymentSettingsLink />
    </div>
  </div>
);

export default RestaurantSettings;
