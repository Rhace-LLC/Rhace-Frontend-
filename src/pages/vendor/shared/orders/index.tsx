import { useLocation } from 'react-router-dom';
import DashboardPageHeader from '@/components/dashboard/DashboardPageHeader';
import { ManagerOrdersTab } from '@/pages/staff/components/ManagerOrdersTab';

export function VendorOrdersPage() {
  const unitNoun = useLocation().pathname.startsWith('/dashboard/hotel') ? 'Room' : 'Table';

  return (
    <div className="space-y-5 p-4 md:p-6">
      <DashboardPageHeader
        title="Orders"
        subtitle={`Every pre-order and ${unitNoun.toLowerCase()} order on this venue.`}
      />
      <ManagerOrdersTab unitNoun={unitNoun} />
    </div>
  );
}

export default VendorOrdersPage;
