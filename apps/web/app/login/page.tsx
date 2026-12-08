'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, setToken } from '../../lib/api';
export default function Login() {
  const [email, setEmail] = useState('handler@ecp.test');
  const [password, setPassword] = useState('Password123!');
  const [error, setError] = useState('');
  const router = useRouter();
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await api<{ accessToken: string; user: any }>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
      setToken(res.accessToken);
      localStorage.setItem('ecp_user', JSON.stringify(res.user));
      router.push(res.user.role === 'HOSPITAL_RECEPTION' || res.user.role === 'CLINICIAN' ? '/hospital' : '/call-centre');
    } catch (err: any) { setError(err.message); }
  }
  return <main className="min-h-screen grid place-items-center"><form onSubmit={submit} className="card w-96 space-y-3">
    <h1 className="text-xl font-bold">Sign in</h1>
    <input className="w-full p-2 rounded bg-slate-800" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" />
    <input className="w-full p-2 rounded bg-slate-800" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" />
    {error && <p className="text-red-400 text-sm">{error}</p>}
    <button className="w-full bg-blue-600 rounded p-2 font-semibold">Sign in</button>
    <p className="text-xs text-slate-400">Seed users: handler@ecp.test, crew@ecp.test, reception@ecp.test â€” password Password123!</p>
  </form></main>;
}
