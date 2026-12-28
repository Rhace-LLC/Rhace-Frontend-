// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RealtimeChannel } from './client';

/** A channel we can drive by hand: `emit` plays a server event, `drop` simulates a lost connection. */
function fakeChannel() {
  const handlers = new Map<string, Set<(payload: unknown, event: string) => void>>();
  const status = new Set<(connected: boolean) => void>();
  const reconnects = new Set<() => void>();
  let connected = false;
  let active = 0;
  const channel: RealtimeChannel = {
    subscribe(events, handler) {
      active += 1;
      for (const e of events) {
        if (!handlers.has(e)) handlers.set(e, new Set());
        handlers.get(e)!.add(handler);
      }
      return () => {
        active -= 1;
        for (const e of events) handlers.get(e)?.delete(handler);
      };
    },
    isConnected: () => connected,
    onStatus(fn) {
      status.add(fn);
      return () => status.delete(fn);
    },
    onReconnect(fn) {
      reconnects.add(fn);
      return () => reconnects.delete(fn);
    },
    send: vi.fn(),
  };
  return {
    channel,
    emit: (event: string, payload: unknown = {}) => handlers.get(event)?.forEach((fn) => fn(payload, event)),
    setConnected(next: boolean) {
      connected = next;
      status.forEach((fn) => fn(next));
    },
    reconnect: () => reconnects.forEach((fn) => fn()),
    subscribers: () => active,
  };
}

vi.mock('./client', () => ({ mainChannel: {} }));
const { useRealtime, useRealtimeConnected, useRealtimeInvalidate, useRealtimeReload, useSafetyPoll } = await import('./hooks');

let qc: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;

beforeEach(() => {
  vi.useFakeTimers();
  qc = new QueryClient();
});
afterEach(() => vi.useRealTimers());

describe('useRealtime', () => {
  it('calls the handler with the event and payload, and unsubscribes on unmount', () => {
    const fake = fakeChannel();
    const onEvent = vi.fn();
    const { unmount } = renderHook(() => useRealtime(['order:created'], onEvent, true, fake.channel));
    fake.emit('order:created', { id: 1 });
    expect(onEvent).toHaveBeenCalledWith('order:created', { id: 1 });
    unmount();
    expect(fake.subscribers()).toBe(0);
  });

  it('stays off the socket when disabled', () => {
    const fake = fakeChannel();
    renderHook(() => useRealtime(['order:created'], vi.fn(), false, fake.channel));
    expect(fake.subscribers()).toBe(0);
  });

  it('always runs the latest handler without resubscribing', () => {
    const fake = fakeChannel();
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = renderHook(({ fn }) => useRealtime(['x'], fn, true, fake.channel), { initialProps: { fn: first } });
    rerender({ fn: second });
    fake.emit('x');
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    expect(fake.subscribers()).toBe(1);
  });
});

describe('useRealtimeInvalidate', () => {
  it('invalidates the mapped queries once after a burst of events', () => {
    const fake = fakeChannel();
    const spy = vi.spyOn(qc, 'invalidateQueries');
    renderHook(() => useRealtimeInvalidate({ 'order:updated': [['orders'], ['counters']] }, true, fake.channel), { wrapper });
    fake.emit('order:updated');
    fake.emit('order:updated');
    fake.emit('order:updated');
    expect(spy).not.toHaveBeenCalled(); // coalescing window still open
    act(() => void vi.advanceTimersByTime(250));
    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy.mock.calls.map((c) => c[0]?.queryKey)).toEqual([['orders'], ['counters']]);
  });

  it('only touches the keys of the event that fired', () => {
    const fake = fakeChannel();
    const spy = vi.spyOn(qc, 'invalidateQueries');
    renderHook(() => useRealtimeInvalidate({ a: [['A']], b: [['B']] }, true, fake.channel), { wrapper });
    fake.emit('b');
    act(() => void vi.advanceTimersByTime(250));
    expect(spy.mock.calls.map((c) => c[0]?.queryKey)).toEqual([['B']]);
  });

  it('refreshes everything it watches after a reconnect', () => {
    const fake = fakeChannel();
    const spy = vi.spyOn(qc, 'invalidateQueries');
    renderHook(() => useRealtimeInvalidate({ a: [['A']], b: [['B'], ['C']] }, true, fake.channel), { wrapper });
    fake.reconnect();
    act(() => void vi.advanceTimersByTime(250));
    expect(spy.mock.calls.map((c) => c[0]?.queryKey).sort()).toEqual([['A'], ['B'], ['C']]);
  });

  it('stops listening and drops a pending refresh on unmount', () => {
    const fake = fakeChannel();
    const spy = vi.spyOn(qc, 'invalidateQueries');
    const { unmount } = renderHook(() => useRealtimeInvalidate({ a: [['A']] }, true, fake.channel), { wrapper });
    fake.emit('a');
    unmount();
    act(() => void vi.advanceTimersByTime(500));
    expect(spy).not.toHaveBeenCalled();
    expect(fake.subscribers()).toBe(0);
  });
});

describe('useRealtimeReload', () => {
  it('debounces a burst into one reload and uses the latest callback', () => {
    const fake = fakeChannel();
    const old = vi.fn();
    const latest = vi.fn();
    const { rerender } = renderHook(({ load }) => useRealtimeReload(['x', 'y'], load, true, fake.channel), {
      initialProps: { load: old },
    });
    rerender({ load: latest });
    fake.emit('x');
    fake.emit('y');
    fake.emit('x');
    act(() => void vi.advanceTimersByTime(300));
    expect(old).not.toHaveBeenCalled();
    expect(latest).toHaveBeenCalledTimes(1);
  });

  it('reloads after a reconnect and does nothing when disabled', () => {
    const fake = fakeChannel();
    const load = vi.fn();
    renderHook(() => useRealtimeReload(['x'], load, true, fake.channel));
    fake.reconnect();
    act(() => void vi.advanceTimersByTime(300));
    expect(load).toHaveBeenCalledTimes(1);

    const off = fakeChannel();
    const idle = vi.fn();
    renderHook(() => useRealtimeReload(['x'], idle, false, off.channel));
    off.emit('x');
    act(() => void vi.advanceTimersByTime(300));
    expect(idle).not.toHaveBeenCalled();
  });
});

describe('connection hooks', () => {
  it('useRealtimeConnected follows the channel', () => {
    const fake = fakeChannel();
    const { result } = renderHook(() => useRealtimeConnected(fake.channel));
    expect(result.current).toBe(false);
    act(() => fake.setConnected(true));
    expect(result.current).toBe(true);
  });

  it('useSafetyPoll keeps the fast interval while offline and slows to 5 minutes while live', () => {
    const fake = fakeChannel();
    const { result } = renderHook(() => useSafetyPoll(30_000, fake.channel));
    expect(result.current).toBe(30_000);
    act(() => fake.setConnected(true));
    expect(result.current).toBe(5 * 60_000);
  });

  it('useSafetyPoll never makes a slower poll faster', () => {
    const fake = fakeChannel();
    const { result } = renderHook(() => useSafetyPoll(10 * 60_000, fake.channel));
    act(() => fake.setConnected(true));
    expect(result.current).toBe(10 * 60_000);
  });
});
