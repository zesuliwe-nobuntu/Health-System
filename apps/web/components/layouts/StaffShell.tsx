'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { disconnectSocket, ensureFreshSession } from '../../lib/api';
import { canAccessStaffPath, canAccessStaffPortal, getRoleLabel, getStaffHomePath, staffNavigation } from '../../lib/permissions';
import { clearSession, readSession, type StaffUser } from '../../lib/session';
import { useAppStore } from '../../store/useAppStore';

export function StaffShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<StaffUser | null>(null);
  const [ready, setReady] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const sidebarOpen = useAppStore((state) => state.isSidebarOpen);
  const setSidebarOpen = useAppStore((state) => state.setSidebarOpen);
  const visibleNavigation = user ? staffNavigation.filter((item) => item.roles.includes(user.role)) : [];

  useEffect(() => {
    let active = true;
    async function restore() {
      const session = readSession();
      if (!session || !canAccessStaffPortal(session.user)) {
        clearSession();
        router.replace('/login');
        return;
      }
      const sessionIsValid = await ensureFreshSession();
      if (!active) return;
      if (!sessionIsValid) {
        clearSession();
        router.replace('/login?reason=session-expired');
        return;
      }
      if (!canAccessStaffPath(session.user.role, pathname)) {
        router.replace(getStaffHomePath(session.user.role));
        return;
      }
      setUser(session.user);
      setReady(true);
    }
    void restore();
    return () => { active = false; };
  }, [pathname, router]);

  function logout() {
    disconnectSocket();
    clearSession();
    setUser(null);
    router.replace('/login');
  }

  if (!ready || !user || !canAccessStaffPath(user.role, pathname)) {
    return <main className="grid min-h-dvh place-items-center bg-care-canvas text-sm text-care-muted" aria-live="polite">Restoring your secure session…</main>;
  }

  return (
    <div className="min-h-dvh bg-care-canvas text-care-ink">
      {sidebarOpen && <button type="button" aria-label="Close navigation" className="fixed inset-0 z-30 bg-care-navy/40 lg:hidden" onClick={() => setSidebarOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[272px] flex-col bg-care-navy text-white transition-transform duration-200 lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex h-[76px] items-center justify-between border-b border-white/10 px-6">
          <Link href={getStaffHomePath(user.role)} className="flex items-center gap-3 text-sm font-semibold leading-5" onClick={() => setSidebarOpen(false)}>
            <span aria-hidden="true" className="grid grid-cols-2 gap-[3px] rounded-md border border-care-aqua/40 p-1.5">
              <span className="h-2 w-2 rounded-[2px] bg-care-aqua" /><span className="h-2 w-2 rounded-[2px] border border-care-aqua" />
              <span className="h-2 w-2 rounded-[2px] border border-care-aqua" /><span className="h-2 w-2 rounded-[2px] bg-care-aqua" />
            </span>
            Emergency Care<br />Platform
          </Link>
          <button type="button" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} className="rounded p-2 text-care-lightText hover:bg-white/10 lg:hidden">✕</button>
        </div>
        <div className="px-5 pb-2 pt-7 text-[11px] font-semibold uppercase tracking-[0.16em] text-care-lightText/70">Your workspace</div>
        <nav aria-label="Staff navigation" className="space-y-1 px-3">
          {visibleNavigation.map((item) => {
            const active = pathname.startsWith(item.href);
            return <Link key={item.href} href={item.href} onClick={() => setSidebarOpen(false)} aria-current={active ? 'page' : undefined} className={`block rounded-lg px-3 py-3 transition-colors ${active ? 'bg-white/10 text-white ring-1 ring-inset ring-care-aqua/30' : 'text-care-lightText hover:bg-white/5 hover:text-white'}`}>
              <span className="block text-sm font-semibold">{item.label}</span><span className="mt-1 block text-xs text-care-lightText/70">{item.description}</span>
            </Link>;
          })}
          {visibleNavigation.length === 0 && <p className="rounded-lg px-3 py-3 text-sm leading-6 text-care-lightText">No web workspace is assigned to this role yet. Ambulance crew tools are handled in the mobile app.</p>}
        </nav>
        <div className="mt-auto border-t border-white/10 px-5 py-5 text-xs leading-5 text-care-lightText/70">Authorized care teams only<br />Human-led emergency coordination</div>
      </aside>

      <div className="min-h-dvh lg:pl-[272px]">
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-care-border bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button type="button" aria-label="Open navigation" aria-expanded={sidebarOpen} onClick={() => setSidebarOpen(true)} className="grid h-10 w-10 place-items-center rounded-md border border-care-border text-care-navy hover:bg-care-canvas lg:hidden"><span aria-hidden="true">☰</span></button>
            <div><p className="text-xs font-medium text-care-muted">Emergency Care Platform</p><p className="text-sm font-semibold text-care-navy">{visibleNavigation.find((item) => pathname.startsWith(item.href))?.label ?? 'Staff workspace'}</p></div>
          </div>
          <div className="relative">
            <button type="button" aria-haspopup="menu" aria-expanded={userMenuOpen} onClick={() => setUserMenuOpen((open) => !open)} className="flex max-w-[220px] items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-care-canvas sm:max-w-[280px]">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-care-softBlue text-sm font-bold text-care-blue">{(user.fullName ?? user.email).slice(0, 1).toUpperCase()}</span>
              <span className="hidden min-w-0 sm:block"><span className="block truncate text-sm font-semibold text-care-navy">{user.fullName ?? user.email}</span><span className="block truncate text-xs text-care-muted">{getRoleLabel(user.role)}</span></span>
              <span aria-hidden="true" className="text-xs text-care-muted">⌄</span>
            </button>
            {userMenuOpen && <div role="menu" className="absolute right-0 top-full mt-2 w-64 rounded-xl border border-care-border bg-white p-2 shadow-lg">
              <div className="border-b border-care-border px-3 py-2 sm:hidden"><p className="truncate text-sm font-semibold text-care-navy">{user.fullName ?? user.email}</p><p className="mt-1 text-xs text-care-muted">{getRoleLabel(user.role)}</p></div>
              <div className="px-3 py-2"><p className="text-xs text-care-muted">Signed in as</p><p className="mt-1 break-all text-sm text-care-ink">{user.email}</p></div>
              <button type="button" role="menuitem" onClick={logout} className="mt-1 w-full rounded-md px-3 py-2 text-left text-sm font-semibold text-red-700 hover:bg-red-50">Sign out</button>
            </div>}
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1600px] p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
