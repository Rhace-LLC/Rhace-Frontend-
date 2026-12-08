import { useState } from 'react';
import { Clock } from 'lucide-react';
import { ShiftManagerTab } from './ShiftManagerTab';
import { ShiftSettingsModal } from './ShiftSettingsModal';
import DashboardPageHeader from '@/components/dashboard/DashboardPageHeader';

const ShiftManagerPage = () => {
  const [showSettings, setShowSettings] = useState(false);
  // Saving can clock people out, so the roster below is loaded again.
  const [version, setVersion] = useState(0);

  return (
    <div className="p-6 md:p-8 space-y-6">
      {/* Venue account only: this page is not part of a staff login. */}
      <DashboardPageHeader
        title="Shift Manager"
        subtitle="Manage staff shifts, rosters, and assignments"
        actions={
          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="type-res-small flex cursor-pointer items-center gap-1.5 rounded-full bg-res-card px-4 py-2.5 font-semibold text-res-ink shadow-res-low transition-colors outline-none hover:text-res-brand focus-visible:ring-2 focus-visible:ring-res-brand"
          >
            <Clock className="h-3.5 w-3.5" />
            Staff shift settings
          </button>
        }
      />
      <ShiftManagerTab key={version} />
      {showSettings && (
        <ShiftSettingsModal
          onClose={() => setShowSettings(false)}
          onSaved={() => setVersion((v) => v + 1)}
        />
      )}
    </div>
  );
};

export { ShiftManagerPage as default, ShiftManagerTab };
