import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AmbulanceStatus, AssignmentStatus, CaseStatus } from '@ecp/shared-types';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { EscalationService } from '../notifications/escalation.service';
@Injectable()
export class DispatchService {
  constructor(private prisma: PrismaService, private audit: AuditService, private realtime: RealtimeGateway, private escalation: EscalationService) {}
  available() {
    return this.prisma.ambulance.findMany({ where: { status: AmbulanceStatus.AVAILABLE }, include: { crew: { select: { id: true, fullName: true } } } });
  }
  async assign(caseId: string, ambulanceId: string, actor: { id: string; role: string }) {
    const [c, amb] = await Promise.all([
      this.prisma.emergencyCase.findUnique({ where: { id: caseId } }),
      this.prisma.ambulance.findUnique({ where: { id: ambulanceId } }),
    ]);
    if (!c) throw new NotFoundException({ code: 'CASE_NOT_FOUND', message: 'Case not found' });
    if (!amb) throw new NotFoundException({ code: 'AMBULANCE_NOT_FOUND', message: 'Ambulance not found' });
    if (amb.status !== AmbulanceStatus.AVAILABLE) throw new BadRequestException({ code: 'NOT_AVAILABLE', message: 'Ambulance is not available' });
    if (c.assignedAmbulanceId) throw new BadRequestException({ code: 'ALREADY_ASSIGNED', message: 'Case already has an ambulance' });
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.ambulance.update({ where: { id: ambulanceId }, data: { status: AmbulanceStatus.ASSIGNED, statusUpdatedAt: new Date(), statusUpdatedBy: actor.id } });
      const assignment = await tx.dispatchAssignment.create({ data: { caseId, ambulanceId } });
      const updated = await tx.emergencyCase.update({
        where: { id: caseId },
        data: { status: CaseStatus.ASSIGNED, assignedAmbulanceId: ambulanceId,
          events: { create: { type: 'DISPATCH_ASSIGNED', authorId: actor.id, eventTime: new Date(), payload: { ambulanceId, callSign: amb.callSign } } } },
      });
      return { assignment, updated };
    });
    await this.audit.record({ actorId: actor.id, action: 'DISPATCH_ASSIGN', entity: 'EmergencyCase', entityId: caseId, after: { ambulanceId } });
    this.realtime.emitToCase(caseId, 'case.updated', result.updated);
    this.realtime.emitToRoom('dispatch', 'ambulance.updated', { id: ambulanceId, status: AmbulanceStatus.ASSIGNED });
    await this.escalation.createAlert({ caseId, assignmentId: result.assignment.id, ownerId: null, kind: 'CREW_ASSIGNMENT' });
    return result;
  }
  async respond(caseId: string, assignmentId: string, accept: boolean, actor: { id: string; role: string; ambulanceId?: string }, reason?: string) {
    const a = await this.prisma.dispatchAssignment.findUnique({ where: { id: assignmentId } });
    if (!a || a.caseId !== caseId) throw new NotFoundException({ code: 'ASSIGNMENT_NOT_FOUND', message: 'Assignment not found' });
    if (a.status !== AssignmentStatus.PENDING) throw new BadRequestException({ code: 'ALREADY_RESPONDED', message: 'Assignment already responded' });
    if (actor.ambulanceId && actor.ambulanceId !== a.ambulanceId) throw new BadRequestException({ code: 'NOT_YOUR_VEHICLE', message: 'Crew not assigned to this vehicle' });
    if (accept) {
      await this.prisma.$transaction([
        this.prisma.dispatchAssignment.update({ where: { id: assignmentId }, data: { status: AssignmentStatus.ACCEPTED, respondedAt: new Date(), respondedBy: actor.id } }),
        this.prisma.emergencyCase.update({ where: { id: caseId }, data: { status: CaseStatus.ACCEPTED, events: { create: { type: 'DISPATCH_ACCEPTED', authorId: actor.id, eventTime: new Date() } } } }),
      ]);
      await this.escalation.acknowledge(assignmentId, actor.id);
    } else {
      await this.prisma.$transaction([
        this.prisma.dispatchAssignment.update({ where: { id: assignmentId }, data: { status: AssignmentStatus.DECLINED, respondedAt: new Date(), respondedBy: actor.id, reason } }),
        this.prisma.ambulance.update({ where: { id: a.ambulanceId }, data: { status: AmbulanceStatus.AVAILABLE } }),
        this.prisma.emergencyCase.update({ where: { id: caseId }, data: { status: CaseStatus.TRIAGED, assignedAmbulanceId: null, events: { create: { type: 'DISPATCH_DECLINED', authorId: actor.id, eventTime: new Date(), payload: { reason } } } } }),
      ]);
      this.realtime.emitToRoom('dispatch', 'dispatch.reassign-needed', { caseId, reason: 'CREW_DECLINED' });
    }
    await this.audit.record({ actorId: actor.id, action: accept ? 'DISPATCH_ACCEPT' : 'DISPATCH_DECLINE', entity: 'DispatchAssignment', entityId: assignmentId });
    const c = await this.prisma.emergencyCase.findUnique({ where: { id: caseId }, include: { assignedAmbulance: true } });
    this.realtime.emitToCase(caseId, 'case.updated', c);
    return c;
  }
  async setAmbulanceStatus(ambulanceId: string, status: AmbulanceStatus, actor: { id: string; role: string }, delayReason?: string) {
    const amb = await this.prisma.ambulance.update({ where: { id: ambulanceId }, data: { status, statusUpdatedAt: new Date(), statusUpdatedBy: actor.id } });
    await this.audit.record({ actorId: actor.id, action: 'AMBULANCE_STATUS', entity: 'Ambulance', entityId: ambulanceId, after: { status, delayReason } });
    this.realtime.emitToRoom('dispatch', 'ambulance.updated', { id: ambulanceId, status, statusUpdatedAt: amb.statusUpdatedAt });
    return amb;
  }
}
