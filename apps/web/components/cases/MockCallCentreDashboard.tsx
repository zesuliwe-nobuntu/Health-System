'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CaseStatus, Priority } from '@ecp/shared-types';
import { createMockCases, type MockCallCentreCase, type MockCaseEvent } from '../../lib/mocks/call-centre';
import { Button } from '../ui/Button';
import { StatusBadge } from '../ui/StatusBadge';
import { useMockDataStore } from '../../store/useMockDataStore';

const STALE_AFTER_MS = 5 * 60_000;
const priorityRank: Record<Priority, number> = { [Priority.P1]: 1, [Priority.P2]: 2, [Priority.P3]: 3 };
const priorityLabel: Record<Priority, string> = { [Priority.P1]: 'Priority 1', [Priority.P2]: 'Priority 2', [Priority.P3]: 'Priority 3' };
const priorityTone: Record<Priority, 'danger' | 'warning' | 'info'> = { [Priority.P1]: 'danger', [Priority.P2]: 'warning', [Priority.P3]: 'info' };

function formatTimestamp(value: string) {
  return new Intl.DateTimeFormat('en-ZA', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

function isStale(value: string) {
  return Date.now() - new Date(value).getTime() > STALE_AFTER_MS;
}

function DataTimestamp({ value }: { value: string }) {
  const stale = isStale(value);
  return <span className={`mt-1 block text-[11px] ${stale ? 'font-semibold text-amber-800' : 'text-care-muted'}`}>
    {stale ? 'Stale · last updated ' : 'Updated '}{formatTimestamp(value)}
  </span>;
}

export function MockCallCentreDashboard() {
  const cases = useMockDataStore((state) => state.callCentreCases);
  const setCases = useMockDataStore((state) => state.setCallCentreCases);
  const selectedId = useMockDataStore((state) => state.selectedMockCaseId ?? '');
  const setSelectedId = useMockDataStore((state) => state.setSelectedMockCaseId);
  const [priority, setPriority] = useState<Priority>(Priority.P2);
  const [triageNote, setTriageNote] = useState('');
  const [adviceText, setAdviceText] = useState('');
  const [clock, setClock] = useState(Date.now());

  useEffect(() => {
    if (useMockDataStore.getState().callCentreCases.length === 0) {
      const initial = createMockCases();
      setCases(initial);
      setSelectedId(initial[0]?.id ?? null);
    }

    // New synthetic requests arrive on a timer, so the queue can be shown updating without a refresh.
    const arrivalTimer = window.setInterval(() => {
      const arrivedAt = new Date().toISOString();
      const suffix = Math.floor(Date.now() / 1000);
      const newCase: MockCallCentreCase = {
        id: `demo-live-${suffix}`, caseNumber: `ECP-DEMO-${suffix.toString().slice(-4)}`,
        status: CaseStatus.RECEIVED, priority: Priority.P2, priorityUpdatedAt: arrivedAt,
        owner: null, ownerUpdatedAt: arrivedAt, acknowledgedAt: null, receivedAt: arrivedAt,
        caller: { value: 'New demo caller', updatedAt: arrivedAt },
        callback: { value: '000 000 0199', confirmed: false, updatedAt: arrivedAt },
        pickup: { value: 'Demo pickup point not yet confirmed', confirmed: false, updatedAt: arrivedAt },
        symptoms: { value: 'Synthetic new request. Please review caller-provided details.', updatedAt: arrivedAt },
        medicalInfo: { value: 'Not provided in this demo request.', updatedAt: arrivedAt }, advice: null,
        timeline: [{ id: `event-${suffix}`, title: 'New help request received', detail: 'A synthetic request appeared automatically in the demo queue.', at: arrivedAt, actor: 'Demo system' }],
      };
      setCases((current) => [newCase, ...current].slice(0, 8));
      setClock(Date.now());
    }, 30_000);
    const clockTimer = window.setInterval(() => setClock(Date.now()), 15_000);
    return () => { window.clearInterval(arrivalTimer); window.clearInterval(clockTimer); };
  }, [setCases, setSelectedId]);

  const orderedCases = useMemo(() => [...cases].sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority] || b.receivedAt.localeCompare(a.receivedAt)), [cases]);
  const selectedCase = cases.find((item) => item.id === selectedId);

  function updateCase(caseId: string, update: (item: MockCallCentreCase) => MockCallCentreCase) {
    setCases((current) => current.map((item) => item.id === caseId ? update(item) : item));
  }

  function addEvent(item: MockCallCentreCase, event: MockCaseEvent) {
    return { ...item, timeline: [...item.timeline, event] };
  }

  function confirmCallback() {
    if (!selectedCase) return;
    const now = new Date().toISOString();
    updateCase(selectedCase.id, (item) => addEvent({
      ...item, status: item.status === CaseStatus.RECEIVED ? CaseStatus.CALLBACK_CONFIRMED : item.status,
      callback: { ...item.callback, confirmed: true, updatedAt: now }, acknowledgedAt: item.acknowledgedAt ?? now,
    }, { id: `callback-${Date.now()}`, title: 'Callback confirmed', detail: `Staff confirmed ${item.callback.value}.`, at: now, actor: 'Demo Call Handler' }));
  }

  function confirmLocation() {
    if (!selectedCase) return;
    const now = new Date().toISOString();
    updateCase(selectedCase.id, (item) => addEvent({ ...item, pickup: { ...item.pickup, confirmed: true, updatedAt: now }, acknowledgedAt: item.acknowledgedAt ?? now }, {
      id: `location-${Date.now()}`, title: 'Pickup point confirmed', detail: `Staff confirmed: ${item.pickup.value}`, at: now, actor: 'Demo Call Handler',
    }));
  }

  function submitTriage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCase) return;
    const now = new Date().toISOString();
    updateCase(selectedCase.id, (item) => addEvent({ ...item, priority, priorityUpdatedAt: now, status: CaseStatus.TRIAGED, acknowledgedAt: item.acknowledgedAt ?? now }, {
      id: `triage-${Date.now()}`, title: 'Staff triage recorded', detail: `${priorityLabel[priority]}${triageNote.trim() ? ` · ${triageNote.trim()}` : ''}`, at: now, actor: 'Demo Call Handler',
    }));
    setTriageNote('');
  }

  function submitAdvice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCase || !adviceText.trim()) return;
    const now = new Date().toISOString();
    updateCase(selectedCase.id, (item) => addEvent({ ...item, advice: { value: adviceText.trim(), updatedAt: now } }, {
      id: `advice-${Date.now()}`, title: 'Advice recorded', detail: adviceText.trim(), at: now, actor: 'Demo Call Handler',
    }));
    setAdviceText('');
  }

  const staleCount = cases.filter((item) => isStale(item.receivedAt) || isStale(item.priorityUpdatedAt)).length;
  // Reading the clock every few seconds refreshes stale badges as data ages.
  void clock;

  return <div className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><p className="text-xs font-semibold uppercase tracking-wider text-care-blue">Call centre</p><h1 className="mt-1 text-2xl font-bold text-care-navy">Operator workspace</h1><p className="mt-1 text-sm text-care-muted">Review requests and record staff decisions.</p></div>
      <StatusBadge tone="warning">Development mock · synthetic cases only</StatusBadge>
    </div>
    <div className="flex flex-wrap gap-3 rounded-xl border border-care-border bg-white px-4 py-3 text-xs text-care-muted">
      <span><strong className="text-care-navy">{cases.length}</strong> open demo cases</span><span><strong className="text-amber-800">{cases.filter((item) => !item.owner || !item.acknowledgedAt).length}</strong> unowned or unacknowledged</span><span><strong className="text-amber-800">{staleCount}</strong> stale records</span><span>New synthetic requests arrive every 30 seconds</span>
    </div>

    <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-[minmax(300px,0.85fr)_minmax(0,2fr)]">
      <section id="case-queue" className="min-w-0 scroll-mt-36 rounded-xl border border-care-border bg-white p-4" aria-labelledby="queue-heading">
        <div className="flex items-center justify-between gap-2"><div><h2 id="queue-heading" className="text-lg font-bold text-care-navy">Live case queue</h2><p className="text-xs text-care-muted">Sorted by priority, then newest</p></div><StatusBadge tone="success">Updating</StatusBadge></div>
        <ul className="mt-4 space-y-2">
          {orderedCases.map((item) => {
            const isSelected = item.id === selectedId;
            const attention = !item.owner || !item.acknowledgedAt;
            const stale = isStale(item.receivedAt) || isStale(item.priorityUpdatedAt);
            return <li key={item.id}><button type="button" onClick={() => { setSelectedId(item.id); setPriority(item.priority); }} className={`w-full rounded-lg border p-3 text-left transition-colors ${isSelected ? 'border-care-blue bg-care-softBlue/60 ring-1 ring-care-blue' : attention ? 'border-amber-300 bg-amber-50/60 hover:bg-amber-50' : 'border-care-border hover:bg-care-canvas'}`}>
              <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-mono text-sm font-bold text-care-navy">{item.caseNumber}</span><StatusBadge tone={priorityTone[item.priority]}>{priorityLabel[item.priority]}</StatusBadge></div>
              <DataTimestamp value={item.priorityUpdatedAt} />
              <p className="mt-2 text-xs text-care-ink">Owner: {item.owner ?? <span className="font-bold text-amber-900">Unassigned</span>}</p><DataTimestamp value={item.ownerUpdatedAt} />
              <p className="mt-1 text-xs text-care-ink">{item.acknowledgedAt ? 'Acknowledged' : <span className="font-bold text-amber-900">Not acknowledged</span>}</p>
              <DataTimestamp value={item.acknowledgedAt ?? item.receivedAt} />
              {stale && <p className="mt-2 rounded bg-amber-100 px-2 py-1 text-[11px] font-bold text-amber-900">Stale case data · received {formatTimestamp(item.receivedAt)}</p>}
            </button></li>;
          })}
        </ul>
      </section>

      {!selectedCase ? <section id="case-details" className="scroll-mt-36 rounded-xl border border-care-border bg-white p-6 text-sm text-care-muted">Select a case to review its details.</section> : <section id="case-details" className="min-w-0 scroll-mt-36 space-y-5" aria-labelledby="case-heading">
        <article className="rounded-xl border border-care-border bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wider text-care-blue">Case details · staff review required</p><h2 id="case-heading" className="mt-1 text-xl font-bold text-care-navy">{selectedCase.caseNumber}</h2></div><span className="rounded-full border border-care-border px-3 py-1 text-xs font-semibold text-care-ink">{selectedCase.status.replaceAll('_', ' ')}</span></div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Info label="Caller" value={selectedCase.caller.value} updatedAt={selectedCase.caller.updatedAt} />
            <Info label="Callback number" value={selectedCase.callback.value} updatedAt={selectedCase.callback.updatedAt} />
            <Info label="Confirmed pickup point" value={selectedCase.pickup.value} updatedAt={selectedCase.pickup.updatedAt} />
            <Info label="Caller symptom summary" value={selectedCase.symptoms.value} updatedAt={selectedCase.symptoms.updatedAt} />
            <Info label="Permitted medical information" value={selectedCase.medicalInfo.value} updatedAt={selectedCase.medicalInfo.updatedAt} />
            {selectedCase.advice && <Info label="Recorded advice" value={selectedCase.advice.value} updatedAt={selectedCase.advice.updatedAt} />}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button type="button" onClick={confirmCallback} disabled={selectedCase.callback.confirmed} className={selectedCase.callback.confirmed ? '!bg-emerald-700' : ''}>{selectedCase.callback.confirmed ? 'Callback confirmed' : 'Confirm callback'}</Button>
            <Button type="button" variant="secondary" onClick={confirmLocation} disabled={selectedCase.pickup.confirmed} className={selectedCase.pickup.confirmed ? '!border-emerald-700 !text-emerald-800' : ''}>{selectedCase.pickup.confirmed ? 'Location confirmed' : 'Confirm pickup point'}</Button>
          </div>
        </article>

        <div id="case-actions" className="grid scroll-mt-36 gap-5 lg:grid-cols-2">
          <form onSubmit={submitTriage} className="space-y-3 rounded-xl border border-care-border bg-white p-5">
            <div><h3 className="font-bold text-care-navy">Triage entry</h3><p className="mt-1 text-xs text-care-muted">Record the staff-selected priority and note.</p></div>
            <label className="block text-xs font-semibold text-care-navy" htmlFor="mock-priority">Priority</label>
            <select id="mock-priority" value={priority} onChange={(event) => setPriority(event.target.value as Priority)} className="h-10 w-full rounded-md border border-care-border bg-white px-3 text-sm text-care-ink"><option value={Priority.P1}>Priority 1</option><option value={Priority.P2}>Priority 2</option><option value={Priority.P3}>Priority 3</option></select>
            <label className="block text-xs font-semibold text-care-navy" htmlFor="mock-triage-note">Staff note</label>
            <textarea id="mock-triage-note" value={triageNote} onChange={(event) => setTriageNote(event.target.value)} rows={3} maxLength={500} placeholder="Record a human review note" className="w-full rounded-md border border-care-border bg-white p-3 text-sm text-care-ink placeholder:text-care-muted" />
            <Button type="submit" className="!bg-care-navy hover:!bg-care-blue">Save triage entry</Button>
          </form>
          <form onSubmit={submitAdvice} className="space-y-3 rounded-xl border border-care-border bg-white p-5">
            <div><h3 className="font-bold text-care-navy">Advice recording</h3><p className="mt-1 text-xs text-care-muted">Record advice provided by staff; the system does not generate it.</p></div>
            <label className="block text-xs font-semibold text-care-navy" htmlFor="mock-advice">Advice given</label>
            <textarea id="mock-advice" required value={adviceText} onChange={(event) => setAdviceText(event.target.value)} rows={5} maxLength={1000} placeholder="Enter the advice provided by the staff member" className="w-full rounded-md border border-care-border bg-white p-3 text-sm text-care-ink placeholder:text-care-muted" />
            <Button type="submit" className="!bg-care-navy hover:!bg-care-blue">Record advice</Button>
          </form>
        </div>

        <article id="case-timeline" className="scroll-mt-36 rounded-xl border border-care-border bg-white p-5">
          <h3 className="font-bold text-care-navy">Case timeline</h3><p className="mt-1 text-xs text-care-muted">Each entry records when the information was added.</p>
          <ol className="mt-4 space-y-4 border-l border-care-border pl-4">{[...selectedCase.timeline].reverse().map((event) => <li key={event.id} className="relative"><span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-care-aqua ring-2 ring-white" /><p className="text-sm font-semibold text-care-navy">{event.title}</p><p className="mt-1 text-sm text-care-ink">{event.detail}</p><p className="mt-1 text-xs text-care-muted">{event.actor} · {formatTimestamp(event.at)}</p>{isStale(event.at) && <span className="mt-1 inline-block rounded bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">Stale timeline information</span>}</li>)}</ol>
        </article>
        <p className="rounded-lg border border-care-border bg-care-canvas p-3 text-xs leading-5 text-care-muted">Training demo only. Case details are synthetic. Staff make all care decisions; this screen does not diagnose or automatically reroute a patient.</p>
      </section>}
    </div>
  </div>;
}

function Info({ label, value, updatedAt }: { label: string; value: string; updatedAt: string }) {
  const stale = isStale(updatedAt);
  return <div className={`min-w-0 rounded-lg border p-3 ${stale ? 'border-amber-300 bg-amber-50/60' : 'border-care-border bg-care-canvas/60'}`}>
    <p className="text-[11px] font-semibold uppercase tracking-wide text-care-muted">{label}</p><p className="mt-1 break-words text-sm font-medium text-care-ink">{value}</p><DataTimestamp value={updatedAt} />
  </div>;
}
