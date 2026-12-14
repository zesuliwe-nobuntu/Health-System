'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { Role } from '@ecp/shared-types';
import { api, getSocket } from '../../lib/api';
import type { StaffUser } from '../../lib/session';
import { Button } from '../ui/Button';
import { StatusBadge, type StatusTone } from '../ui/StatusBadge';
import type { HospitalDashboardView } from './hospital-dashboard.types';

type HospitalAlert = {
  id: string;
  caseId: string;
  requiredService: string;
  priority: 'P1' | 'P2' | 'P3';
  etaMinutes: number | null;
  status: 'PENDING' | 'ACKNOWLEDGED' | 'ESCALATED' | 'DELIVERED' | 'FAILED';
  sentAt: string;
  acknowledgedAt: string | null;
  receivingClinician: string | null;
  case: {
    id: string;
    caseNumber: string;
    status: string;
    updatedAt: string;
    assignedAmbulance: null | { id: string; callSign: string; status: string; statusUpdatedAt: string; lastLocationAt: string | null };
    events: { type: string; authorId: string | null; eventTime: string }[];
  };
  bed: null | { id: string; label: string; readiness: string; responsiblePerson: string | null; lastConfirmedAt: string | null };
};

type ConnectionState = 'connecting' | 'connected' | 'disconnected';
const priorityTone: Record<HospitalAlert['priority'], StatusTone> = { P1: 'danger', P2: 'warning', P3: 'info' };
const priorityLabel: Record<HospitalAlert['priority'], string> = { P1: 'Priority 1', P2: 'Priority 2', P3: 'Priority 3' };
const staleAfterMs = 60 * 60_000;

function timestamp(value: string | null | undefined) {
  if (!value) return 'Not recorded';
  return new Intl.DateTimeFormat('en-ZA', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

function isStale(value: string | null | undefined) {
  return !value || Date.now() - new Date(value).getTime() > staleAfterMs;
}

function playAlertTone() {
  const AudioContextClass = window.AudioContext;
  if (!AudioContextClass) return;
  const context = new AudioContextClass();
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.frequency.value = 880;
  gain.gain.setValueAtTime(0.12, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.45);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + 0.45);
  oscillator.onended = () => void context.close();
}

export function LiveHospitalDashboard({ role, user, view }: { role: Role; user: StaffUser; view: HospitalDashboardView }) {
  const queryClient = useQueryClient();
  const [connection, setConnection] = useState<ConnectionState>('connecting');
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [escalationNotice, setEscalationNotice] = useState(false);
  const [actionMessage, setActionMessage] = useState('');
  const canAcknowledge = [Role.HOSPITAL_RECEPTION, Role.CLINICIAN, Role.DUTY_COORDINATOR].includes(role);
  const canRecordArrival = [Role.HOSPITAL_RECEPTION, Role.CLINICIAN].includes(role);
  const canRecordHandover = [Role.CLINICIAN, Role.DUTY_COORDINATOR].includes(role);

  const alertsQuery = useQuery({
    queryKey: ['hospital', 'prealerts'],
    queryFn: () => api<HospitalAlert[]>('/hospital/prealerts'),
    refetchInterval: 30_000,
    staleTime: 10_000,
    retry: 2,
  });

  const actionMutation = useMutation({
    mutationFn: async ({ path, body }: { path: string; body?: unknown }) => api(path, { method: 'POST', ...(body === undefined ? {} : { body: JSON.stringify(body) }) }),
    onSuccess: async () => {
      setActionMessage('Action saved. The hospital board is up to date.');
      await queryClient.invalidateQueries({ queryKey: ['hospital', 'prealerts'] });
    },
    onError: (error) => setActionMessage(error instanceof Error ? error.message : 'The action could not be saved. Please retry.'),
  });

  useEffect(() => {
    const socket = getSocket({});
    const onConnect = () => {
      setConnection('connected');
      void queryClient.invalidateQueries({ queryKey: ['hospital', 'prealerts'] });
    };
    const onDisconnect = () => setConnection('disconnected');
    const onConnectError = () => setConnection('disconnected');
    const onUpdate = () => void queryClient.invalidateQueries({ queryKey: ['hospital', 'prealerts'] });
    const onEscalation = () => {
      setEscalationNotice(true);
      if (soundEnabled) playAlertTone();
      onUpdate();
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    socket.on('prealert.created', onUpdate);
    socket.on('prealert.acknowledged', onUpdate);
    socket.on('case.updated', onUpdate);
    socket.on('ambulance.updated', onUpdate);
    socket.on('ambulance.location', onUpdate);
    socket.on('prealert.escalated', onEscalation);
    setConnection(socket.connected ? 'connected' : 'connecting');

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.off('prealert.created', onUpdate);
      socket.off('prealert.acknowledged', onUpdate);
      socket.off('case.updated', onUpdate);
      socket.off('ambulance.updated', onUpdate);
      socket.off('ambulance.location', onUpdate);
      socket.off('prealert.escalated', onEscalation);
    };
  }, [queryClient, soundEnabled]);

  const alerts = alertsQuery.data ?? [];
  const pendingCount = alerts.filter((alert) => alert.status !== 'ACKNOWLEDGED').length;
  const arrivals = alerts.filter((alert) => alert.case.status === 'AT_HOSPITAL' || alert.case.status === 'HANDOVER_ACCEPTED');
  const title = { board: 'Incoming patient board', prealerts: 'Pre-alerts', arrivals: 'Arrival records', handover: 'Handover records' }[view];

  function acknowledge(alert: HospitalAlert) {
    setActionMessage('');
    actionMutation.mutate({ path: `/hospital/prealerts/${alert.id}/acknowledge`, body: { receivingClinician: user.fullName || user.email } });
  }

  function recordArrival(alert: HospitalAlert) {
    setActionMessage('');
    actionMutation.mutate({ path: `/hospital/cases/${alert.caseId}/arrival` });
  }

  function recordHandover(event: FormEvent<HTMLFormElement>, alert: HospitalAlert) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setActionMessage('');
    actionMutation.mutate({
      path: `/hospital/cases/${alert.caseId}/handover`,
      body: {
        receivingClinician: String(data.get('receivingClinician') ?? '').trim(),
        nextResponsibleTeam: String(data.get('nextResponsibleTeam') ?? '').trim(),
        unresolvedIssues: String(data.get('unresolvedIssues') ?? '').trim() || undefined,
      },
    });
  }

  return <div className="space-y-6">
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-care-blue">Hospital coordination · live data</p>
        <h1 className="mt-1 text-2xl font-bold text-care-navy sm:text-3xl">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-care-muted">Coordinate arrivals and receiving teams using hospital-scoped operational information.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge tone={connection === 'connected' ? 'success' : connection === 'connecting' ? 'warning' : 'danger'}>
          {connection === 'connected' ? 'Live connection' : connection === 'connecting' ? 'Connecting' : 'Connection lost'}
        </StatusBadge>
        <Button type="button" variant="secondary" onClick={() => setSoundEnabled((enabled) => !enabled)} aria-pressed={soundEnabled}>
          {soundEnabled ? 'Sound alerts on' : 'Enable sound alerts'}
        </Button>
      </div>
    </header>

    <nav aria-label="Hospital workspace sections" className="flex flex-wrap gap-2">
      {([['/hospital', 'Incoming board'], ['/hospital/prealerts', 'Pre-alerts'], ['/hospital/arrivals', 'Arrivals'], ['/hospital/handover', 'Handover']] as const).map(([href, label]) => (
        <Link key={href} href={href} className={`rounded-md border px-3 py-2 text-sm font-semibold ${((href === '/hospital' && view === 'board') || href.endsWith(view === 'board' ? '/__none' : `/${view}`)) ? 'border-care-navy bg-care-navy text-white' : 'border-care-border bg-white text-care-navy hover:bg-care-canvas'}`}>{label}</Link>
      ))}
    </nav>

    <div aria-live="polite" className="flex flex-wrap justify-between gap-2 text-xs text-care-muted">
      <span>Last successful update: {alertsQuery.dataUpdatedAt ? timestamp(new Date(alertsQuery.dataUpdatedAt).toISOString()) : 'Waiting for data'}</span>
      <span>{connection === 'disconnected' ? 'Live updates paused. Reconnecting; the board will refresh when service returns.' : 'Updates refresh automatically and after reconnect.'}</span>
    </div>

    {escalationNotice && <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-red-300 bg-red-50 p-4 text-sm font-semibold text-red-900">
      <span>Escalated hospital pre-alert needs attention.</span>
      <button type="button" className="text-xs underline" onClick={() => setEscalationNotice(false)}>Dismiss</button>
    </div>}
    {actionMessage && <p role="status" className="rounded-md bg-care-canvas px-3 py-2 text-sm text-care-navy">{actionMessage}</p>}

    {alertsQuery.isPending && <section className="rounded-xl border border-care-border bg-white p-6 text-sm text-care-muted" aria-live="polite">Loading hospital pre-alerts…</section>}
    {alertsQuery.isError && <section className="rounded-xl border border-red-200 bg-white p-6" role="alert">
      <h2 className="font-semibold text-care-navy">Hospital data is unavailable</h2>
      <p className="mt-1 text-sm text-care-muted">{alertsQuery.error instanceof Error ? alertsQuery.error.message : 'Could not load hospital pre-alerts.'}</p>
      <Button className="mt-4" type="button" variant="secondary" onClick={() => void alertsQuery.refetch()}>Retry</Button>
    </section>}

    {!alertsQuery.isPending && !alertsQuery.isError && view === 'board' && <>
      <section className="grid gap-3 sm:grid-cols-3" aria-label="Incoming board summary">
        <SummaryCard label="Incoming cases" value={alerts.length} />
        <SummaryCard label="Awaiting acknowledgement" value={pendingCount} warning={pendingCount > 0} />
        <SummaryCard label="Arrived at hospital" value={arrivals.length} />
      </section>
      <section className="rounded-xl border border-care-border bg-white p-4 sm:p-5" aria-labelledby="incoming-heading">
        <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 id="incoming-heading" className="font-bold text-care-navy">Incoming ambulances</h2><p className="mt-1 text-xs text-care-muted">ETAs are estimates and may change as new updates arrive.</p></div><Link href="/hospital/prealerts" className="text-sm font-semibold text-care-blue hover:underline">Open all pre-alerts</Link></div>
        {alerts.length === 0 ? <p className="mt-4 rounded-md bg-care-canvas p-4 text-sm text-care-muted">No incoming pre-alerts for this hospital.</p> : <ul className="mt-4 divide-y divide-care-border">{alerts.map((alert) => <AlertRow key={alert.id} alert={alert} />)}</ul>}
      </section>
    </>}

    {!alertsQuery.isPending && !alertsQuery.isError && view === 'prealerts' && <section className="space-y-3" aria-labelledby="prealerts-heading">
      <div><p className="text-xs font-semibold uppercase tracking-wider text-care-blue">Incoming board</p><h2 id="prealerts-heading" className="mt-1 text-lg font-bold text-care-navy">Pre-alert acknowledgement</h2><p className="mt-1 text-sm text-care-muted">Reception sees operational information only. Clinical summaries and diagnoses are not returned by this endpoint.</p></div>
      {alerts.length === 0 && <p className="rounded-lg border border-care-border bg-white p-5 text-sm text-care-muted">No pre-alerts have been received.</p>}
      {alerts.map((alert) => <article key={alert.id} className={`rounded-xl border p-4 sm:p-5 ${alert.status !== 'ACKNOWLEDGED' ? 'border-amber-300 bg-amber-50/60' : 'border-care-border bg-white'}`}>
        <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><h3 className="font-mono font-bold text-care-navy">{alert.case.caseNumber}</h3><StatusBadge tone={priorityTone[alert.priority]}>{priorityLabel[alert.priority]}</StatusBadge><AlertStatus alert={alert} /></div><p className="mt-1 text-xs text-care-muted">Pre-alert received {timestamp(alert.sentAt)}</p></div>
          {alert.status !== 'ACKNOWLEDGED' && canAcknowledge && <Button type="button" disabled={actionMutation.isPending} onClick={() => acknowledge(alert)}>Acknowledge pre-alert</Button>}
          {alert.status === 'ACKNOWLEDGED' && <span className="text-xs text-care-muted">Acknowledgement updated {timestamp(alert.acknowledgedAt)}</span>}
        </div>
        <dl className="mt-4 grid gap-x-5 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          <OperationalField label="Incoming ambulance" value={alert.case.assignedAmbulance?.callSign ?? 'Not assigned'} updatedAt={alert.case.assignedAmbulance?.statusUpdatedAt ?? alert.sentAt} />
          <OperationalField label="Estimated arrival" value={alert.etaMinutes == null ? 'Estimate unavailable' : `${alert.etaMinutes} minutes · estimate`} updatedAt={alert.sentAt} />
          <OperationalField label="Required service" value={alert.requiredService} updatedAt={alert.sentAt} />
          <OperationalField label="Receiving clinician" value={alert.receivingClinician ?? 'Not assigned yet'} updatedAt={alert.acknowledgedAt ?? alert.sentAt} />
          <OperationalField label="Care area" value={alert.bed?.label ?? 'Not allocated'} updatedAt={alert.bed?.lastConfirmedAt ?? alert.sentAt} />
          <OperationalField label="Care-area readiness" value={alert.bed?.readiness ?? 'UNCONFIRMED'} updatedAt={alert.bed?.lastConfirmedAt ?? null} />
          <OperationalField label="Arrival recorded" value={arrivalEvent(alert) ? `Yes · ${timestamp(arrivalEvent(alert)?.eventTime)}` : 'Not yet recorded'} updatedAt={arrivalEvent(alert)?.eventTime ?? alert.case.updatedAt} />
          <OperationalField label="Handover recorded" value={handoverEvent(alert) ? `Yes · ${timestamp(handoverEvent(alert)?.eventTime)}` : 'Not yet recorded'} updatedAt={handoverEvent(alert)?.eventTime ?? alert.case.updatedAt} />
        </dl>
      </article>)}
    </section>}

    {!alertsQuery.isPending && !alertsQuery.isError && view === 'arrivals' && <section className="rounded-xl border border-care-border bg-white p-4 sm:p-5" aria-labelledby="arrival-heading">
      <h2 id="arrival-heading" className="text-lg font-bold text-care-navy">Arrival records</h2><p className="mt-1 text-sm text-care-muted">Record vehicle arrival separately from clinical handover.</p>
      {alerts.length === 0 ? <p className="mt-4 text-sm text-care-muted">There are no arrivals to display.</p> : <ul className="mt-4 divide-y divide-care-border">{alerts.map((alert) => { const arrived = Boolean(arrivalEvent(alert)); return <li key={alert.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="font-mono text-sm font-semibold text-care-navy">{alert.case.caseNumber} · {alert.case.assignedAmbulance?.callSign ?? 'Ambulance unassigned'}</p><p className="mt-1 text-xs text-care-muted">{arrived ? `Arrival recorded ${timestamp(arrivalEvent(alert)?.eventTime)}` : 'Awaiting arrival record'}</p></div>{arrived ? <StatusBadge tone="success">Arrival recorded</StatusBadge> : canRecordArrival && (alert.case.status === 'TRANSPORTING' || alert.case.status === 'AT_HOSPITAL') ? <Button type="button" variant="secondary" disabled={actionMutation.isPending} onClick={() => recordArrival(alert)}>Record arrival</Button> : <span className="text-xs text-care-muted">Arrival can be recorded when transport begins.</span>}</li>; })}</ul>}
    </section>}

    {!alertsQuery.isPending && !alertsQuery.isError && view === 'handover' && <section className="rounded-xl border border-care-border bg-white p-4 sm:p-5" aria-labelledby="handover-heading">
      <h2 id="handover-heading" className="text-lg font-bold text-care-navy">Clinical handover</h2><p className="mt-1 text-sm text-care-muted">Handover is recorded only after a separately recorded arrival. Clinical notes are limited to permitted clinical roles.</p>
      {!canRecordHandover ? <p className="mt-4 rounded-lg bg-care-canvas p-4 text-sm text-care-muted">Your role can view operational handover status but cannot record or view clinical handover notes.</p> : <div className="mt-4 space-y-3">{alerts.filter((alert) => Boolean(arrivalEvent(alert))).map((alert) => {
        const handedOver = handoverEvent(alert);
        return <article key={alert.id} className="rounded-lg border border-care-border p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-mono text-sm font-bold text-care-navy">{alert.case.caseNumber}</h3><p className="mt-1 text-xs text-care-muted">Arrival recorded {timestamp(arrivalEvent(alert)?.eventTime)}</p></div>{handedOver && <StatusBadge tone="success">Handover recorded · {timestamp(handedOver.eventTime)}</StatusBadge>}</div>
          {!handedOver && <form onSubmit={(event) => recordHandover(event, alert)} className="mt-4 grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-care-navy">Receiving clinician<input name="receivingClinician" required defaultValue={user.fullName ?? ''} className="mt-1 h-10 w-full rounded-md border border-care-border px-3 text-sm font-normal text-care-ink" /></label><label className="text-xs font-semibold text-care-navy">Next responsible team<input name="nextResponsibleTeam" required placeholder="e.g. Emergency care team" className="mt-1 h-10 w-full rounded-md border border-care-border px-3 text-sm font-normal text-care-ink" /></label><label className="sm:col-span-2 text-xs font-semibold text-care-navy">Unresolved handover items <span className="font-normal text-care-muted">(optional)</span><textarea name="unresolvedIssues" rows={2} maxLength={500} className="mt-1 w-full rounded-md border border-care-border p-3 text-sm font-normal text-care-ink" /></label><div className="sm:col-span-2"><Button type="submit" disabled={actionMutation.isPending}>Record handover</Button></div></form>}
        </article>;
      })}{alerts.every((alert) => !arrivalEvent(alert)) && <p className="rounded-md bg-care-canvas p-4 text-sm text-care-muted">Handover forms become available after an arrival is recorded.</p>}</div>}
    </section>}

    <p className="rounded-lg bg-care-canvas p-3 text-xs leading-5 text-care-muted">Live operational data is hospital-scoped. ETA values are estimates. Reception screens do not display diagnoses or clinical summaries.</p>
  </div>;
}

function arrivalEvent(alert: HospitalAlert) { return alert.case.events.find((event) => event.type === 'ARRIVAL'); }
function handoverEvent(alert: HospitalAlert) { return alert.case.events.find((event) => event.type === 'HANDOVER_ACCEPTED'); }

function AlertStatus({ alert }: { alert: HospitalAlert }) {
  if (alert.status === 'PENDING' || alert.status === 'DELIVERED' || alert.status === 'FAILED') return <StatusBadge tone="warning">Needs acknowledgement</StatusBadge>;
  if (alert.status === 'ESCALATED') return <StatusBadge tone="danger">Escalated · needs attention</StatusBadge>;
  return <StatusBadge tone="success">Acknowledged</StatusBadge>;
}

function AlertRow({ alert }: { alert: HospitalAlert }) {
  return <li className={`flex flex-wrap items-start justify-between gap-3 py-3 ${alert.status !== 'ACKNOWLEDGED' ? 'rounded-md bg-amber-50 px-3' : ''}`}>
    <div className="min-w-0"><p className="font-mono text-sm font-bold text-care-navy">{alert.case.caseNumber} · {alert.case.assignedAmbulance?.callSign ?? 'Ambulance pending'}</p><p className="mt-1 text-xs text-care-muted">{alert.requiredService} · ETA {alert.etaMinutes == null ? 'estimate unavailable' : `${alert.etaMinutes} min (estimate)`}</p><p className="mt-1 text-[11px] text-care-muted">Alert {timestamp(alert.sentAt)} · ambulance {timestamp(alert.case.assignedAmbulance?.statusUpdatedAt)}</p></div>
    <div className="flex flex-wrap items-center gap-2"><StatusBadge tone={priorityTone[alert.priority]}>{priorityLabel[alert.priority]}</StatusBadge><AlertStatus alert={alert} /></div>
  </li>;
}

function OperationalField({ label, value, updatedAt }: { label: string; value: string; updatedAt: string | null }) {
  const stale = isStale(updatedAt);
  return <div><dt className="text-xs font-medium text-care-muted">{label}</dt><dd className="mt-1 text-sm font-semibold text-care-ink">{value.replaceAll('_', ' ')}</dd><dd className={`mt-1 text-[11px] ${stale ? 'font-semibold text-amber-800' : 'text-care-muted'}`}>{stale ? 'Stale · updated ' : 'Updated '}{timestamp(updatedAt)}</dd></div>;
}

function SummaryCard({ label, value, warning = false }: { label: string; value: number; warning?: boolean }) {
  return <article className={`rounded-xl border p-4 ${warning ? 'border-amber-300 bg-amber-50/60' : 'border-care-border bg-white'}`}><p className="text-xs font-semibold text-care-muted">{label}</p><p className={`mt-1 text-2xl font-bold ${warning ? 'text-amber-900' : 'text-care-navy'}`}>{value}</p></article>;
}
