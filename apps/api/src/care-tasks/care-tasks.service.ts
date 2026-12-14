import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { EscalationService } from '../notifications/escalation.service';
import {
  CompleteCareTaskDto,
  CreateCareTaskDto,
  DeferCareTaskDto,
  FlagForReviewDto,
  TaskStatus,
  UpdateCareTaskDto,
} from './dto/care-task.dto';

@Injectable()
export class CareTasksService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CareTasksService.name);
  private overdueTimer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly escalation: EscalationService,
  ) {}

  onModuleInit() {
    this.overdueTimer = setInterval(() => this.markOverdueAndEscalate(), 60_000);
  }

  onModuleDestroy() {
    if (this.overdueTimer) clearInterval(this.overdueTimer);
  }

  // ── CRUD ────────────────────────────────────────────────────────────────────

  async createTask(dto: CreateCareTaskDto, actor: { id: string; role: string }) {
    const ward = await this.prisma.ward.findUnique({ where: { id: dto.wardId } });
    if (!ward) throw new NotFoundException({ code: 'WARD_NOT_FOUND', message: 'Ward not found' });

    if (dto.caseId) {
      const c = await this.prisma.emergencyCase.findUnique({ where: { id: dto.caseId } });
      if (!c) throw new NotFoundException({ code: 'CASE_NOT_FOUND', message: 'Case not found' });
    }

    const assignee = await this.prisma.user.findUnique({ where: { id: dto.assigneeId } });
    if (!assignee) throw new NotFoundException({ code: 'ASSIGNEE_NOT_FOUND', message: 'Assignee not found' });

    const task = await this.prisma.careTask.create({
      data: {
        caseId: dto.caseId,
        wardId: dto.wardId,
        taskType: dto.taskType,
        description: dto.description,
        assigneeId: dto.assigneeId,
        authorId: actor.id,
        dueAt: new Date(dto.dueAt),
        status: 'DUE',
      },
    });

    await this.audit.record({
      actorId: actor.id,
      action: 'CARE_TASK_CREATED',
      entity: 'CareTask',
      entityId: task.id,
      after: { wardId: dto.wardId, taskType: dto.taskType, assigneeId: dto.assigneeId, dueAt: dto.dueAt },
    });

    return task;
  }

  async getTask(id: string) {
    const task = await this.prisma.careTask.findUnique({ where: { id } });
    if (!task) throw new NotFoundException({ code: 'TASK_NOT_FOUND', message: 'Care task not found' });
    return task;
  }

  async listTasksForWard(wardId: string, status?: TaskStatus) {
    const ward = await this.prisma.ward.findUnique({ where: { id: wardId } });
    if (!ward) throw new NotFoundException({ code: 'WARD_NOT_FOUND', message: 'Ward not found' });

    // status is validated by the controller DTO — no cast needed
    return this.prisma.careTask.findMany({
      where: {
        wardId,
        ...(status ? { status } : {}),
      },
      orderBy: { dueAt: 'asc' },
    });
  }

  async listTasksForCase(caseId: string) {
    const c = await this.prisma.emergencyCase.findUnique({ where: { id: caseId } });
    if (!c) throw new NotFoundException({ code: 'CASE_NOT_FOUND', message: 'Case not found' });

    return this.prisma.careTask.findMany({
      where: { caseId },
      orderBy: { dueAt: 'asc' },
    });
  }

  async updateTask(id: string, dto: UpdateCareTaskDto, actor: { id: string; role: string }) {
    const existing = await this.prisma.careTask.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException({ code: 'TASK_NOT_FOUND', message: 'Care task not found' });

    if (existing.status === 'COMPLETED') {
      throw new BadRequestException({ code: 'TASK_COMPLETED', message: 'Cannot edit a completed task' });
    }

    if (dto.assigneeId) {
      const assignee = await this.prisma.user.findUnique({ where: { id: dto.assigneeId } });
      if (!assignee) throw new NotFoundException({ code: 'ASSIGNEE_NOT_FOUND', message: 'Assignee not found' });
    }

    const updated = await this.prisma.careTask.update({
      where: { id },
      data: {
        ...(dto.assigneeId !== undefined ? { assigneeId: dto.assigneeId } : {}),
        ...(dto.dueAt !== undefined ? { dueAt: new Date(dto.dueAt) } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
      },
    });

    await this.audit.record({
      actorId: actor.id,
      action: 'CARE_TASK_UPDATED',
      entity: 'CareTask',
      entityId: id,
      before: { assigneeId: existing.assigneeId, dueAt: existing.dueAt, description: existing.description },
      after: { assigneeId: updated.assigneeId, dueAt: updated.dueAt, description: updated.description },
    });

    return updated;
  }

  // ── Status transitions ──────────────────────────────────────────────────────

  async completeTask(id: string, dto: CompleteCareTaskDto, actor: { id: string; role: string }) {
    const task = await this.prisma.careTask.findUnique({ where: { id } });
    if (!task) throw new NotFoundException({ code: 'TASK_NOT_FOUND', message: 'Care task not found' });

    if (task.status === 'COMPLETED') {
      throw new BadRequestException({ code: 'ALREADY_COMPLETED', message: 'Task is already completed' });
    }

    const completedAt = dto.completedAt ? new Date(dto.completedAt) : new Date();

    const updated = await this.prisma.careTask.update({
      where: { id },
      data: { status: 'COMPLETED', outcome: dto.outcome, completedAt },
    });

    await this.audit.record({
      actorId: actor.id,
      action: 'CARE_TASK_COMPLETED',
      entity: 'CareTask',
      entityId: id,
      before: { status: task.status },
      after: { status: 'COMPLETED', outcome: dto.outcome, completedAt },
    });

    return updated;
  }

  async deferTask(id: string, dto: DeferCareTaskDto, actor: { id: string; role: string }) {
    const task = await this.prisma.careTask.findUnique({ where: { id } });
    if (!task) throw new NotFoundException({ code: 'TASK_NOT_FOUND', message: 'Care task not found' });

    if (task.status === 'COMPLETED') {
      throw new BadRequestException({ code: 'TASK_COMPLETED', message: 'Cannot defer a completed task' });
    }

    // Multiple deferrals are permitted (e.g. repeated CT delays) but each one is audited
    // so the full deferral chain is preserved in the audit log.
    const newDueAt = dto.newDueAt
      ? new Date(dto.newDueAt)
      : new Date(Date.now() + 2 * 60 * 60 * 1000);

    const updated = await this.prisma.careTask.update({
      where: { id },
      data: { status: 'DEFERRED', deferralReason: dto.deferralReason, deferredAt: new Date(), dueAt: newDueAt },
    });

    await this.audit.record({
      actorId: actor.id,
      action: 'CARE_TASK_DEFERRED',
      entity: 'CareTask',
      entityId: id,
      // Preserve the prior deferral reason in the before snapshot so the chain is queryable
      before: { status: task.status, dueAt: task.dueAt, deferralReason: task.deferralReason },
      after: { status: 'DEFERRED', deferralReason: dto.deferralReason, newDueAt },
    });

    return updated;
  }

  async flagForReview(id: string, dto: FlagForReviewDto, actor: { id: string; role: string }) {
    const task = await this.prisma.careTask.findUnique({ where: { id } });
    if (!task) throw new NotFoundException({ code: 'TASK_NOT_FOUND', message: 'Care task not found' });

    // flaggedForReview is for missing-record review only.
    // It is kept separate from `escalated` which is set by the overdue timer.
    const updated = await this.prisma.careTask.update({
      where: { id },
      data: { flaggedForReview: true, flagNote: dto.flagNote },
    });

    await this.audit.record({
      actorId: actor.id,
      action: 'CARE_TASK_FLAGGED',
      entity: 'CareTask',
      entityId: id,
      after: { flaggedForReview: true, flagNote: dto.flagNote },
    });

    return updated;
  }

  // ── Overdue detection + escalation (runs every 60 seconds via onModuleInit) ─

  async markOverdueAndEscalate() {
    const now = new Date();

    const { count } = await this.prisma.careTask.updateMany({
      where: { status: 'DUE', dueAt: { lt: now } },
      data: { status: 'OVERDUE' },
    });

    if (count > 0) {
      this.logger.log(`Marked ${count} care task(s) as OVERDUE`);
    }

    // `escalated` is the timer-only flag; `flaggedForReview` is the manual-review flag.
    // Using separate columns means a manually flagged task still gets escalated if overdue.
    const overdue = await this.prisma.careTask.findMany({
      where: { status: 'OVERDUE', escalated: false },
      include: { ward: { include: { hospital: { select: { id: true } } } } },
    });

    for (const task of overdue) {
      try {
        const coordinator = await this.prisma.user.findFirst({
          where: { hospitalId: task.ward.hospital.id, role: 'DUTY_COORDINATOR', active: true },
          select: { id: true },
        });

        await this.escalation.createAlert({
          caseId: task.caseId ?? task.id,
          careTaskId: task.id,
          ownerId: coordinator?.id ?? null,
          kind: 'CARE_TASK_OVERDUE',
        });

        // Mark escalated so we don't re-escalate on the next tick
        await this.prisma.careTask.update({
          where: { id: task.id },
          data: { escalated: true },
        });

        this.logger.log(`Escalated overdue care task ${task.id} to coordinator ${coordinator?.id ?? 'none'}`);
      } catch (err) {
        // One failure must not block escalation of the remaining tasks
        this.logger.error(`Failed to escalate care task ${task.id}: ${(err as Error).message}`);
      }
    }
  }
}
