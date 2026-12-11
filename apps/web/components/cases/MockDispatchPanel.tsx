'use client';

import { useEffect, useRef, useState } from 'react';
import { AmbulanceStatus, AssignmentStatus } from '@ecp/shared-types';
import { mockHospitals, createMockVehicles, type MockDispatchAssignment, type MockVehicle } from '../../lib/mocks/dispatch';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { StatusBadge, type StatusTone } from '../ui/StatusBadge';
import { GoogleDispatchMap } from './GoogleDispatchMap';
import { useMockDataStore } from '../../store/useMockDataStore';

type MockDispatchPanelProps = {
  caseId: string;
  caseNumber: string;
  onTimelineEvent: (caseId: string, title: string, detail: string, at: string) => void;
};

const assignmentTone: Record<AssignmentStatus, StatusTone> = {
  [AssignmentStatus.PENDING]: 'warning',
  [AssignmentStatus.ACCEPTED]: 'success',
  [AssignmentStatus.DECLINED]: 'danger',
  [AssignmentStatus.TIMED_OUT]: 'danger',
  [AssignmentStatus.CANCELLED]: 'neutral',
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en-ZA', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

function statusLabel(status: AmbulanceStatus) {
  return status.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function statusTone(status: AmbulanceStatus): StatusTone {
  if (status === AmbulanceStatus.AVAILABLE) return 'success';
  if (status === AmbulanceStatus.ASSIGNED) return 'warning';
  if (status === AmbulanceStatus.OFF_DUTY) return 'neutral';
  return 'info';
}

export function MockDispatchPanel({ caseId, caseNumber, onTimelineEvent }: MockDispatchPanelProps) {
  const vehicles = useMockDataStore((state) => state.dispatchVehicles);
  const setVehicles = useMockDataStore((state) => state.setDispatchVehicles);
  const assignments = useMockDataStore((state) => state.dispatchAssignments);
  const setDispatchAssignment = useMockDataStore((state) => state.setDispatchAssignment);
  const destinations = useMockDataStore((state) => state.hospitalDestinationByCase);
  const setHospitalDestination = useMockDataStore((state) => state.setHospitalDestination);
  const vehiclesRef = useRef<MockVehicle[]>([]);
  const assignmentsRef = useRef<Record<string, MockDispatchAssignment>>({});
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [clock, setClock] = useState(Date.now());
  const [noticeVehicleId, setNoticeVehicleId] = useState('');
  const timelineEventRef = useRef(onTimelineEvent);

  useEffect(() => {
    if (useMockDataStore.getState().dispatchVehicles.length === 0) setVehicles(createMockVehicles());
    const tick = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(tick);
  }, [setVehicles]);

  useEffect(() => { vehiclesRef.current = vehicles; }, [vehicles]);
  useEffect(() => { assignmentsRef.current = assignments; }, [assignments]);
  useEffect(() => { timelineEventRef.current = onTimelineEvent; }, [onTimelineEvent]);

  const assignment = assignments[caseId];
  const assignedVehicle = assignment ? vehicles.find((vehicle) => vehicle.id === assignment.vehicleId) : undefined;
  const selectedDestinationId = destinations[caseId] ?? mockHospitals[0].id;
  const destination = mockHospitals.find((hospital) => hospital.id === selectedDestinationId) ?? mockHospitals[0];
  const queuedVehicle = vehicles.find((vehicle) => vehicle.id === selectedVehicleId);
  const noResponseSeconds = assignment?.status === AssignmentStatus.PENDING
    ? Math.max(0, Math.ceil((assignment.responseDeadline - clock) / 1000))
    : null;

  function saveVehicles(next: MockVehicle[]) {
    vehiclesRef.current = next;
    setVehicles(next);
  }

  function saveAssignments(next: Record<string, MockDispatchAssignment>) {
    assignmentsRef.current = next;
    const nextAssignment = next[caseId];
    if (nextAssignment) setDispatchAssignment(caseId, nextAssignment);
  }

  function releaseVehicle(vehicleId: string, at: string) {
    saveVehicles(vehiclesRef.current.map((vehicle) => vehicle.id === vehicleId ? {
      ...vehicle, status: AmbulanceStatus.AVAILABLE, statusUpdatedAt: at, assignedCaseNumber: undefined,
    } : vehicle));
  }

  useEffect(() => {
    if (!assignment || assignment.status !== AssignmentStatus.PENDING) return;
    const waitMs = Math.max(0, assignment.responseDeadline - Date.now());
    const timeout = window.setTimeout(() => {
      const latest = useMockDataStore.getState().dispatchAssignments[caseId];
      if (!latest || latest.id !== assignment.id || latest.status !== AssignmentStatus.PENDING) return;
      const timedOutAt = new Date().toISOString();
      saveAssignments({ ...assignmentsRef.current, [caseId]: { ...latest, status: AssignmentStatus.TIMED_OUT, respondedAt: timedOutAt } });
      releaseVehicle(latest.vehicleId, timedOutAt);
      setNoticeVehicleId(latest.vehicleId);
      timelineEventRef.current(caseId, 'Crew response timed out', `${vehiclesRef.current.find((vehicle) => vehicle.id === latest.vehicleId)?.callSign ?? 'Assigned unit'} did not respond within 20 seconds; operator reassignment is required.`, timedOutAt);
    }, waitMs);
    return () => window.clearTimeout(timeout);
  }, [assignment?.id, assignment?.responseDeadline, assignment?.status, caseId]);

  function startAssignment() {
    if (!queuedVehicle || !destination) return;
    const current = assignmentsRef.current[caseId];
    const unit = vehiclesRef.current.find((vehicle) => vehicle.id === queuedVehicle.id);
    // The UI repeats this guard at action time so a unit cannot be assigned to two cases.
    if (!unit || (unit.status !== AmbulanceStatus.AVAILABLE && current?.vehicleId !== unit.id)) return;

    const now = new Date();
    const nowIso = now.toISOString();
    if (current && current.vehicleId !== unit.id) releaseVehicle(current.vehicleId, nowIso);

    const newAssignment: MockDispatchAssignment = {
      id: `demo-assignment-${Date.now()}`, caseId, caseNumber, vehicleId: unit.id,
      destinationId: destination.id, destinationName: destination.name,
      status: AssignmentStatus.PENDING, offeredAt: nowIso, responseDeadline: now.getTime() + 20_000,
    };
    saveAssignments({ ...assignmentsRef.current, [caseId]: newAssignment });
    saveVehicles(vehiclesRef.current.map((vehicle) => vehicle.id === unit.id ? {
      ...vehicle, status: AmbulanceStatus.ASSIGNED, statusUpdatedAt: nowIso, assignedCaseNumber: caseNumber,
    } : vehicle));
    setSelectedVehicleId('');
    setNoticeVehicleId('');
    onTimelineEvent(caseId, current ? 'Ambulance reassigned' : 'Ambulance assignment offered', `${unit.callSign} · destination ${destination.name} · crew response pending.`, nowIso);

  }

  function simulateCrewResponse(accept: boolean) {
    if (!assignment || assignment.status !== AssignmentStatus.PENDING || !assignedVehicle) return;
    const now = new Date().toISOString();
    const responseStatus = accept ? AssignmentStatus.ACCEPTED : AssignmentStatus.DECLINED;
    saveAssignments({ ...assignmentsRef.current, [caseId]: { ...assignment, status: responseStatus, respondedAt: now } });
    if (!accept) {
      releaseVehicle(assignedVehicle.id, now);
      setNoticeVehicleId(assignedVehicle.id);
    } else {
      setNoticeVehicleId('');
    }
    onTimelineEvent(caseId, accept ? 'Crew accepted assignment' : 'Crew declined assignment', `${assignedVehicle.callSign} · ${formatDate(now)}${accept ? '' : ' · operator reassignment required'}.`, now);
  }

  function chooseDestination(nextId: string) {
    setHospitalDestination(caseId, nextId);
    const nextHospital = mockHospitals.find((hospital) => hospital.id === nextId);
    if (nextHospital) onTimelineEvent(caseId, 'Destination hospital selected', `Demo destination: ${nextHospital.name}.`, new Date().toISOString());
  }

  const alertText = assignment?.status === AssignmentStatus.DECLINED
    ? 'The crew declined this assignment. Choose an available unit to reassign the case.'
    : assignment?.status === AssignmentStatus.TIMED_OUT
      ? 'The crew did not respond before the demo timer expired. Choose an available unit to reassign the case.'
      : '';

  return <section id="dispatch-management" className="scroll-mt-36 space-y-5 rounded-xl border border-care-border bg-white p-5" aria-labelledby="dispatch-heading">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><p className="text-xs font-semibold uppercase tracking-wider text-care-blue">FE-WEB-04 · Dispatch</p><h3 id="dispatch-heading" className="mt-1 text-lg font-bold text-care-navy">Ambulance dispatch management</h3><p className="mt-1 text-xs text-care-muted">Select a unit for {caseNumber}. All units, positions and responses here are synthetic.</p></div>
      <StatusBadge tone="warning">Mock dispatch</StatusBadge>
    </div>

    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(280px,0.8fr)]">
      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3 rounded-lg border border-care-border bg-care-canvas/50 p-3">
          <div className="min-w-[220px] flex-1"><label htmlFor="demo-destination" className="mb-1 block text-xs font-semibold text-care-navy">Destination hospital coordination</label><select id="demo-destination" value={destination.id} onChange={(event) => chooseDestination(event.target.value)} className="h-10 w-full rounded-md border border-care-border bg-white px-3 text-sm text-care-ink">{mockHospitals.map((hospital) => <option key={hospital.id} value={hospital.id}>{hospital.name}</option>)}</select></div>
          <span className="text-[11px] text-care-muted">Demo destination · not sent to a hospital</span>
        </div>
        <GoogleDispatchMap vehicles={vehicles} destination={destination} />
        <div className="flex flex-wrap gap-3 text-[11px] text-care-muted"><span><strong className="text-care-blue">●</strong> Ambulance unit</span><span><strong className="text-care-navy">●</strong> Destination hospital</span><span>ETAs are mock estimates for demonstration</span></div>
      </div>

      <div>
        <div className="flex items-end justify-between gap-2"><div><h4 className="font-bold text-care-navy">Vehicles and crew</h4><p className="mt-1 text-xs text-care-muted">Availability and last update are shown for each unit.</p></div><span className="text-[11px] text-care-muted">{vehicles.filter((vehicle) => vehicle.status === AmbulanceStatus.AVAILABLE).length} available</span></div>
        <ul className="mt-3 space-y-3">
          {vehicles.map((vehicle) => {
            const isCurrentAssignment = assignment?.vehicleId === vehicle.id;
            const canAssign = vehicle.status === AmbulanceStatus.AVAILABLE;
            const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${vehicle.latitude},${vehicle.longitude}`;
            return <li key={vehicle.id} className={`rounded-lg border p-3 ${isCurrentAssignment ? 'border-care-blue bg-care-softBlue/50' : vehicle.status === AmbulanceStatus.AVAILABLE ? 'border-care-border' : 'border-care-border bg-care-canvas/50'}`}>
              <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-mono text-sm font-bold text-care-navy">{vehicle.callSign}</p><StatusBadge tone={statusTone(vehicle.status)}>{statusLabel(vehicle.status)}</StatusBadge></div>
              <p className="mt-2 text-xs font-semibold text-care-ink">{vehicle.capability}</p>
              <p className="mt-1 text-xs leading-5 text-care-muted">Equipment: {vehicle.equipment.join(', ')}</p>
              <p className="mt-2 text-xs text-care-ink">Estimated travel: <strong>{vehicle.etaMinutes} min</strong> to {destination.name}</p>
              <p className="mt-1 text-[11px] text-care-muted">Status updated {formatDate(vehicle.statusUpdatedAt)} · position updated {formatDate(vehicle.locationUpdatedAt)}</p>
              {vehicle.assignedCaseNumber && <p className="mt-1 text-[11px] font-semibold text-amber-900">Occupied by {vehicle.assignedCaseNumber}</p>}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button type="button" variant="secondary" onClick={() => setSelectedVehicleId(vehicle.id)} disabled={!canAssign} className="min-h-9 px-3 py-1.5 text-xs">{isCurrentAssignment ? 'Assigned to this case' : assignment ? 'Reassign to this unit' : 'Select this unit'}</Button>
                <a href={mapsUrl} target="_blank" rel="noreferrer" className="rounded-md px-2 py-2 text-xs font-semibold text-care-blue hover:bg-care-softBlue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-care-blue">View position in Google Maps</a>
              </div>
            </li>;
          })}
        </ul>
      </div>
    </div>

    {selectedVehicleId && queuedVehicle && <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-care-blue/30 bg-care-softBlue p-3">
      <p className="text-sm text-care-navy">Selected <strong>{queuedVehicle.callSign}</strong> for {destination.name}.</p>
      <Button type="button" onClick={() => setNoticeVehicleId(queuedVehicle.id)}>Review assignment</Button>
    </div>}

    {assignment && assignedVehicle && <div className="space-y-3 rounded-lg border border-care-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs font-semibold uppercase tracking-wide text-care-muted">Current assignment</p><p className="mt-1 text-sm font-bold text-care-navy">{assignedVehicle.callSign} · {assignment.destinationName}</p></div><StatusBadge tone={assignmentTone[assignment.status]}>{assignment.status.replaceAll('_', ' ')}</StatusBadge></div>
      <p className="text-xs text-care-muted">Offered {formatDate(assignment.offeredAt)}{assignment.respondedAt ? ` · responded ${formatDate(assignment.respondedAt)}` : ''}{noResponseSeconds !== null ? ` · awaiting crew response (${noResponseSeconds}s)` : ''}</p>
      {alertText && <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">{alertText}</p>}
      {assignment.status === AssignmentStatus.PENDING && <div className="flex flex-wrap items-center gap-2 border-t border-care-border pt-3"><span className="mr-1 text-xs text-care-muted">Demo crew response:</span><Button type="button" onClick={() => simulateCrewResponse(true)} className="min-h-9 px-3 py-1.5 text-xs">Simulate accept</Button><Button type="button" variant="secondary" onClick={() => simulateCrewResponse(false)} className="min-h-9 px-3 py-1.5 text-xs">Simulate decline</Button></div>}
      {assignment.status === AssignmentStatus.ACCEPTED && <p className="text-sm font-semibold text-emerald-800">Crew acceptance received. The unit remains assigned to this case.</p>}
    </div>}

    <Modal open={Boolean(noticeVehicleId && selectedVehicleId)} title={assignment ? 'Confirm ambulance reassignment' : 'Confirm ambulance assignment'} onClose={() => { setNoticeVehicleId(''); setSelectedVehicleId(''); }}>
      <p className="text-sm leading-6 text-care-ink">{assignment ? `Reassign ${caseNumber} to ${queuedVehicle?.callSign ?? 'the selected unit'}? The previous unit will be released in this demo.` : `Offer ${caseNumber} to ${queuedVehicle?.callSign ?? 'the selected unit'} for ${destination.name}?`}</p>
      <div className="mt-5 flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => { setNoticeVehicleId(''); setSelectedVehicleId(''); }}>Cancel</Button><Button type="button" onClick={startAssignment}>Confirm assignment</Button></div>
    </Modal>

    <p className="rounded-lg bg-care-canvas px-3 py-2 text-xs leading-5 text-care-muted">Mock mode: crew responses are simulated, locations and travel times are fictional, and no real dispatch or hospital notification is sent.</p>
  </section>;
}
