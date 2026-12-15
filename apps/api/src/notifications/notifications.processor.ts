import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Worker } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { buildBullConnection } from './redis.util';

/** BullMQ worker that escalates unacknowledged crew assignments and hospital pre-alerts. */
@Injectable()
export class NotificationsProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('Notifications');
  private worker?: Worker;

  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private realtime: RealtimeGateway,
  ) {}

  onModuleInit() {
    this.worker = new Worker(
      'ack-escalation',
      async (job) => {
        const { caseId, assignmentId, kind } = job.data as any;
        if (kind === 'CREW_ASSIGNMENT' && assignmentId) {
          await this.escalateCrewTimeout(caseId, assignmentId);
        } else if (kind === 'HOSPITAL_PREALERT') {
          await this.escalatePendingPreAlerts(caseId);
        }
      },
      { connection: buildBullConnection(null) },
    );
    this.logger.log('Escalation worker started');
  }

  private async escalateCrewTimeout(caseId: string, assignmentId: string) {
    const a = await this.prisma.dispatchAssignment.findUnique({ where: { id: assignmentId } });
    if (a?.status !== 'PENDING') return;

    await this.prisma.dispatchAssignment.update({ where: { id: assignmentId }, data: { status: 'TIMED_OUT' } });
    await this.prisma.ambulance.update({
      where: { id: a.ambulanceId },
      data: { status: 'CLEANING', cleaningCompleted: false, restockingCompleted: false, readinessConfirmed: false },
    });
    await this.prisma.emergencyCase.update({
      where: { id: caseId },
      data: { status: 'TRIAGED', assignedAmbulanceId: null, events: { create: { type: 'DISPATCH_TIMEOUT_ESCALATED', eventTime: new Date() } } },
    });
    await this.audit.record({ action: 'DISPATCH_TIMEOUT_ESCALATION', entity: 'DispatchAssignment', entityId: assignmentId });
    this.realtime.emitToRoom('dispatch', 'dispatch.reassign-needed', { caseId, reason: 'CREW_TIMEOUT' });
  }

  private async escalatePendingPreAlerts(caseId: string) {
    const alerts = await this.prisma.preAlert.findMany({ where: { caseId, status: 'PENDING' } });
    for (const al of alerts) {
      const nextOwner = await this.prisma.user.findFirst({
        where: {
          hospitalId: al.hospitalId,
          role: 'CLINICIAN',
          active: true,
          ...(al.ownerId ? { id: { not: al.ownerId } } : {}),
        },
        select: { id: true, fullName: true },
        orderBy: { createdAt: 'asc' },
      }) ?? await this.prisma.user.findFirst({
        where: {
          role: 'CLINICAL_SUPERVISOR',
          active: true,
          ...(al.ownerId ? { id: { not: al.ownerId } } : {}),
        },
        select: { id: true, fullName: true },
        orderBy: { createdAt: 'asc' },
      });
      const ownerId = nextOwner?.id ?? al.ownerId ?? null;
      const escalationLevel = al.escalationLevel + 1;
      const eventTime = new Date();
      await this.prisma.preAlert.update({
        where: { id: al.id },
        data: { status: 'ESCALATED', escalationLevel, ownerId },
      });
      await this.prisma.caseEvent.create({
        data: {
          caseId,
          type: 'PREALERT_ESCALATED',
          eventTime,
          payload: { preAlertId: al.id, ownerId, ownerName: nextOwner?.fullName ?? null, escalationLevel },
        },
      });
      await this.audit.record({
        action: 'PREALERT_ESCALATED',
        entity: 'PreAlert',
        entityId: al.id,
        before: { ownerId: al.ownerId, status: al.status, escalationLevel: al.escalationLevel },
        after: { ownerId, status: 'ESCALATED', escalationLevel },
      });
      const update = { id: al.id, caseId, ownerId, ownerName: nextOwner?.fullName ?? null, escalationLevel, eventTime };
      this.realtime.emitToRoom(`hospital:${al.hospitalId}`, 'prealert.escalated', update);
      this.realtime.emitToRoom('dispatch', 'prealert.escalated', update);
    }
  }

  async onModuleDestroy() {
    await this.worker?.close();
  }
}
