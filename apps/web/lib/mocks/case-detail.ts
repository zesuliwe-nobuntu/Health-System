import { CaseStatus, Priority } from '@ecp/shared-types';

// This shape mirrors the information the case-detail UI needs, without a database.
export type CaseTimelineEntry = {
  time: string;
  title: string;
  detail: string;
  actor: string;
};

export type CaseDetail = {
  caseNumber: string;
  status: CaseStatus;
  priority: Priority;
  receivedAt: string;
  callbackNumber: string;
  callerName: string;
  location: string;
  landmark: string;
  accessNotes: string;
  reportedConcern: string;
  timeline: CaseTimelineEntry[];
};

// Synthetic example data for development and presentation only.
export const mockCaseDetail: CaseDetail = {
  caseNumber: 'ECP-DEMO-0042',
  status: CaseStatus.CALLBACK_CONFIRMED,
  priority: Priority.P2,
  receivedAt: '09:42',
  callbackNumber: '000 000 0000',
  callerName: 'Demo caller',
  location: 'Mock location, Mamelodi East',
  landmark: 'Demo landmark near the main road',
  accessNotes: 'Mock access note: use the front entrance and ask for the demo contact.',
  reportedConcern: 'Synthetic caller description for demonstrating the case-detail layout.',
  timeline: [
    {
      time: '09:42',
      title: 'Help request received',
      detail: 'The request was recorded and added to the team queue.',
      actor: 'System record',
    },
    {
      time: '09:46',
      title: 'Callback confirmed',
      detail: 'A staff member confirmed the callback number with the caller.',
      actor: 'Call handler',
    },
    {
      time: '09:49',
      title: 'Awaiting staff review',
      detail: 'The care team can review the reported details and decide next steps.',
      actor: 'Care team',
    },
  ],
};
