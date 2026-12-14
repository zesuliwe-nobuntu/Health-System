import type { Role } from '@ecp/shared-types';

export type StaffUser = {
  id: string;
  role: Role;
  email: string;
  fullName?: string;
  hospitalId?: string | null;
  ambulanceId?: string | null;
};

export type AuthSession = {
  accessToken: string;
  refreshToken: string;
  user: StaffUser;
};

const ACCESS_TOKEN_KEY = 'ecp_token';
const REFRESH_TOKEN_KEY = 'ecp_refresh_token';
const USER_KEY = 'ecp_user';

function tokenExpiry(token: string): number | null {
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
    const claims = JSON.parse(window.atob(normalized)) as { exp?: number };
    return typeof claims.exp === 'number' ? claims.exp * 1000 : null;
  } catch {
    return null;
  }
}

export function saveSession(session: AuthSession): void {
  window.localStorage.setItem(ACCESS_TOKEN_KEY, session.accessToken);
  window.localStorage.setItem(REFRESH_TOKEN_KEY, session.refreshToken);
  window.localStorage.setItem(USER_KEY, JSON.stringify(session.user));
}

export function readSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;

  const accessToken = window.localStorage.getItem(ACCESS_TOKEN_KEY);
  const refreshToken = window.localStorage.getItem(REFRESH_TOKEN_KEY);
  const savedUser = window.localStorage.getItem(USER_KEY);
  if (!accessToken || !refreshToken || !savedUser) return null;

  try {
    const user = JSON.parse(savedUser) as StaffUser;
    // Remove old browser-only demo sessions left by earlier development builds.
    if (user.id.startsWith('mock-')) {
      clearSession();
      return null;
    }

    return {
      accessToken,
      refreshToken,
      user,
    };
  } catch {
    clearSession();
    return null;
  }
}

export function getAccessToken(): string | null {
  return typeof window === 'undefined' ? null : window.localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken(): string | null {
  return typeof window === 'undefined' ? null : window.localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function isAccessTokenExpired(token: string, bufferMs = 15_000): boolean {
  const expiry = tokenExpiry(token);
  return expiry !== null && expiry <= Date.now() + bufferMs;
}

export function clearSession(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(ACCESS_TOKEN_KEY);
  window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
}
