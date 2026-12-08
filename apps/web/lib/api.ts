import { io, Socket } from 'socket.io-client';
const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';
export function getToken() { if (typeof window === 'undefined') return null; return localStorage.getItem('ecp_token'); }
export function setToken(t: string) { localStorage.setItem('ecp_token', t); }
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(API + path, { ...init, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(init.headers ?? {}) } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error?.message ?? 'HTTP ' + res.status);
  return body.data as T;
}
let socket: Socket | null = null;
export function getSocket(auth: Record<string, string>) {
  if (socket) return socket;
  socket = io(API, { auth });
  return socket;
}
