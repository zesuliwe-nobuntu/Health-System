import { create } from 'zustand';
import type { MockCallCentreCase } from '../lib/mocks/call-centre';
import type { MockHospitalCase } from '../lib/mocks/hospital-board';
import type { MockDispatchAssignment, MockVehicle } from '../lib/mocks/dispatch';

type MockDataState = {
  callCentreCases: MockCallCentreCase[];
  selectedMockCaseId: string | null;
  hospitalCases: MockHospitalCase[];
  dispatchVehicles: MockVehicle[];
  dispatchAssignments: Record<string, MockDispatchAssignment>;
  hospitalDestinationByCase: Record<string, string>;
  setCallCentreCases: (next: MockCallCentreCase[] | ((current: MockCallCentreCase[]) => MockCallCentreCase[])) => void;
  updateCallCentreCase: (caseId: string, update: (item: MockCallCentreCase) => MockCallCentreCase) => void;
  setSelectedMockCaseId: (caseId: string | null) => void;
  setHospitalCases: (next: MockHospitalCase[] | ((current: MockHospitalCase[]) => MockHospitalCase[])) => void;
  setDispatchVehicles: (next: MockVehicle[] | ((current: MockVehicle[]) => MockVehicle[])) => void;
  setDispatchAssignment: (caseId: string, assignment: MockDispatchAssignment) => void;
  setHospitalDestination: (caseId: string, hospitalId: string) => void;
};

// Zustand keeps demo records alive while the user moves between staff pages in the same browser session.
export const useMockDataStore = create<MockDataState>((set) => ({
  callCentreCases: [],
  selectedMockCaseId: null,
  hospitalCases: [],
  dispatchVehicles: [],
  dispatchAssignments: {},
  hospitalDestinationByCase: {},
  setCallCentreCases: (next) => set((state) => ({ callCentreCases: typeof next === 'function' ? next(state.callCentreCases) : next })),
  updateCallCentreCase: (caseId, update) => set((state) => ({ callCentreCases: state.callCentreCases.map((item) => item.id === caseId ? update(item) : item) })),
  setSelectedMockCaseId: (caseId) => set({ selectedMockCaseId: caseId }),
  setHospitalCases: (next) => set((state) => ({ hospitalCases: typeof next === 'function' ? next(state.hospitalCases) : next })),
  setDispatchVehicles: (next) => set((state) => ({ dispatchVehicles: typeof next === 'function' ? next(state.dispatchVehicles) : next })),
  setDispatchAssignment: (caseId, assignment) => set((state) => ({ dispatchAssignments: { ...state.dispatchAssignments, [caseId]: assignment } })),
  setHospitalDestination: (caseId, hospitalId) => set((state) => ({ hospitalDestinationByCase: { ...state.hospitalDestinationByCase, [caseId]: hospitalId } })),
}));
