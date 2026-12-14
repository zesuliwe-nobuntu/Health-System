import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { BedReadiness } from '@prisma/client';
import { BedModule } from './bed.module';
import { BedService } from './bed.service';

describe('BedService', () => {
  let service: BedService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      ward: { findUnique: jest.fn() },
      bed: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
    };
    service = new BedService(prisma);
  });

  it('resolves BedService through BedModule and PrismaModule', async () => {
    const moduleRef = await Test.createTestingModule({ imports: [BedModule] }).compile();

    expect(moduleRef.get(BedService)).toBeInstanceOf(BedService);
    await moduleRef.close();
  });

  it('rejects listing beds for a missing ward', async () => {
    prisma.ward.findUnique.mockResolvedValue(null);

    await expect(service.getBedsByWard('missing')).rejects.toThrow(NotFoundException);
  });

  it('rejects marking an unstaffed bed ready when staffing is omitted', async () => {
    prisma.bed.findUnique.mockResolvedValue({
      id: 'bed-1',
      readiness: BedReadiness.PREPARING,
      staffed: false,
      responsiblePerson: null,
    });

    await expect(
      service.updateReadiness('bed-1', { readiness: BedReadiness.READY }),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.bed.update).not.toHaveBeenCalled();
  });

  it('rejects unstaffing a bed that remains ready', async () => {
    prisma.bed.findUnique.mockResolvedValue({
      id: 'bed-1',
      readiness: BedReadiness.READY,
      staffed: true,
      responsiblePerson: null,
    });

    await expect(service.updateReadiness('bed-1', { staffed: false })).rejects.toThrow(
      BadRequestException,
    );
    expect(prisma.bed.update).not.toHaveBeenCalled();
  });

  it('updates the final readiness and staffing state when valid', async () => {
    const bed = {
      id: 'bed-1',
      readiness: BedReadiness.PREPARING,
      staffed: true,
      responsiblePerson: null,
    };
    const updatedBed = { ...bed, readiness: BedReadiness.READY };
    prisma.bed.findUnique.mockResolvedValue(bed);
    prisma.bed.update.mockResolvedValue(updatedBed);

    await expect(
      service.updateReadiness('bed-1', { readiness: BedReadiness.READY }),
    ).resolves.toEqual(updatedBed);
    expect(prisma.bed.update).toHaveBeenCalledWith({
      where: { id: 'bed-1' },
      data: {
        readiness: BedReadiness.READY,
        staffed: true,
        responsiblePerson: null,
        lastConfirmedAt: expect.any(Date),
      },
    });
  });
});
