export enum CaseStatus {
  RECEIVED = 'RECEIVED', CALLBACK_CONFIRMED = 'CALLBACK_CONFIRMED', TRIAGED = 'TRIAGED',
  ASSIGNED = 'ASSIGNED', ACCEPTED = 'ACCEPTED', DEPARTED = 'DEPARTED', AT_SCENE = 'AT_SCENE',
  ASSESSED = 'ASSESSED', TRANSPORTING = 'TRANSPORTING', AT_HOSPITAL = 'AT_HOSPITAL',
  HANDOVER_ACCEPTED = 'HANDOVER_ACCEPTED', CLOSED = 'CLOSED',
}
export enum Priority { P1 = 'P1', P2 = 'P2', P3 = 'P3' }
export enum Role {
  PATIENT = 'PATIENT', CALL_HANDLER = 'CALL_HANDLER', CLINICAL_SUPERVISOR = 'CLINICAL_SUPERVISOR',
  AMBULANCE_CREW = 'AMBULANCE_CREW', HOSPITAL_RECEPTION = 'HOSPITAL_RECEPTION', CLINICIAN = 'CLINICIAN',
  DUTY_COORDINATOR = 'DUTY_COORDINATOR', WARD_MANAGER = 'WARD_MANAGER', SYSTEM_ADMIN = 'SYSTEM_ADMIN',
}
export enum AmbulanceStatus {
  AVAILABLE = 'AVAILABLE',
  ASSIGNED = 'ASSIGNED',
  TRAVELLING = 'TRAVELLING',
  AT_SCENE = 'AT_SCENE',
  ASSESSING = 'ASSESSING',
  TRANSPORTING = 'TRANSPORTING',
  AT_HOSPITAL = 'AT_HOSPITAL',
  CLEANING = 'CLEANING',
  OFF_DUTY = 'OFF_DUTY',
}
export enum BedReadiness { REQUESTED = 'REQUESTED', ALLOCATED = 'ALLOCATED', PREPARING = 'PREPARING', READY = 'READY', UNAVAILABLE = 'UNAVAILABLE' }
export enum AssignmentStatus { PENDING = 'PENDING', ACCEPTED = 'ACCEPTED', DECLINED = 'DECLINED', TIMED_OUT = 'TIMED_OUT', CANCELLED = 'CANCELLED' }

export const CASE_TRANSITIONS: Record<CaseStatus, CaseStatus[]> = {
  [CaseStatus.RECEIVED]: [CaseStatus.CALLBACK_CONFIRMED, CaseStatus.CLOSED],
  [CaseStatus.CALLBACK_CONFIRMED]: [CaseStatus.TRIAGED, CaseStatus.CLOSED],
  [CaseStatus.TRIAGED]: [CaseStatus.ASSIGNED, CaseStatus.CLOSED],
  [CaseStatus.ASSIGNED]: [CaseStatus.ACCEPTED, CaseStatus.TRIAGED, CaseStatus.CLOSED],
  [CaseStatus.ACCEPTED]: [CaseStatus.DEPARTED, CaseStatus.TRIAGED, CaseStatus.CLOSED],
  [CaseStatus.DEPARTED]: [CaseStatus.AT_SCENE, CaseStatus.CLOSED],
  [CaseStatus.AT_SCENE]: [CaseStatus.ASSESSED, CaseStatus.TRANSPORTING, CaseStatus.CLOSED],
  [CaseStatus.ASSESSED]: [CaseStatus.TRANSPORTING, CaseStatus.CLOSED],
  [CaseStatus.TRANSPORTING]: [CaseStatus.AT_HOSPITAL, CaseStatus.CLOSED],
  [CaseStatus.AT_HOSPITAL]: [CaseStatus.HANDOVER_ACCEPTED],
  [CaseStatus.HANDOVER_ACCEPTED]: [CaseStatus.CLOSED],
  [CaseStatus.CLOSED]: [],
};

export interface CreateEmergencyRequestDto {
  callbackNumber: string;
  symptoms?: string[];
  latitude: number;
  longitude: number;
  accuracyMeters?: number;
  address?: string;
  landmark?: string;
  building?: string;
  floor?: string;
  accessDirections?: string;
  onBehalfOf?: string;
  patientName?: string;
}
export interface PreAlertDto { hospitalId: string; requiredService: string; clinicalSummary: string; priority: Priority; etaMinutes?: number; }
export interface HandoverDto { receivingClinician: string; unresolvedIssues?: string; nextResponsibleTeam?: string; }
