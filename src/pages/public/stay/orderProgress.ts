/** Where a guest's order is, worked out from its status and timestamps. */
import type { OrderDto, OrderStatus } from '@/features/orders/types';

const FINISHED = new Set<OrderStatus>([
  'delivered',
  'served',
  'completed',
  'rejected',
  'cancelled',
]);

export const isFinished = (order: Pick<OrderDto, 'status'>) => FINISHED.has(order.status);

export const isStopped = (order: Pick<OrderDto, 'status'>) =>
  order.status === 'rejected' || order.status === 'cancelled';

export type StepId = 'confirmed' | 'preparing' | 'onTheWay' | 'delivered';

export const STEP_IDS: StepId[] = ['confirmed', 'preparing', 'onTheWay', 'delivered'];

/** Index of the furthest step reached; -1 while the order is not yet confirmed. */
export function reachedStep(status: OrderStatus): number {
  switch (status) {
    case 'placed':
      return 0;
    case 'preparing':
    case 'ready':
      return 1;
    case 'out_for_delivery':
      return 2;
    case 'delivered':
    case 'served':
    case 'completed':
      return 3;
    default:
      return -1;
  }
}

/** Hotel services are not cooked, so they read differently from restaurant food. */
export function stepLabel(step: StepId, food: boolean): string {
  if (step === 'confirmed') return 'Confirmed';
  if (step === 'preparing') return food ? 'Preparing' : 'In progress';
  if (step === 'onTheWay') return 'On the way';
  return food ? 'Delivered' : 'Done';
}

export function statusHeadline(order: OrderDto): string {
  const food = Boolean(order.vendorLink);
  switch (order.status) {
    case 'open':
      return 'Waiting for payment';
    case 'awaiting_confirmation':
      return 'Waiting for the restaurant to confirm';
    case 'placed':
      return 'Confirmed';
    case 'preparing':
      return food ? 'The kitchen is preparing your food' : 'Our team is working on it';
    case 'ready':
      return 'Ready, on its way soon';
    case 'out_for_delivery':
      return 'On its way to you';
    case 'rejected':
      return 'Not accepted';
    case 'cancelled':
      return 'Cancelled';
    default:
      return food ? 'Delivered' : 'Done';
  }
}

export interface TimelineEntry {
  label: string;
  at?: string | null;
  done: boolean;
}

/** The expanded history. A time shows only for a stage the order has reached. */
export function timeline(order: OrderDto): TimelineEntry[] {
  const sent: TimelineEntry = { label: 'Order sent', at: order.createdAt, done: true };
  if (isStopped(order)) {
    return [
      sent,
      {
        label: order.status === 'rejected' ? 'Not accepted' : 'Cancelled',
        at: order.rejectedAt ?? order.closedAt,
        done: true,
      },
    ];
  }
  const food = Boolean(order.vendorLink);
  const reached = reachedStep(order.status);
  const entry = (label: string, done: boolean, at?: string | null): TimelineEntry => ({
    label,
    done,
    at: done ? at : null,
  });
  return [
    sent,
    entry('Confirmed', reached >= 0, order.acceptedAt ?? order.placedAt),
    entry(
      stepLabel('preparing', food),
      reached >= 1,
      // The server records no start time for preparation, only when it was ready.
      null
    ),
    entry('Ready', reached >= 2 || order.status === 'ready', order.readyAt),
    entry('On the way', reached >= 2, order.dispatchedAt),
    entry(stepLabel('delivered', food), reached >= 3, order.deliveredAt ?? order.servedAt),
  ];
}
