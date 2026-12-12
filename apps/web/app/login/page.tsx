'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ApiError, api } from '../../lib/api';
import { canAccessStaffPortal, getStaffHomePath } from '../../lib/permissions';
import { saveSession, type AuthSession } from '../../lib/session';
import { developmentDemoAccounts, getDevelopmentDemoSession } from '../../lib/mocks/staff-login';

type LoginResponse = AuthSession | { mfaRequired: true; challengeToken: string };

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [challengeToken, setChallengeToken] = useState('');
  const [step, setStep] = useState<'credentials' | 'mfa'>('credentials');
  const [showPassword, setShowPassword] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const router = useRouter();
  const [sessionExpired, setSessionExpired] = useState(false);

  useEffect(() => {
    setSessionExpired(new URLSearchParams(window.location.search).get('reason') === 'session-expired');
  }, []);

  function finishSignIn(session: AuthSession) {
    if (!canAccessStaffPortal(session.user)) {
      setError('This account does not have access to the staff workspace.');
      return;
    }
    saveSession(session);
    router.replace(getStaffHomePath(session.user.role));
  }

  async function submitCredentials(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      // In local development, let the demo accounts exercise the login and role-based navigation without an API.
      const demoSession = getDevelopmentDemoSession(email, password);
      if (demoSession) {
        finishSignIn(demoSession);
        return;
      }

      const result = await api<LoginResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      if ('mfaRequired' in result) {
        setChallengeToken(result.challengeToken);
        setStep('mfa');
      } else {
        finishSignIn(result);
      }
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : 'Unable to sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function submitMfa(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const session = await api<AuthSession>('/auth/mfa/verify', {
        method: 'POST',
        body: JSON.stringify({ challengeToken, code: code.trim() }),
      });
      finishSignIn(session);
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : 'Unable to verify the code. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-dvh bg-care-canvas text-care-ink lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-care-navy px-12 py-10 text-white lg:flex lg:flex-col lg:justify-between xl:px-16">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_78%_18%,rgba(53,189,195,0.14),transparent_18%),linear-gradient(145deg,transparent_45%,rgba(36,87,214,0.12))]" />
        <div className="absolute -bottom-28 -left-24 h-72 w-72 rounded-full border border-white/5" />
        <div className="absolute -bottom-10 -left-8 h-44 w-44 rounded-full border border-care-aqua/10" />
        <Link href="/" className="relative flex w-fit items-center gap-3 text-sm font-semibold leading-5">
          <span aria-hidden="true" className="grid grid-cols-2 gap-[3px] rounded-md border border-care-aqua/40 p-1.5">
            <span className="h-2 w-2 rounded-[2px] bg-care-aqua" /><span className="h-2 w-2 rounded-[2px] border border-care-aqua" />
            <span className="h-2 w-2 rounded-[2px] border border-care-aqua" /><span className="h-2 w-2 rounded-[2px] bg-care-aqua" />
          </span>
          <span>Emergency Care<br />Platform</span>
        </Link>
        <div className="relative my-auto max-w-lg py-12">
          <h1 className="text-4xl font-bold leading-[1.12] xl:text-5xl">Every handoff<br /><span className="text-care-aqua">counts.</span></h1>
          <p className="mt-6 max-w-md text-base leading-7 text-care-lightText">One secure workspace for the teams coordinating emergency care.</p>
        </div>
        <p className="relative text-xs font-medium uppercase tracking-[0.18em] text-care-lightText">Care team workspace</p>
      </section>

      <section className="flex min-h-dvh flex-col bg-care-canvas px-6 py-6 sm:px-10 lg:px-12 xl:px-20">
        <header className="flex items-center justify-between lg:justify-end">
          <Link href="/" className="flex items-center gap-2 text-sm font-bold text-care-navy lg:hidden">Emergency Care Platform</Link>
          <Link href="/" className="hidden text-xs font-semibold text-care-muted hover:text-care-navy lg:block">Back to help</Link>
        </header>
        <div className="mx-auto my-auto w-full max-w-[360px] py-10">
          <form onSubmit={step === 'credentials' ? submitCredentials : submitMfa} className="w-full rounded-2xl border border-care-border bg-care-surface p-6 shadow-sm sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-wider text-care-blue">Authorized staff</p>
            <h2 className="mt-2 text-3xl font-bold leading-tight text-care-navy">{step === 'credentials' ? 'Staff sign-in' : 'Verify your identity'}</h2>
            <p className="mt-2 text-sm leading-6 text-care-muted">
              {step === 'credentials' ? 'Sign in to your care coordination workspace.' : 'Enter your six-digit authenticator code or recovery code.'}
            </p>

            {step === 'credentials' ? (
              <div className="mt-7 space-y-5">
                <div>
                  <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-care-navy">Email</label>
                  <input id="email" name="email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@organisation.com" className="h-11 w-full rounded-md border border-care-border bg-white px-3.5 text-base text-care-ink placeholder:text-care-muted focus:border-care-blue focus:outline-none focus:ring-2 focus:ring-care-blue/15" />
                </div>
                <div>
                  <label htmlFor="password" className="mb-1.5 block text-sm font-semibold text-care-navy">Password</label>
                  <div className="flex h-11 items-center rounded-md border border-care-border bg-white pr-3 focus-within:border-care-blue focus-within:ring-2 focus-within:ring-care-blue/20">
                    <input id="password" name="password" autoComplete="current-password" required type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" className="min-w-0 flex-1 bg-transparent px-3.5 text-base text-care-ink outline-none placeholder:text-care-muted" />
                    <button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="px-1 text-sm font-semibold text-care-muted hover:text-care-navy">{showPassword ? 'Hide' : 'Show'}</button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-7">
                <label htmlFor="mfa-code" className="mb-1.5 block text-sm font-semibold text-care-navy">Authenticator or recovery code</label>
                <input id="mfa-code" name="mfa-code" autoComplete="one-time-code" autoFocus required minLength={6} maxLength={10} value={code} onChange={(event) => setCode(event.target.value.replace(/[^a-zA-Z0-9-]/g, '').slice(0, 10))} placeholder="000000" className="h-12 w-full rounded-md border border-care-border bg-white px-3 text-center text-xl tracking-[0.2em] text-care-ink focus:border-care-blue focus:outline-none focus:ring-2 focus:ring-care-blue/15" />
                <button type="button" onClick={() => { setStep('credentials'); setCode(''); setChallengeToken(''); setError(''); }} className="mt-3 text-sm font-semibold text-care-blue hover:underline">Back to sign-in</button>
              </div>
            )}

            {sessionExpired && step === 'credentials' && <p className="mt-4 rounded-md bg-amber-50 p-3 text-sm text-amber-900">Your session expired. Please sign in again.</p>}
            {error && <p role="alert" className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <button type="submit" disabled={submitting} className="mt-6 h-11 w-full rounded-md bg-care-blue px-4 text-base font-semibold text-white transition-colors hover:bg-care-blueHover disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-care-blue focus-visible:ring-offset-2">
              {submitting ? 'Please wait…' : step === 'credentials' ? 'Sign in' : 'Verify and continue'}
            </button>
          </form>

          {process.env.NODE_ENV === 'development' && step === 'credentials' && (
            <aside className="mt-4 rounded-xl border border-care-aqua/40 bg-care-surface p-4 text-xs leading-5 text-care-ink" aria-label="Development demo accounts">
              <p className="font-bold text-care-navy">Local demo accounts</p>
              <p className="mt-1 text-care-muted">For practicing the sign-in flow only. These are not real accounts and do not connect to the database.</p>
              <ul className="mt-3 space-y-2">
                {developmentDemoAccounts.map((account) => (
                  <li key={account.email}>
                    <span className="font-semibold">{account.fullName.replace('Demo ', '')}:</span>{' '}
                    <code>{account.email}</code> / <code>{account.password}</code>
                  </li>
                ))}
              </ul>
            </aside>
          )}

          {step === 'credentials' && <>
            <button type="button" onClick={() => setShowHelp((visible) => !visible)} aria-expanded={showHelp} className="mt-5 block w-full text-center text-sm font-semibold text-care-muted hover:text-care-navy">Need help signing in?</button>
            {showHelp && <p className="mt-3 rounded-md border border-care-border bg-care-canvas p-3 text-xs leading-5 text-care-navy">Contact your call-centre or hospital administrator to get or reset your staff sign-in details.</p>}
          </>}
          <p className="mt-5 text-center text-xs leading-5 text-care-muted">Staff access is assigned by your organization.</p>
        </div>
      </section>
    </main>
  );
}
