import { AmbulanceStatus, AssignmentStatus } from '@ecp/shared-types';

export type MockDispatchAssignment = {
  id: string;
  caseId: string;
  caseNumber: string;
  vehicleId: string;
  destinationId: string;
  destinationName: string;
  status: AssignmentStatus;
  offeredAt: string;
  responseDeadline: number;
  respondedAt?: string;
};

export type MockVehicle = {
  id: string;
  callSign: string;
  capability: string;
  equipment: string[];
  status: AmbulanceStatus;
  statusUpdatedAt: string;
  latitude: number;
  longitude: number;
  locationUpdatedAt: string;
  etaMinutes: number;
  assignedCaseNumber?: string;
};

export const mockHospitals = [
  { id: 'demo-hospital-1', name: 'Demo Hospital North', latitude: -25.706, longitude: 28.239 },
  { id: 'demo-hospital-2', name: 'Demo Hospital Central', latitude: -25.718, longitude: 28.252 },
  { id: 'demo-hospital-3', name: 'Demo Hospital East', latitude: -25.694, longitude: 28.267 },
] as const;

// Coordinates and travel estimates are invented for the mock workspace.
export function createMockVehicles(now = Date.now()): MockVehicle[] {
  const time = (minutesAgo: number) => new Date(now - minutesAgo * 60_000).toISOString();
  return [
    { id: 'demo-ambulance-01', callSign: 'DEMO-01', capability: 'Advanced life support', equipment: ['Oxygen', 'Defibrillator', 'Patient monitor'], status: AmbulanceStatus.AVAILABLE, statusUpdatedAt: time(2), latitude: -25.705, longitude: 28.236, locationUpdatedAt: time(1), etaMinutes: 7 },
    { id: 'demo-ambulance-02', callSign: 'DEMO-02', capability: 'Basic life support', equipment: ['Oxygen', 'Stretcher'], status: AmbulanceStatus.AVAILABLE, statusUpdatedAt: time(4), latitude: -25.722, longitude: 28.249, locationUpdatedAt: time(3), etaMinutes: 12 },
    { id: 'demo-ambulance-03', callSign: 'DEMO-03', capability: 'Maternity', equipment: ['Oxygen', 'Neonatal kit'], status: AmbulanceStatus.ASSIGNED, statusUpdatedAt: time(6), latitude: -25.695, longitude: 28.263, locationUpdatedAt: time(5), etaMinutes: 15, assignedCaseNumber: 'ECP-DEMO-1039' },
  ];
}
