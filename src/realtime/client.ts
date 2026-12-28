import { io, type Socket } from 'socket.io-client';
import { envConfig } from '@/envloader';
import { getToken } from '@/lib/storage';
import { getReturnedReference } from '@/lib/paymentReturn';
import { getGuestToken } from '@/services/stay.service';
import { readStoredTableSession } from '@/services/tableOrdering.service';

/**
 * Shared Socket.io connections. There is one connection per *kind of
 * identity*, never one per screen:
 *   - `mainChannel`:  staff / vendor / admin / customer (their access token)
 *   - `guestChannel`: an in-stay hotel guest (stay token)
 *   - `tableChannel`: a table-QR guest (table session token)
 * A channel opens on its first subscriber and closes on its last, and it
 * reconnects with fresh rooms if the token changes.
 */

type Handler = (payload: unknown, event: string) => void;

export interface RealtimeChannel {
  subscribe(events: readonly string[], handler: Handler): () => void;
  isConnected(): boolean;
  onStatus(fn: (connected: boolean) => void): () => void;
  /** Fires after a dropped connection comes back (events in between were lost). */
  onReconnect(fn: () => void): () => void;
  send(event: string, payload: unknown): void;
}

function baseUrl(): string {
  const raw = envConfig.socketUrl || (typeof window !== 'undefined' ? window.location.origin : '');
  return raw.replace(/\/+$/, '');
}

function createChannel(options: {
  token: () => string | null | undefined;
  /** When false, no token means no socket (guests). The staff channel still connects. */
  requireToken: boolean;
  /** Handshake field that carries the credential (`token` by default). */
  authKey?: string;
}): RealtimeChannel {
  const listeners = new Map<string, Set<Handler>>();
  const statusListeners = new Set<(connected: boolean) => void>();
  const reconnectListeners = new Set<() => void>();

  let socket: Socket | null = null;
  let socketToken: string | null = null;
  let connected = false;
  let everConnected = false;
  let subscribers = 0;

  const setConnected = (next: boolean) => {
    if (connected === next) return;
    connected = next;
    statusListeners.forEach((fn) => fn(next));
  };

  const open = () => {
    const token = options.token() ?? null;
    if (options.requireToken && !token) return;
    socketToken = token;
    const s = io(baseUrl(), { transports: ['websocket'], auth: token ? { [options.authKey ?? 'token']: token } : {} });
    s.on('connect', () => {
      const wasDown = everConnected;
      everConnected = true;
      setConnected(true);
      if (wasDown) reconnectListeners.forEach((fn) => fn());
    });
    s.on('disconnect', () => setConnected(false));
    s.on('connect_error', () => setConnected(false));
    s.onAny((event: string, payload: unknown) => {
      listeners.get(event)?.forEach((fn) => fn(payload, event));
    });
    socket = s;
  };

  const close = () => {
    socket?.disconnect();
    socket = null;
    socketToken = null;
    everConnected = false;
    setConnected(false);
  };

  const ensure = () => {
    // A different identity now: the old socket has the wrong rooms.
    if (socket && socketToken !== (options.token() ?? null)) {
      socket.disconnect();
      socket = null;
      everConnected = false;
      setConnected(false);
    }
    if (!socket) open();
  };

  return {
    subscribe(events, handler) {
      subscribers += 1;
      for (const event of events) {
        let set = listeners.get(event);
        if (!set) listeners.set(event, (set = new Set()));
        set.add(handler);
      }
      ensure();
      return () => {
        for (const event of events) {
          const set = listeners.get(event);
          set?.delete(handler);
          if (set && set.size === 0) listeners.delete(event);
        }
        subscribers = Math.max(0, subscribers - 1);
        if (subscribers === 0) close();
      };
    },
    isConnected: () => connected,
    onStatus(fn) {
      statusListeners.add(fn);
      return () => statusListeners.delete(fn);
    },
    onReconnect(fn) {
      reconnectListeners.add(fn);
      return () => reconnectListeners.delete(fn);
    },
    send(event, payload) {
      if (socket && connected) socket.emit(event, payload);
    },
  };
}

export const mainChannel = createChannel({ token: getToken, requireToken: false });
export const guestChannel = createChannel({ token: getGuestToken, requireToken: true });
export const tableChannel = createChannel({
  token: () => readStoredTableSession()?.token ?? null,
  requireToken: true,
});

/**
 * An anonymous payer following the payment they just made: the PSP reference
 * in the return URL is the credential, and the server only lets it follow
 * that one recent payment.
 */
export const payRefChannel = createChannel({
  token: () => {
    if (typeof window === 'undefined') return null;
    return getReturnedReference(new URLSearchParams(window.location.search));
  },
  requireToken: true,
  authKey: 'paymentRef',
});

// Back-compat helpers for the main channel.
export const subscribe = mainChannel.subscribe;
export const isRealtimeConnected = mainChannel.isConnected;
export const onRealtimeStatus = mainChannel.onStatus;
export const onRealtimeReconnect = mainChannel.onReconnect;
export const sendRealtime = mainChannel.send;
