'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { disconnectSocket, ensureFreshSession } from '../../lib/api';
import { canAccessStaffPath, canAccessStaffPortal, getRoleLabel, getStaffHomePath, staffNavigation } from '../../lib/permissions';
import { clearSession, readSession, type StaffUser } from '../../lib/session';
import { useAppStore } from '../../store/useAppStore';
import { StatusBadge } from '../ui/StatusBadge';
import { StaffNavBar, type StaffNavSection } from '../ui/StaffNavBar';
import { Role } from '@ecp/shared-types';

const callCentreSections: StaffNavSection[] = [
  { href: '/call-centre', label: 'Queue and case review' },
  { href: '/call-centre/dispatch', label: 'Ambulance dispatch' },
];

const hospitalSections: StaffNavSection[] = [
  { href: '/hospital', label: 'Incoming board' },
  { href: '/hospital/prealerts', label: 'Pre-alerts' },
  { href: '/hospital/arrivals', label: 'Arrival records' },
  { href: '/hospital/handover', label: 'Handover' },
];

export function StaffShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<StaffUser | null>(null);
  const [ready, setReady] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const sidebarOpen = useAppStore((state) => state.isSidebarOpen);
  const setSidebarOpen = useAppStore((state) => state.setSidebarOpen);
  const visibleNavigation = user ? staffNavigation.filter((item) => item.roles.includes(user.role)) : [];
  const isDemoUser = user?.id.startsWith('mock-') ?? false;
  const sectionLinks = isDemoUser
    ? pathname.startsWith('/call-centre')
      ? callCentreSections
      : pathname.startsWith('/hospital')
        ? hospitalSections.map((item) => item.href === '/hospital/handover'
          ? { ...item, label: user?.role === Role.HOSPITAL_RECEPTION ? 'Handover status' : 'Record handover' }
          : item)
        : []
    : [];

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
      <StaffNavBar items={visibleNavigation} sectionLinks={sectionLinks} brandHref={getStaffHomePath(user.role)} currentPath={pathname} open={sidebarOpen} demoMode={isDemoUser} onClose={() => setSidebarOpen(false)} />

      <div className="min-h-dvh lg:pl-[272px]">
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-care-border bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button type="button" aria-label="Open navigation" aria-expanded={sidebarOpen} onClick={() => setSidebarOpen(true)} className="grid h-10 w-10 place-items-center rounded-md border border-care-border text-care-navy hover:bg-care-canvas lg:hidden"><span aria-hidden="true">☰</span></button>
            <div><p className="text-xs font-medium text-care-muted">Emergency Care Platform</p><p className="text-sm font-semibold text-care-navy">{visibleNavigation.find((item) => pathname.startsWith(item.href))?.label ?? 'Staff workspace'}</p></div>
            {isDemoUser && <span className="hidden sm:inline-flex"><StatusBadge tone="warning">Demo data</StatusBadge></span>}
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
