
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  AmbulanceStatus,
  AssignmentStatus,
  CaseStatus,
  CASE_TRANSITIONS,
} from '@ecp/shared-types';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { EscalationService } from '../notifications/escalation.service';

interface AmbulanceReadiness {
  cleaningCompleted?: boolean;
  restockingCompleted?: boolean;
  readinessConfirmed?: boolean;
}

@Injectable()
export class DispatchService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private realtime: RealtimeGateway,
    private escalation: EscalationService,
  ) {}

  // Only fully ready ambulances appear in the available list.
  available() {
    return this.prisma.ambulance.findMany({
      where: {
        status: AmbulanceStatus.AVAILABLE,
        cleaningCompleted: true,
        restockingCompleted: true,
        readinessConfirmed: true,
      },
      include: {
        crew: {
          select: { id: true, fullName: true },
        },
      },
    });
  }

  async assign(
    caseId: string,
    ambulanceId: string,
    actor: { id: string; role: string },
  ) {
    const [c, amb] = await Promise.all([
      this.prisma.emergencyCase.findUnique({ where: { id: caseId } }),
      this.prisma.ambulance.findUnique({ where: { id: ambulanceId } }),
    ]);

    if (!c) {
      throw new NotFoundException({
        code: 'CASE_NOT_FOUND',
        message: 'Case not found',
      });
    }

    if (!amb) {
      throw new NotFoundException({
        code: 'AMBULANCE_NOT_FOUND',
        message: 'Ambulance not found',
      });
    }

    if (
      amb.status !== AmbulanceStatus.AVAILABLE ||
      !amb.cleaningCompleted ||
      !amb.restockingCompleted ||
      !amb.readinessConfirmed
    ) {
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

    const result = await this.prisma.$transaction(async (tx) => {
      await tx.ambulance.update({
        where: { id: ambulanceId },
        data: {
          status: AmbulanceStatus.ASSIGNED,
          statusUpdatedAt: new Date(),
          statusUpdatedBy: actor.id,
        },
      });

      const assignment = await tx.dispatchAssignment.create({
        data: { caseId, ambulanceId },
      });

      const updated = await tx.emergencyCase.update({
        where: { id: caseId },
        data: {
          status: CaseStatus.ASSIGNED,
          assignedAmbulanceId: ambulanceId,
          events: {
            create: {
              type: 'DISPATCH_ASSIGNED',
              authorId: actor.id,
              eventTime: new Date(),
              payload: {
                ambulanceId,
                callSign: amb.callSign,
              },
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
      after: { ambulanceId },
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

  async respond(
    caseId: string,
    assignmentId: string,
    accept: boolean,
    actor: { id: string; role: string; ambulanceId?: string },
    reason?: string,
  ) {
    const a = await this.prisma.dispatchAssignment.findUnique({
      where: { id: assignmentId },
    });

    if (!a || a.caseId !== caseId) {
      throw new NotFoundException({
        code: 'ASSIGNMENT_NOT_FOUND',
        message: 'Assignment not found',
      });
    }

    if (a.status !== AssignmentStatus.PENDING) {
      throw new BadRequestException({
        code: 'ALREADY_RESPONDED',
        message: 'Assignment already responded',
      });
    }

    if (
      actor.role === 'AMBULANCE_CREW' &&
      actor.ambulanceId !== a.ambulanceId
    ) {
      throw new BadRequestException({
        code: 'NOT_YOUR_VEHICLE',
        message: 'Crew not assigned to this vehicle',
      });
    }

    if (accept) {
      await this.prisma.$transaction([
        this.prisma.dispatchAssignment.update({
          where: { id: assignmentId },
          data: {
            status: AssignmentStatus.ACCEPTED,
            respondedAt: new Date(),
            respondedBy: actor.id,
          },
        }),

        this.prisma.emergencyCase.update({
          where: { id: caseId },
          data: {
            status: CaseStatus.ACCEPTED,
            events: {
              create: {
                type: 'DISPATCH_ACCEPTED',
                authorId: actor.id,
                eventTime: new Date(),
              },
            },
          },
        }),
      ]);

      await this.escalation.acknowledge(assignmentId);
    } else {
      const now = new Date();

      await this.prisma.$transaction([
        this.prisma.dispatchAssignment.update({
          where: { id: assignmentId },
          data: {
            status: AssignmentStatus.DECLINED,
            respondedAt: now,
            respondedBy: actor.id,
            reason,
          },
        }),

        // A declined ambulance must undergo readiness checks again.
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

    const c = await this.prisma.emergencyCase.findUnique({
      where: { id: caseId },
      include: { assignedAmbulance: true },
    });

    this.realtime.emitToCase(caseId, 'case.updated', c);

    return c;
  }

  async setAmbulanceStatus(
    ambulanceId: string,
    status: AmbulanceStatus,
    actor: { id: string; role: string; ambulanceId?: string },
    delayReason?: string,
    readiness: AmbulanceReadiness = {},
  ) {
    const amb = await this.prisma.ambulance.findUnique({
      where: { id: ambulanceId },
    });

    if (!amb) {
      throw new NotFoundException({
        code: 'AMBULANCE_NOT_FOUND',
        message: 'Ambulance not found',
      });
    }

    if (
      actor.role === 'AMBULANCE_CREW' &&
      actor.ambulanceId !== ambulanceId
    ) {
      throw new BadRequestException({
        code: 'NOT_YOUR_VEHICLE',
        message: 'Crew can only update their assigned ambulance',
      });
    }

    const caseStatusMap: Partial<Record<AmbulanceStatus, CaseStatus>> = {
      [AmbulanceStatus.TRAVELLING]: CaseStatus.DEPARTED,
      [AmbulanceStatus.AT_SCENE]: CaseStatus.AT_SCENE,
      [AmbulanceStatus.ASSESSING]: CaseStatus.ASSESSED,
      [AmbulanceStatus.TRANSPORTING]: CaseStatus.TRANSPORTING,
      [AmbulanceStatus.AT_HOSPITAL]: CaseStatus.AT_HOSPITAL,
    };

    const targetCaseStatus = caseStatusMap[status];

    const activeCase = await this.prisma.emergencyCase.findFirst({
      where: {
        assignedAmbulanceId: ambulanceId,
        status: { not: CaseStatus.CLOSED },
      },
      orderBy: { createdAt: 'desc' },
    });

    // An ambulance cannot become available while a case remains assigned.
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
      const allowed =
        CASE_TRANSITIONS[activeCase.status as CaseStatus] ?? [];

      if (
        activeCase.status !== targetCaseStatus &&
        !allowed.includes(targetCaseStatus)
      ) {
        throw new BadRequestException({
          code: 'INVALID_TRANSITION',
          message: `${activeCase.status} -> ${targetCaseStatus} is not allowed`,
        });
      }
    }

    // Preserve existing readiness values when fields are not supplied.
    const cleaningCompleted =
      readiness.cleaningCompleted ?? amb.cleaningCompleted;

    const restockingCompleted =
      readiness.restockingCompleted ?? amb.restockingCompleted;

    // If cleaning or restocking changes, readiness must be confirmed again.
    const readinessWorkChanged =
      (readiness.cleaningCompleted !== undefined &&
        readiness.cleaningCompleted !== amb.cleaningCompleted) ||
      (readiness.restockingCompleted !== undefined &&
        readiness.restockingCompleted !== amb.restockingCompleted);

    const readinessConfirmed = readinessWorkChanged
      ? false
      : readiness.readinessConfirmed ?? amb.readinessConfirmed;

    if (status === AmbulanceStatus.AVAILABLE) {
      if (
        !cleaningCompleted ||
        !restockingCompleted ||
        !readinessConfirmed
      ) {
        throw new BadRequestException({
          code: 'AMBULANCE_NOT_READY',
          message: 'Cleaning, restocking and readiness confirmation are all required before becoming available',
        });
      }
    }

    const now = new Date();

    const result = await this.prisma.$transaction(async (tx) => {
      const updatedAmbulance = await tx.ambulance.update({
        where: { id: ambulanceId },
        data: {
          status,
          cleaningCompleted,
          restockingCompleted,
          readinessConfirmed,
          statusUpdatedAt: now,
          statusUpdatedBy: actor.id,
        },
      });

      let updatedCase = null;

      if (activeCase && targetCaseStatus) {
        updatedCase = await tx.emergencyCase.update({
          where: { id: activeCase.id },
          data: {
            ...(activeCase.status !== targetCaseStatus
              ? { status: targetCaseStatus }
              : {}),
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
        });
      }

      return { updatedAmbulance, updatedCase };
    });

    await this.audit.record({
      actorId: actor.id,
      action: 'AMBULANCE_STATUS',
      entity: 'Ambulance',
      entityId: ambulanceId,
      after: {
        status,
        cleaningCompleted,
        restockingCompleted,
        readinessConfirmed,
        delayReason,
        caseId: activeCase?.id,
        caseStatus: targetCaseStatus,
      },
    });

    this.realtime.emitToRoom('dispatch', 'ambulance.updated', {
      id: ambulanceId,
      status,
      cleaningCompleted,
      restockingCompleted,
      readinessConfirmed,
      statusUpdatedAt: result.updatedAmbulance.statusUpdatedAt,
    });

    if (result.updatedCase && activeCase) {
      this.realtime.emitToCase(
        activeCase.id,
        'case.updated',
        result.updatedCase,
      );
    }

    return result.updatedAmbulance;
  }
}
