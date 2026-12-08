import { useSearchParams } from 'react-router';
import { getReturnedReference } from '@/lib/paymentReturn';
import { CircleCheck } from 'lucide-react';
import { CentredPage, EmptyState } from './ui';

/**
 * Phase 6: where a desk-sent room-bill payment link returns. The guest may
 * be on any device without a stay session, so this page only acknowledges;
 * the payment is applied to the folio by the payment provider's webhook.
 */
const StayPaymentComplete = () => {
  const [params] = useSearchParams();
  const reference = getReturnedReference(params);
  return (
    <CentredPage>
      <EmptyState icon={CircleCheck} title="Thank you">
        <p>
          Your payment is being confirmed and will appear on your room bill shortly. You can close
          this page.
        </p>
        {reference && <p className="mt-2 font-mono text-xs">Reference: {reference}</p>}
      </EmptyState>
    </CentredPage>
  );
};

export default StayPaymentComplete;
