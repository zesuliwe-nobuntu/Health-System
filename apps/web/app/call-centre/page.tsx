'use client';

import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Priority, Role } from '@ecp/shared-types';
import { api, ensureFreshSession, getSocket } from '../../lib/api';
import { useAppStore } from '../../store/useAppStore';
import { readSession } from '../../lib/session';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';

type QueueCase = { id: string; caseNumber: string; status: string; priority: Priority | null; owner: { fullName: string } | null; updatedAt: string; createdAt: string; assignedAmbulance?: { callSign: string } | null };
type CaseDetail = QueueCase & { assignedAmbulanceId: string | null; callbackNumber: string; latitude: number; longitude: number; address?: string | null; symptoms: string[]; events: { id: string; eventTime: string; type: string }[] };
type Ambulance = { id: string; callSign: string; capability: string };

export default function CallCentre() {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<'checking' | 'live' | 'signed-out' | 'forbidden'>('checking');
  const [connection, setConnection] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  const [actionMessage, setActionMessage] = useState('');
  const selected = useAppStore((state) => state.selectedCaseId);
  const selectCase = useAppStore((state) => state.selectCase);

  useEffect(() => {
    let active = true;
    const session = readSession();
    if (!session) { setMode('signed-out'); return () => { active = false; }; }
    const allowed = [Role.CALL_HANDLER, Role.CLINICAL_SUPERVISOR, Role.DUTY_COORDINATOR].includes(session.user.role);
    if (!allowed) { setMode('forbidden'); return () => { active = false; }; }
    void ensureFreshSession().then((fresh) => { if (!active) return; setMode(fresh ? 'live' : 'signed-out'); });
    return () => { active = false; };
  }, []);

  const isLive = mode === 'live';
  const queue = useQuery({ queryKey: ['emergency', 'queue'], queryFn: () => api<QueueCase[]>('/emergency/queue'), refetchInterval: 30_000, retry: 2, enabled: isLive });
  const activeCaseId = selected ?? queue.data?.[0]?.id ?? '';
  const detail = useQuery({ queryKey: ['emergency', 'case', activeCaseId], queryFn: () => api<CaseDetail>(`/emergency/cases/${activeCaseId}`), enabled: isLive && Boolean(activeCaseId), retry: 2 });
  const ambulances = useQuery({ queryKey: ['dispatch', 'ambulances'], queryFn: () => api<Ambulance[]>('/dispatch/ambulances/available'), enabled: isLive && Boolean(activeCaseId), retry: 2 });

  useEffect(() => {
    if (!isLive) return;
    const socket = getSocket({});
    const refresh = () => { void queryClient.invalidateQueries({ queryKey: ['emergency', 'queue'] }); void queryClient.invalidateQueries({ queryKey: ['emergency', 'case'] }); };
    const onConnect = () => { setConnection('connected'); refresh(); };
    const onDisconnect = () => setConnection('disconnected');
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onDisconnect);
    socket.on('case.updated', refresh);
    socket.on('dispatch.reassign-needed', refresh);
    setConnection(socket.connected ? 'connected' : 'connecting');
    return () => { socket.off('connect', onConnect); socket.off('disconnect', onDisconnect); socket.off('connect_error', onDisconnect); socket.off('case.updated', refresh); socket.off('dispatch.reassign-needed', refresh); };
  }, [isLive, queryClient]);

  async function action(path: string, body?: unknown) {
    if (!detail.data) return;
    setActionMessage('');
    try {
      await api(path, { method: 'POST', ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
      setActionMessage('Action saved.');
      await Promise.all([queryClient.invalidateQueries({ queryKey: ['emergency', 'queue'] }), queryClient.invalidateQueries({ queryKey: ['emergency', 'case'] })]);
    } catch (error) {
      setActionMessage(error instanceof Error ? error.message : 'The action could not be saved.');
    }
  }

  if (mode === 'checking') return <p className="text-sm text-care-muted" aria-live="polite">Opening the call-centre workspace…</p>;
  if (mode === 'signed-out') return <p className="rounded-xl border border-care-border bg-white p-5 text-sm text-care-muted">Sign in to open the call-centre workspace.</p>;
  if (mode === 'forbidden') return <p role="alert" className="rounded-xl border border-care-border bg-white p-5 text-sm text-care-muted">Your role does not have permission to open the call-centre workspace.</p>;
  const queueCases = queue.data ?? [];
  return <main className="space-y-4">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wider text-care-blue">Call centre · live data</p><h1 className="mt-1 text-2xl font-bold text-care-navy">Operator workspace</h1><p className="mt-1 text-sm text-care-muted">Staff review every request and record decisions.</p></div><StatusBadge tone={connection === 'connected' ? 'success' : connection === 'connecting' ? 'warning' : 'danger'}>{connection === 'connected' ? 'Live connection' : connection === 'connecting' ? 'Connecting' : 'Connection lost'}</StatusBadge></header>
    {actionMessage && <p role="status" className="rounded-md bg-care-canvas p-3 text-sm text-care-navy">{actionMessage}</p>}
    {queue.isPending && <p aria-live="polite" className="rounded-xl border border-care-border bg-white p-4 text-sm text-care-muted">Loading case queue…</p>}
    {queue.isError && <section role="alert" className="rounded-xl border border-red-200 bg-white p-4"><p className="font-semibold text-care-navy">Could not load the case queue.</p><p className="mt-1 text-sm text-care-muted">{queue.error instanceof Error ? queue.error.message : 'The emergency service is unavailable.'}</p><Button className="mt-3" variant="secondary" type="button" onClick={() => void queue.refetch()}>Retry</Button></section>}
    {!queue.isPending && !queue.isError && queueCases.length === 0 && <p className="rounded-xl border border-care-border bg-white p-5 text-sm text-care-muted">There are no open cases.</p>}
    {!queue.isPending && !queue.isError && queueCases.length > 0 && <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <section className="rounded-xl border border-care-border bg-white p-4" aria-labelledby="live-queue-heading"><h2 id="live-queue-heading" className="mb-3 font-bold text-care-navy">Live case queue</h2>{queueCases.map((item) => <button key={item.id} type="button" onClick={() => selectCase(item.id)} className={`mb-2 block w-full rounded-lg border p-3 text-left ${activeCaseId === item.id ? 'border-care-blue bg-care-softBlue/50' : !item.owner ? 'border-amber-300 bg-amber-50/60' : 'border-care-border hover:bg-care-canvas'}`}><div className="flex justify-between gap-2"><span className="font-mono font-semibold text-care-navy">{item.caseNumber}</span><StatusBadge tone={item.priority === Priority.P1 ? 'danger' : item.priority === Priority.P2 ? 'warning' : 'info'}>{item.priority ?? 'Untriaged'}</StatusBadge></div><p className="mt-1 text-xs text-care-muted">{item.status.replaceAll('_', ' ')} · {item.owner?.fullName ?? 'Unassigned'}</p><p className="mt-1 text-[11px] text-care-muted">Updated {new Date(item.updatedAt).toLocaleString('en-ZA')}</p></button>)}</section>
      <section className="space-y-3 rounded-xl border border-care-border bg-white p-4 lg:col-span-2" aria-labelledby="case-detail-heading">
        {detail.isPending && <p aria-live="polite" className="text-sm text-care-muted">Loading case details…</p>}
        {detail.isError && <div role="alert"><p className="text-sm text-red-800">{detail.error instanceof Error ? detail.error.message : 'Could not load case details.'}</p><Button className="mt-2" variant="secondary" type="button" onClick={() => void detail.refetch()}>Retry</Button></div>}
        {!detail.isPending && !detail.isError && detail.data && <><div><h2 id="case-detail-heading" className="font-bold text-care-navy">{detail.data.caseNumber} · {detail.data.status.replaceAll('_', ' ')}</h2><p className="mt-1 text-xs text-care-muted">Caller callback: {detail.data.callbackNumber} · Updated {new Date(detail.data.updatedAt).toLocaleString('en-ZA')}</p></div><p className="text-sm text-care-ink">Pickup location: {detail.data.address || `${detail.data.latitude.toFixed(4)}, ${detail.data.longitude.toFixed(4)}`}</p><p className="text-sm text-care-ink">Caller-provided information: {detail.data.symptoms.join(', ') || 'Not provided'}</p><div className="flex flex-wrap gap-2"><Button type="button" disabled={detail.data.status === 'CALLBACK_CONFIRMED'} onClick={() => void action(`/emergency/cases/${detail.data!.id}/callback`)}>Confirm callback</Button><Button variant="secondary" type="button" onClick={() => void action(`/emergency/cases/${detail.data!.id}/triage`, { priority: Priority.P1 })}>Record Priority 1 triage</Button></div><div><h3 className="font-semibold text-care-navy">Available ambulances</h3>{ambulances.isPending && <p className="mt-1 text-xs text-care-muted">Loading ambulances…</p>}{ambulances.isError && <p role="alert" className="mt-1 text-xs text-red-800">Ambulances could not be loaded.</p>}{ambulances.data?.map((ambulance) => <Button key={ambulance.id} className="mr-2 mt-2" type="button" disabled={Boolean(detail.data!.assignedAmbulanceId)} onClick={() => void action(`/dispatch/cases/${detail.data!.id}/assign`, { ambulanceId: ambulance.id })}>{ambulance.callSign} · Assign</Button>)}</div><div><h3 className="font-semibold text-care-navy">Case timeline</h3><ol className="mt-2 space-y-2 text-sm">{detail.data.events.map((event) => <li key={event.id} className="border-l-2 border-care-aqua pl-3"><span className="font-medium">{event.type.replaceAll('_', ' ')}</span><time className="ml-2 text-xs text-care-muted">{new Date(event.eventTime).toLocaleString('en-ZA')}</time></li>)}</ol></div></>}
      </section>
    </div>}
  </main>;
}
