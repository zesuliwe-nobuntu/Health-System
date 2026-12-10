
import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';
import Redis from 'ioredis';

const TIMEOUT_SECONDS = Number(process.env.ACK_TIMEOUT_SECONDS ?? 120);

@Injectable()
export class EscalationService {
  private queue: Queue;

  constructor() {
    const connection = new Redis(
      process.env.REDIS_URL ?? 'redis://localhost:6379',
      { maxRetriesPerRequest: null },
    );

    this.queue = new Queue('ack-escalation', { connection });
  }

  async createAlert(params: {
    caseId: string;
    assignmentId?: string;
    ownerId: string | null;
    kind: 'CREW_ASSIGNMENT' | 'HOSPITAL_PREALERT';
  }) {
    const jobId =
      params.kind + '-' + (params.assignmentId ?? params.caseId);

    const job = await this.queue.add(
      'escalate',
      { ...params },
      {
        delay: TIMEOUT_SECONDS * 1000,
        jobId,
        removeOnComplete: true,
      },
    );

    return job.id;
  }

  async acknowledge(assignmentId: string) {
    await this.queue
      .remove('CREW_ASSIGNMENT-' + assignmentId)
      .catch(() => undefined);
  }
}
