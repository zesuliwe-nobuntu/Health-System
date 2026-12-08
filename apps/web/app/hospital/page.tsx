'use client';
import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, getSocket } from '../../lib/api';
export default function HospitalBoard() {
  const qc = useQueryClient();
  const user = typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('ecp_user') ?? '{}') : {};
  const queue = useQuery({ queryKey: ['hosp-queue'], queryFn: () => api<any[]>('/emergency/queue'), refetchInterval: 5000 });
  useEffect(() => {
    const s = getSocket({ role: user.role, hospitalId: user.hospitalId ?? '' });
    s.on('prealert.created', () => qc.invalidateQueries({ queryKey: ['hosp-queue'] }));
    return () => { s.off('prealert.created'); };
  }, [qc, user.role, user.hospitalId]);
  async function action(path: string, body?: any) {
    await api(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined, headers: { 'Idempotency-Key': crypto.randomUUID() } });
    qc.invalidateQueries({ queryKey: ['hosp-queue'] });
  }
  return <main className="p-6 space-y-4">
    <h1 className="text-2xl font-bold">Incoming patients</h1>
    {queue.data?.map((c) => <div key={c.id} className="card">
      <div className="flex justify-between"><span className="font-mono">{c.caseNumber}</span><span>{c.priority ?? '-'} - {c.status}</span></div>
      <p className="text-sm text-slate-400">Ambulance: {c.assignedAmbulance?.callSign ?? 'none'} - Callback: {c.callbackNumber}</p>
      <div className="flex gap-2 mt-2">
        <button className="bg-emerald-700 px-3 py-1 rounded" onClick={() => action('/hospital/cases/' + c.id + '/arrival')}>Record arrival</button>
        <button className="bg-blue-700 px-3 py-1 rounded" onClick={() => action('/hospital/cases/' + c.id + '/handover', { receivingClinician: 'Dr Mokoena', nextResponsibleTeam: 'Ward team' })}>Record handover</button>
      </div>
    </div>)}
  </main>;
}
