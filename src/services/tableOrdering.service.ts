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
  total: number;
  placedAt: string | null;
  lines: { id: string; name: string; quantity: number; lineTotal: number; prepStatus: string }[];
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

const STORAGE_KEY = 'rhace_table_session';

interface StoredSession {
  token: string;
  unitId: string;
}

export function readStoredTableSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredSession) : null;
  } catch {
    return null;
  }
}

export function storeTableSession(value: StoredSession | null): void {
  try {
    if (value) localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Private mode: the session simply won't survive a reload.
  }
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
    storeTableSession({ token: result.sessionToken, unitId: result.session.unitId });
    return result.session;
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
  async orders() {
    return unwrap<GuestTableOrder[]>(await tableGuestApi.get('/table-orders'));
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
