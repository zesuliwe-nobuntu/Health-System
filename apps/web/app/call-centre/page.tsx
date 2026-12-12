'use client';
import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, getSocket } from '../../lib/api';
import { useAppStore } from '../../store/useAppStore';
import { readSession } from '../../lib/session';
import { MockCallCentreDashboard } from '../../components/cases/MockCallCentreDashboard';
export default function CallCentre() {
  const qc = useQueryClient();
  const user = typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('ecp_user') ?? '{}') : {};
  const [demoMode, setDemoMode] = useState<boolean | null>(null);
  useEffect(() => {
    // Mock accounts use the local practice dashboard; real staff continue to use the API workspace below.
    setDemoMode(Boolean(readSession()?.user.id.startsWith('mock-')));
  }, []);
  // Zustand keeps the selected case available to other dashboard components.
  const selected = useAppStore((state) => state.selectedCaseId);
  const selectCase = useAppStore((state) => state.selectCase);
  const queue = useQuery({ queryKey: ['queue'], queryFn: () => api<any[]>('/emergency/queue'), refetchInterval: 5000, enabled: demoMode === false });
  const detail = useQuery({ queryKey: ['case', selected], queryFn: () => api<any>('/emergency/cases/' + selected), enabled: demoMode === false && !!selected });
  const ambulances = useQuery({ queryKey: ['ambulances'], queryFn: () => api<any[]>('/dispatch/ambulances/available'), enabled: demoMode === false && !!selected });
  useEffect(() => {
    if (demoMode !== false) return;
    const s = getSocket({ role: user.role, caseId: selected ?? '' });
    s.on('case.updated', () => { qc.invalidateQueries({ queryKey: ['queue'] }); qc.invalidateQueries({ queryKey: ['case'] }); });
    s.on('dispatch.reassign-needed', () => qc.invalidateQueries({ queryKey: ['queue'] }));
    return () => { s.off('case.updated'); s.off('dispatch.reassign-needed'); };
  }, [selected, qc, user.role, demoMode]);
  async function action(path: string, body?: any) {
    await api(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined, headers: { 'Idempotency-Key': crypto.randomUUID() } });
    qc.invalidateQueries({ queryKey: ['queue'] }); qc.invalidateQueries({ queryKey: ['case'] });
  }
  if (demoMode === null) return <p className="text-sm text-care-muted" aria-live="polite">Opening the call-centre workspace…</p>;
  if (demoMode) return <MockCallCentreDashboard />;

  return <main className="grid grid-cols-1 gap-4 lg:grid-cols-3">
    <section className="card col-span-1">
      <h2 className="font-bold mb-3">Live queue</h2>
      {queue.data?.map((c) => <button key={c.id} onClick={() => selectCase(c.id)} className={'block w-full text-left p-2 rounded mb-2 ' + (selected === c.id ? 'bg-blue-700' : 'bg-slate-800') + (!c.owner ? ' ring-2 ring-red-500' : '')}>
        <div className="flex justify-between"><span className="font-mono">{c.caseNumber}</span><span>{c.priority ?? '-'}</span></div>
        <div className="text-xs text-slate-400">{c.status} - owner: {c.owner?.fullName ?? 'UNOWNED'}</div>
      </button>)}
    </section>
    <section className="card col-span-1 space-y-3 lg:col-span-2">
      {!detail.data ? <p className="text-slate-400">Select a case</p> : <>
        <h2 className="font-bold">{detail.data.caseNumber} - {detail.data.status}</h2>
        <p className="text-sm">Callback: {detail.data.callbackNumber} - Location: {detail.data.latitude?.toFixed(4)}, {detail.data.longitude?.toFixed(4)}</p>
        <div className="flex gap-2 flex-wrap">
          <button className="bg-slate-700 px-3 py-1 rounded" onClick={() => action('/emergency/cases/' + detail.data.id + '/callback')}>Confirm callback</button>
          <button className="bg-slate-700 px-3 py-1 rounded" onClick={() => action('/emergency/cases/' + detail.data.id + '/triage', { priority: 'P1' })}>Triage P1</button>
        </div>
        <div><h3 className="font-semibold mt-3">Assign ambulance</h3>
          {ambulances.data?.map((a) => <button key={a.id} className="bg-emerald-700 px-3 py-1 rounded mr-2 mt-1" onClick={() => action('/dispatch/cases/' + detail.data.id + '/assign', { ambulanceId: a.id })}>{a.callSign} ({a.capability})</button>)}
        </div>
        <div><h3 className="font-semibold mt-3">Timeline</h3>
          <ul className="text-sm space-y-1">{detail.data.events?.map((e: any) => <li key={e.id}>{new Date(e.eventTime).toLocaleTimeString()} - {e.type} {e.payload ? JSON.stringify(e.payload) : ''}</li>)}</ul>
        </div>
      </>}
    </section>
  </main>;
}
