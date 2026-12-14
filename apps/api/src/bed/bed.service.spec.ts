import { BadRequestException, NotFoundException } from '@nestjs/common';
import { BedReadiness } from '@prisma/client';
import { BedService } from './bed.service';

describe('BedService', () => {
  let service: BedService;
  let prisma: any;
  let audit: any;
  let realtime: any;

  const actor = { id: 'user-1', role: 'WARD_MANAGER' };

  beforeEach(() => {
    prisma = {
      ward: { findUnique: jest.fn() },
      bed: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
    };
    audit = { record: jest.fn().mockResolvedValue(undefined) };
    realtime = { emitToRoom: jest.fn() };
    service = new BedService(prisma, audit, realtime);
  });

  it('throws NotFoundException when ward does not exist', async () => {
    prisma.ward.findUnique.mockResolvedValue(null);
    await expect(service.getBedsByWard('missing')).rejects.toThrow(NotFoundException);
  });

  it('rejects marking an unstaffed bed READY even when dto.staffed is omitted', async () => {
    prisma.bed.findUnique.mockResolvedValue({
      id: 'b1',
      readiness: BedReadiness.PREPARING,
      staffed: false,
      responsiblePerson: null,
    });

    await expect(
      service.updateReadiness('b1', { readiness: BedReadiness.READY }, actor),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.bed.update).not.toHaveBeenCalled();
  });

  it('rejects unstaffing a bed that remains READY', async () => {
    prisma.bed.findUnique.mockResolvedValue({
      id: 'b1',
      readiness: BedReadiness.READY,
      staffed: true,
      responsiblePerson: 'user-1',
    });

    await expect(
      service.updateReadiness('b1', { staffed: false }, actor),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.bed.update).not.toHaveBeenCalled();
  });

  it('updates readiness, records audit, and emits realtime event when staffed', async () => {
    const now = new Date();
    prisma.bed.findUnique.mockResolvedValue({
      id: 'b1',
      readiness: BedReadiness.PREPARING,
      staffed: true,
      responsiblePerson: null,
    });
    prisma.bed.update.mockResolvedValue({
      id: 'b1',
      readiness: BedReadiness.READY,
      staffed: true,
      responsiblePerson: actor.id,
      lastConfirmedAt: now,
    });

    const result = await service.updateReadiness(
      'b1',
      { readiness: BedReadiness.READY },
      actor,
    );

    expect(result.readiness).toBe(BedReadiness.READY);
    expect(result.isStale).toBe(false);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'BED_READINESS', entityId: 'b1', actorId: actor.id }),
    );
    expect(realtime.emitToRoom).toHaveBeenCalledWith('dispatch', 'bed.updated', result);
  });
});
