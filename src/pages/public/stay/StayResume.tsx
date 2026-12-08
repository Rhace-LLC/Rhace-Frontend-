import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { getLastRoomToken } from '@/features/stay/pwa';
import { QrCode } from 'lucide-react';
import { CentredPage, EmptyState } from './ui';

/**
 * Phase 8: start page of the installed stay app (`start_url`). Re-opens the
 * room this device last scanned; otherwise asks the guest to scan the QR.
 * The guest still verifies again if their session has ended.
 */
const StayResume = () => {
  const navigate = useNavigate();
  const token = getLastRoomToken();

  useEffect(() => {
    if (token) navigate(`/stay/${token}`, { replace: true });
  }, [token, navigate]);

  if (token) return null;
  return (
    <CentredPage>
      <EmptyState icon={QrCode} title="Scan your room QR code">
        Use your phone camera on the QR code in your room to open your stay.
      </EmptyState>
    </CentredPage>
  );
};

export default StayResume;
