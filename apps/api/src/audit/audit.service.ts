import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';

@Injectable()
export class AuditService {
  constructor(
    private prisma: PrismaService,
    private encryption: EncryptionService,
  ) {}

  async record(params: {
    actorId?: string;
    action: string;
    entity: string;
    entityId: string;
    before?: any;
    after?: any;
    reason?: string;
    requestId?: string;
  }) {
    return this.prisma.auditLog.create({
      data: {
        actorId: params.actorId,
        action: params.action,
        entity: params.entity,
        entityId: params.entityId,
        before: params.before ?? undefined,
        after: params.after ?? undefined,
        reason: params.reason,
        requestId: params.requestId,
      },
    });
  }

  list(entity: string, entityId: string) {
    return this.prisma.auditLog.findMany({
      where: { entity, entityId },
      orderBy: { eventTime: 'desc' },
    });
  }

  // BE-CORE-10: called when a user reads a patient record via break-glass
  async recordBreakGlass(params: {
    actorId: string;
    entity: string;
    entityId: string;
    reason: string;
    requestId?: string;
  }) {
    return this.prisma.auditLog.create({
      data: {
        actorId: params.actorId,
        action: 'BREAK_GLASS_ACCESS',
        entity: params.entity,
        entityId: params.entityId,
        reason: params.reason,
        requestId: params.requestId,
        reviewStatus: 'PENDING',
      },
    });
  }

  async listBreakGlass(status?: string) {
    return this.prisma.auditLog.findMany({
      where: {
        action: 'BREAK_GLASS_ACCESS',
        ...(status ? { reviewStatus: status } : {}),
      },
      orderBy: { eventTime: 'desc' },
    });
  }

  async reviewBreakGlass(
    auditLogId: string,
    decision: 'APPROVED' | 'FLAGGED',
    note: string | undefined,
    reviewerId: string,
  ) {
    const before = await this.prisma.auditLog.findUnique({
      where: { id: auditLogId },
    });
    if (!before) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Break-glass entry not found',
      });
    }
    if (before.action !== 'BREAK_GLASS_ACCESS') {
      throw new NotFoundException({
        code: 'NOT_BREAK_GLASS',
        message: 'Entry is not a break-glass record',
      });
    }

    const updated = await this.prisma.auditLog.update({
      where: { id: auditLogId },
      data: {
        reviewStatus: decision,
        reviewedBy: reviewerId,
        reviewedAt: new Date(),
        reviewNote: note ? this.encryption.encrypt(note) : null,
      },
    });

    // The review itself is audited — no patient data in this entry
    await this.record({
      actorId: reviewerId,
      action: 'BREAK_GLASS_REVIEW',
      entity: 'AuditLog',
      entityId: auditLogId,
      before: { reviewStatus: before.reviewStatus },
      after: { reviewStatus: decision, noteEncrypted: !!note },
    });

    return updated;
  }
}