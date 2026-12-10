import { io, type Socket } from 'socket.io-client';

// Next exposes variables prefixed with NEXT_PUBLIC_ to browser code.
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

type ApiErrorResponse = {
  code?: string;
  message?: string;
  error?: { code?: string; message?: string };
};

// Keep HTTP status and backend error code available to the UI.
export class ApiError extends Error {
  public readonly status: number;
  public readonly code?: string;

  constructor(
    message: string,
    status: number,
    code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem('ecp_token');
}

export function setToken(token: string): void {
  window.localStorage.setItem('ecp_token', token);
}

export function clearToken(): void {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem('ecp_token');
  }
}

// TResponse makes each API call declare the shape it expects back.
export async function api<TResponse>(
  path: string,
  init: RequestInit = {},
): Promise<TResponse> {
  const headers = new Headers(init.headers);
  const token = getToken();

  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
  } catch {
    throw new ApiError('Unable to reach the emergency care service.', 0, 'NETWORK_ERROR');
  }

  const responseBody = await response.json().catch(() => null) as
    | { data?: TResponse } & ApiErrorResponse
    | null;

  if (!response.ok) {
    const error = responseBody?.error;
    const code = error?.code ?? responseBody?.code;
    const message = error?.message ?? responseBody?.message ?? `Request failed (${response.status}).`;

    if (response.status === 401) clearToken();
    throw new ApiError(message, response.status, code);
  }

  // The API wraps successful results in { data: ... }.
  return responseBody?.data as TResponse;
}

let socket: Socket | null = null;

export function getSocket(auth: Record<string, string>): Socket {
  if (!socket) socket = io(API_BASE_URL, { auth });
  return socket;
}
