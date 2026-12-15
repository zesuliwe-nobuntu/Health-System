import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { BedReadiness } from '@ecp/shared-types';
import { HospitalService } from './hospital.service';

describe('HospitalService (BE-HOSP-01)', () => {
  let service: HospitalService;
  let prisma: any;
  let audit: any;
  let realtime: any;
  let escalation: any;

  const actor = { id: 'user-1', role: 'SYSTEM_ADMIN' };

  beforeEach(() => {
    prisma = {
      hospital: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      ward: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      bed: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      preAlert: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
        update: jest.fn(),
      },
      emergencyCase: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      caseEvent: {
        create: jest.fn(),
      },
      user: {
        findFirst: jest.fn(),
      },
      $transaction: jest.fn().mockImplementation(async (fn: any) => {
        // Execute the transaction callback with the mock prisma context
        return fn(prisma);
      }),
    };
    audit = { record: jest.fn().mockResolvedValue(undefined) };
    realtime = { emitToRoom: jest.fn(), emitToCase: jest.fn() };
    escalation = { createAlert: jest.fn(), acknowledgePreAlert: jest.fn() };
    service = new HospitalService(prisma, audit, realtime, escalation);
  });

  it('creates a hospital and records an audit entry', async () => {
    prisma.hospital.create.mockResolvedValue({ id: 'h1', name: 'Groote Schuur', services: ['TRAUMA'] });
    const res = await service.createHospital({ name: 'Groote Schuur', services: ['TRAUMA'] }, actor);
    expect(res.id).toBe('h1');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'HOSPITAL_CREATED', entityId: 'h1' }));
  });

  it('throws NotFoundException when getting a missing hospital', async () => {
    prisma.hospital.findUnique.mockResolvedValue(null);
    await expect(service.getHospital('missing')).rejects.toThrow(NotFoundException);
  });

  it('lists pre-alerts for the signed-in hospital and hides clinical details from reception', async () => {
    prisma.preAlert.findMany.mockResolvedValue([
      { id: 'pa1', hospitalId: 'h1', clinicalSummary: 'Sensitive detail', status: 'PENDING' },
    ]);

    const result = await service.listPreAlerts({
      id: 'reception-1',
      role: 'HOSPITAL_RECEPTION',
      hospitalId: 'h1',
    });

    expect(prisma.preAlert.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { hospitalId: 'h1' },
    }));
    expect(result[0].clinicalSummary).toBeUndefined();
  });

  it('keeps clinical details visible to clinicians in their hospital', async () => {
    prisma.preAlert.findMany.mockResolvedValue([
      { id: 'pa1', hospitalId: 'h1', clinicalSummary: 'Clinical detail' },
    ]);

    const result = await service.listPreAlerts({
      id: 'clinician-1',
      role: 'CLINICIAN',
      hospitalId: 'h1',
    });

    expect(result[0].clinicalSummary).toBe('Clinical detail');
  });

  it('prevents hospital users from reading another hospital\'s pre-alert', async () => {
    prisma.preAlert.findUnique.mockResolvedValue({ id: 'pa1', hospitalId: 'h2' });

    await expect(service.getPreAlert('pa1', {
      id: 'reception-1',
      role: 'HOSPITAL_RECEPTION',
      hospitalId: 'h1',
    })).rejects.toThrow(ForbiddenException);
  });

  it('lists hospital services', async () => {
    prisma.hospital.findUnique.mockResolvedValue({ id: 'h1', name: 'Groote Schuur', services: ['TRAUMA', 'CARDIAC'] });
    const res = await service.listHospitalServices('h1');
    expect(res.services).toEqual(['TRAUMA', 'CARDIAC']);
  });

  it('creates a ward under an existing hospital', async () => {
    prisma.hospital.findUnique.mockResolvedValue({ id: 'h1' });
    prisma.ward.create.mockResolvedValue({ id: 'w1', hospitalId: 'h1', name: 'Trauma Unit' });
    const res = await service.createWard('h1', { name: 'Trauma Unit' }, actor);
    expect(res.id).toBe('w1');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'WARD_CREATED', entityId: 'w1' }));
  });

  it('prevents creating a READY bed without assigned staff', async () => {
    prisma.ward.findUnique.mockResolvedValue({ id: 'w1' });
    await expect(
      service.createBed('w1', { label: 'Bay 1', staffed: false, readiness: BedReadiness.READY }, actor),
    ).rejects.toThrow(BadRequestException);
  });

  it('prevents removing staff from a READY bed', async () => {
    prisma.bed.findUnique.mockResolvedValue({ id: 'b1', staffed: true, readiness: BedReadiness.READY });
    await expect(service.updateBed('b1', { staffed: false }, actor)).rejects.toThrow(BadRequestException);
  });

  it('updates bed readiness via updateBed when staffed', async () => {
    prisma.bed.findUnique.mockResolvedValue({ id: 'b1', label: 'Bay 1', staffed: true, readiness: BedReadiness.PREPARING });
    prisma.bed.update.mockResolvedValue({ id: 'b1', label: 'Bay 1', staffed: true, readiness: BedReadiness.READY, lastConfirmedAt: new Date() });
    const res = await service.updateBed('b1', { readiness: BedReadiness.READY }, actor);
    expect(res.readiness).toBe(BedReadiness.READY);
    expect(realtime.emitToRoom).toHaveBeenCalledWith('dispatch', 'bed.updated', res);
  });

  it('prevents marking a bed READY when not staffed', async () => {
    prisma.bed.findUnique.mockResolvedValue({ id: 'b1', staffed: false, readiness: BedReadiness.UNAVAILABLE });
    await expect(service.setBedReadiness('b1', BedReadiness.READY, actor)).rejects.toThrow(BadRequestException);
  });

  it('marks a staffed bed READY, records audit, and emits realtime event', async () => {
    prisma.bed.findUnique.mockResolvedValue({ id: 'b1', staffed: true, readiness: BedReadiness.PREPARING });
    prisma.bed.update.mockResolvedValue({ id: 'b1', staffed: true, readiness: BedReadiness.READY, lastConfirmedAt: new Date() });
    const res = await service.setBedReadiness('b1', BedReadiness.READY, actor);
    expect(res.readiness).toBe(BedReadiness.READY);
    expect(res.isStale).toBe(false);
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'BED_READINESS', entityId: 'b1' }));
    expect(realtime.emitToRoom).toHaveBeenCalledWith('dispatch', 'bed.updated', res);
  });

  it('flags beds with null or expired lastConfirmedAt as stale', () => {
    const now = new Date('2026-12-08T12:00:00Z');
    const old = new Date('2026-12-08T10:30:00Z');
    const fresh = new Date('2026-12-08T11:30:00Z');
    expect(service.isBedStale(null, now)).toBe(true);
    expect(service.isBedStale(old, now)).toBe(true);
    expect(service.isBedStale(fresh, now)).toBe(false);
  });

  it('lists stale beds with isStale flag', async () => {
    prisma.bed.findMany.mockResolvedValue([
      { id: 'b1', label: 'Bay 1', lastConfirmedAt: null, ward: { id: 'w1', hospitalId: 'h1' } },
    ]);
    const res = await service.listStaleBeds('h1');
    expect(res).toHaveLength(1);
    expect(res[0].isStale).toBe(true);
  });

  // ── Readiness transition state machine ───────────────────────────────────
  it('allows valid readiness transitions', () => {
    expect(service.isValidReadinessTransition(BedReadiness.UNAVAILABLE, BedReadiness.REQUESTED)).toBe(true);
    expect(service.isValidReadinessTransition(BedReadiness.REQUESTED,   BedReadiness.ALLOCATED)).toBe(true);
    expect(service.isValidReadinessTransition(BedReadiness.ALLOCATED,   BedReadiness.PREPARING)).toBe(true);
    expect(service.isValidReadinessTransition(BedReadiness.PREPARING,   BedReadiness.READY)).toBe(true);
    expect(service.isValidReadinessTransition(BedReadiness.READY,       BedReadiness.UNAVAILABLE)).toBe(true);
  });

  it('rejects invalid readiness transitions', () => {
    expect(service.isValidReadinessTransition(BedReadiness.UNAVAILABLE, BedReadiness.READY)).toBe(false);
    expect(service.isValidReadinessTransition(BedReadiness.REQUESTED,   BedReadiness.READY)).toBe(false);
    expect(service.isValidReadinessTransition(BedReadiness.PREPARING,   BedReadiness.ALLOCATED)).toBe(false);
  });

  it('rejects an out-of-sequence readiness change via setBedReadiness', async () => {
    prisma.bed.findUnique.mockResolvedValue({ id: 'b1', staffed: false, readiness: BedReadiness.UNAVAILABLE });
    // UNAVAILABLE → PREPARING is not an allowed step
    await expect(service.setBedReadiness('b1', BedReadiness.PREPARING, actor)).rejects.toThrow(BadRequestException);
  });

  it('rejects an out-of-sequence readiness change via updateBed', async () => {
    prisma.bed.findUnique.mockResolvedValue({ id: 'b1', staffed: true, readiness: BedReadiness.UNAVAILABLE });
    // UNAVAILABLE → READY skips the intermediate states
    await expect(service.updateBed('b1', { readiness: BedReadiness.READY }, actor)).rejects.toThrow(BadRequestException);
  });

  it('allows UNAVAILABLE → REQUESTED transition', async () => {
    prisma.bed.findUnique.mockResolvedValue({ id: 'b1', staffed: false, readiness: BedReadiness.UNAVAILABLE, label: 'Bay 1', responsiblePerson: null });
    prisma.bed.update.mockResolvedValue({ id: 'b1', staffed: false, readiness: BedReadiness.REQUESTED, lastConfirmedAt: new Date(), label: 'Bay 1', responsiblePerson: 'user-1' });
    const res = await service.setBedReadiness('b1', BedReadiness.REQUESTED, actor);
    expect(res.readiness).toBe(BedReadiness.REQUESTED);
  });
  it('records arrival when status is TRANSPORTING', async () => {
    prisma.emergencyCase.findUnique.mockResolvedValue({ id: 'c1', status: 'TRANSPORTING' });
    prisma.emergencyCase.update.mockResolvedValue({ id: 'c1', status: 'AT_HOSPITAL' });
    const res = await service.recordArrival('c1', actor);
    expect(res.status).toBe('AT_HOSPITAL');
    expect(realtime.emitToCase).toHaveBeenCalledWith('c1', 'case.updated', res);
  });

  it('rejects arrival when status is already AT_HOSPITAL', async () => {
    prisma.emergencyCase.findUnique.mockResolvedValue({ id: 'c1', status: 'AT_HOSPITAL' });
    await expect(service.recordArrival('c1', actor)).rejects.toThrow(BadRequestException);
  });

  it('rejects arrival when status is not TRANSPORTING', async () => {
    prisma.emergencyCase.findUnique.mockResolvedValue({ id: 'c1', status: 'ASSESSED' });
    await expect(service.recordArrival('c1', actor)).rejects.toThrow(BadRequestException);
  });

  // ── Issue 4: acknowledge cancels the escalation timer ────────────────────
  it('cancels the pre-alert escalation timer on acknowledgement', async () => {
    prisma.preAlert.findUnique.mockResolvedValue({ id: 'pa1', caseId: 'c1' });
    prisma.preAlert.update.mockResolvedValue({ id: 'pa1', caseId: 'c1', status: 'ACKNOWLEDGED' });
    prisma.caseEvent.create.mockResolvedValue({});
    await service.acknowledgePreAlert('pa1', { receivingClinician: 'Dr Smith' }, actor);
    expect(escalation.acknowledgePreAlert).toHaveBeenCalledWith('pa1');
  });

  // ── Issue 3: pre-alert uses duty coordinator as escalation owner ──────────
  it('hides clinical details from reception acknowledgement responses and events', async () => {
    prisma.preAlert.findUnique.mockResolvedValue({ id: 'pa1', caseId: 'c1' });
    prisma.preAlert.update.mockResolvedValue({
      id: 'pa1', caseId: 'c1', status: 'ACKNOWLEDGED', clinicalSummary: 'Sensitive details',
    });
    prisma.caseEvent.create.mockResolvedValue({});

    const result = await service.acknowledgePreAlert(
      'pa1',
      { receivingClinician: 'Dr Smith' },
      { id: 'reception-1', role: 'HOSPITAL_RECEPTION' },
    );

    expect(result).not.toHaveProperty('clinicalSummary');
    for (const [, event, payload] of realtime.emitToRoom.mock.calls) {
      if (event === 'prealert.acknowledged') expect(payload).not.toHaveProperty('clinicalSummary');
    }
  });

  it('sends pre-alert escalation with the hospital duty coordinator as owner', async () => {
    prisma.preAlert.findFirst = jest.fn().mockResolvedValue(null);
    prisma.user.findFirst = jest.fn().mockResolvedValue({ id: 'dc-1' });
    prisma.preAlert.create.mockResolvedValue({
      id: 'pa1', caseId: 'c1', hospitalId: 'h1', clinicalSummary: 'Sensitive details',
    });
    prisma.emergencyCase.update.mockResolvedValue({});
    await service.preAlert('c1', { hospitalId: 'h1', requiredService: 'TRAUMA', clinicalSummary: 'head injury', priority: 'P1' as any }, actor);
    expect(prisma.preAlert.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ ownerId: 'dc-1' }),
    }));
    const createdAlertEvent = realtime.emitToRoom.mock.calls.find(
      ([room, event]: [string, string]) => room === 'hospital:h1' && event === 'prealert.created',
    );
    expect(createdAlertEvent?.[2]).not.toHaveProperty('clinicalSummary');
    expect(escalation.createAlert).toHaveBeenCalledWith(
      expect.objectContaining({ ownerId: 'dc-1', kind: 'HOSPITAL_PREALERT' }),
    );
  });

  it('sends pre-alert escalation with null owner when no duty coordinator found', async () => {
    prisma.preAlert.findFirst = jest.fn().mockResolvedValue(null);
    prisma.user.findFirst = jest.fn().mockResolvedValue(null);
    prisma.preAlert.create.mockResolvedValue({ id: 'pa1', caseId: 'c1', hospitalId: 'h1' });
    prisma.emergencyCase.update.mockResolvedValue({});
    await service.preAlert('c1', { hospitalId: 'h1', requiredService: 'TRAUMA', clinicalSummary: 'head injury', priority: 'P1' as any }, actor);
    expect(escalation.createAlert).toHaveBeenCalledWith(
      expect.objectContaining({ ownerId: null, kind: 'HOSPITAL_PREALERT' }),
    );
  });

  it('rejects a duplicate pre-alert when one is already PENDING for the case', async () => {
    prisma.preAlert.findFirst = jest.fn().mockResolvedValue({ id: 'pa-existing', status: 'PENDING' });
    await expect(
      service.preAlert('c1', { hospitalId: 'h1', requiredService: 'TRAUMA', clinicalSummary: 'head injury', priority: 'P1' as any }, actor),
    ).rejects.toThrow(BadRequestException);
  });
});
