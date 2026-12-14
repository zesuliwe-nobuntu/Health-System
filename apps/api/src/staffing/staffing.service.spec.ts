import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { StaffingService } from './staffing.service';

describe('StaffingService (BE-HOSP-03)', () => {
  let service: StaffingService;
  let prisma: any;
  let audit: any;

  const actor = { id: 'user-1', role: 'DUTY_COORDINATOR' };

  beforeEach(() => {
    prisma = {
      user:                 { findUnique: jest.fn() },
      hospital:             { findUnique: jest.fn() },
      ward:                 { findUnique: jest.fn() },
      staffProfile:         { findUnique: jest.fn(), findMany: jest.fn(), create: jest.fn(), update: jest.fn() },
      wardStaffingProfile:  { findUnique: jest.fn(), findMany: jest.fn(), findFirst: jest.fn(), create: jest.fn(), updateMany: jest.fn() },
      shift:                { findUnique: jest.fn(), findMany: jest.fn(), create: jest.fn(), delete: jest.fn() },
      shiftAssignment:      { findUnique: jest.fn(), findMany: jest.fn(), create: jest.fn(), update: jest.fn(), delete: jest.fn(), count: jest.fn() },
      staffAvailability:    { findFirst: jest.fn(), findMany: jest.fn(), create: jest.fn() },
    };
    audit = { record: jest.fn().mockResolvedValue(undefined) };
    service = new StaffingService(prisma, audit);
  });

  // ── Staff profiles ──────────────────────────────────────────────────────────

  it('creates a staff profile and records audit', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'u1' });
    prisma.hospital.findUnique.mockResolvedValue({ id: 'h1' });
    prisma.staffProfile.findUnique.mockResolvedValue(null);
    prisma.staffProfile.create.mockResolvedValue({
      id: 'sp1', userId: 'u1', hospitalId: 'h1', professionalCategory: 'REGISTERED_NURSE', skills: ['ICU'],
    });

    const res = await service.createStaffProfile(
      { userId: 'u1', hospitalId: 'h1', professionalCategory: 'REGISTERED_NURSE', skills: ['ICU'] },
      actor,
    );

    expect(res.id).toBe('sp1');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'STAFF_PROFILE_CREATED', entityId: 'sp1' }));
  });

  it('rejects creating a duplicate staff profile for the same user', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'u1' });
    prisma.hospital.findUnique.mockResolvedValue({ id: 'h1' });
    prisma.staffProfile.findUnique.mockResolvedValue({ id: 'sp-existing' });

    await expect(
      service.createStaffProfile({ userId: 'u1', hospitalId: 'h1', professionalCategory: 'DOCTOR' }, actor),
    ).rejects.toThrow(ConflictException);
  });

  it('throws NotFoundException for a missing staff profile', async () => {
    prisma.staffProfile.findUnique.mockResolvedValue(null);
    await expect(service.getStaffProfile('nonexistent')).rejects.toThrow(NotFoundException);
  });

  // ── Ward staffing profiles ──────────────────────────────────────────────────

  it('creates a ward staffing profile and closes the previous active one', async () => {
    prisma.ward.findUnique.mockResolvedValue({ id: 'w1' });
    prisma.wardStaffingProfile.updateMany.mockResolvedValue({ count: 1 });
    prisma.wardStaffingProfile.create.mockResolvedValue({
      id: 'wsp1', wardId: 'w1', minimumCover: 3, approvingAuthority: 'Director of Nursing', effectiveFrom: new Date(),
    });

    const res = await service.createWardStaffingProfile('w1', {
      minimumCover: 3,
      approvingAuthority: 'Director of Nursing',
      effectiveFrom: '2026-12-14T00:00:00.000Z',
    }, actor);

    expect(res.id).toBe('wsp1');
    expect(prisma.wardStaffingProfile.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { wardId: 'w1', effectiveTo: null } }),
    );
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'WARD_STAFFING_PROFILE_CREATED' }));
  });

  it('throws when no active staffing profile exists for a ward', async () => {
    prisma.ward.findUnique.mockResolvedValue({ id: 'w1' });
    prisma.wardStaffingProfile.findFirst.mockResolvedValue(null);
    await expect(service.getActiveWardStaffingProfile('w1')).rejects.toThrow(NotFoundException);
  });

  // ── Shifts ──────────────────────────────────────────────────────────────────

  it('creates a shift and records audit', async () => {
    prisma.ward.findUnique.mockResolvedValue({ id: 'w1' });
    prisma.shift.create.mockResolvedValue({ id: 's1', wardId: 'w1', shiftType: 'DAY', date: new Date() });

    const res = await service.createShift('w1', {
      shiftType: 'DAY',
      startTime: '2026-12-15T07:00:00.000Z',
      endTime:   '2026-12-15T19:00:00.000Z',
      date:      '2026-12-15',
    }, actor);

    expect(res.id).toBe('s1');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'SHIFT_CREATED' }));
  });

  it('rejects a shift where endTime is before startTime', async () => {
    prisma.ward.findUnique.mockResolvedValue({ id: 'w1' });

    await expect(service.createShift('w1', {
      shiftType: 'DAY',
      startTime: '2026-12-15T19:00:00.000Z',
      endTime:   '2026-12-15T07:00:00.000Z',
      date:      '2026-12-15',
    }, actor)).rejects.toThrow(BadRequestException);
  });

  it('refuses to delete a shift that has assignments', async () => {
    prisma.shift.findUnique.mockResolvedValue({ id: 's1', wardId: 'w1', shiftType: 'DAY', date: new Date() });
    prisma.shiftAssignment.count.mockResolvedValue(2);

    await expect(service.deleteShift('s1', actor)).rejects.toThrow(BadRequestException);
  });

  // ── Shift assignments ───────────────────────────────────────────────────────

  it('assigns a staff member to a shift', async () => {
    prisma.shift.findUnique.mockResolvedValue({ id: 's1' });
    prisma.staffProfile.findUnique.mockResolvedValue({ id: 'sp1' });
    prisma.shiftAssignment.create.mockResolvedValue({ id: 'sa1', shiftId: 's1', staffProfileId: 'sp1' });

    const res = await service.assignStaffToShift('s1', { staffProfileId: 'sp1' }, actor);
    expect(res.id).toBe('sa1');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'SHIFT_STAFF_ASSIGNED' }));
  });

  it('records a check-in with the provided timestamp', async () => {
    prisma.shiftAssignment.findUnique.mockResolvedValue({ id: 'sa1', checkedInAt: null });
    prisma.shiftAssignment.update.mockResolvedValue({ id: 'sa1', checkedInAt: new Date('2026-12-15T07:05:00.000Z') });

    const res = await service.checkIn('sa1', { checkedInAt: '2026-12-15T07:05:00.000Z' }, actor);
    expect(res.checkedInAt).toBeTruthy();
  });

  it('rejects a second check-in', async () => {
    prisma.shiftAssignment.findUnique.mockResolvedValue({ id: 'sa1', checkedInAt: new Date() });
    await expect(service.checkIn('sa1', {}, actor)).rejects.toThrow(BadRequestException);
  });

  it('rejects check-out if not yet checked in', async () => {
    prisma.shiftAssignment.findUnique.mockResolvedValue({ id: 'sa1', checkedInAt: null, checkedOutAt: null });
    await expect(service.checkOut('sa1', {}, actor)).rejects.toThrow(BadRequestException);
  });

  // ── Staff availability ──────────────────────────────────────────────────────

  it('records an availability status and audits it', async () => {
    prisma.staffProfile.findUnique.mockResolvedValue({ id: 'sp1' });
    prisma.staffAvailability.create.mockResolvedValue({ id: 'av1', status: 'WITH_PATIENT', recordedAt: new Date() });

    const res = await service.setAvailability('sp1', { status: 'WITH_PATIENT' }, actor);
    expect(res.status).toBe('WITH_PATIENT');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'STAFF_AVAILABILITY_SET' }));
  });

  it('requires a reason for ON_APPROVED_BREAK', async () => {
    prisma.staffProfile.findUnique.mockResolvedValue({ id: 'sp1' });
    await expect(
      service.setAvailability('sp1', { status: 'ON_APPROVED_BREAK' }, actor),
    ).rejects.toThrow(BadRequestException);
  });

  it('allows ON_APPROVED_BREAK when a reason is provided', async () => {
    prisma.staffProfile.findUnique.mockResolvedValue({ id: 'sp1' });
    prisma.staffAvailability.create.mockResolvedValue({ id: 'av2', status: 'ON_APPROVED_BREAK', reason: 'Meal break' });

    const res = await service.setAvailability('sp1', { status: 'ON_APPROVED_BREAK', reason: 'Meal break approved by Sr. Nkosi' }, actor);
    expect(res.status).toBe('ON_APPROVED_BREAK');
  });

  it('returns UNKNOWN when no availability has been recorded', async () => {
    prisma.staffProfile.findUnique.mockResolvedValue({ id: 'sp1' });
    prisma.staffAvailability.findFirst.mockResolvedValue(null);

    const res = await service.getCurrentAvailability('sp1');
    expect(res.currentStatus).toBe('UNKNOWN');
  });
});
