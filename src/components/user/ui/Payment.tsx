import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { paymentService } from '@/services/payment.service';
import { buildInitializePayload } from '@/features/reservation/payload';
import { AlertTriangle, CreditCard, Lock, Shield } from 'lucide-react';
import { useState, useEffect } from 'react';
import { toast } from 'react-toastify';

import { formatPrice } from '@/utils/money';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type BookingData = Record<string, any>;

interface PaymentMethod {
  name: string;
  description: string;
}

interface PaymentPageProps {
  booking?: BookingData | null;
  setPopupOpen: (open: boolean) => void;
  payLater?: boolean;
}

export default function PaymentPage({ booking, setPopupOpen, payLater }: PaymentPageProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState<PaymentMethod | null>(null);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const paymentMethods: PaymentMethod[] = [
    {
      // The server picks the payment provider (Paystack or Monnify).
      name: 'Pay online',
      description: 'Secure payment with card or bank transfer',
    },
  ];

  useEffect(() => {
    setSelectedPayment(paymentMethods[0]);
  }, [paymentMethods]);
  const displayAmount = payLater ? 1000 : (booking?.totalAmount ?? booking?.amount ?? 0);
  console.log(booking);
  const handlePayClick = async () => {
    if (isLoading) return;
    if (!booking) {
      toast.error('Reservation data is missing. Please start again.');
      return;
    }

    setIsLoading(true);

    try {
      const res = await paymentService.initializePayment(
        buildInitializePayload(booking, { amount: displayAmount, payLater: !!payLater })
      );

      // const reference = res.data.reference || res.data.reference;
      toast.success('Redirecting to secure checkout...');

      // Brief delay then redirect
      setTimeout(() => {
        window.location.href = res.data.authorization_url;
      }, 800);

      // Note: Full verification happens on the return page (verify endpoint)
    } catch (error) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const err = error as any;
      const errorMessage = err.response?.data?.message || 'Failed to initialize payment';
      toast.error(errorMessage);
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen fixed top-0 left-0 w-full flex items-center justify-center z-50 bg-black/60 px-2 md:px-4 py-4">
      <Card className="max-w-md w-full border rounded-2xl border-gray-200">
        <CardHeader className="text-center">
          <CardTitle className="text-xl font-semibold text-gray-900">Secure Payment</CardTitle>
          <p className="text-sm text-gray-600 mt-1">Complete your payment to confirm reservation</p>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="">
            <div className="flex justify-between items-center mb-1">
              <span className="text-xs text-gray-600">Total Amount</span>
              <span className="text-xl font-semibold text-res-brand">
                {formatPrice(displayAmount)}
              </span>
            </div>
          </div>

          {payLater && (
            <div className="bg-[#FFFBEB] border border-[#E0B300] rounded-lg p-3">
              <div className="flex gap-2 items-start">
                <AlertTriangle className="size-5 text-[#E0B300] shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-medium mb-1">Reservation Fee</h4>
                  <p className="text-xs text-gray-600">
                    Pay ₦1,000 now to secure your reservation. Meal payment due at venue.
                  </p>
                </div>
              </div>
            </div>
          )}

          <div>
            <h3 className="font-semibold text-gray-900 mb-3">Payment Method</h3>
            <div className="space-y-3">
              {paymentMethods.map((method, index) => (
                <div
                  key={index}
                  className={`flex items-center justify-between p-4 border-2 cursor-pointer rounded-lg transition-all ${
                    selectedPayment?.name === method.name
                      ? 'border-res-brand bg-res-brand/5'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => setSelectedPayment(method)}
                >
                  <div className="flex items-center gap-3">
                    <CreditCard className="w-8 h-8 text-res-brand" aria-hidden="true" />
                    <div>
                      <span className="text-sm font-medium text-gray-900 block">{method.name}</span>
                      <span className="text-xs text-gray-500">{method.description}</span>
                    </div>
                  </div>
                  <div
                    className={`w-5 h-5 shrink-0 rounded-full border-2 flex items-center justify-center ${
                      selectedPayment?.name === method.name ? 'border-res-brand' : 'border-gray-300'
                    }`}
                  >
                    {selectedPayment?.name === method.name && (
                      <div className="size-3 shrink-0 rounded-full bg-res-brand"></div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-center gap-2 text-xs text-gray-500 bg-gray-50 p-3 rounded-lg">
            <Shield className="w-4 h-4 shrink-0" />
            <span>Secure checkout • PCI DSS Compliant</span>
            <Lock className="w-4 h-4 shrink-0" />
          </div>

          <div className="flex gap-3 pt-2">
            <Button
              variant="outline"
              className="w-1/3 h-11 text-sm font-medium border-gray-300"
              onClick={() => setPopupOpen(false)}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button
              className="w-2/3 h-11 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed bg-res-brand hover:bg-res-brand-hover"
              onClick={handlePayClick}
              disabled={isLoading || !selectedPayment}
            >
              {isLoading ? (
                <div className="flex items-center gap-2">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  <span>Processing...</span>
                </div>
              ) : (
                `Pay ${formatPrice(displayAmount)}`
              )}
            </Button>
          </div>

          <p className="text-xs text-center text-gray-500 pt-2">
            By proceeding, you agree to our{' '}
            <a href="/terms" className="text-res-brand hover:underline">
              Terms
            </a>{' '}
            and{' '}
            <a href="/privacy" className="text-res-brand hover:underline">
              Privacy Policy
            </a>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
