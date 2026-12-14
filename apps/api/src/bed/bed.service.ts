import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { UpdateBedDto } from './dto/update-bed.dto';
import { BedReadiness } from '@prisma/client';

@Injectable()
export class BedService {
  private readonly staleThresholdMinutes = Number(process.env.BED_STALE_MINUTES ?? 60);

  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private realtime: RealtimeGateway,
  ) {}

  private isBedStale(lastConfirmedAt: Date | null | undefined, now = new Date()): boolean {
    if (!lastConfirmedAt) return true;
    return now.getTime() - new Date(lastConfirmedAt).getTime() > this.staleThresholdMinutes * 60 * 1000;
  }

  private withStaleFlag<T extends { lastConfirmedAt?: Date | null }>(bed: T) {
    return { ...bed, isStale: this.isBedStale(bed.lastConfirmedAt) };
  }

  async getBedsByWard(wardId: string) {
    const ward = await this.prisma.ward.findUnique({ where: { id: wardId } });
    if (!ward) {
      throw new NotFoundException({ code: 'WARD_NOT_FOUND', message: 'Ward not found' });
    }

    const beds = await this.prisma.bed.findMany({
      where: { wardId },
      orderBy: { label: 'asc' },
    });
    return beds.map((b) => this.withStaleFlag(b));
  }

  async updateReadiness(
    bedId: string,
    dto: UpdateBedDto,
    actor?: { id: string; role: string },
  ) {
    const bed = await this.prisma.bed.findUnique({ where: { id: bedId } });
    if (!bed) {
      throw new NotFoundException({ code: 'BED_NOT_FOUND', message: 'Bed not found' });
    }

    const nextStaffed = dto.staffed ?? bed.staffed;
    const nextReadiness = dto.readiness ?? bed.readiness;

    // A care space can only be READY when staffed is true (on the bed or in the update).
    if (nextReadiness === BedReadiness.READY && !nextStaffed) {
      throw new BadRequestException({
        code: 'NOT_STAFFED',
        message: 'A space cannot be marked ready without assigned staff',
      });
    }

    const updated = await this.prisma.bed.update({
      where: { id: bedId },
      data: {
        readiness: nextReadiness,
        staffed: nextStaffed,
        responsiblePerson: dto.responsiblePerson ?? actor?.id ?? bed.responsiblePerson,
        lastConfirmedAt: new Date(),
      },
    });

    await this.audit.record({
      actorId: actor?.id,
      action: 'BED_READINESS',
      entity: 'Bed',
      entityId: bedId,
      before: {
        readiness: bed.readiness,
        staffed: bed.staffed,
        responsiblePerson: bed.responsiblePerson,
      },
      after: {
        readiness: updated.readiness,
        staffed: updated.staffed,
        responsiblePerson: updated.responsiblePerson,
      },
    });

    const result = this.withStaleFlag(updated);
    this.realtime.emitToRoom('dispatch', 'bed.updated', result);
    return result;
  }
}