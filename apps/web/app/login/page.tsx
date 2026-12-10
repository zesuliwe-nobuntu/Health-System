'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, setToken } from '../../lib/api';

type Step = 'credentials' | 'mfa';

export default function Login() {
  const [email, setEmail] = useState('handler@ecp.test');
  const [password, setPassword] = useState('Password123!');
  const [code, setCode] = useState('');
  const [challengeToken, setChallengeToken] = useState('');
  const [step, setStep] = useState<Step>('credentials');
  const [error, setError] = useState('');
  const router = useRouter();

  function goHome(user: any) {
    setToken(user.accessToken ?? localStorage.getItem('ecp_token')!);
    localStorage.setItem('ecp_user', JSON.stringify(user.user ?? user));
    router.push(user.role === 'HOSPITAL_RECEPTION' || user.role === 'CLINICIAN' ? '/hospital' : '/call-centre');
  }

  async function submitCredentials(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await api<any>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
      if (res.mfaRequired) {
        setChallengeToken(res.challengeToken);
        setStep('mfa');
        return;
      }
      setToken(res.accessToken);
      localStorage.setItem('ecp_user', JSON.stringify(res.user));
      router.push(res.user.role === 'HOSPITAL_RECEPTION' || res.user.role === 'CLINICIAN' ? '/hospital' : '/call-centre');
    } catch (err: any) { setError(err.message); }
  }

  async function submitCode(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await api<any>('/auth/mfa/verify', { method: 'POST', body: JSON.stringify({ challengeToken, code }) });
      setToken(res.accessToken);
      localStorage.setItem('ecp_user', JSON.stringify(res.user));
      router.push(res.user.role === 'HOSPITAL_RECEPTION' || res.user.role === 'CLINICIAN' ? '/hospital' : '/call-centre');
    } catch (err: any) { setError(err.message); }
  }

  return (
    <main className="min-h-screen grid place-items-center">
      <form onSubmit={step === 'credentials' ? submitCredentials : submitCode} className="card w-96 space-y-3">
        <h1 className="text-xl font-bold">{step === 'credentials' ? 'Sign in' : 'Two-factor code'}</h1>
        {step === 'credentials' ? (
          <>
            <input className="w-full p-2 rounded bg-slate-800" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" />
            <input className="w-full p-2 rounded bg-slate-800" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" />
          </>
        ) : (
          <input
            className="w-full p-2 rounded bg-slate-800 text-center text-2xl tracking-widest"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="000000"
            autoFocus
          />
        )}
        {error && <p className="text-red-400 text-sm">{error}</p>}
        <button className="w-full bg-blue-600 rounded p-2 font-semibold">
          {step === 'credentials' ? 'Sign in' : 'Verify'}
        </button>
      </form>
    </main>
  );
}