'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Role } from '@ecp/shared-types';
import { api, getSocket } from '../../lib/api';
import { Button } from '../ui/Button';
import { StatusBadge } from '../ui/StatusBadge';

type DispatchCase = { id: string; caseNumber: string; status: string; priority: string | null; assignedAmbulanceId: string | null; updatedAt: string };
type Ambulance = { id: string; callSign: string; capability: string; status: string };

export function LiveDispatchWorkspace({ role }: { role: Role }) {
  const queryClient = useQueryClient();
  const [selectedCaseId, setSelectedCaseId] = useState('');
  const [connection, setConnection] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  const [message, setMessage] = useState('');
  const casesQuery = useQuery({ queryKey: ['emergency', 'queue'], queryFn: () => api<DispatchCase[]>('/emergency/queue'), refetchInterval: 30_000, retry: 2 });
  const ambulancesQuery = useQuery({ queryKey: ['dispatch', 'ambulances'], queryFn: () => api<Ambulance[]>('/dispatch/ambulances/available'), retry: 2 });
  const assignMutation = useMutation({
    mutationFn: (input: { caseId: string; ambulanceId: string }) => api(`/dispatch/cases/${input.caseId}/assign`, { method: 'POST', body: JSON.stringify({ ambulanceId: input.ambulanceId }) }),
    onSuccess: async () => { setMessage('Ambulance assignment saved.'); await Promise.all([queryClient.invalidateQueries({ queryKey: ['emergency', 'queue'] }), queryClient.invalidateQueries({ queryKey: ['dispatch', 'ambulances'] })]); },
    onError: (error) => setMessage(error instanceof Error ? error.message : 'Assignment could not be saved.'),
  });

  useEffect(() => {
    const socket = getSocket({});
    const refresh = () => { void queryClient.invalidateQueries({ queryKey: ['emergency', 'queue'] }); void queryClient.invalidateQueries({ queryKey: ['dispatch', 'ambulances'] }); };
    const onConnect = () => { setConnection('connected'); refresh(); };
    const onDisconnect = () => setConnection('disconnected');
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onDisconnect);
    socket.on('case.updated', refresh);
    socket.on('ambulance.updated', refresh);
    socket.on('dispatch.reassign-needed', refresh);
    setConnection(socket.connected ? 'connected' : 'connecting');
    return () => { socket.off('connect', onConnect); socket.off('disconnect', onDisconnect); socket.off('connect_error', onDisconnect); socket.off('case.updated', refresh); socket.off('ambulance.updated', refresh); socket.off('dispatch.reassign-needed', refresh); };
  }, [queryClient]);

  const cases = casesQuery.data ?? [];
  const selectedCase = cases.find((item) => item.id === selectedCaseId) ?? cases[0];
  const canAssign = role === Role.CALL_HANDLER || role === Role.CLINICAL_SUPERVISOR;
  const busy = casesQuery.isPending || ambulancesQuery.isPending;

  return <div className="space-y-5">
    <header className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wider text-care-blue">Live dispatch</p><h1 className="mt-1 text-2xl font-bold text-care-navy">Ambulance assignment</h1><p className="mt-1 text-sm text-care-muted">Review open cases and assign an available ambulance.</p></div><StatusBadge tone={connection === 'connected' ? 'success' : connection === 'connecting' ? 'warning' : 'danger'}>{connection === 'connected' ? 'Live connection' : connection === 'connecting' ? 'Connecting' : 'Connection lost'}</StatusBadge></header>
    {message && <p role="status" className="rounded-md bg-care-canvas p-3 text-sm text-care-navy">{message}</p>}
    {(casesQuery.isError || ambulancesQuery.isError) && <section role="alert" className="rounded-xl border border-red-200 bg-white p-4"><p className="font-semibold text-care-navy">Dispatch data could not be loaded.</p><p className="mt-1 text-sm text-care-muted">{casesQuery.error instanceof Error ? casesQuery.error.message : ambulancesQuery.error instanceof Error ? ambulancesQuery.error.message : 'The service is unavailable.'}</p><Button className="mt-3" variant="secondary" type="button" onClick={() => { void casesQuery.refetch(); void ambulancesQuery.refetch(); }}>Retry</Button></section>}
    {busy && <p aria-live="polite" className="rounded-xl border border-care-border bg-white p-4 text-sm text-care-muted">Loading cases and available ambulances…</p>}
    {!busy && !casesQuery.isError && !ambulancesQuery.isError && cases.length === 0 && <p className="rounded-xl border border-care-border bg-white p-5 text-sm text-care-muted">There are no open cases ready for dispatch.</p>}
    {!busy && !casesQuery.isError && !ambulancesQuery.isError && cases.length > 0 && <div className="grid gap-5 xl:grid-cols-[minmax(260px,0.8fr)_minmax(0,1.6fr)]">
      <section className="rounded-xl border border-care-border bg-white p-4" aria-labelledby="dispatch-cases"><h2 id="dispatch-cases" className="font-bold text-care-navy">Open cases</h2><ul className="mt-3 space-y-2">{cases.map((item) => <li key={item.id}><button type="button" onClick={() => setSelectedCaseId(item.id)} className={`w-full rounded-lg border p-3 text-left ${item.id === selectedCase?.id ? 'border-care-blue bg-care-softBlue/50' : 'border-care-border hover:bg-care-canvas'}`}><span className="font-mono text-sm font-bold text-care-navy">{item.caseNumber}</span><span className="mt-1 block text-xs text-care-muted">{item.priority ?? 'Priority not recorded'} · {item.status.replaceAll('_', ' ')}</span></button></li>)}</ul></section>
      <section className="rounded-xl border border-care-border bg-white p-4 sm:p-5" aria-labelledby="available-ambulances"><h2 id="available-ambulances" className="font-bold text-care-navy">Available ambulances</h2><p className="mt-1 text-sm text-care-muted">Selected case: <span className="font-mono font-semibold text-care-ink">{selectedCase?.caseNumber}</span></p>
        {!canAssign && <p className="mt-4 rounded-md bg-care-canvas p-3 text-sm text-care-muted">Your role can view dispatch status but cannot assign an ambulance.</p>}
        {ambulancesQuery.data?.length === 0 && <p className="mt-4 text-sm text-care-muted">No ambulances are currently available.</p>}
        <ul className="mt-3 divide-y divide-care-border">{ambulancesQuery.data?.map((ambulance) => <li key={ambulance.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="font-semibold text-care-navy">{ambulance.callSign}</p><p className="text-xs text-care-muted">{ambulance.capability} · {ambulance.status.replaceAll('_', ' ')}</p></div>{canAssign && <Button type="button" disabled={!selectedCase || Boolean(selectedCase.assignedAmbulanceId) || assignMutation.isPending} onClick={() => selectedCase && assignMutation.mutate({ caseId: selectedCase.id, ambulanceId: ambulance.id })}>{selectedCase?.assignedAmbulanceId ? 'Already assigned' : 'Assign to case'}</Button>}</li>)}</ul>
      </section>
    </div>}
  </div>;
}