import { io, type Socket } from 'socket.io-client';
import {
  clearSession,
  getAccessToken,
  getRefreshToken,
  isAccessTokenExpired,
  readSession,
  saveSession,
  type AuthSession,
} from './session';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

type ApiErrorPayload = {
  code?: string;
  message?: string;
  error?: { code?: string; message?: string };
};

export class ApiError extends Error {
  public readonly status: number;
  public readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

// API endpoints return { data: result }; MFA currently nests that envelope twice.
function unwrapData(value: unknown): unknown {
  let current = value;
  while (
    current !== null &&
    typeof current === 'object' &&
    'data' in current &&
    Object.keys(current).length === 1
  ) {
    current = (current as { data: unknown }).data;
  }
  return current;
}

async function readResponse<TResponse>(response: Response): Promise<TResponse> {
  const body = (await response.json().catch(() => null)) as ApiErrorPayload | null;
  if (!response.ok) {
    const code = body?.error?.code ?? body?.code;
    const message = body?.error?.message ?? body?.message ?? `Request failed (${response.status}).`;
    throw new ApiError(message, response.status, code);
  }
  return unwrapData(body) as TResponse;
}

let refreshInFlight: Promise<string | null> | null = null;

// Share one refresh request when several dashboard requests expire together.
async function refreshSession(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  const refreshToken = getRefreshToken();
  if (!refreshToken) return null;

  refreshInFlight = (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      const session = await readResponse<AuthSession>(response);
      if (!session.accessToken || !session.refreshToken || !session.user) return null;
      saveSession(session);
      updateSocketToken(session.accessToken);
      return session.accessToken;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

// Route guards call this on entry so an expired access token is renewed first.
export async function ensureFreshSession(): Promise<boolean> {
  const session = readSession();
  if (!session) return false;
  if (!isAccessTokenExpired(session.accessToken)) return true;
  return Boolean(await refreshSession());
}

function expireSession(): void {
  disconnectSocket();
  clearSession();
  if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
    window.location.assign('/login?reason=session-expired');
  }
}

export async function api<TResponse>(path: string, init: RequestInit = {}): Promise<TResponse> {
  const send = async (token: string | null): Promise<Response> => {
    const headers = new Headers(init.headers);
    if (!headers.has('Content-Type') && init.body) headers.set('Content-Type', 'application/json');
    if (token) headers.set('Authorization', `Bearer ${token}`);

    try {
      return await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
    } catch {
      throw new ApiError('Unable to reach the emergency care service.', 0, 'NETWORK_ERROR');
    }
  };

  let response = await send(getAccessToken());
  if (response.status === 401 && !path.startsWith('/auth/')) {
    const refreshedToken = await refreshSession();
    if (refreshedToken) response = await send(refreshedToken);
    if (response.status === 401) {
      expireSession();
      throw new ApiError('Your session expired. Please sign in again.', 401, 'SESSION_EXPIRED');
    }
  }

  return readResponse<TResponse>(response);
}

let socket: Socket | null = null;

export function getSocket(auth: Record<string, string>): Socket {
  const authenticatedSocket = { ...auth, accessToken: getAccessToken() ?? '' };
  if (!socket) socket = io(API_BASE_URL, { auth: authenticatedSocket });
  else socket.auth = authenticatedSocket;
  return socket;
}

function updateSocketToken(accessToken: string): void {
  if (!socket) return;
  socket.auth = { ...socket.auth, accessToken };
  if (socket.connected) {
    socket.disconnect();
    socket.connect();
  }
}

export function disconnectSocket(): void {
  socket?.disconnect();
  socket = null;
}
