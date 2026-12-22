import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router';
import { toast } from 'react-toastify';
import UniversalLoader from '@/components/user/ui/LogoLoader';
import { ordersApi } from '@/features/orders';
import { tableGuestService } from '@/services/tableOrdering.service';

/**
 * Resolves a scanned per-table QR token. Venues with table ordering switched on
 * go to the nickname-only guest app; everyone else keeps the quick-order page.
 */
const QrRedirectPage = () => {
  const { token } = useParams();
  const navigate = useNavigate();

  useEffect(() => {
    if (!token) return;
    const legacy = () =>
      ordersApi.resolveQrToken(token).then((resolved) => {
        navigate(
          `/order/${resolved.vendorId}${resolved.unitId ? `?unit=${resolved.unitId}` : ''}`,
          { replace: true }
        );
      });
    tableGuestService
      .preview(token)
      .then((table) =>
        table.enabled ? navigate(`/t/${token}`, { replace: true }) : legacy()
      )
      // Hotel-room and older codes are not table codes: use the existing flow.
      .catch(() => legacy())
      .catch(() => {
        toast.error('This QR code is invalid or has expired.');
        navigate('/', { replace: true });
      });
  }, [token, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center">
      <UniversalLoader />
    </div>
  );
};

export default QrRedirectPage;
