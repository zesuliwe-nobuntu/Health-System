import { Priority } from '@ecp/shared-types';

export type CareAreaState = 'READY' | 'PREPARING' | 'UNAVAILABLE' | 'UNCONFIRMED';

export type MockHospitalCase = {
  id: string;
  caseNumber: string;
  priority: Priority;
  priorityUpdatedAt: string;
  etaMinutes: number;
  etaUpdatedAt: string;
  requiredService: string;
  requiredServiceUpdatedAt: string;
  preAlertStatus: 'PENDING' | 'ACKNOWLEDGED';
  preAlertSentAt: string;
  acknowledgedAt: string | null;
  receivingClinician: string | null;
  careArea: string;
  careAreaState: CareAreaState;
  careAreaLastConfirmedAt: string | null;
  arrivalAt: string | null;
  arrivalRecordedBy: string | null;
  handoverAt: string | null;
  handoverRecordedBy: string | null;
  unresolvedIssues?: string;
  nextResponsibleTeam?: string;
  updatedAt: string;
};

// Mock operational arrival data only; patient names and clinical summaries are intentionally absent.
export function createMockHospitalCases(now = Date.now()): MockHospitalCase[] {
  const minutesAgo = (minutes: number) => new Date(now - minutes * 60_000).toISOString();
  return [
    {
      id: 'demo-hospital-case-2081', caseNumber: 'ECP-DEMO-2081', priority: Priority.P1,
      priorityUpdatedAt: minutesAgo(8), etaMinutes: 8, etaUpdatedAt: minutesAgo(2),
      requiredService: 'Emergency assessment', requiredServiceUpdatedAt: minutesAgo(8),
      preAlertStatus: 'PENDING', preAlertSentAt: minutesAgo(8), acknowledgedAt: null, receivingClinician: null,
      careArea: 'Acute care bay 2', careAreaState: 'PREPARING', careAreaLastConfirmedAt: minutesAgo(72),
      arrivalAt: null, arrivalRecordedBy: null, handoverAt: null, handoverRecordedBy: null, updatedAt: minutesAgo(2),
    },
    {
      id: 'demo-hospital-case-2080', caseNumber: 'ECP-DEMO-2080', priority: Priority.P2,
      priorityUpdatedAt: minutesAgo(16), etaMinutes: 14, etaUpdatedAt: minutesAgo(4),
      requiredService: 'Maternity assessment', requiredServiceUpdatedAt: minutesAgo(16),
      preAlertStatus: 'ACKNOWLEDGED', preAlertSentAt: minutesAgo(16), acknowledgedAt: minutesAgo(12), receivingClinician: 'Demo Clinician A',
      careArea: 'Family care area', careAreaState: 'READY', careAreaLastConfirmedAt: minutesAgo(9),
      arrivalAt: null, arrivalRecordedBy: null, handoverAt: null, handoverRecordedBy: null, updatedAt: minutesAgo(4),
    },
    {
      id: 'demo-hospital-case-2079', caseNumber: 'ECP-DEMO-2079', priority: Priority.P2,
      priorityUpdatedAt: minutesAgo(39), etaMinutes: 0, etaUpdatedAt: minutesAgo(5),
      requiredService: 'Emergency assessment', requiredServiceUpdatedAt: minutesAgo(39),
      preAlertStatus: 'ACKNOWLEDGED', preAlertSentAt: minutesAgo(39), acknowledgedAt: minutesAgo(33), receivingClinician: 'Demo Clinician B',
      careArea: 'Acute care bay 1', careAreaState: 'READY', careAreaLastConfirmedAt: minutesAgo(7),
      arrivalAt: minutesAgo(4), arrivalRecordedBy: 'Demo Hospital Reception', handoverAt: null, handoverRecordedBy: null, updatedAt: minutesAgo(4),
    },
    {
      id: 'demo-hospital-case-2078', caseNumber: 'ECP-DEMO-2078', priority: Priority.P3,
      priorityUpdatedAt: minutesAgo(95), etaMinutes: 0, etaUpdatedAt: minutesAgo(92),
      requiredService: 'General emergency care', requiredServiceUpdatedAt: minutesAgo(95),
      preAlertStatus: 'ACKNOWLEDGED', preAlertSentAt: minutesAgo(95), acknowledgedAt: minutesAgo(90), receivingClinician: 'Demo Clinician C',
      careArea: 'Assessment room 3', careAreaState: 'READY', careAreaLastConfirmedAt: minutesAgo(84),
      arrivalAt: minutesAgo(82), arrivalRecordedBy: 'Demo Hospital Reception', handoverAt: minutesAgo(75), handoverRecordedBy: 'Demo Hospital Clinician',
      unresolvedIssues: 'Demo follow-up note for receiving care team.', nextResponsibleTeam: 'Emergency care team', updatedAt: minutesAgo(75),
    },
  ];
}
