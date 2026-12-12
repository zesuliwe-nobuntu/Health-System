'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Priority, Role } from '@ecp/shared-types';
import Link from 'next/link';
import { createMockHospitalCases, type MockHospitalCase } from '../../lib/mocks/hospital-board';
import { Button } from '../ui/Button';
import { StatusBadge, type StatusTone } from '../ui/StatusBadge';
import { useMockDataStore } from '../../store/useMockDataStore';

export type HospitalDashboardView = 'board' | 'prealerts' | 'arrivals' | 'handover';

const STALE_AFTER_MS = 60 * 60_000;
const priorityName: Record<Priority, string> = { [Priority.P1]: 'Priority 1', [Priority.P2]: 'Priority 2', [Priority.P3]: 'Priority 3' };
const priorityTone: Record<Priority, StatusTone> = { [Priority.P1]: 'danger', [Priority.P2]: 'warning', [Priority.P3]: 'info' };

function formatTimestamp(value: string) {
  return new Intl.DateTimeFormat('en-ZA', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

function isStale(value: string | null) {
  return !value || Date.now() - new Date(value).getTime() > STALE_AFTER_MS;
}

function ReadinessBadge({ item }: { item: MockHospitalCase }) {
  const tone: StatusTone = item.careAreaState === 'READY' ? 'success' : item.careAreaState === 'UNAVAILABLE' ? 'danger' : item.careAreaState === 'PREPARING' ? 'warning' : 'neutral';
  return <div><StatusBadge tone={tone}>{item.careAreaState.replaceAll('_', ' ')}</StatusBadge><p className={`mt-1 text-[11px] ${isStale(item.careAreaLastConfirmedAt) ? 'font-semibold text-amber-800' : 'text-care-muted'}`}>{isStale(item.careAreaLastConfirmedAt) ? 'Stale · last confirmed ' : 'Confirmed '}{item.careAreaLastConfirmedAt ? formatTimestamp(item.careAreaLastConfirmedAt) : 'not recorded'}</p></div>;
}

export function MockHospitalDashboard({ role, view = 'board' }: { role: Role; view?: HospitalDashboardView }) {
  const cases = useMockDataStore((state) => state.hospitalCases);
  const setCases = useMockDataStore((state) => state.setHospitalCases);
  const [clock, setClock] = useState(Date.now());
  const canRecordHandover = role === Role.CLINICIAN || role === Role.DUTY_COORDINATOR;
  const isReception = role === Role.HOSPITAL_RECEPTION;

  useEffect(() => {
    const now = Date.now();
    if (useMockDataStore.getState().hospitalCases.length === 0) setCases(createMockHospitalCases(now));
    // Incoming mock alerts appear without a manual refresh while real hospital feed APIs are pending.
    const newAlertTimer = window.setInterval(() => {
      const createdAt = new Date().toISOString();
      const suffix = Math.floor(Date.now() / 1000).toString().slice(-4);
      const newCase: MockHospitalCase = {
        id: `demo-inbound-${Date.now()}`, caseNumber: `ECP-DEMO-${suffix}`, priority: Priority.P2,
        priorityUpdatedAt: createdAt, etaMinutes: 16, etaUpdatedAt: createdAt,
        requiredService: 'Emergency assessment', requiredServiceUpdatedAt: createdAt,
        preAlertStatus: 'PENDING', preAlertSentAt: createdAt, acknowledgedAt: null, receivingClinician: null,
        careArea: 'Care area to be confirmed', careAreaState: 'UNCONFIRMED', careAreaLastConfirmedAt: null,
        arrivalAt: null, arrivalRecordedBy: null, handoverAt: null, handoverRecordedBy: null, updatedAt: createdAt,
      };
      setCases((current) => [newCase, ...current].slice(0, 8));
      setClock(Date.now());
    }, 45_000);
    const clockTimer = window.setInterval(() => setClock(Date.now()), 15_000);
    return () => { window.clearInterval(newAlertTimer); window.clearInterval(clockTimer); };
  }, [setCases]);

  function updateCase(caseId: string, update: (item: MockHospitalCase) => MockHospitalCase) {
    setCases((current) => current.map((item) => item.id === caseId ? update(item) : item));
  }

  function acknowledgePreAlert(caseId: string) {
    const now = new Date().toISOString();
    updateCase(caseId, (item) => item.preAlertStatus === 'PENDING' ? {
      ...item, preAlertStatus: 'ACKNOWLEDGED', acknowledgedAt: now,
      receivingClinician: 'Demo Clinician on duty', updatedAt: now,
    } : item);
  }

  function recordArrival(caseId: string) {
    const now = new Date().toISOString();
    updateCase(caseId, (item) => item.arrivalAt ? item : {
      ...item, arrivalAt: now, arrivalRecordedBy: isReception ? 'Demo Hospital Reception' : 'Demo Hospital Clinician', updatedAt: now,
    });
  }

  function recordHandover(event: FormEvent<HTMLFormElement>, item: MockHospitalCase) {
    event.preventDefault();
    if (!canRecordHandover || !item.arrivalAt) return;
    const data = new FormData(event.currentTarget);
    const clinician = String(data.get(`clinician-${item.id}`) ?? '').trim();
    const unresolvedIssues = String(data.get(`issues-${item.id}`) ?? '').trim();
    const nextTeam = String(data.get(`next-team-${item.id}`) ?? '').trim();
    if (!clinician || !nextTeam) return;
    const now = new Date().toISOString();
    updateCase(item.id, (current) => current.handoverAt ? current : {
      ...current, handoverAt: now, handoverRecordedBy: clinician,
      unresolvedIssues: unresolvedIssues || undefined, nextResponsibleTeam: nextTeam, updatedAt: now,
    });
    event.currentTarget.reset();
  }

  const pendingCount = cases.filter((item) => item.preAlertStatus === 'PENDING').length;
  const arrivalCount = cases.filter((item) => item.arrivalAt).length;
  // Re-render timestamps periodically so stale readiness information is called out as it ages.
  void clock;

  const pageTitle: Record<HospitalDashboardView, string> = {
    board: 'Incoming patient board',
    prealerts: 'Pre-alerts',
    arrivals: 'Arrival records',
    handover: 'Handover records',
  };

  return <div className="space-y-6">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><p className="text-xs font-semibold uppercase tracking-wider text-care-blue">Hospital coordination</p><h1 className="mt-1 text-2xl font-bold text-care-navy sm:text-3xl">{pageTitle[view]}</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-care-muted">Coordinate ambulance arrivals, receiving teams, and care-area readiness.</p></div>
      <StatusBadge tone="warning">Development mock · synthetic operational data</StatusBadge>
    </header>

    {view === 'board' && <section id="incoming-board" className="grid gap-3 sm:grid-cols-3" aria-label="Incoming board summary">
      <SummaryCard label="Incoming cases" value={cases.length} detail="Synthetic pre-alerts" />
      <SummaryCard label="Awaiting acknowledgement" value={pendingCount} detail="Highlighted for staff follow-up" warning={pendingCount > 0} />
      <SummaryCard label="Arrived at hospital" value={arrivalCount} detail="Handover tracked separately" />
    </section>}

    {view === 'board' && <section className="rounded-xl border border-care-border bg-white p-5" aria-labelledby="next-arrivals-heading">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 id="next-arrivals-heading" className="font-bold text-care-navy">Next arrivals</h2><p className="mt-1 text-xs text-care-muted">Quick operational snapshot</p></div><Link href="/hospital/prealerts" className="text-sm font-semibold text-care-blue hover:underline">Open pre-alerts</Link></div>
      <ul className="mt-4 divide-y divide-care-border">{cases.slice(0, 3).map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="font-mono text-sm font-bold text-care-navy">{item.caseNumber}</p><p className="mt-1 text-xs text-care-muted">{item.requiredService} · {item.etaMinutes === 0 ? 'Arrived' : `ETA ${item.etaMinutes} min`}</p></div><div className="flex items-center gap-2"><StatusBadge tone={priorityTone[item.priority]}>{priorityName[item.priority]}</StatusBadge><StatusBadge tone={item.preAlertStatus === 'PENDING' ? 'warning' : 'success'}>{item.preAlertStatus === 'PENDING' ? 'Needs acknowledgement' : 'Acknowledged'}</StatusBadge></div></li>)}</ul>
    </section>}

    {view === 'prealerts' && <section id="prealerts" className="space-y-4" aria-labelledby="prealerts-heading">
      <div><p className="text-xs font-semibold uppercase tracking-wider text-care-blue">Incoming board</p><h2 id="prealerts-heading" className="mt-1 text-lg font-bold text-care-navy">Pre-alerts and receiving readiness</h2><p className="mt-1 text-sm text-care-muted">Operational details only. Patient names, symptoms, and diagnoses are not shown in the reception view.</p></div>
      <div className="space-y-3">
        {cases.map((item) => <article key={item.id} className={`rounded-xl border p-4 sm:p-5 ${item.preAlertStatus === 'PENDING' ? 'border-amber-300 bg-amber-50/60 shadow-sm' : 'border-care-border bg-white'}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><div className="flex flex-wrap items-center gap-2"><h3 className="font-mono text-base font-bold text-care-navy">{item.caseNumber}</h3><StatusBadge tone={priorityTone[item.priority]}>{priorityName[item.priority]}</StatusBadge>{item.preAlertStatus === 'PENDING' && <StatusBadge tone="warning">Needs acknowledgement</StatusBadge>}</div><p className="mt-1 text-xs text-care-muted">Pre-alert received {formatTimestamp(item.preAlertSentAt)}</p></div>
            {item.preAlertStatus === 'PENDING' ? <Button type="button" onClick={() => acknowledgePreAlert(item.id)}>Acknowledge pre-alert</Button> : <StatusBadge tone="success">Acknowledged · {formatTimestamp(item.acknowledgedAt!)}</StatusBadge>}
          </div>
          <dl className="mt-4 grid gap-x-5 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
            <OperationalField label="Estimated arrival" value={item.etaMinutes === 0 ? 'Arrived' : `${item.etaMinutes} minutes`} timestamp={item.etaUpdatedAt} />
            <OperationalField label="Required service" value={item.requiredService} timestamp={item.requiredServiceUpdatedAt} />
            <OperationalField label="Receiving clinician" value={item.receivingClinician ?? 'Not assigned yet'} timestamp={item.acknowledgedAt ?? item.preAlertSentAt} />
            <div><dt className="text-xs font-medium text-care-muted">Care area readiness</dt><dd className="mt-1 font-semibold text-care-ink">{item.careArea}</dd><div className="mt-1"><ReadinessBadge item={item} /></div></div>
            <OperationalField label="Arrival recorded" value={item.arrivalAt ? `Yes · ${item.arrivalRecordedBy}` : 'Not yet recorded'} timestamp={item.arrivalAt ?? item.updatedAt} />
            <OperationalField label="Handover recorded" value={item.handoverAt ? `Yes · ${item.handoverRecordedBy}` : 'Not yet recorded'} timestamp={item.handoverAt ?? item.arrivalAt ?? item.updatedAt} />
          </dl>
          {isReception && item.handoverAt && <p className="mt-3 rounded-md bg-care-canvas px-3 py-2 text-xs text-care-muted">Handover is recorded. Clinical handover notes are restricted to authorized clinical staff.</p>}
        </article>)}
      </div>
    </section>}

    {view === 'arrivals' && <section id="arrivals" className="rounded-xl border border-care-border bg-white p-4 sm:p-5" aria-labelledby="arrivals-heading">
      <div><p className="text-xs font-semibold uppercase tracking-wider text-care-blue">Arrival record</p><h2 id="arrivals-heading" className="mt-1 text-lg font-bold text-care-navy">Ambulance arrival</h2><p className="mt-1 text-sm text-care-muted">Arrival is recorded as its own action and timestamp, separate from clinical handover.</p></div>
      <ul className="mt-4 divide-y divide-care-border">
        {cases.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="font-mono text-sm font-semibold text-care-navy">{item.caseNumber}</p><p className="mt-1 text-xs text-care-muted">{item.arrivalAt ? `Arrival recorded by ${item.arrivalRecordedBy} · ${formatTimestamp(item.arrivalAt)}` : 'Awaiting arrival record'}</p></div>{item.arrivalAt ? <StatusBadge tone="success">Arrival recorded</StatusBadge> : <Button type="button" variant="secondary" onClick={() => recordArrival(item.id)}>Record arrival</Button>}</li>)}
      </ul>
    </section>}

    {view === 'handover' && <section id="handover" className="rounded-xl border border-care-border bg-white p-4 sm:p-5" aria-labelledby="handover-heading">
      <div><p className="text-xs font-semibold uppercase tracking-wider text-care-blue">Clinical handover</p><h2 id="handover-heading" className="mt-1 text-lg font-bold text-care-navy">Handover record</h2><p className="mt-1 text-sm text-care-muted">Handover can be recorded only after the separate arrival record.</p></div>
      {!canRecordHandover ? <p className="mt-4 rounded-lg bg-care-canvas p-4 text-sm leading-6 text-care-muted">Handover recording is limited to a clinician or duty coordinator. Reception can view the operational handover status and timestamp without seeing clinical notes.</p> : <div className="mt-4 space-y-4">
        {cases.filter((item) => item.arrivalAt).map((item) => <article key={item.id} className="rounded-lg border border-care-border p-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-mono text-sm font-bold text-care-navy">{item.caseNumber}</h3><p className="mt-1 text-xs text-care-muted">Arrival recorded {formatTimestamp(item.arrivalAt!)}</p></div>{item.handoverAt && <StatusBadge tone="success">Handover recorded · {formatTimestamp(item.handoverAt)}</StatusBadge>}</div>
          {item.handoverAt ? <div className="mt-3 rounded-md bg-care-canvas p-3 text-sm"><p><span className="font-semibold">Receiving clinician:</span> {item.handoverRecordedBy}</p>{item.nextResponsibleTeam && <p className="mt-1"><span className="font-semibold">Next responsible team:</span> {item.nextResponsibleTeam}</p>}{item.unresolvedIssues && <p className="mt-2 text-care-muted"><span className="font-semibold text-care-ink">Handover note:</span> {item.unresolvedIssues}</p>}</div> : <form onSubmit={(event) => recordHandover(event, item)} className="mt-4 grid gap-3 sm:grid-cols-2">
            <div><label className="mb-1 block text-xs font-semibold text-care-navy" htmlFor={`clinician-${item.id}`}>Receiving clinician</label><input id={`clinician-${item.id}`} name={`clinician-${item.id}`} required defaultValue={item.receivingClinician ?? 'Demo Clinician on duty'} className="h-10 w-full rounded-md border border-care-border px-3 text-sm text-care-ink" /></div>
            <div><label className="mb-1 block text-xs font-semibold text-care-navy" htmlFor={`next-team-${item.id}`}>Next responsible team</label><input id={`next-team-${item.id}`} name={`next-team-${item.id}`} required placeholder="e.g. Emergency care team" className="h-10 w-full rounded-md border border-care-border px-3 text-sm text-care-ink placeholder:text-care-muted" /></div>
            <div className="sm:col-span-2"><label className="mb-1 block text-xs font-semibold text-care-navy" htmlFor={`issues-${item.id}`}>Unresolved handover items <span className="font-normal text-care-muted">(optional · clinical team only)</span></label><textarea id={`issues-${item.id}`} name={`issues-${item.id}`} rows={2} maxLength={500} className="w-full rounded-md border border-care-border p-3 text-sm text-care-ink" /></div>
            <div className="sm:col-span-2"><Button type="submit">Record handover</Button></div>
          </form>}
        </article>)}
        {cases.every((item) => !item.arrivalAt) && <p className="rounded-lg bg-care-canvas p-4 text-sm text-care-muted">Handover recording becomes available after an arrival is recorded.</p>}
      </div>}
    </section>}

    <p className="rounded-lg bg-care-canvas p-3 text-xs leading-5 text-care-muted">Development mock only. Actions remain in the browser and no real hospital or patient record is updated. Reception pages contain operational details only; clinical handover notes are shown only to clinician and duty coordinator demo roles.</p>
  </div>;
}

function SummaryCard({ label, value, detail, warning = false }: { label: string; value: number; detail: string; warning?: boolean }) {
  return <article className={`rounded-xl border p-4 ${warning ? 'border-amber-300 bg-amber-50/60' : 'border-care-border bg-white'}`}><p className="text-xs font-semibold text-care-muted">{label}</p><p className={`mt-1 text-2xl font-bold ${warning ? 'text-amber-900' : 'text-care-navy'}`}>{value}</p><p className="mt-1 text-xs text-care-muted">{detail}</p></article>;
}

function OperationalField({ label, value, timestamp }: { label: string; value: string; timestamp: string }) {
  const stale = Date.now() - new Date(timestamp).getTime() > STALE_AFTER_MS;
  return <div><dt className="text-xs font-medium text-care-muted">{label}</dt><dd className="mt-1 text-sm font-semibold text-care-ink">{value}</dd><dd className={`mt-1 text-[11px] ${stale ? 'font-semibold text-amber-800' : 'text-care-muted'}`}>{stale ? 'Stale · updated ' : 'Updated '}{formatTimestamp(timestamp)}</dd></div>;
}
