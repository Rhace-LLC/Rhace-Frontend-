// Centralized sessionStorage token management.
// The app historically used four different keys: token, auth_token,
// vendor-token, vendor_token. This module standardizes access.

const USER_TOKEN_KEY = 'token';
const VENDOR_TOKEN_KEY = 'vendor_token';
// Staff sessions use a body-carried, rotating refresh token (unlike the
// vendor/admin cookie flow), so it lives in its own slot.
const STAFF_REFRESH_TOKEN_KEY = 'staff_refresh_token';

export const storageKeys = {
  userToken: USER_TOKEN_KEY,
  vendorToken: VENDOR_TOKEN_KEY,
  staffRefreshToken: STAFF_REFRESH_TOKEN_KEY,
} as const;

export function getToken(): string | null {
  return (
    sessionStorage.getItem(USER_TOKEN_KEY) ||
    sessionStorage.getItem(VENDOR_TOKEN_KEY) ||
    sessionStorage.getItem('vendor-token')
  );
}

export function setToken(token: string, isVendor = false): void {
  const key = isVendor ? VENDOR_TOKEN_KEY : USER_TOKEN_KEY;
  sessionStorage.setItem(key, token);
}

export function getStaffRefreshToken(): string | null {
  return sessionStorage.getItem(STAFF_REFRESH_TOKEN_KEY);
}
export function setStaffRefreshToken(token: string | null): void {
  if (token) sessionStorage.setItem(STAFF_REFRESH_TOKEN_KEY, token);
  else sessionStorage.removeItem(STAFF_REFRESH_TOKEN_KEY);
}

/**
 * Socket handshake auth. The server derives every room from the verified
 * JWT — including a staff member's lane room (`vendor:<id>:role:<role>`),
 * which it reads from the staff record — so only the token is sent.
 */
export function socketHandshakeAuth(extra?: Record<string, string>): Record<string, string> {
  const auth: Record<string, string> = {};
  const token = getToken();
  if (token) auth.token = token;
  return { ...auth, ...extra };
}

export function clearTokens(): void {
  sessionStorage.removeItem(USER_TOKEN_KEY);
  sessionStorage.removeItem(VENDOR_TOKEN_KEY);
  sessionStorage.removeItem(STAFF_REFRESH_TOKEN_KEY);
  sessionStorage.removeItem('auth_token');
  sessionStorage.removeItem('vendor-token');
  sessionStorage.removeItem('vendor_token');
}

export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
