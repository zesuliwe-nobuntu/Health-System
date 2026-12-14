import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';
import { buildBullConnection } from './redis.util';

const TIMEOUT_SECONDS = Number(process.env.ACK_TIMEOUT_SECONDS ?? 120);

/** Schedules and cancels delayed BullMQ escalation checks for unacknowledged alerts. */
@Injectable()
export class EscalationService {
  private queue: Queue;

  constructor() {
    this.queue = new Queue('ack-escalation', { connection: buildBullConnection(null) });
  }

  /** Queues an escalation job that fires if the assignment or pre-alert is not acknowledged in time. */
  async createAlert(params: {
    caseId: string;
    assignmentId?: string;
    preAlertId?: string;
    ownerId: string | null;
    kind: 'CREW_ASSIGNMENT' | 'HOSPITAL_PREALERT';
  }) {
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
  }

  /** Cancels pending escalation when an ambulance crew acknowledges an assignment. */
  async acknowledge(assignmentId: string) {
    await this.queue.remove(`CREW_ASSIGNMENT-${assignmentId}`).catch(() => undefined);
  }

  /** Cancels pending escalation when a hospital acknowledges a pre-alert. */
  async acknowledgePreAlert(preAlertId: string) {
    await this.queue.remove(`HOSPITAL_PREALERT-${preAlertId}`).catch(() => undefined);
  }
}
