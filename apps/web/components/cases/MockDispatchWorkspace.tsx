'use client';

import { useEffect } from 'react';
import { createMockCases } from '../../lib/mocks/call-centre';
import { useMockDataStore } from '../../store/useMockDataStore';
import { MockDispatchPanel } from './MockDispatchPanel';

export function MockDispatchWorkspace() {
  const cases = useMockDataStore((state) => state.callCentreCases);
  const selectedId = useMockDataStore((state) => state.selectedMockCaseId);
  const setCases = useMockDataStore((state) => state.setCallCentreCases);
  const setSelectedId = useMockDataStore((state) => state.setSelectedMockCaseId);
  const updateCase = useMockDataStore((state) => state.updateCallCentreCase);

  useEffect(() => {
    const store = useMockDataStore.getState();
    if (store.callCentreCases.length === 0) {
      const seeded = createMockCases();
      setCases(seeded);
      setSelectedId(seeded[0]?.id ?? null);
    } else if (!store.selectedMockCaseId) {
      setSelectedId(store.callCentreCases[0]?.id ?? null);
    }
  }, [setCases, setSelectedId]);

  const selectedCase = cases.find((item) => item.id === selectedId);

  function recordTimelineEvent(caseId: string, title: string, detail: string, at: string) {
    updateCase(caseId, (item) => ({
      ...item,
      timeline: [...item.timeline, { id: `dispatch-${Date.now()}`, title, detail, at, actor: 'Demo Call Handler' }],
    }));
  }

  if (!selectedCase) return <p className="text-sm text-care-muted" aria-live="polite">Preparing the mock dispatch workspace…</p>;

  return <div className="space-y-5">
    <header><p className="text-xs font-semibold uppercase tracking-wider text-care-blue">Call centre · FE-WEB-04</p><h1 className="mt-1 text-2xl font-bold text-care-navy">Ambulance dispatch</h1><p className="mt-1 text-sm text-care-muted">Choose a case to coordinate an ambulance assignment.</p></header>
    <div className="max-w-xl rounded-xl border border-care-border bg-white p-4">
      <label htmlFor="dispatch-case" className="mb-1 block text-xs font-semibold text-care-navy">Case for dispatch</label>
      <select id="dispatch-case" value={selectedCase.id} onChange={(event) => setSelectedId(event.target.value)} className="h-11 w-full rounded-md border border-care-border bg-white px-3 text-sm text-care-ink">
        {cases.map((item) => <option key={item.id} value={item.id}>{item.caseNumber} · {item.status.replaceAll('_', ' ')}</option>)}
      </select>
    </div>
    <MockDispatchPanel key={selectedCase.id} caseId={selectedCase.id} caseNumber={selectedCase.caseNumber} onTimelineEvent={recordTimelineEvent} />
  </div>;
}
