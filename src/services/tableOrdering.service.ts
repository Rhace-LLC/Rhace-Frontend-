import axios from 'axios';
import api from '@/lib/axios';
import { envConfig } from '@/envloader';

const unwrap = <T>(response: { data: unknown }): T => {
  const body = response.data as { data?: T } & T;
  return (body?.data ?? body) as T;
};

export interface TableOrderRules {
  enabled: boolean;
  requireAcceptance: boolean;
  sessionHours: number;
  maxOrdersPerHour: number;
  maxLinesPerOrder: number;
}

export interface TablePreview {
  vendorId: string;
  vendorName: string;
  unitId: string;
  unitLabel: string;
  vertical: 'restaurant' | 'club';
  enabled: boolean;
}

export interface TableSessionInfo {
  nickname: string;
  /** Four digits the guest can use to get this session back from another browser. */
  recoveryCode?: string;
  vendorId: string;
  vendorName: string;
  unitId: string;
  unitLabel: string;
  vertical: 'restaurant' | 'club';
  expiresAt: string;
  ordering: { enabled: boolean; requireAcceptance: boolean; maxOrdersPerHour: number };
}

export interface GuestTableOrder {
  id: string;
  ref: string;
  status: string;
  guestName: string;
  mine: boolean;
  currency: string;
  /** Null for other guests' orders: their prices are not shown. */
  total: number | null;
  placedAt: string | null;
  lines: { id: string; name: string; quantity: number; lineTotal: number | null; prepStatus: string }[];
}

export interface TableQr {
  unitId: string;
  label: string;
  vertical: 'restaurant' | 'club';
  token: string;
  path: string;
  qrVersion: number;
  generatedAt: string;
  activeSessions: number;
}

export interface LiveTableSession {
  id: string;
  unitId: string;
  unitLabel: string;
  nickname: string;
  since: string;
  lastSeenAt: string;
}

// ─── Guest side: a nickname-only session, kept on the device ──────────────────

// Several guests can share one phone, so sessions are kept as a list. Each tab
// remembers which guest it is (sessionStorage), so two tabs never swap identities;
// the list also remembers the last guest used, for tabs opened fresh.
const STORAGE_KEY = 'rhace_table_sessions';
const LEGACY_KEY = 'rhace_table_session';
const TAB_KEY = 'rhace_table_active';

export interface StoredSession {
  token: string;
  unitId: string;
  nickname?: string;
}

interface SessionStore {
  guests: StoredSession[];
  active: string | null;
}

function readStore(): SessionStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SessionStore;
      if (Array.isArray(parsed.guests)) return { guests: parsed.guests, active: parsed.active ?? null };
    }
    // One-time move from the old single-session key.
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) {
      const old = JSON.parse(legacy) as StoredSession;
      localStorage.removeItem(LEGACY_KEY);
      if (old?.token) return writeStore({ guests: [old], active: old.token });
    }
  } catch {
    // Unreadable storage: start empty.
  }
  return { guests: [], active: null };
}

function writeStore(store: SessionStore): SessionStore {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Private mode: the session simply won't survive a reload.
  }
  return store;
}

const tabActive = (): string | null => {
  try {
    return sessionStorage.getItem(TAB_KEY);
  } catch {
    return null;
  }
};

const setTabActive = (token: string | null) => {
  try {
    if (token) sessionStorage.setItem(TAB_KEY, token);
    else sessionStorage.removeItem(TAB_KEY);
  } catch {
    // ignore
  }
};

/** The guest this tab is acting as: the one it chose, else the last one used on this device. */
export function readStoredTableSession(): StoredSession | null {
  const store = readStore();
  const want = tabActive() ?? store.active;
  return store.guests.find((g) => g.token === want) ?? null;
}

/** True when this tab already chose a guest (a refresh), false for a fresh tab or scan. */
export function tabHasChosenGuest(): boolean {
  const want = tabActive();
  return Boolean(want && readStore().guests.some((g) => g.token === want));
}

/** Guests saved on this device for one table. */
export function savedGuestsFor(unitId: string): StoredSession[] {
  return readStore().guests.filter((g) => g.unitId === unitId);
}

/** Saves (or refreshes) a guest and makes this tab act as them. null forgets the current guest. */
export function storeTableSession(value: StoredSession | null): void {
  const store = readStore();
  if (value) {
    const guests = [...store.guests.filter((g) => g.token !== value.token), value];
    writeStore({ guests, active: value.token });
    setTabActive(value.token);
    return;
  }
  const current = readStoredTableSession();
  const guests = current ? store.guests.filter((g) => g.token !== current.token) : store.guests;
  writeStore({ guests, active: guests[guests.length - 1]?.token ?? null });
  setTabActive(null);
}

/** Forgets one saved guest, for example one whose session has ended. */
export function forgetTableGuest(token: string): void {
  const store = readStore();
  const guests = store.guests.filter((g) => g.token !== token);
  writeStore({ guests, active: store.active === token ? (guests[guests.length - 1]?.token ?? null) : store.active });
  if (tabActive() === token) setTabActive(null);
}

/** Makes this tab act as a saved guest without touching anyone's session. */
export function switchTableGuest(token: string): void {
  const store = readStore();
  if (!store.guests.some((g) => g.token === token)) return;
  writeStore({ ...store, active: token });
  setTabActive(token);
}

/** Lets this tab pick a guest again (the session stays alive). */
export function releaseTab(): void {
  setTabActive(null);
}

/** Never uses staff or account tokens: only the table session. */
export const tableGuestApi = axios.create({
  baseURL: envConfig.apiBaseUrl?.includes('localhost')
    ? envConfig.apiBaseUrl.replace('https://', 'http://')
    : envConfig.apiBaseUrl,
});

tableGuestApi.interceptors.request.use((config) => {
  const stored = readStoredTableSession();
  if (stored) config.headers.Authorization = `Bearer ${stored.token}`;
  return config;
});

export const tableGuestService = {
  async preview(token: string) {
    return unwrap<TablePreview>(await tableGuestApi.get(`/table-sessions/preview/${encodeURIComponent(token)}`));
  },
  async start(token: string, nickname: string) {
    const result = unwrap<{ sessionToken: string; session: TableSessionInfo }>(
      await tableGuestApi.post('/table-sessions', { token, nickname })
    );
    storeTableSession({ token: result.sessionToken, unitId: result.session.unitId, nickname: result.session.nickname });
    return result.session;
  },
  /** Gets an existing session back with the name and four-digit code shown on it. */
  async rejoin(token: string, nickname: string, code: string) {
    const result = unwrap<{ sessionToken: string; session: TableSessionInfo }>(
      await tableGuestApi.post('/table-sessions/rejoin', { token, nickname, code })
    );
    storeTableSession({ token: result.sessionToken, unitId: result.session.unitId, nickname: result.session.nickname });
    return result.session;
  },
  /** Is a saved guest's session still alive? Uses that guest's own token. */
  async check(token: string) {
    return unwrap<TableSessionInfo>(
      await tableGuestApi.get('/table-sessions/me', { headers: { Authorization: `Bearer ${token}` } })
    );
  },
  async me() {
    return unwrap<TableSessionInfo>(await tableGuestApi.get('/table-sessions/me'));
  },
  async leave() {
    try {
      await tableGuestApi.delete('/table-sessions/me');
    } finally {
      storeTableSession(null);
    }
  },
  async placeOrder(input: {
    lines: { itemType: string; itemId: string; quantity?: number; notes?: string; addonIds?: string[] }[];
    notes?: string;
    idempotencyKey: string;
  }) {
    return unwrap<GuestTableOrder>(await tableGuestApi.post('/table-orders', input));
  },
  async orders(scope: 'mine' | 'table' = 'mine') {
    return unwrap<GuestTableOrder[]>(await tableGuestApi.get('/table-orders', { params: { scope } }));
  },
  async requestBill() {
    await tableGuestApi.post('/table-orders/bill-request');
  },
  async callWaiter() {
    await tableGuestApi.post('/table-orders/call-waiter');
  },
};

// ─── Venue side ───────────────────────────────────────────────────────────────

export const tableQrService = {
  async settings() {
    return unwrap<TableOrderRules>(await api.get('/table-qr/settings'));
  },
  async updateSettings(patch: Partial<TableOrderRules>) {
    return unwrap<TableOrderRules>(await api.put('/table-qr/settings', patch));
  },
  async codes() {
    return unwrap<TableQr[]>(await api.get('/table-qr/codes'));
  },
  async rotate(unitIds: string[]) {
    return unwrap<{ rotated: number }>(await api.post('/table-qr/codes/rotate', { unitIds }));
  },
  async sessions(unitId?: string) {
    return unwrap<LiveTableSession[]>(await api.get('/table-qr/sessions', { params: unitId ? { unitId } : undefined }));
  },
  async endSessions(target: { sessionId?: string; unitId?: string }) {
    return unwrap<{ revoked: number }>(await api.post('/table-qr/sessions/revoke', target));
  },
};

export const apiMessage = (error: unknown): string | undefined =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
