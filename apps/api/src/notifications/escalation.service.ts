import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import Redis from 'ioredis';
import { URL } from 'url';

const TIMEOUT_SECONDS = Number(process.env.ACK_TIMEOUT_SECONDS ?? 120);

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
export class EscalationService implements OnModuleDestroy {
  private readonly logger = new Logger(EscalationService.name);
  private queue: Queue;

  constructor() {
    this.queue = new Queue('ack-escalation', { connection: buildConnection(null) });
  }

  async createAlert(params: {
    caseId: string;
    assignmentId?: string;
    preAlertId?: string;
    ownerId: string | null;
    kind: 'CREW_ASSIGNMENT' | 'HOSPITAL_PREALERT';
  }) {
<<<<<<< HEAD
    try {
      const job = await this.queue.add(
        'escalate',
        { ...params },
        {
          delay: TIMEOUT_SECONDS * 1000,
          jobId: `${params.kind}:${params.assignmentId ?? params.caseId}`,
          removeOnComplete: true,
        },
      );
      return job.id;
    } catch (err) {
      // Escalation timer failure must never roll back a committed case action.
      this.logger.error(
        `createAlert failed for ${params.kind}:${params.assignmentId ?? params.caseId} — ${(err as Error).message}`,
      );
      return null;
    }
=======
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
>>>>>>> origin/main
  }

  async acknowledge(assignmentId: string) {
    await this.queue.remove(`CREW_ASSIGNMENT-${assignmentId}`).catch(() => undefined);
  }

  async acknowledgePreAlert(preAlertId: string) {
    await this.queue.remove(`HOSPITAL_PREALERT-${preAlertId}`).catch(() => undefined);
  }

  async acknowledgePreAlert(caseId: string) {
    await this.queue.remove(`HOSPITAL_PREALERT:${caseId}`).catch(() => undefined);
  }

  async onModuleDestroy() {
    await this.queue.close();
  }
}
