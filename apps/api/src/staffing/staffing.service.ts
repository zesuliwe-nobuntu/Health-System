import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  AssignStaffToShiftDto,
  CheckInDto,
  CheckOutDto,
  CreateShiftDto,
  CreateStaffProfileDto,
  CreateWardStaffingProfileDto,
  SetAvailabilityDto,
  UpdateStaffProfileDto,
} from './dto/staffing.dto';

@Injectable()
export class StaffingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  // ── Staff profiles ──────────────────────────────────────────────────────────

  async createStaffProfile(dto: CreateStaffProfileDto, actor: { id: string; role: string }) {
    const user = await this.prisma.user.findUnique({ where: { id: dto.userId } });
    if (!user) throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'User not found' });

    const hospital = await this.prisma.hospital.findUnique({ where: { id: dto.hospitalId } });
    if (!hospital) throw new NotFoundException({ code: 'HOSPITAL_NOT_FOUND', message: 'Hospital not found' });

    const existing = await this.prisma.staffProfile.findUnique({ where: { userId: dto.userId } });
    if (existing) throw new ConflictException({ code: 'PROFILE_EXISTS', message: 'Staff profile already exists for this user' });

    const profile = await this.prisma.staffProfile.create({
      data: {
        userId: dto.userId,
        hospitalId: dto.hospitalId,
        professionalCategory: dto.professionalCategory,
        skills: dto.skills ?? [],
        registrationNumber: dto.registrationNumber,
      },
      include: { user: { select: { id: true, fullName: true, email: true, role: true } } },
    });

    await this.audit.record({
      actorId: actor.id,
      action: 'STAFF_PROFILE_CREATED',
      entity: 'StaffProfile',
      entityId: profile.id,
      after: { userId: dto.userId, professionalCategory: dto.professionalCategory, hospitalId: dto.hospitalId },
    });

    return profile;
  }

  async getStaffProfile(id: string) {
    const profile = await this.prisma.staffProfile.findUnique({
      where: { id },
      include: { user: { select: { id: true, fullName: true, email: true, role: true } } },
    });
    if (!profile) throw new NotFoundException({ code: 'PROFILE_NOT_FOUND', message: 'Staff profile not found' });
    return profile;
  }

  async listStaffProfiles(hospitalId: string) {
    const hospital = await this.prisma.hospital.findUnique({ where: { id: hospitalId } });
    if (!hospital) throw new NotFoundException({ code: 'HOSPITAL_NOT_FOUND', message: 'Hospital not found' });

    return this.prisma.staffProfile.findMany({
      where: { hospitalId },
      include: { user: { select: { id: true, fullName: true, email: true, role: true } } },
      orderBy: { user: { fullName: 'asc' } },
    });
  }

  async updateStaffProfile(id: string, dto: UpdateStaffProfileDto, actor: { id: string; role: string }) {
    const existing = await this.prisma.staffProfile.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException({ code: 'PROFILE_NOT_FOUND', message: 'Staff profile not found' });

    const updated = await this.prisma.staffProfile.update({
      where: { id },
      data: {
        ...(dto.professionalCategory !== undefined ? { professionalCategory: dto.professionalCategory } : {}),
        ...(dto.skills !== undefined ? { skills: dto.skills } : {}),
        ...(dto.registrationNumber !== undefined ? { registrationNumber: dto.registrationNumber } : {}),
      },
      include: { user: { select: { id: true, fullName: true, email: true, role: true } } },
    });

    await this.audit.record({
      actorId: actor.id,
      action: 'STAFF_PROFILE_UPDATED',
      entity: 'StaffProfile',
      entityId: id,
      before: { professionalCategory: existing.professionalCategory, skills: existing.skills },
      after: { professionalCategory: updated.professionalCategory, skills: updated.skills },
    });

    return updated;
  }

  // ── Ward staffing profiles (versioned minimum cover) ───────────────────────

  async createWardStaffingProfile(
    wardId: string,
    dto: CreateWardStaffingProfileDto,
    actor: { id: string; role: string },
  ) {
    const ward = await this.prisma.ward.findUnique({ where: { id: wardId } });
    if (!ward) throw new NotFoundException({ code: 'WARD_NOT_FOUND', message: 'Ward not found' });

    // Close the current active profile before creating a new version
    await this.prisma.wardStaffingProfile.updateMany({
      where: { wardId, effectiveTo: null },
      data: { effectiveTo: new Date(dto.effectiveFrom) },
    });

    const profile = await this.prisma.wardStaffingProfile.create({
      data: {
        wardId,
        minimumCover: dto.minimumCover,
        requiredSkills: dto.requiredSkills ?? [],
        approvingAuthority: dto.approvingAuthority,
        approvedBy: dto.approvedBy,
        effectiveFrom: new Date(dto.effectiveFrom),
        effectiveTo: dto.effectiveTo ? new Date(dto.effectiveTo) : null,
        notes: dto.notes,
      },
    });

    await this.audit.record({
      actorId: actor.id,
      action: 'WARD_STAFFING_PROFILE_CREATED',
      entity: 'WardStaffingProfile',
      entityId: profile.id,
      after: { wardId, minimumCover: dto.minimumCover, approvingAuthority: dto.approvingAuthority, effectiveFrom: dto.effectiveFrom },
    });

    return profile;
  }

  async listWardStaffingProfiles(wardId: string) {
    const ward = await this.prisma.ward.findUnique({ where: { id: wardId } });
    if (!ward) throw new NotFoundException({ code: 'WARD_NOT_FOUND', message: 'Ward not found' });

    return this.prisma.wardStaffingProfile.findMany({
      where: { wardId },
      orderBy: { effectiveFrom: 'desc' },
    });
  }

  async getActiveWardStaffingProfile(wardId: string) {
    const ward = await this.prisma.ward.findUnique({ where: { id: wardId } });
    if (!ward) throw new NotFoundException({ code: 'WARD_NOT_FOUND', message: 'Ward not found' });

    const profile = await this.prisma.wardStaffingProfile.findFirst({
      where: { wardId, effectiveTo: null },
      orderBy: { effectiveFrom: 'desc' },
    });

    if (!profile) throw new NotFoundException({ code: 'NO_ACTIVE_PROFILE', message: 'No active staffing profile for this ward' });
    return profile;
  }

  // ── Shifts ──────────────────────────────────────────────────────────────────

  async createShift(wardId: string, dto: CreateShiftDto, actor: { id: string; role: string }) {
    const ward = await this.prisma.ward.findUnique({ where: { id: wardId } });
    if (!ward) throw new NotFoundException({ code: 'WARD_NOT_FOUND', message: 'Ward not found' });

    const start = new Date(dto.startTime);
    const end = new Date(dto.endTime);
    if (end <= start) {
      throw new BadRequestException({ code: 'INVALID_SHIFT_TIMES', message: 'endTime must be after startTime' });
    }

    const shift = await this.prisma.shift.create({
      data: {
        wardId,
        shiftType: dto.shiftType as any,
        startTime: start,
        endTime: end,
        date: new Date(dto.date),
        createdBy: actor.id,
      },
    });

    await this.audit.record({
      actorId: actor.id,
      action: 'SHIFT_CREATED',
      entity: 'Shift',
      entityId: shift.id,
      after: { wardId, shiftType: dto.shiftType, date: dto.date },
    });

    return shift;
  }

  async listShifts(wardId: string, date?: string) {
    const ward = await this.prisma.ward.findUnique({ where: { id: wardId } });
    if (!ward) throw new NotFoundException({ code: 'WARD_NOT_FOUND', message: 'Ward not found' });

    return this.prisma.shift.findMany({
      where: {
        wardId,
        ...(date ? { date: new Date(date) } : {}),
      },
      include: {
        assignments: {
          include: {
            staffProfile: {
              include: { user: { select: { id: true, fullName: true, role: true } } },
            },
          },
        },
      },
      orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
    });
  }

  async deleteShift(shiftId: string, actor: { id: string; role: string }) {
    const shift = await this.prisma.shift.findUnique({ where: { id: shiftId } });
    if (!shift) throw new NotFoundException({ code: 'SHIFT_NOT_FOUND', message: 'Shift not found' });

    const hasAssignments = await this.prisma.shiftAssignment.count({ where: { shiftId } });
    if (hasAssignments > 0) {
      throw new BadRequestException({ code: 'SHIFT_HAS_ASSIGNMENTS', message: 'Remove all staff assignments before deleting a shift' });
    }

    await this.prisma.shift.delete({ where: { id: shiftId } });
    await this.audit.record({
      actorId: actor.id,
      action: 'SHIFT_DELETED',
      entity: 'Shift',
      entityId: shiftId,
      before: { wardId: shift.wardId, shiftType: shift.shiftType, date: shift.date },
    });

    return { deleted: true, id: shiftId };
  }

  // ── Shift assignments ───────────────────────────────────────────────────────

  async assignStaffToShift(shiftId: string, dto: AssignStaffToShiftDto, actor: { id: string; role: string }) {
    const shift = await this.prisma.shift.findUnique({ where: { id: shiftId } });
    if (!shift) throw new NotFoundException({ code: 'SHIFT_NOT_FOUND', message: 'Shift not found' });

    const staffProfile = await this.prisma.staffProfile.findUnique({ where: { id: dto.staffProfileId } });
    if (!staffProfile) throw new NotFoundException({ code: 'PROFILE_NOT_FOUND', message: 'Staff profile not found' });

    const assignment = await this.prisma.shiftAssignment.create({
      data: {
        shiftId,
        staffProfileId: dto.staffProfileId,
        assignedBy: actor.id,
        notes: dto.notes,
      },
      include: {
        staffProfile: { include: { user: { select: { id: true, fullName: true } } } },
        shift: { select: { id: true, shiftType: true, date: true, wardId: true } },
      },
    });

    await this.audit.record({
      actorId: actor.id,
      action: 'SHIFT_STAFF_ASSIGNED',
      entity: 'ShiftAssignment',
      entityId: assignment.id,
      after: { shiftId, staffProfileId: dto.staffProfileId },
    });

    return assignment;
  }

  async removeStaffFromShift(assignmentId: string, actor: { id: string; role: string }) {
    const assignment = await this.prisma.shiftAssignment.findUnique({ where: { id: assignmentId } });
    if (!assignment) throw new NotFoundException({ code: 'ASSIGNMENT_NOT_FOUND', message: 'Assignment not found' });

    await this.prisma.shiftAssignment.delete({ where: { id: assignmentId } });
    await this.audit.record({
      actorId: actor.id,
      action: 'SHIFT_STAFF_REMOVED',
      entity: 'ShiftAssignment',
      entityId: assignmentId,
      before: { shiftId: assignment.shiftId, staffProfileId: assignment.staffProfileId },
    });

    return { deleted: true, id: assignmentId };
  }

  async checkIn(assignmentId: string, dto: CheckInDto, actor: { id: string; role: string }) {
    const assignment = await this.prisma.shiftAssignment.findUnique({ where: { id: assignmentId } });
    if (!assignment) throw new NotFoundException({ code: 'ASSIGNMENT_NOT_FOUND', message: 'Assignment not found' });
    if (assignment.checkedInAt) throw new BadRequestException({ code: 'ALREADY_CHECKED_IN', message: 'Already checked in' });

    const checkedInAt = dto.checkedInAt ? new Date(dto.checkedInAt) : new Date();
    const updated = await this.prisma.shiftAssignment.update({
      where: { id: assignmentId },
      data: { checkedInAt },
    });

    await this.audit.record({
      actorId: actor.id,
      action: 'SHIFT_CHECK_IN',
      entity: 'ShiftAssignment',
      entityId: assignmentId,
      after: { checkedInAt },
    });

    return updated;
  }

  async checkOut(assignmentId: string, dto: CheckOutDto, actor: { id: string; role: string }) {
    const assignment = await this.prisma.shiftAssignment.findUnique({ where: { id: assignmentId } });
    if (!assignment) throw new NotFoundException({ code: 'ASSIGNMENT_NOT_FOUND', message: 'Assignment not found' });
    if (!assignment.checkedInAt) throw new BadRequestException({ code: 'NOT_CHECKED_IN', message: 'Must check in before checking out' });
    if (assignment.checkedOutAt) throw new BadRequestException({ code: 'ALREADY_CHECKED_OUT', message: 'Already checked out' });

    const checkedOutAt = dto.checkedOutAt ? new Date(dto.checkedOutAt) : new Date();
    const updated = await this.prisma.shiftAssignment.update({
      where: { id: assignmentId },
      data: { checkedOutAt },
    });

    await this.audit.record({
      actorId: actor.id,
      action: 'SHIFT_CHECK_OUT',
      entity: 'ShiftAssignment',
      entityId: assignmentId,
      after: { checkedOutAt },
    });

    return updated;
  }

  // ── Staff availability ──────────────────────────────────────────────────────

  async setAvailability(staffProfileId: string, dto: SetAvailabilityDto, actor: { id: string; role: string }) {
    const profile = await this.prisma.staffProfile.findUnique({ where: { id: staffProfileId } });
    if (!profile) throw new NotFoundException({ code: 'PROFILE_NOT_FOUND', message: 'Staff profile not found' });

    if (dto.status === 'ON_APPROVED_BREAK' && !dto.reason) {
      throw new BadRequestException({ code: 'REASON_REQUIRED', message: 'A reason is required for approved break' });
    }

    const record = await this.prisma.staffAvailability.create({
      data: {
        staffProfileId,
        status: dto.status as any,
        reason: dto.reason,
        recordedBy: actor.id,
      },
    });

    await this.audit.record({
      actorId: actor.id,
      action: 'STAFF_AVAILABILITY_SET',
      entity: 'StaffAvailability',
      entityId: record.id,
      after: { staffProfileId, status: dto.status, reason: dto.reason },
    });

    return record;
  }

  async getCurrentAvailability(staffProfileId: string) {
    const profile = await this.prisma.staffProfile.findUnique({ where: { id: staffProfileId } });
    if (!profile) throw new NotFoundException({ code: 'PROFILE_NOT_FOUND', message: 'Staff profile not found' });

    const latest = await this.prisma.staffAvailability.findFirst({
      where: { staffProfileId },
      orderBy: { recordedAt: 'desc' },
    });

    return { staffProfileId, currentStatus: latest?.status ?? 'UNKNOWN', recordedAt: latest?.recordedAt ?? null };
  }

  async listAvailabilityHistory(staffProfileId: string) {
    const profile = await this.prisma.staffProfile.findUnique({ where: { id: staffProfileId } });
    if (!profile) throw new NotFoundException({ code: 'PROFILE_NOT_FOUND', message: 'Staff profile not found' });

    return this.prisma.staffAvailability.findMany({
      where: { staffProfileId },
      orderBy: { recordedAt: 'desc' },
      take: 50,
    });
  }
}
