import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Worker } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { buildBullConnection } from './redis.util';

/** BullMQ worker that escalates unacknowledged crew assignments and hospital pre-alerts. */
@Injectable()
export class NotificationsProcessor implements OnModuleInit {
  private readonly logger = new Logger('Notifications');

  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private realtime: RealtimeGateway,
  ) {}

  onModuleInit() {
    new Worker(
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

    await this.prisma.dispatchAssignment.update({
      where: { id: assignmentId },
      data: { status: 'TIMED_OUT' },
    });
    // Reset readiness flags so timed-out vehicles are re-confirmed before re-dispatch.
    await this.prisma.ambulance.update({
      where: { id: a.ambulanceId },
      data: {
        status: 'CLEANING',
        cleaningCompleted: false,
        restockingCompleted: false,
        readinessConfirmed: false,
      },
    });
    await this.prisma.emergencyCase.update({
      where: { id: caseId },
      data: {
        status: 'TRIAGED',
        assignedAmbulanceId: null,
        events: { create: { type: 'DISPATCH_TIMEOUT_ESCALATED', eventTime: new Date() } },
      },
    });
    await this.audit.record({
      action: 'DISPATCH_TIMEOUT_ESCALATION',
      entity: 'DispatchAssignment',
      entityId: assignmentId,
    });
    this.realtime.emitToRoom('dispatch', 'dispatch.reassign-needed', {
      caseId,
      reason: 'CREW_TIMEOUT',
    });
  }

  private async escalatePendingPreAlerts(caseId: string) {
    const alerts = await this.prisma.preAlert.findMany({
      where: { caseId, status: 'PENDING' },
    });
    for (const al of alerts) {
      await this.prisma.preAlert.update({
        where: { id: al.id },
        data: { status: 'ESCALATED', escalationLevel: { increment: 1 } },
      });
      await this.prisma.caseEvent.create({
        data: {
          caseId,
          type: 'PREALERT_ESCALATED',
          eventTime: new Date(),
          payload: { preAlertId: al.id },
        },
      });
      this.realtime.emitToRoom(`hospital:${al.hospitalId}`, 'prealert.escalated', { id: al.id });
      this.realtime.emitToRoom('dispatch', 'prealert.escalated', { id: al.id, caseId });
    }
  }
}
