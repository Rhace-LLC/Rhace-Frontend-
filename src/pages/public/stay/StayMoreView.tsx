import { Lock } from 'lucide-react';
import type { OrderDto } from '@/features/orders/types';
import { money } from '@/features/orders/money';
import type { GuestMe, ResolvedRoom } from '@/services/stay.service';
import { cn } from '@/lib/utils';
import * as styles from './styles';
import StayOrdersView from './StayOrdersView';
import StayExtendView from './StayExtendView';
import { Screen } from './ui';
import { formatWhen } from '@/utils/dateTime';

/** Order tracking, stay details and device lock. */
const StayMoreView = ({
  orders,
  roomToken,
  me,
  room,
  onRefresh,
  onLock,
  refreshKey,
}: {
  orders: OrderDto[] | null;
  roomToken: string;
  me: GuestMe | null;
  room: ResolvedRoom | null;
  onRefresh: () => void;
  onLock: () => void;
  refreshKey?: number;
}) => {
  const details = [
    ['Hotel', room?.hotelName],
    ['Room', room?.roomLabel],
    ['Check-out', formatWhen(me?.checkoutAt, { fallback: '' })],
    ['Room tab limit', me ? money(me.creditLimit) : null],
  ].filter((row): row is [string, string] => Boolean(row[1]));

  return (
    <div className="space-y-6">
      <StayOrdersView orders={orders} roomToken={roomToken} onRefresh={onRefresh} />

      <StayExtendView me={me} refreshKey={refreshKey} />

      <Screen title="Your stay">
        <dl className={cn(styles.card, 'divide-y divide-res-line px-4')}>
          {details.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 py-3 text-sm">
              <dt className="text-slate-600">{label}</dt>
              <dd className="text-right font-semibold text-res-ink">{value}</dd>
            </div>
          ))}
        </dl>
        <button
          type="button"
          onClick={onLock}
          className={cn(styles.secondaryButton, 'h-12 w-full bg-white shadow-res-high')}
        >
          <Lock className="size-4" /> Lock this device
        </button>
      </Screen>
    </div>
  );
};

export default StayMoreView;
