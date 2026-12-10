import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateBedDto } from './dto/update-bed.dto';
import { BedReadiness } from '@prisma/client';

@Injectable()
export class BedService {
  constructor(private prisma: PrismaService) {}

  async getBedsByWard(wardId: string) {
    const ward = await this.prisma.ward.findUnique({ where: { id: wardId } });
    if (!ward) throw new NotFoundException('Ward not found');

    return this.prisma.bed.findMany({
      where: { wardId },
      orderBy: { label: 'asc' },
    });
  }

  async updateReadiness(bedId: string, dto: UpdateBedDto) {
    const bed = await this.prisma.bed.findUnique({ where: { id: bedId } });
    if (!bed) throw new NotFoundException('Bed not found');

    // Acceptance Criteria: Cannot be READY without staff
    if (dto.readiness === BedReadiness.READY && dto.staffed === false) {
      throw new BadRequestException('A space cannot be marked ready without assigned staff');
    }

    return this.prisma.bed.update({
      where: { id: bedId },
      data: {
        readiness: dto.readiness,
        staffed: dto.staffed ?? bed.staffed,
        responsiblePerson: dto.responsiblePerson ?? bed.responsiblePerson,
        lastConfirmedAt: new Date(),
      },
    });
  }
}