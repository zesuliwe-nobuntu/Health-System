'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, setToken } from '../../lib/api';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    try {
      const res = await api<{ accessToken: string; user: any }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setToken(res.accessToken);
      localStorage.setItem('ecp_user', JSON.stringify(res.user));
      router.push(
        res.user.role === 'HOSPITAL_RECEPTION' || res.user.role === 'CLINICIAN'
          ? '/hospital'
          : '/call-centre',
      );
    } catch (err: any) {
      setError(err.message);
    }
  }

  return (
    <main className="grid min-h-dvh bg-care-canvas text-care-ink lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-care-navy px-12 py-10 text-white lg:flex lg:flex-col lg:justify-between xl:px-16">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_78%_18%,rgba(53,189,195,0.14),transparent_18%),linear-gradient(145deg,transparent_45%,rgba(36,87,214,0.12))]" />
        <div className="absolute -bottom-28 -left-24 h-72 w-72 rounded-full border border-white/5" />
        <div className="absolute -bottom-10 -left-8 h-44 w-44 rounded-full border border-care-aqua/10" />

        <Link href="/" className="flex w-fit items-center gap-3 text-sm font-semibold leading-5">
          <span aria-hidden="true" className="grid grid-cols-2 gap-[3px] rounded-md border border-care-aqua/40 p-1.5">
            <span className="h-2 w-2 rounded-[2px] bg-care-aqua" />
            <span className="h-2 w-2 rounded-[2px] border border-care-aqua" />
            <span className="h-2 w-2 rounded-[2px] border border-care-aqua" />
            <span className="h-2 w-2 rounded-[2px] bg-care-aqua" />
          </span>
          <span>Emergency Care<br />Platform</span>
        </Link>

        <div className="relative my-auto max-w-lg py-12">
          <h1 className="text-4xl font-bold leading-[1.12] xl:text-5xl">
            Every handoff<br />
            <span className="text-care-aqua">counts.</span>
          </h1>
          <p className="mt-6 max-w-md text-base leading-7 text-care-lightText">
            One secure workspace for the teams coordinating emergency care.
          </p>
        </div>

        <p className="relative text-xs font-medium uppercase tracking-[0.18em] text-care-lightText">
          Care team workspace
        </p>
      </section>

      <section className="flex min-h-dvh flex-col bg-care-canvas px-6 py-6 sm:px-10 lg:px-12 xl:px-20">
        <header className="flex items-center justify-between lg:justify-end">
          <Link href="/" className="flex items-center gap-2 text-sm font-bold text-care-navy lg:hidden">
            <span aria-hidden="true" className="grid grid-cols-2 gap-[2px] rounded border border-care-blue p-1">
              <span className="h-1.5 w-1.5 rounded-[1px] bg-care-blue" />
              <span className="h-1.5 w-1.5 rounded-[1px] border border-care-blue" />
              <span className="h-1.5 w-1.5 rounded-[1px] border border-care-blue" />
              <span className="h-1.5 w-1.5 rounded-[1px] bg-care-blue" />
            </span>
            Emergency Care Platform
          </Link>
          <Link href="/" className="hidden text-xs font-semibold text-care-muted hover:text-care-navy lg:block">
            Back to help
          </Link>
        </header>

        <div className="mx-auto my-auto w-full max-w-[360px] py-10">
          <form onSubmit={submit} className="w-full rounded-2xl border border-care-border bg-care-surface p-6 shadow-sm sm:p-8">
            <h2 className="text-3xl font-bold leading-tight text-care-navy">Staff sign-in</h2>

            <div className="mt-8 space-y-5">
              <div>
                <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-care-navy">
                  Email
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="name@organisation.com"
                  className="h-11 w-full rounded-md border border-care-border bg-white px-3.5 text-base text-care-ink placeholder:text-care-muted focus:border-care-blue focus:outline-none focus:ring-2 focus:ring-care-blue/15"
                />
              </div>

              <div>
                <label htmlFor="password" className="mb-1.5 block text-sm font-semibold text-care-navy">
                  Password
                </label>
                <div className="flex h-11 items-center rounded-md border border-care-border bg-white pr-3 focus-within:border-care-blue focus-within:ring-2 focus-within:ring-care-blue/20">
                  <input
                    id="password"
                    name="password"
                    autoComplete="current-password"
                    required
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Enter your password"
                    className="min-w-0 flex-1 bg-transparent px-3.5 text-base text-care-ink outline-none placeholder:text-care-muted"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="px-1 text-sm font-semibold text-care-muted hover:text-care-navy"
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>
            </div>

            {error && <p role="alert" className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>}

            <button
              type="submit"
              className="mt-6 h-11 w-full rounded-md bg-care-blue px-4 text-base font-semibold text-white transition-colors hover:bg-care-blueHover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-care-blue focus-visible:ring-offset-2"
            >
              Sign in
            </button>
          </form>

          <button
            type="button"
            onClick={() => setShowHelp((visible) => !visible)}
            aria-expanded={showHelp}
            className="mt-5 block w-full text-center text-sm font-semibold text-care-muted hover:text-care-navy"
          >
            Need help signing in?
          </button>
          {showHelp && (
            <p className="mt-3 rounded-md border border-care-border bg-care-canvas p-3 text-xs leading-5 text-care-navy">
              Contact your call-centre or hospital administrator to get or reset your staff sign-in details.
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
