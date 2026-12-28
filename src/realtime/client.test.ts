import { beforeEach, describe, expect, it, vi } from 'vitest';

type Fn = (...args: unknown[]) => void;

class FakeSocket {
  handlers = new Map<string, Fn>();
  any: Fn | null = null;
  disconnected = false;
  sent: unknown[][] = [];
  constructor(public url: string, public opts: { auth?: { token?: string } }) {
    sockets.push(this);
  }
  on(event: string, fn: Fn) {
    this.handlers.set(event, fn);
    return this;
  }
  onAny(fn: Fn) {
    this.any = fn;
    return this;
  }
  emit(...args: unknown[]) {
    this.sent.push(args);
  }
  disconnect() {
    this.disconnected = true;
  }
  fire(event: string, ...args: unknown[]) {
    this.handlers.get(event)?.(...args);
  }
  push(event: string, payload: unknown) {
    this.any?.(event, payload);
  }
}
const sockets: FakeSocket[] = [];
let staffToken: string | null = 'staff-1';
let guestToken: string | null = null;

vi.mock('socket.io-client', () => ({
  io: (url: string, opts: { auth?: { token?: string } }) => new FakeSocket(url, opts),
}));
vi.mock('@/envloader', () => ({ envConfig: { socketUrl: 'http://socket.test/' } }));
vi.mock('@/lib/storage', () => ({ getToken: () => staffToken }));
vi.mock('@/services/stay.service', () => ({ getGuestToken: () => guestToken }));
vi.mock('@/lib/paymentReturn', () => ({
  getReturnedReference: (p: URLSearchParams) => p.get('reference'),
}));
vi.mock('@/services/tableOrdering.service', () => ({ readStoredTableSession: () => null }));

const { mainChannel, guestChannel, tableChannel, payRefChannel } = await import('./client');

beforeEach(() => {
  sockets.length = 0;
  staffToken = 'staff-1';
  guestToken = null;
});

describe('realtime channels', () => {
  it('opens one socket for any number of subscribers and closes after the last leaves', () => {
    const offA = mainChannel.subscribe(['order:created'], vi.fn());
    const offB = mainChannel.subscribe(['unit:updated'], vi.fn());
    expect(sockets).toHaveLength(1);
    expect(sockets[0]?.url).toBe('http://socket.test');
    expect(sockets[0]?.opts.auth).toEqual({ token: 'staff-1' });
    offA();
    expect(sockets[0]?.disconnected).toBe(false);
    offB();
    expect(sockets[0]?.disconnected).toBe(true);
  });

  it('delivers an event only to handlers subscribed to it', () => {
    const orders = vi.fn();
    const units = vi.fn();
    const off1 = mainChannel.subscribe(['order:created'], orders);
    const off2 = mainChannel.subscribe(['unit:updated'], units);
    sockets[0]?.push('order:created', { id: 1 });
    expect(orders).toHaveBeenCalledWith({ id: 1 }, 'order:created');
    expect(units).not.toHaveBeenCalled();
    off1();
    off2();
  });

  it('reports connection state and fires reconnect only after a real drop', () => {
    const status = vi.fn();
    const reconnect = vi.fn();
    const offStatus = mainChannel.onStatus(status);
    const offReconnect = mainChannel.onReconnect(reconnect);
    const off = mainChannel.subscribe(['order:created'], vi.fn());
    const s = sockets[0]!;
    s.fire('connect');
    expect(mainChannel.isConnected()).toBe(true);
    expect(reconnect).not.toHaveBeenCalled(); // first connect is not a catch-up
    s.fire('disconnect');
    expect(mainChannel.isConnected()).toBe(false);
    s.fire('connect');
    expect(reconnect).toHaveBeenCalledTimes(1);
    expect(status).toHaveBeenCalledWith(true);
    expect(status).toHaveBeenCalledWith(false);
    off();
    offStatus();
    offReconnect();
  });

  it('reconnects with the new identity when the token changes', () => {
    const off = mainChannel.subscribe(['order:created'], vi.fn());
    staffToken = 'staff-2';
    const off2 = mainChannel.subscribe(['unit:updated'], vi.fn());
    expect(sockets).toHaveLength(2);
    expect(sockets[0]?.disconnected).toBe(true);
    expect(sockets[1]?.opts.auth).toEqual({ token: 'staff-2' });
    off();
    off2();
  });

  it('does not open a guest socket without a guest token', () => {
    const off = guestChannel.subscribe(['folio:updated'], vi.fn());
    expect(sockets).toHaveLength(0);
    off();
    guestToken = 'guest-1';
    const off2 = guestChannel.subscribe(['folio:updated'], vi.fn());
    expect(sockets).toHaveLength(1);
    expect(sockets[0]?.opts.auth).toEqual({ token: 'guest-1' });
    off2();
  });

  it('does not open a table socket without a table session', () => {
    const off = tableChannel.subscribe(['order:status'], vi.fn());
    expect(sockets).toHaveLength(0);
    off();
  });

  it('an anonymous payer connects with the payment reference, and only when there is one', () => {
    const off = payRefChannel.subscribe(['payment:updated'], vi.fn());
    expect(sockets).toHaveLength(0); // no ?reference= in the URL
    off();
    vi.stubGlobal('window', { location: { search: '?reference=PAYREF-12345' } });
    const off2 = payRefChannel.subscribe(['payment:updated'], vi.fn());
    expect(sockets).toHaveLength(1);
    expect(sockets[0]?.opts.auth).toEqual({ paymentRef: 'PAYREF-12345' });
    off2();
    vi.unstubAllGlobals();
  });

  it('sends only while connected', () => {
    const off = mainChannel.subscribe(['x'], vi.fn());
    mainChannel.send('ping', 1);
    expect(sockets[0]?.sent).toHaveLength(0);
    sockets[0]?.fire('connect');
    mainChannel.send('ping', 2);
    expect(sockets[0]?.sent).toEqual([['ping', 2]]);
    off();
  });
});
