import { useState } from 'react';
import { toast } from 'react-toastify';
import { History, PackageOpen, RefreshCcw } from 'lucide-react';
import type { OrderDto } from '@/features/orders/types';
import { guestStayApi } from '@/services/stay.service';
import { cn } from '@/lib/utils';
import * as styles from './styles';
import { isFinished } from './orderProgress';
import StayOrderCard from './StayOrderCard';
import { EmptyState, Screen, Skeletons } from './ui';

/**
 * Guest order tracking: hotel services and linked-outlet orders. The hub owns
 * the list and reloads it on every order/folio event from the stay socket.
 */
const StayOrdersView = ({
  orders,
  roomToken,
  onRefresh,
}: {
  /** `null` while the first load is running. */
  orders: OrderDto[] | null;
  roomToken: string;
  onRefresh: () => void;
}) => {
  const [payingId, setPayingId] = useState<string | null>(null);

  const payOnline = async (order: OrderDto) => {
    try {
      setPayingId(order._id);
      // Phase 6: an unpaid cart is paid as one split payment.
      const intent =
        order.cart && order.status === 'open'
          ? await guestStayApi.cartIntent(order.cart, roomToken)
          : await guestStayApi.orderIntent(order._id, roomToken);
      window.location.href = intent.authorization_url;
    } catch {
      toast.error('Could not start the online payment.');
      setPayingId(null);
    }
  };

  const current = orders?.filter((o) => !isFinished(o)) ?? [];
  const past = orders?.filter(isFinished) ?? [];

  const list = (items: OrderDto[]) => (
    <ul className="space-y-3">
      {items.map((order) => (
        <StayOrderCard
          key={order._id}
          order={order}
          paying={payingId === order._id}
          onPay={() => void payOnline(order)}
        />
      ))}
    </ul>
  );

  return (
    <>
      <Screen
        title="Current orders"
        action={
          <button
            type="button"
            onClick={onRefresh}
            aria-label="Refresh order status"
            className={cn(
              'flex size-11 items-center justify-center rounded-full bg-white shadow-res-high',
              styles.focusRing
            )}
          >
            <RefreshCcw className="size-4 text-res-ink" />
          </button>
        }
      >
        {!orders ? (
          <Skeletons label="Loading your orders" />
        ) : current.length ? (
          list(current)
        ) : (
          <EmptyState icon={PackageOpen} title="Nothing on the way">
            New orders show up here.
          </EmptyState>
        )}
      </Screen>

      {orders && (
        <Screen title="Past orders">
          {past.length ? list(past) : <EmptyState icon={History} title="No past orders yet" />}
        </Screen>
      )}
    </>
  );
};

export default StayOrdersView;
