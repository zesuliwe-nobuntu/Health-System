import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  AmbulanceStatus,
  AssignmentStatus,
  CaseStatus,
  CASE_TRANSITIONS,
} from '@ecp/shared-types';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { EscalationService } from '../notifications/escalation.service';

interface AmbulanceReadiness {
  cleaningCompleted?: boolean;
  restockingCompleted?: boolean;
  readinessConfirmed?: boolean;
}

const AMBULANCE_TO_CASE_STATUS: Partial<Record<AmbulanceStatus, CaseStatus>> = {
  [AmbulanceStatus.TRAVELLING]: CaseStatus.DEPARTED,
  [AmbulanceStatus.AT_SCENE]: CaseStatus.AT_SCENE,
  [AmbulanceStatus.TRANSPORTING]: CaseStatus.TRANSPORTING,
  [AmbulanceStatus.AT_HOSPITAL]: CaseStatus.AT_HOSPITAL,
};

/** Handles ambulance availability, dispatch assignment, crew responses, and status progression. */
@Injectable()
export class DispatchService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private realtime: RealtimeGateway,
    private escalation: EscalationService,
  ) {}

  /** Returns only vehicles whose status is AVAILABLE and all readiness checks are confirmed. */
  async available() {
    const ambulances = await this.prisma.ambulance.findMany({
      where: {
        status: AmbulanceStatus.AVAILABLE,
        cleaningCompleted: true,
        restockingCompleted: true,
        readinessConfirmed: true,
      },
      include: { crew: { select: { id: true, fullName: true } } },
    });
    // No routing provider is configured, so never show a guessed ETA.
    return ambulances.map((ambulance) => ({
      ...ambulance,
      estimatedTravelTimeMinutes: null,
      estimatedTravelTimeStatus: 'UNAVAILABLE' as const,
    }));
  }

  /** Assigns a ready ambulance to a case inside a transaction and schedules an ack timeout alert. */
  async assign(
    caseId: string,
    ambulanceId: string,
    actor: { id: string; role: string },
    hospitalId?: string,
  ) {
    const [c, amb, hospital] = await Promise.all([
      this.prisma.emergencyCase.findUnique({ where: { id: caseId } }),
      this.prisma.ambulance.findUnique({ where: { id: ambulanceId } }),
      hospitalId ? this.prisma.hospital.findUnique({ where: { id: hospitalId }, select: { id: true } }) : null,
    ]);
    if (!c) throw new NotFoundException({ code: 'CASE_NOT_FOUND', message: 'Case not found' });
    if (!amb) {
      throw new NotFoundException({ code: 'AMBULANCE_NOT_FOUND', message: 'Ambulance not found' });
    }
    if (hospitalId && !hospital) {
      throw new NotFoundException({ code: 'HOSPITAL_NOT_FOUND', message: 'Destination hospital not found' });
    }
    if (!this.isAmbulanceReady(amb)) {
      throw new BadRequestException({
        code: 'NOT_READY',
        message: 'Ambulance is not available or has not passed all readiness checks',
      });
    }
    if (c.assignedAmbulanceId) {
      throw new BadRequestException({
        code: 'ALREADY_ASSIGNED',
        message: 'Case already has an ambulance',
      });
    }

    const now = new Date();
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.ambulance.update({
        where: { id: ambulanceId },
        data: { status: AmbulanceStatus.ASSIGNED, statusUpdatedAt: now, statusUpdatedBy: actor.id },
      });
      const assignment = await tx.dispatchAssignment.create({ data: { caseId, ambulanceId } });
      const updated = await tx.emergencyCase.update({
        where: { id: caseId },
        data: {
          status: CaseStatus.ASSIGNED,
          assignedAmbulanceId: ambulanceId,
          ...(hospitalId ? { hospitalId } : {}),
          events: {
            create: {
              type: 'DISPATCH_ASSIGNED',
              authorId: actor.id,
              eventTime: now,
              payload: { ambulanceId, callSign: amb.callSign, ...(hospitalId ? { hospitalId } : {}) },
            },
          },
        },
      });
      return { assignment, updated };
    });

    await this.audit.record({
      actorId: actor.id,
      action: 'DISPATCH_ASSIGN',
      entity: 'EmergencyCase',
      entityId: caseId,
      after: { ambulanceId, ...(hospitalId ? { hospitalId } : {}) },
    });
    this.realtime.emitToCase(caseId, 'case.updated', result.updated);
    this.realtime.emitToRoom('dispatch', 'ambulance.updated', {
      id: ambulanceId,
      status: AmbulanceStatus.ASSIGNED,
    });
    await this.escalation.createAlert({
      caseId,
      assignmentId: result.assignment.id,
      ownerId: null,
      kind: 'CREW_ASSIGNMENT',
    });
    return result;
  }

  /** Records a crew's accept or decline decision; declining returns the case to TRIAGED for reassignment. */
  async respond(
    caseId: string,
    assignmentId: string,
    accept: boolean,
    actor: { id: string; role: string; ambulanceId?: string },
    reason?: string,
  ) {
    const a = await this.prisma.dispatchAssignment.findUnique({ where: { id: assignmentId } });
    if (!a || a.caseId !== caseId) {
      throw new NotFoundException({ code: 'ASSIGNMENT_NOT_FOUND', message: 'Assignment not found' });
    }
    if (a.status !== AssignmentStatus.PENDING) {
      throw new BadRequestException({ code: 'ALREADY_RESPONDED', message: 'Assignment already responded' });
    }
    if (actor.role === 'AMBULANCE_CREW' && actor.ambulanceId !== a.ambulanceId) {
      throw new BadRequestException({
        code: 'NOT_YOUR_VEHICLE',
        message: 'Crew not assigned to this vehicle',
      });
    }

    const now = new Date();
    if (accept) {
      await this.prisma.$transaction([
        this.prisma.dispatchAssignment.update({
          where: { id: assignmentId },
          data: { status: AssignmentStatus.ACCEPTED, respondedAt: now, respondedBy: actor.id },
        }),
        this.prisma.emergencyCase.update({
          where: { id: caseId },
          data: {
            status: CaseStatus.ACCEPTED,
            events: { create: { type: 'DISPATCH_ACCEPTED', authorId: actor.id, eventTime: now } },
          },
        }),
      ]);
      await this.escalation.acknowledge(assignmentId);
    } else {
      await this.prisma.$transaction([
        this.prisma.dispatchAssignment.update({
          where: { id: assignmentId },
          data: { status: AssignmentStatus.DECLINED, respondedAt: now, respondedBy: actor.id, reason },
        }),
        // Declined vehicles must be re-confirmed before becoming available again.
        this.prisma.ambulance.update({
          where: { id: a.ambulanceId },
          data: {
            status: AmbulanceStatus.CLEANING,
            cleaningCompleted: false,
            restockingCompleted: false,
            readinessConfirmed: false,
            statusUpdatedAt: now,
            statusUpdatedBy: actor.id,
          },
        }),
        this.prisma.emergencyCase.update({
          where: { id: caseId },
          data: {
            status: CaseStatus.TRIAGED,
            assignedAmbulanceId: null,
            events: {
              create: {
                type: 'DISPATCH_DECLINED',
                authorId: actor.id,
                eventTime: now,
                payload: { reason },
              },
            },
          },
        }),
      ]);
      this.realtime.emitToRoom('dispatch', 'dispatch.reassign-needed', {
        caseId,
        reason: 'CREW_DECLINED',
      });
    }

    await this.audit.record({
      actorId: actor.id,
      action: accept ? 'DISPATCH_ACCEPT' : 'DISPATCH_DECLINE',
      entity: 'DispatchAssignment',
      entityId: assignmentId,
    });
    const updatedCase = await this.prisma.emergencyCase.findUnique({
      where: { id: caseId },
      include: { assignedAmbulance: true },
    });
    this.realtime.emitToCase(caseId, 'case.updated', updatedCase);
    return updatedCase;
  }

  /** Updates ambulance status/readiness and advances the linked emergency case when applicable. */
  async setAmbulanceStatus(
    ambulanceId: string,
    status: AmbulanceStatus,
    actor: { id: string; role: string; ambulanceId?: string },
    delayReason?: string,
    readiness: AmbulanceReadiness = {},
  ) {
    const amb = await this.prisma.ambulance.findUnique({ where: { id: ambulanceId } });
    if (!amb) {
      throw new NotFoundException({ code: 'AMBULANCE_NOT_FOUND', message: 'Ambulance not found' });
    }
    if (actor.role === 'AMBULANCE_CREW' && actor.ambulanceId !== ambulanceId) {
      throw new BadRequestException({
        code: 'NOT_YOUR_VEHICLE',
        message: 'Crew can only update their assigned ambulance',
      });
    }

    const activeCase = await this.prisma.emergencyCase.findFirst({
      where: { assignedAmbulanceId: ambulanceId, status: { not: CaseStatus.CLOSED } },
      orderBy: { createdAt: 'desc' },
    });
    const targetCaseStatus = AMBULANCE_TO_CASE_STATUS[status];

    if (status === AmbulanceStatus.AVAILABLE && activeCase) {
      throw new BadRequestException({
        code: 'ACTIVE_CASE_ASSIGNED',
        message: 'Ambulance cannot become available while an active case is assigned',
      });
    }
    if (targetCaseStatus && !activeCase) {
      throw new BadRequestException({
        code: 'NO_ACTIVE_CASE',
        message: 'No active case is assigned to this ambulance',
      });
    }
    if (activeCase && targetCaseStatus) {
      this.assertValidCaseTransition(activeCase.status as CaseStatus, targetCaseStatus);
    }

    const nextReadiness = this.resolveReadiness(amb, readiness);
    if (
      status === AmbulanceStatus.AVAILABLE &&
      (!nextReadiness.cleaningCompleted ||
        !nextReadiness.restockingCompleted ||
        !nextReadiness.readinessConfirmed)
    ) {
      throw new BadRequestException({
        code: 'AMBULANCE_NOT_READY',
        message: 'Cleaning, restocking and readiness confirmation are all required before becoming available',
      });
    }

    const now = new Date();
    const result = await this.prisma.$transaction(async (tx) => {
      const updatedAmbulance = await tx.ambulance.update({
        where: { id: ambulanceId },
        data: { status, ...nextReadiness, statusUpdatedAt: now, statusUpdatedBy: actor.id },
      });
      const updatedCase =
        activeCase && targetCaseStatus
          ? await tx.emergencyCase.update({
              where: { id: activeCase.id },
              data: {
                ...(activeCase.status !== targetCaseStatus ? { status: targetCaseStatus } : {}),
                events: {
                  create: {
                    type: 'AMBULANCE_STATUS',
                    authorId: actor.id,
                    eventTime: now,
                    payload: {
                      ambulanceId,
                      callSign: amb.callSign,
                      ambulanceStatus: status,
                      from: activeCase.status,
                      to: targetCaseStatus,
                      delayReason,
                    },
                  },
                },
              },
            })
          : null;
      return { updatedAmbulance, updatedCase };
    });

    await this.audit.record({
      actorId: actor.id,
      action: 'AMBULANCE_STATUS',
      entity: 'Ambulance',
      entityId: ambulanceId,
      after: { status, ...nextReadiness, delayReason, caseId: activeCase?.id, caseStatus: targetCaseStatus },
    });
    this.realtime.emitToRoom('dispatch', 'ambulance.updated', {
      id: ambulanceId,
      status,
      ...nextReadiness,
      statusUpdatedAt: result.updatedAmbulance.statusUpdatedAt,
    });
    if (result.updatedCase && activeCase) {
      this.realtime.emitToCase(activeCase.id, 'case.updated', result.updatedCase);
    }
    return result.updatedAmbulance;
  }

  private isAmbulanceReady(amb: {
    status: string;
    cleaningCompleted: boolean;
    restockingCompleted: boolean;
    readinessConfirmed: boolean;
  }) {
    return (
      amb.status === AmbulanceStatus.AVAILABLE &&
      amb.cleaningCompleted &&
      amb.restockingCompleted &&
      amb.readinessConfirmed
    );
  }

  private assertValidCaseTransition(from: CaseStatus, to: CaseStatus) {
    if (from === to) return;
    const allowed = CASE_TRANSITIONS[from] ?? [];
    if (!allowed.includes(to)) {
      throw new BadRequestException({
        code: 'INVALID_TRANSITION',
        message: `${from} -> ${to} is not allowed`,
      });
    }
  }

  private resolveReadiness(
    amb: { cleaningCompleted: boolean; restockingCompleted: boolean; readinessConfirmed: boolean },
    patch: AmbulanceReadiness,
  ) {
    const cleaningCompleted = patch.cleaningCompleted ?? amb.cleaningCompleted;
    const restockingCompleted = patch.restockingCompleted ?? amb.restockingCompleted;
    // Invalidate prior readiness confirmation whenever cleaning or restocking changes.
    const workChanged =
      (patch.cleaningCompleted !== undefined && patch.cleaningCompleted !== amb.cleaningCompleted) ||
      (patch.restockingCompleted !== undefined && patch.restockingCompleted !== amb.restockingCompleted);
    const readinessConfirmed = workChanged
      ? false
      : (patch.readinessConfirmed ?? amb.readinessConfirmed);
    return { cleaningCompleted, restockingCompleted, readinessConfirmed };
  }
}
