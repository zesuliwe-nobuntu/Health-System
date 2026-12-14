import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { Worker } from 'bullmq';
import Redis from 'ioredis';
import { URL } from 'url';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';

function buildConnection(maxRetries: number | null) {
  const raw = process.env.REDIS_URL ?? 'redis://localhost:6379';
  if (raw.startsWith('rediss://')) {
    const u = new URL(raw);
    return new Redis({
      host: u.hostname,
      port: Number(u.port) || 6379,
      password: u.password || undefined,
      tls: {},
      maxRetriesPerRequest: maxRetries,
    });
  }
  return new Redis(raw, { maxRetriesPerRequest: maxRetries });
}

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
    const connection = buildConnection(null);
    this.worker = new Worker(
      'ack-escalation',
      async (job) => {
        const { caseId, assignmentId, kind } = job.data as any;

        if (kind === 'CREW_ASSIGNMENT' && assignmentId) {
          const a = await this.prisma.dispatchAssignment.findUnique({ where: { id: assignmentId } });
          if (a?.status === 'PENDING') {
            await this.prisma.dispatchAssignment.update({
              where: { id: assignmentId },
              data: { status: 'TIMED_OUT' },
            });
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
        }

        if (kind === 'HOSPITAL_PREALERT') {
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
      },
      { connection },
    );
    this.logger.log('Escalation worker started');
  }

  async onModuleDestroy() {
    await this.worker?.close();
  }
}