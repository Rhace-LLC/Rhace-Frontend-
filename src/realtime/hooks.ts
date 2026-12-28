import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import { mainChannel, type RealtimeChannel } from './client';

/** Run `onEvent` for each of `events`. Pass `enabled=false` to stay off the socket. */
export function useRealtime(
  events: readonly string[],
  onEvent: (event: string, payload: unknown) => void,
  enabled = true,
  channel: RealtimeChannel = mainChannel
): void {
  const handlerRef = useRef(onEvent);
  useEffect(() => {
    handlerRef.current = onEvent;
  }, [onEvent]);
  const key = events.join(',');
  useEffect(() => {
    if (!enabled || !key) return;
    return channel.subscribe(key.split(','), (payload, event) => handlerRef.current(event, payload));
  }, [key, enabled, channel]);
}

/** True while the shared socket is connected (use it to slow or skip polling). */
export function useRealtimeConnected(channel: RealtimeChannel = mainChannel): boolean {
  return useSyncExternalStore(channel.onStatus, channel.isConnected, () => false);
}

/**
 * Declarative cache refresh: `{ 'unit:updated': [['desk-layout']], ... }`.
 * Bursts are coalesced (250 ms) and everything listed is refreshed again
 * after a reconnect, so a dropped socket never leaves a screen stale.
 */
export function useRealtimeInvalidate(
  map: Record<string, QueryKey[]>,
  enabled = true,
  channel: RealtimeChannel = mainChannel
): void {
  const qc = useQueryClient();
  const mapRef = useRef(map);
  useEffect(() => {
    mapRef.current = map;
  });
  const key = Object.keys(map).sort().join(',');

  useEffect(() => {
    if (!enabled || !key) return;
    const pending = new Set<string>();
    const keys = new Map<string, QueryKey>();
    let timer: ReturnType<typeof setTimeout> | null = null;

    const queue = (list: QueryKey[]) => {
      for (const k of list) {
        const id = JSON.stringify(k);
        pending.add(id);
        keys.set(id, k);
      }
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        const batch = [...pending];
        pending.clear();
        for (const id of batch) void qc.invalidateQueries({ queryKey: keys.get(id) });
      }, 250);
    };

    const off = channel.subscribe(key.split(','), (_payload, event) => queue(mapRef.current[event] ?? []));
    const offReconnect = channel.onReconnect(() => queue(Object.values(mapRef.current).flat()));
    return () => {
      off();
      offReconnect();
      if (timer) clearTimeout(timer);
    };
  }, [key, enabled, qc, channel]);
}

/**
 * Poll interval for a screen that also has live events: the normal interval
 * while the socket is down, a slow safety net (5 min) while it is up.
 */
export function useSafetyPoll(fallbackMs: number, channel: RealtimeChannel = mainChannel): number {
  const live = useRealtimeConnected(channel);
  return live ? Math.max(fallbackMs, 5 * 60_000) : fallbackMs;
}

/** Re-run a screen's own `load()` when any of `events` arrive (debounced), and after a reconnect. */
export function useRealtimeReload(
  events: readonly string[],
  load: () => unknown,
  enabled = true,
  channel: RealtimeChannel = mainChannel
): void {
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  }, [load]);
  const key = events.join(',');
  useEffect(() => {
    if (!enabled || !key) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const run = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void loadRef.current(), 300);
    };
    const off = channel.subscribe(key.split(','), run);
    const offReconnect = channel.onReconnect(run);
    return () => {
      off();
      offReconnect();
      if (timer) clearTimeout(timer);
    };
  }, [key, enabled, channel]);
}
