'use client';

import { useEffect, useState } from 'react';
import { Role } from '@ecp/shared-types';
import { ensureFreshSession } from '../../../lib/api';
import { readSession } from '../../../lib/session';
import { LiveDispatchWorkspace } from '../../../components/cases/LiveDispatchWorkspace';

export default function DispatchPage() {
  const [state, setState] = useState<'checking' | 'signed-out' | 'forbidden' | 'ready'>('checking');
  const [role, setRole] = useState<Role | null>(null);

  useEffect(() => {
    let active = true;
    const session = readSession();
    if (!session) { setState('signed-out'); return () => { active = false; }; }
    const accept = () => {
      if (!active) return;
      const allowed = [Role.CALL_HANDLER, Role.CLINICAL_SUPERVISOR].includes(session.user.role);
      setRole(session.user.role);
      setState(allowed ? 'ready' : 'forbidden');
    };
    void ensureFreshSession().then((fresh) => { if (!active) return; if (fresh) accept(); else setState('signed-out'); });
    return () => { active = false; };
  }, []);

  if (state === 'checking') return <p className="text-sm text-care-muted" aria-live="polite">Opening dispatch…</p>;
  if (state === 'signed-out') return <p className="rounded-xl border border-care-border bg-white p-5 text-sm text-care-muted">Sign in with a staff account to open dispatch.</p>;
  if (state === 'forbidden' || !role) return <p role="alert" className="rounded-xl border border-care-border bg-white p-5 text-sm text-care-muted">Your role cannot access dispatch assignment.</p>;
  return <LiveDispatchWorkspace role={role} />;
}
