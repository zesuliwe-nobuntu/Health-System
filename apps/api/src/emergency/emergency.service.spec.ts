import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { CASE_TRANSITIONS, CaseStatus, Role } from '@ecp/shared-types';
import { EmergencyService } from './emergency.service';

describe('Case state machine', () => {
  it('rejects invalid forward jump', () => {
    expect(CASE_TRANSITIONS[CaseStatus.RECEIVED]).not.toContain(CaseStatus.TRANSPORTING);
  });
  it('allows the required demo path', () => {
    const path = [CaseStatus.RECEIVED, CaseStatus.CALLBACK_CONFIRMED, CaseStatus.TRIAGED, CaseStatus.ASSIGNED, CaseStatus.ACCEPTED, CaseStatus.DEPARTED, CaseStatus.AT_SCENE, CaseStatus.TRANSPORTING, CaseStatus.AT_HOSPITAL, CaseStatus.HANDOVER_ACCEPTED, CaseStatus.CLOSED];
    for (let i = 0; i < path.length - 1; i++) expect(CASE_TRANSITIONS[path[i]]).toContain(path[i + 1]);
  });
});

describe('EmergencyService guards and transitions', () => {
  let service: EmergencyService;
  let prisma: any;
  let audit: any;
  let encryption: any;

  beforeEach(() => {
    prisma = {
      emergencyCase: { findUnique: jest.fn(), update: jest.fn() },
      caseEvent: { create: jest.fn(), findMany: jest.fn() },
      user: { findUnique: jest.fn() },
    };
    audit = { record: jest.fn().mockResolvedValue(undefined) };
    encryption = { encrypt: jest.fn((v) => v), decrypt: jest.fn((v) => v) };
    service = new EmergencyService(prisma, audit, encryption, { emitToRoom: jest.fn(), emitToCase: jest.fn() } as any);
  });

  it('rejects triage on a closed case', async () => {
    prisma.emergencyCase.findUnique.mockResolvedValue({
      id: 'c1',
      status: CaseStatus.CLOSED,
      priority: 'P1',
    });

    await expect(
      service.setPriority('c1', 'P2', { id: 'u1', role: Role.CALL_HANDLER }),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.emergencyCase.update).not.toHaveBeenCalled();
  });

  it('throws NotFoundException when getting a missing case', async () => {
    prisma.emergencyCase.findUnique.mockResolvedValue(null);
    await expect(
      service.getOne('missing', { id: 'u1', role: Role.CALL_HANDLER }),
    ).rejects.toThrow(NotFoundException);
  });

  it('records staff advice with its author and event time', async () => {
    prisma.emergencyCase.findUnique.mockResolvedValue({ id: 'c1', status: CaseStatus.TRIAGED });
    prisma.caseEvent.create.mockImplementation(({ data }: { data: any }) =>
      Promise.resolve({ id: 'e1', ...data }),
    );

    const result = await service.recordAdvice('c1', '  Keep the patient warm  ', {
      id: 'handler-1',
      role: Role.CALL_HANDLER,
    });

    expect(result).toMatchObject({
      caseId: 'c1',
      type: 'STAFF_ADVICE',
      authorId: 'handler-1',
      payload: { advice: 'Keep the patient warm' },
    });
    expect(result.eventTime).toBeInstanceOf(Date);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ actorId: 'handler-1', action: 'STAFF_ADVICE', entityId: 'c1' }),
    );
  });

  it('reassigns an open case to an active call handler and records the handoff', async () => {
    prisma.emergencyCase.findUnique.mockResolvedValue({ id: 'c1', ownerId: 'handler-old', status: CaseStatus.TRIAGED });
    prisma.user.findUnique.mockResolvedValue({ id: 'handler-new', role: Role.CALL_HANDLER, active: true, fullName: 'New Handler' });
    prisma.emergencyCase.update.mockImplementation(({ data }: { data: any }) => Promise.resolve({ id: 'c1', ...data }));

    const result = await service.reassignCase('c1', 'handler-new', 'Shift handover', { id: 'supervisor-1', role: Role.CLINICAL_SUPERVISOR });

    expect(result.ownerId).toBe('handler-new');
    expect(prisma.emergencyCase.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'c1' },
      data: expect.objectContaining({ ownerId: 'handler-new', events: { create: expect.objectContaining({ type: 'CASE_REASSIGNED', authorId: 'supervisor-1' }) } }),
    }));
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'CASE_REASSIGNED', entityId: 'c1' }));
  });

  it('blocks ambulance crew from viewing a case not assigned to their vehicle', async () => {
    prisma.emergencyCase.findUnique.mockResolvedValue({
      id: 'c1',
      assignedAmbulanceId: 'amb-2',
      symptoms: ['chest pain'],
      preAlerts: [],
      events: [],
      patient: null,
    });

    await expect(
      service.getOne('c1', { id: 'crew-1', role: Role.AMBULANCE_CREW, ambulanceId: 'amb-1' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('redacts clinical fields for hospital reception on getOne', async () => {
    prisma.emergencyCase.findUnique.mockResolvedValue({
      id: 'c1',
      assignedAmbulanceId: 'amb-1',
      symptoms: ['severe bleeding'],
      preAlerts: [{ id: 'pa1', requiredService: 'MATERNITY', clinicalSummary: 'Sensitive summary' }],
      events: [{ id: 'e1', type: 'CLINICAL', payload: { diagnosis: 'Pre-eclampsia', etaMinutes: 5 } }],
      patient: { id: 'p1', fullName: 'enc-name', temporary: true, verified: false },
    });

    const result: any = await service.getOne('c1', {
      id: 'rec-1',
      role: Role.HOSPITAL_RECEPTION,
    });

    expect(result.symptoms).toEqual([]);
    expect(result.preAlerts[0].clinicalSummary).toBeUndefined();
    expect(result.events[0].payload).toEqual({ etaMinutes: 5 });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'CASE_VIEW', entityId: 'c1', actorId: 'rec-1' }),
    );
  });
});
