import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import { buildBullConnection } from './redis.util';

const TIMEOUT_SECONDS = Number(process.env.ACK_TIMEOUT_SECONDS ?? 120);

/** Schedules and cancels delayed BullMQ escalation checks for unacknowledged alerts. */
@Injectable()
export class EscalationService implements OnModuleDestroy {
  private readonly logger = new Logger(EscalationService.name);
  private queue: Queue;

  constructor() {
    this.queue = new Queue('ack-escalation', { connection: buildBullConnection(null) });
  }

  /** Queues an escalation job that fires if the assignment or pre-alert is not acknowledged in time. */
  async createAlert(params: {
    caseId: string;
    assignmentId?: string;
    preAlertId?: string;
    careTaskId?: string;
    ownerId: string | null;
    kind: 'CREW_ASSIGNMENT' | 'HOSPITAL_PREALERT' | 'CARE_TASK_OVERDUE';
  }) {
    try {
      const job = await this.queue.add(
        'escalate',
        { ...params },
        {
          delay: TIMEOUT_SECONDS * 1000,
          jobId: `${params.kind}-${params.assignmentId ?? params.preAlertId ?? params.caseId}`,
          removeOnComplete: true,
        },
      );
      return job.id;
    } catch (err) {
      // Escalation timer failure must never roll back a committed case action.
      this.logger.error(
        `createAlert failed for ${params.kind}-${params.assignmentId ?? params.preAlertId ?? params.caseId} — ${(err as Error).message}`,
      );
      return null;
    }
  }

  async acknowledge(assignmentId: string) {
    await this.queue.remove(`CREW_ASSIGNMENT-${assignmentId}`).catch(() => undefined);
  }

  async acknowledgePreAlert(preAlertId: string) {
    await this.queue.remove(`HOSPITAL_PREALERT-${preAlertId}`).catch(() => undefined);
  }

  async onModuleDestroy() {
    await this.queue.close();
  }
}