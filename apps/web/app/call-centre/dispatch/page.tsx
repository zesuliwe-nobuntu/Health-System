'use client';

import { useEffect, useState } from 'react';
import { MockDispatchWorkspace } from '../../../components/cases/MockDispatchWorkspace';
import { readSession } from '../../../lib/session';

export default function DispatchPage() {
  const [isDemo, setIsDemo] = useState(false);
  const [sessionChecked, setSessionChecked] = useState(false);

  useEffect(() => {
    setIsDemo(Boolean(readSession()?.user.id.startsWith('mock-')));
    setSessionChecked(true);
  }, []);

  if (!sessionChecked) return <p className="text-sm text-care-muted" aria-live="polite">Opening dispatch…</p>;
  if (!isDemo) return <p className="rounded-xl border border-care-border bg-white p-5 text-sm text-care-muted">Live dispatch management will be available when the connected dispatch APIs are enabled.</p>;
  return <MockDispatchWorkspace />;
}
