import type { OrderDto, OrderLineDto } from '@/features/orders/types';

/** Which team makes each kind of item, so "waiting on" names a team a waiter can chase. */
const STATION: Record<string, string> = {
  dish: 'Kitchen',
  drink: 'Bar',
  bottle_set: 'Bar & cellar',
  hotel_service: 'Guest services',
};

export const stationOf = (line: OrderLineDto): string => STATION[line.itemType] ?? 'Kitchen';

export const isDone = (line: OrderLineDto): boolean =>
  line.prepStatus === 'ready' || line.prepStatus === 'served';

export interface StationProgress {
  station: string;
  total: number;
  done: number;
  preparing: number;
}

/** One row per team: how much of its part is finished. */
export function progressByStation(lines: OrderLineDto[]): StationProgress[] {
  const map = new Map<string, StationProgress>();
  for (const line of lines) {
    if (line.status === 'void') continue;
    const station = stationOf(line);
    const row = map.get(station) ?? { station, total: 0, done: 0, preparing: 0 };
    row.total += 1;
    if (isDone(line)) row.done += 1;
    else if (line.prepStatus === 'preparing') row.preparing += 1;
    map.set(station, row);
  }
  return [...map.values()];
}

/** Orders still moving through the kitchen and bar, where tracking is worth showing. */
export const isTrackable = (order: OrderDto): boolean =>
  ['awaiting_confirmation', 'placed', 'preparing', 'ready'].includes(order.status);
