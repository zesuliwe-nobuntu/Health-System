'use client';

import { useEffect, useState } from 'react';
import { Role } from '@ecp/shared-types';
import { readSession } from '../../lib/session';
import { MockHospitalDashboard, type HospitalDashboardView } from './MockHospitalDashboard';

const hospitalRoles = [Role.HOSPITAL_RECEPTION, Role.CLINICIAN, Role.DUTY_COORDINATOR];

export function HospitalDashboardRoute({ view }: { view: HospitalDashboardView }) {
  const [role, setRole] = useState<Role | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);

  useEffect(() => {
    const user = readSession()?.user;
    if (user?.id.startsWith('mock-') && hospitalRoles.includes(user.role)) setRole(user.role);
    setSessionChecked(true);
  }, []);

  if (!sessionChecked) return <p className="text-sm text-care-muted" aria-live="polite">Opening the hospital workspace…</p>;
  if (role) return <MockHospitalDashboard role={role} view={view} />;

  return <section className="rounded-xl border border-care-border bg-white p-5" aria-live="polite">
    <p className="text-xs font-semibold uppercase tracking-wider text-care-blue">Hospital coordination</p>
    <h1 className="mt-1 text-xl font-bold text-care-navy">{view === 'board' ? 'Incoming patient board' : view === 'prealerts' ? 'Pre-alerts' : view === 'arrivals' ? 'Arrival records' : 'Handover records'}</h1>
    <p className="mt-2 text-sm leading-6 text-care-muted">The live hospital feed is not connected yet. Sign in with a hospital demo account to explore this screen with synthetic data.</p>
  </section>;
}
