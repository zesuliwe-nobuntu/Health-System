'use client';

import { useEffect, useState } from 'react';
import { Role } from '@ecp/shared-types';
import { ensureFreshSession } from '../../lib/api';
import { readSession, type StaffUser } from '../../lib/session';
import { LiveHospitalDashboard } from './LiveHospitalDashboard';
import type { HospitalDashboardView } from './hospital-dashboard.types';

const hospitalRoles = [Role.HOSPITAL_RECEPTION, Role.CLINICIAN, Role.DUTY_COORDINATOR, Role.SYSTEM_ADMIN];
type RouteState = 'checking' | 'signed-out' | 'forbidden' | 'ready';

export function HospitalDashboardRoute({ view }: { view: HospitalDashboardView }) {
  const [routeState, setRouteState] = useState<RouteState>('checking');
  const [user, setUser] = useState<StaffUser | null>(null);

  useEffect(() => {
    let active = true;
    const session = readSession();
    if (!session) {
      setRouteState('signed-out');
      return () => { active = false; };
    }

    const openWorkspace = (sessionUser: StaffUser) => {
      if (!active) return;
      setUser(sessionUser);
      setRouteState(hospitalRoles.includes(sessionUser.role) ? 'ready' : 'forbidden');
    };

    void ensureFreshSession().then((valid) => {
      if (!active) return;
      if (!valid) {
        setRouteState('signed-out');
        return;
      }
      openWorkspace(session.user);
    });

    return () => { active = false; };
  }, []);

  if (routeState === 'checking') return <p className="text-sm text-care-muted" aria-live="polite">Opening the hospital workspace…</p>;
  if (routeState === 'signed-out') return <section className="rounded-xl border border-care-border bg-white p-5"><h1 className="text-xl font-bold text-care-navy">Sign in required</h1><p className="mt-2 text-sm text-care-muted">Sign in with an authorized hospital account to open this workspace.</p><a href="/login" className="mt-4 inline-block text-sm font-semibold text-care-blue hover:underline">Go to staff sign in</a></section>;
  if (routeState === 'forbidden' || !user) return <section className="rounded-xl border border-care-border bg-white p-5" role="alert"><h1 className="text-xl font-bold text-care-navy">Hospital access required</h1><p className="mt-2 text-sm text-care-muted">Your signed-in role does not have permission to use the hospital workspace.</p></section>;

  return <LiveHospitalDashboard role={user.role} user={user} view={view} />;
}
