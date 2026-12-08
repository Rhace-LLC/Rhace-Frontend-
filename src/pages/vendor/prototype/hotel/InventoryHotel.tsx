import { QrCode } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { PrototypeInventoryManager, hotelPlugin } from '@/features/floor-plan';
import GuestOrderingSection from '@/pages/vendor/hotel/inventory/prototype/GuestOrderingSection';

export default function PrototypeInventoryHotel() {
  // In the URL so a refresh (or a shared link) stays on the QR page.
  const [searchParams, setSearchParams] = useSearchParams();

  if (searchParams.get('view') === 'qr') {
    return <GuestOrderingSection onBack={() => setSearchParams({})} />;
  }

  return (
    <PrototypeInventoryManager
      plugin={hotelPlugin}
      actions={
        <button
          type="button"
          onClick={() => setSearchParams({ view: 'qr' })}
          className="type-res-body flex cursor-pointer items-center gap-1.5 rounded-full bg-res-card px-5 py-2.5 font-semibold text-res-ink shadow-res-high transition-colors outline-none hover:text-res-brand focus-visible:ring-2 focus-visible:ring-res-brand"
        >
          <QrCode size={15} /> Manage Stay QR
        </button>
      }
    />
  );
}
