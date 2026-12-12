import { CaseStatus, Priority } from '@ecp/shared-types';

export type MockCaseEvent = { id: string; title: string; detail: string; at: string; actor: string };
export type MockCallCentreCase = {
  id: string;
  caseNumber: string;
  status: CaseStatus;
  priority: Priority;
  priorityUpdatedAt: string;
  owner: string | null;
  ownerUpdatedAt: string;
  acknowledgedAt: string | null;
  receivedAt: string;
  caller: { value: string; updatedAt: string };
  callback: { value: string; confirmed: boolean; updatedAt: string };
  pickup: { value: string; confirmed: boolean; updatedAt: string };
  symptoms: { value: string; updatedAt: string };
  medicalInfo: { value: string; updatedAt: string };
  advice: { value: string; updatedAt: string } | null;
  timeline: MockCaseEvent[];
};

// Build timestamps relative to now so the demo always includes both fresh and visibly stale records.
export function createMockCases(now = Date.now()): MockCallCentreCase[] {
  const minutesAgo = (minutes: number) => new Date(now - minutes * 60_000).toISOString();
  return [
    {
      id: 'demo-case-1042', caseNumber: 'ECP-DEMO-1042', status: CaseStatus.CALLBACK_CONFIRMED,
      priority: Priority.P2, priorityUpdatedAt: minutesAgo(2), owner: 'Demo Call Handler', ownerUpdatedAt: minutesAgo(2),
      acknowledgedAt: minutesAgo(3), receivedAt: minutesAgo(4),
      caller: { value: 'Demo caller A', updatedAt: minutesAgo(4) },
      callback: { value: '000 000 0101', confirmed: true, updatedAt: minutesAgo(3) },
      pickup: { value: 'Demo pickup point, Mamelodi East', confirmed: false, updatedAt: minutesAgo(3) },
      symptoms: { value: 'Caller reports feeling faint and asks for assistance.', updatedAt: minutesAgo(4) },
      medicalInfo: { value: 'Caller reports no known allergies. No other medical details provided.', updatedAt: minutesAgo(4) },
      advice: null,
      timeline: [{ id: 'e1', title: 'Help request received', detail: 'Synthetic demo request entered the queue.', at: minutesAgo(4), actor: 'Demo system' }, { id: 'e2', title: 'Callback confirmed', detail: 'The demo callback number was confirmed by staff.', at: minutesAgo(3), actor: 'Demo Call Handler' }],
    },
    {
      id: 'demo-case-1041', caseNumber: 'ECP-DEMO-1041', status: CaseStatus.RECEIVED,
      priority: Priority.P1, priorityUpdatedAt: minutesAgo(12), owner: null, ownerUpdatedAt: minutesAgo(12),
      acknowledgedAt: null, receivedAt: minutesAgo(13),
      caller: { value: 'Demo caller B', updatedAt: minutesAgo(13) },
      callback: { value: '000 000 0102', confirmed: false, updatedAt: minutesAgo(13) },
      pickup: { value: 'Demo location, near a community hall', confirmed: false, updatedAt: minutesAgo(13) },
      symptoms: { value: 'Caller reports a fall and pain in one leg.', updatedAt: minutesAgo(13) },
      medicalInfo: { value: 'Medical history not provided by caller.', updatedAt: minutesAgo(13) },
      advice: null,
      timeline: [{ id: 'e3', title: 'Help request received', detail: 'Awaiting staff review and confirmation.', at: minutesAgo(13), actor: 'Demo system' }],
    },
    {
      id: 'demo-case-1040', caseNumber: 'ECP-DEMO-1040', status: CaseStatus.TRIAGED,
      priority: Priority.P3, priorityUpdatedAt: minutesAgo(1), owner: 'Demo Call Handler', ownerUpdatedAt: minutesAgo(5),
      acknowledgedAt: minutesAgo(8), receivedAt: minutesAgo(10),
      caller: { value: 'Demo caller C', updatedAt: minutesAgo(10) },
      callback: { value: '000 000 0103', confirmed: true, updatedAt: minutesAgo(8) },
      pickup: { value: 'Demo pickup point, near a marked entrance', confirmed: true, updatedAt: minutesAgo(7) },
      symptoms: { value: 'Caller describes a minor burn and requests advice.', updatedAt: minutesAgo(9) },
      medicalInfo: { value: 'Caller reports taking a regular prescription medicine; details not recorded.', updatedAt: minutesAgo(9) },
      advice: { value: 'Demo: remain available by phone while staff review the request.', updatedAt: minutesAgo(6) },
      timeline: [{ id: 'e4', title: 'Request received', detail: 'Synthetic demo request entered the queue.', at: minutesAgo(10), actor: 'Demo system' }, { id: 'e5', title: 'Staff review recorded', detail: 'Demo triage and advice were added.', at: minutesAgo(6), actor: 'Demo Call Handler' }],
    },
  ];
}
