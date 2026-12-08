import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
@Injectable()
export class AuditService {
  constructor(private prisma: PrismaService) {}
  async record(p: { actorId?: string; action: string; entity: string; entityId: string; before?: any; after?: any; reason?: string; requestId?: string }) {
    return this.prisma.auditLog.create({
      data: {
        actorId: p.actorId, action: p.action, entity: p.entity, entityId: p.entityId,
        before: p.before ?? undefined, after: p.after ?? undefined, reason: p.reason, requestId: p.requestId,
      },
    });
  }
  list(entity: string, entityId: string) {
    return this.prisma.auditLog.findMany({ where: { entity, entityId }, orderBy: { eventTime: 'desc' } });
  }
}
