import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { EncryptionService } from '../common/encryption.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { CaseStatus, CreateEmergencyRequestDto, CASE_TRANSITIONS, Role } from '@ecp/shared-types';

@Injectable()
export class EmergencyService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private encryption: EncryptionService,
    private realtime: RealtimeGateway,
  ) {}

  private async nextCaseNumber(region: string) {
    const counter = await this.prisma.caseCounter.upsert({
      where: { region },
      update: { value: { increment: 1 } },
      create: { region, value: 1 },
    });
    return 'EC-' + new Date().getUTCFullYear() + '-' + String(counter.value).padStart(6, '0');
  }

  async createRequest(dto: CreateEmergencyRequestDto, actor?: { id: string; role: string }) {
    if (!dto.callbackNumber || dto.latitude == null || dto.longitude == null) {
      throw new BadRequestException({
        code: 'MISSING_MINIMUM',
        message: 'callbackNumber and location are required',
      });
    }

    const caseNumber = await this.nextCaseNumber('GP');
    const handler = await this.prisma.user.findFirst({
      where: { role: 'CALL_HANDLER', active: true },
    });

    const owner =
      actor?.role === 'CALL_HANDLER'
        ? { connect: { id: actor.id } }
        : handler
          ? { connect: { id: handler.id } }
          : undefined;

    const patientName = dto.patientName ?? dto.onBehalfOf;

    const c = await this.prisma.emergencyCase.create({
      data: {
        caseNumber,
        callbackNumber: dto.callbackNumber,
        symptoms: dto.symptoms ?? [],
        latitude: dto.latitude,
        longitude: dto.longitude,
        accuracyMeters: dto.accuracyMeters,
        address: dto.address,
        landmark: dto.landmark,
        building: dto.building,
        floor: dto.floor,
        accessDirections: dto.accessDirections,
        owner: owner as any,
        patient: patientName
          ? { create: { temporary: true, fullName: this.encryption.encrypt(patientName) } }
          : undefined,
        events: {
          create: {
            type: 'REQUEST_CREATED',
            authorId: actor?.id,
            eventTime: new Date(),
          },
        },
      },
      include: { events: true },
    });

    await this.audit.record({
      actorId: actor?.id,
      action: 'CASE_CREATE',
      entity: 'EmergencyCase',
      entityId: c.id,
      after: { caseNumber },
    });

    return c;
  }

  async transition(
    caseId: string,
    to: CaseStatus,
    actor?: { id: string; role: string },
    eventType = 'STATUS_CHANGE',
  ) {
    const c = await this.prisma.emergencyCase.findUnique({ where: { id: caseId } });

    if (!c) {
      throw new NotFoundException({ code: 'CASE_NOT_FOUND', message: 'Case not found' });
    }

    const allowed = CASE_TRANSITIONS[c.status as CaseStatus] ?? [];

    if (!allowed.includes(to)) {
      throw new BadRequestException({
        code: 'INVALID_TRANSITION',
        message: c.status + ' -> ' + to + ' not allowed',
      });
    }

    const updated = await this.prisma.emergencyCase.update({
      where: { id: caseId },
      data: {
        status: to,
        closedAt: to === CaseStatus.CLOSED ? new Date() : undefined,
        events: {
          create: {
            type: eventType,
            authorId: actor?.id,
            eventTime: new Date(),
            payload: { from: c.status, to },
          },
        },
      },
    });

    await this.audit.record({
      actorId: actor?.id,
      action: 'CASE_STATUS',
      entity: 'EmergencyCase',
      entityId: caseId,
      before: { status: c.status },
      after: { status: to },
    });

    return updated;
  }

  async setPriority(caseId: string, priority: 'P1' | 'P2' | 'P3', actor: { id: string; role: string }) {
    if (!['CALL_HANDLER', 'CLINICAL_SUPERVISOR', 'DUTY_COORDINATOR'].includes(actor.role)) {
      throw new BadRequestException({
        code: 'NOT_AUTHORISED',
        message: 'Only authorised roles may triage',
      });
    }

    const existing = await this.prisma.emergencyCase.findUnique({ where: { id: caseId } });
    if (!existing) {
      throw new NotFoundException({ code: 'CASE_NOT_FOUND', message: 'Case not found' });
    }

    const allowed = CASE_TRANSITIONS[existing.status as CaseStatus] ?? [];
    if (existing.status !== CaseStatus.TRIAGED && !allowed.includes(CaseStatus.TRIAGED)) {
      throw new BadRequestException({
        code: 'INVALID_TRANSITION',
        message: `${existing.status} -> ${CaseStatus.TRIAGED} not allowed`,
      });
    }

    const c = await this.prisma.emergencyCase.update({
      where: { id: caseId },
      data: {
        priority,
        status: CaseStatus.TRIAGED,
        events: {
          create: {
            type: 'TRIAGE',
            authorId: actor.id,
            eventTime: new Date(),
            payload: { priority },
          },
        },
      },
    });

    await this.audit.record({
      actorId: actor.id,
      action: 'CASE_TRIAGE',
      entity: 'EmergencyCase',
      entityId: caseId,
      before: { priority: existing.priority, status: existing.status },
      after: { priority, status: CaseStatus.TRIAGED },
    });

    return c;
  }

  async confirmCallback(caseId: string, actor: { id: string; role: string }) {
    return this.transition(caseId, CaseStatus.CALLBACK_CONFIRMED, actor, 'CALLBACK_CONFIRMED');
  }

  /** Save advice as a case timeline event with its staff author and audit record. */
  async recordAdvice(caseId: string, advice: string, actor: { id: string; role: string }) {
    const sanitizedAdvice = advice.trim();
    if (!sanitizedAdvice) {
      throw new BadRequestException({
        code: 'INVALID_ADVICE',
        message: 'Advice must contain non-whitespace text',
      });
    }
    const existing = await this.prisma.emergencyCase.findUnique({
      where: { id: caseId },
      select: { id: true, status: true },
    });
    if (!existing) throw new NotFoundException({ code: 'CASE_NOT_FOUND', message: 'Case not found' });
    if (existing.status === CaseStatus.CLOSED) {
      throw new BadRequestException({ code: 'CASE_CLOSED', message: 'Advice cannot be added to a closed case' });
    }
    const eventTime = new Date();
    const event = await this.prisma.caseEvent.create({
      data: {
        caseId,
        type: 'STAFF_ADVICE',
        authorId: actor.id,
        eventTime,
        payload: { advice: sanitizedAdvice },
      },
    });
    await this.audit.record({ actorId: actor.id, action: 'STAFF_ADVICE', entity: 'EmergencyCase', entityId: caseId });
    return event;
  }

  /** Reassigns an open case to an active call handler and records the handoff. */
  async reassignCase(caseId: string, ownerId: string, reason: string, actor: { id: string; role: string }) {
    const trimmedReason = reason?.trim() ?? '';
    if (trimmedReason.length < 5) throw new BadRequestException({ code: 'INVALID_REASON', message: 'A reassignment reason of at least 5 characters is required' });
    const [existing, nextOwner] = await Promise.all([
      this.prisma.emergencyCase.findUnique({ where: { id: caseId }, select: { id: true, ownerId: true, status: true } }),
      this.prisma.user.findUnique({ where: { id: ownerId }, select: { id: true, role: true, active: true, fullName: true } }),
    ]);
    if (!existing) throw new NotFoundException({ code: 'CASE_NOT_FOUND', message: 'Case not found' });
    if (existing.status === CaseStatus.CLOSED) throw new BadRequestException({ code: 'CASE_CLOSED', message: 'A closed case cannot be reassigned' });
    if (!nextOwner || !nextOwner.active || nextOwner.role !== Role.CALL_HANDLER) throw new BadRequestException({ code: 'INVALID_CASE_OWNER', message: 'The new owner must be an active call handler' });
    if (existing.ownerId === ownerId) throw new BadRequestException({ code: 'OWNER_UNCHANGED', message: 'The case already has this owner' });
    const eventTime = new Date();
    const updated = await this.prisma.emergencyCase.update({
      where: { id: caseId },
      data: { ownerId, events: { create: { type: 'CASE_REASSIGNED', authorId: actor.id, eventTime, payload: { previousOwnerId: existing.ownerId, ownerId, reason: trimmedReason } } } },
    });
    await this.audit.record({ actorId: actor.id, action: 'CASE_REASSIGNED', entity: 'EmergencyCase', entityId: caseId, before: { ownerId: existing.ownerId }, after: { ownerId, ownerName: nextOwner.fullName }, reason: trimmedReason });
    const update = { caseId, previousOwnerId: existing.ownerId, ownerId, ownerName: nextOwner.fullName, eventTime };
    this.realtime.emitToRoom('dispatch', 'queue.owner-changed', update);
    this.realtime.emitToCase(caseId, 'case.updated', updated);
    return updated;
  }

  private stripClinicalFields(value: any): any {
    if (Array.isArray(value)) {
      return value.map((item) => this.stripClinicalFields(item));
    }

    if (value && typeof value === 'object') {
      return Object.fromEntries(
        Object.entries(value)
          .filter(
            ([key]) =>
              !/clinical|diagnos|symptom|medication|allerg|condition|treatment/i.test(key),
          )
          .map(([key, item]) => [key, this.stripClinicalFields(item)]),
      );
    }

    return value;
  }

  async timeline(caseId: string, actor: { id: string; role: string; ambulanceId?: string }) {
    const c = await this.prisma.emergencyCase.findUnique({
      where: { id: caseId },
      select: { id: true, assignedAmbulanceId: true },
    });
    if (!c) {
      throw new NotFoundException({ code: 'CASE_NOT_FOUND', message: 'Case not found' });
    }
    if (actor.role === Role.AMBULANCE_CREW && c.assignedAmbulanceId !== actor.ambulanceId) {
      throw new ForbiddenException({
        code: 'NOT_YOUR_CASE',
        message: 'Crew can only view timelines for cases assigned to their ambulance',
      });
    }
    const events = await this.prisma.caseEvent.findMany({
      where: { caseId },
      orderBy: { eventTime: 'asc' },
    });

    return events.map((e) => {
      const payload =
        actor.role === Role.HOSPITAL_RECEPTION && e.payload
          ? this.stripClinicalFields(e.payload)
          : e.payload;

      return {
        id: e.id,
        type: e.type,
        payload,
        authorId: e.authorId,
        eventTime: e.eventTime,
        uploadTime: e.uploadTime,
        offline: e.offline,
      };
    });
  }

  listQueue() {
    return this.prisma.emergencyCase.findMany({
      where: { status: { not: CaseStatus.CLOSED } },
      orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
      include: {
        owner: { select: { id: true, fullName: true } },
        assignedAmbulance: true,
      },
    });
  }

  async claimCase(caseId: string, actor: { id: string; role: string }) {
    if (actor.role !== 'CALL_HANDLER' && actor.role !== 'CLINICAL_SUPERVISOR') {
      throw new BadRequestException({
        code: 'NOT_AUTHORISED',
        message: 'Only call handlers can claim cases',
      });
    }

    const c = await this.prisma.emergencyCase.findUnique({ where: { id: caseId } });

    if (!c) {
      throw new NotFoundException({ code: 'CASE_NOT_FOUND', message: 'Case not found' });
    }

    if (c.ownerId && c.ownerId !== actor.id && actor.role !== 'CLINICAL_SUPERVISOR') {
      throw new BadRequestException({
        code: 'ALREADY_OWNED',
        message: 'Case is already owned by another operator',
      });
    }

    const updated = await this.prisma.emergencyCase.update({
      where: { id: caseId },
      data: {
        owner: { connect: { id: actor.id } },
        events: {
          create: {
            type: 'CASE_CLAIMED',
            authorId: actor.id,
            eventTime: new Date(),
          },
        },
      },
    });

    await this.audit.record({
      actorId: actor.id,
      action: 'CASE_CLAIM',
      entity: 'EmergencyCase',
      entityId: caseId,
    });

    return updated;
  }

  async getOne(
    id: string,
    actor?: { id: string; role: string; ambulanceId?: string },
    breakGlass = false,
  ) {
    const c = await this.prisma.emergencyCase.findUnique({
      where: { id },
      include: {
        owner: { select: { id: true, fullName: true } },
        assignedAmbulance: true,
        assignments: { include: { ambulance: true } },
        preAlerts: true,
        events: { orderBy: { eventTime: 'asc' } },
        patient: true,
      },
    });

    if (!c) {
      throw new NotFoundException({ code: 'CASE_NOT_FOUND', message: 'Case not found' });
    }

    if (
      actor?.role === Role.AMBULANCE_CREW &&
      !breakGlass &&
      c.assignedAmbulanceId !== actor.ambulanceId
    ) {
      throw new ForbiddenException({
        code: 'NOT_YOUR_CASE',
        message: 'Crew can only view cases assigned to their ambulance',
      });
    }

    if (actor?.id) {
      await this.audit.record({
        actorId: actor.id,
        action: 'CASE_VIEW',
        entity: 'EmergencyCase',
        entityId: id,
      });
    }

    if (c.patient?.fullName) {
      c.patient.fullName = this.encryption.decrypt(c.patient.fullName);
    }

    if (actor?.role === Role.HOSPITAL_RECEPTION) {
      return {
        ...c,
        symptoms: [],
        preAlerts: c.preAlerts.map(({ clinicalSummary: _clinicalSummary, ...rest }) => rest),
        events: c.events.map((e) => ({
          ...e,
          payload: e.payload ? this.stripClinicalFields(e.payload) : e.payload,
        })),
      };
    }

    return c;
  }
}
