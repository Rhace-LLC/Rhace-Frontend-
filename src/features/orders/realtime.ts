import { createElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useRealtime, useRealtimeConnected } from '@/realtime';
import { TableCallToast } from './TableCallToast';

/** Order lifecycle events the backend pushes to `vendor:<id>` rooms. */
export const ORDER_REALTIME_EVENTS = [
  'order:created',
  'order:updated',
  'order:deleted',
  'order:accepted',
  'order:rejected',
  'order:status',
  'settlement:reversal',
] as const;
export type OrderRealtimeEvent = (typeof ORDER_REALTIME_EVENTS)[number];

/**
 * Listen to any vendor-room events (refund tickets, settlement batches…).
 * Uses the app's single shared socket.
 */
export function useVendorEvents(
  events: readonly string[],
  onEvent: (event: string, payload: unknown) => void
) {
  useRealtime(events, onEvent);
}

/**
 * Live order updates for vendor/staff screens. Returns `connected` so callers
 * can fall back to polling while the socket is down.
 */
export function useOrderRealtime(
  enabled: boolean,
  onEvent: (event: OrderRealtimeEvent, payload: unknown) => void
): { connected: boolean } {
  useRealtime(ORDER_REALTIME_EVENTS, (event, payload) => onEvent(event as OrderRealtimeEvent, payload), enabled);
  const connected = useRealtimeConnected();
  return { connected: enabled && connected };
}

interface TableCallPayload {
  unitId?: string;
  unitLabel?: string;
  tableLabel?: string;
  nickname?: string;
}

/**
 * Floor alerts for a waiter: a guest taps "Request the bill" or "Call a
 * waiter" on their table, or the kitchen finishes an order. A bill request
 * offers "View bill" so the waiter can bring it to the table.
 */
export function useTableCallAlerts(enabled = true): void {
  const navigate = useNavigate();
  useVendorEvents(
    enabled ? ['table:bill_requested', 'table:waiter_called', 'order:ready'] : [],
    (event, payload) => {
      const { unitId, unitLabel, tableLabel, nickname = 'A guest' } = (payload ?? {}) as TableCallPayload;
      const table = unitLabel ?? tableLabel ?? 'A table';
      const toastId = `${event}:${unitId ?? table}`;
      const done = () => toast.dismiss(toastId);

      if (event === 'order:ready') {
        toast.success(
          createElement(TableCallToast, {
            message: `${table}: order is ready to serve`,
            onDone: done,
            viewLabel: 'View orders',
            onView: () => navigate('/staff/waiter/orders'),
          }),
          { autoClose: 20000, toastId }
        );
        return;
      }

      const bill = event === 'table:bill_requested';
      toast.info(
        createElement(TableCallToast, {
          message: bill ? `${table}: ${nickname} wants the bill` : `${table}: ${nickname} is calling a waiter`,
          unitId,
          unitLabel: table,
          onDone: done,
          ...(bill && unitId
            ? {
                viewLabel: 'View bill',
                onView: () => navigate(`/staff/waiter/calls?table=${unitId}&bill=1`),
              }
            : {}),
        }),
        { autoClose: bill ? 20000 : 12000, toastId }
      );
    }
  );
}
