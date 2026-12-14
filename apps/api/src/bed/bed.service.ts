import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateBedDto } from './dto/update-bed.dto';
import { BedReadiness } from '@prisma/client';

@Injectable()
export class BedService {
  constructor(private readonly prisma: PrismaService) {}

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

    // Validate the final state so partial updates cannot leave a READY bed unstaffed.
    const nextReadiness = dto.readiness ?? bed.readiness;
    const nextStaffed = dto.staffed ?? bed.staffed;
    if (nextReadiness === BedReadiness.READY && !nextStaffed) {
      throw new BadRequestException('A space cannot be marked ready without assigned staff');
    }

    return this.prisma.bed.update({
      where: { id: bedId },
      data: {
        readiness: nextReadiness,
        staffed: nextStaffed,
        responsiblePerson: dto.responsiblePerson ?? bed.responsiblePerson,
        lastConfirmedAt: new Date(),
      },
    });
  }
}
