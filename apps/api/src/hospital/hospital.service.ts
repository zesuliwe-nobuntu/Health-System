import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { BedReadiness, CaseStatus, PreAlertDto, Role } from '@ecp/shared-types';
import { EscalationService } from '../notifications/escalation.service';
import {
  CreateBedDto,
  CreateHospitalDto,
  CreateWardDto,
  UpdateBedDto,
  UpdateHospitalDto,
  UpdateWardDto,
} from './dto/hospital.dto';

// Allowed readiness transitions (proposal §bed-readiness-states)
const READINESS_TRANSITIONS: Record<BedReadiness, BedReadiness[]> = {
  [BedReadiness.UNAVAILABLE]: [BedReadiness.REQUESTED],
  [BedReadiness.REQUESTED]:   [BedReadiness.ALLOCATED, BedReadiness.UNAVAILABLE],
  [BedReadiness.ALLOCATED]:   [BedReadiness.PREPARING, BedReadiness.UNAVAILABLE],
  [BedReadiness.PREPARING]:   [BedReadiness.READY,     BedReadiness.UNAVAILABLE],
  [BedReadiness.READY]:       [BedReadiness.UNAVAILABLE],
};

@Injectable()
export class HospitalService {
  private readonly staleThresholdMinutes = Number(process.env.BED_STALE_MINUTES ?? 60);

  constructor(private prisma: PrismaService, private audit: AuditService, private realtime: RealtimeGateway, private escalation: EscalationService) {}

  isBedStale(lastConfirmedAt: Date | null | undefined, now = new Date()): boolean {
    if (!lastConfirmedAt) return true;
    const ageMs = now.getTime() - new Date(lastConfirmedAt).getTime();
    return ageMs > this.staleThresholdMinutes * 60 * 1000;
  }

  isValidReadinessTransition(from: BedReadiness, to: BedReadiness): boolean {
    return READINESS_TRANSITIONS[from]?.includes(to) ?? false;
  }

  private withStaleFlag<T extends { lastConfirmedAt?: Date | null }>(bed: T) {
    return { ...bed, isStale: this.isBedStale(bed.lastConfirmedAt) };
  }

  async listHospitals() {
    const hospitals = await this.prisma.hospital.findMany({ include: { wards: { include: { beds: true } } } });
    return hospitals.map((h) => ({
      ...h,
      wards: h.wards.map((w) => ({ ...w, beds: w.beds.map((b) => this.withStaleFlag(b)) })),
    }));
  }

  async getHospital(id: string) {
    const hospital = await this.prisma.hospital.findUnique({
      where: { id },
      include: { wards: { include: { beds: true } } },
    });
    if (!hospital) throw new NotFoundException({ code: 'HOSPITAL_NOT_FOUND', message: 'Hospital not found' });
    return {
      ...hospital,
      wards: hospital.wards.map((w) => ({ ...w, beds: w.beds.map((b) => this.withStaleFlag(b)) })),
    };
  }

  async createHospital(dto: CreateHospitalDto, actor: { id: string; role: string }) {
    const hospital = await this.prisma.hospital.create({
      data: { name: dto.name, services: dto.services ?? [] },
    });
    await this.audit.record({
      actorId: actor.id,
      action: 'HOSPITAL_CREATED',
      entity: 'Hospital',
      entityId: hospital.id,
      after: { name: hospital.name, services: hospital.services },
    });
    return hospital;
  }

  async updateHospital(id: string, dto: UpdateHospitalDto, actor: { id: string; role: string }) {
    const existing = await this.prisma.hospital.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException({ code: 'HOSPITAL_NOT_FOUND', message: 'Hospital not found' });
    const updated = await this.prisma.hospital.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.services !== undefined ? { services: dto.services } : {}),
      },
    });
    await this.audit.record({
      actorId: actor.id,
      action: 'HOSPITAL_UPDATED',
      entity: 'Hospital',
      entityId: id,
      before: { name: existing.name, services: existing.services },
      after: { name: updated.name, services: updated.services },
    });
    return updated;
  }

  async deleteHospital(id: string, actor: { id: string; role: string }) {
    const existing = await this.prisma.hospital.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException({ code: 'HOSPITAL_NOT_FOUND', message: 'Hospital not found' });
    await this.prisma.hospital.delete({ where: { id } });
    await this.audit.record({
      actorId: actor.id,
      action: 'HOSPITAL_DELETED',
      entity: 'Hospital',
      entityId: id,
      before: { name: existing.name },
    });
    return { deleted: true, id };
  }

  async listHospitalServices(id: string) {
    const hospital = await this.prisma.hospital.findUnique({
      where: { id },
      select: { id: true, name: true, services: true },
    });
    if (!hospital) throw new NotFoundException({ code: 'HOSPITAL_NOT_FOUND', message: 'Hospital not found' });
    return hospital;
  }

  async listWards(hospitalId: string) {
    const hospital = await this.prisma.hospital.findUnique({ where: { id: hospitalId } });
    if (!hospital) throw new NotFoundException({ code: 'HOSPITAL_NOT_FOUND', message: 'Hospital not found' });
    const wards = await this.prisma.ward.findMany({ where: { hospitalId }, include: { beds: true } });
    return wards.map((w) => ({ ...w, beds: w.beds.map((b) => this.withStaleFlag(b)) }));
  }

  async createWard(hospitalId: string, dto: CreateWardDto, actor: { id: string; role: string }) {
    const hospital = await this.prisma.hospital.findUnique({ where: { id: hospitalId } });
    if (!hospital) throw new NotFoundException({ code: 'HOSPITAL_NOT_FOUND', message: 'Hospital not found' });
    const ward = await this.prisma.ward.create({ data: { hospitalId, name: dto.name } });
    await this.audit.record({
      actorId: actor.id,
      action: 'WARD_CREATED',
      entity: 'Ward',
      entityId: ward.id,
      after: { hospitalId, name: ward.name },
    });
    return ward;
  }

  async updateWard(wardId: string, dto: UpdateWardDto, actor: { id: string; role: string }) {
    const existing = await this.prisma.ward.findUnique({ where: { id: wardId } });
    if (!existing) throw new NotFoundException({ code: 'WARD_NOT_FOUND', message: 'Ward not found' });
    const updated = await this.prisma.ward.update({
      where: { id: wardId },
      data: { ...(dto.name !== undefined ? { name: dto.name } : {}) },
    });
    await this.audit.record({
      actorId: actor.id,
      action: 'WARD_UPDATED',
      entity: 'Ward',
      entityId: wardId,
      before: { name: existing.name },
      after: { name: updated.name },
    });
    return updated;
  }

  async deleteWard(wardId: string, actor: { id: string; role: string }) {
    const existing = await this.prisma.ward.findUnique({ where: { id: wardId } });
    if (!existing) throw new NotFoundException({ code: 'WARD_NOT_FOUND', message: 'Ward not found' });
    await this.prisma.ward.delete({ where: { id: wardId } });
    await this.audit.record({
      actorId: actor.id,
      action: 'WARD_DELETED',
      entity: 'Ward',
      entityId: wardId,
      before: { name: existing.name },
    });
    return { deleted: true, id: wardId };
  }

  async listBeds(wardId: string) {
    const ward = await this.prisma.ward.findUnique({ where: { id: wardId } });
    if (!ward) throw new NotFoundException({ code: 'WARD_NOT_FOUND', message: 'Ward not found' });
    const beds = await this.prisma.bed.findMany({ where: { wardId } });
    return beds.map((b) => this.withStaleFlag(b));
  }

  async listStaleBeds(hospitalId?: string) {
    const cutoff = new Date(Date.now() - this.staleThresholdMinutes * 60 * 1000);
    const beds = await this.prisma.bed.findMany({
      where: {
        ...(hospitalId ? { ward: { hospitalId } } : {}),
        OR: [{ lastConfirmedAt: null }, { lastConfirmedAt: { lt: cutoff } }],
      },
      include: { ward: true },
    });
    return beds.map((b) => this.withStaleFlag(b));
  }

  async createBed(wardId: string, dto: CreateBedDto, actor: { id: string; role: string }) {
    const ward = await this.prisma.ward.findUnique({ where: { id: wardId } });
    if (!ward) throw new NotFoundException({ code: 'WARD_NOT_FOUND', message: 'Ward not found' });
    const staffed = dto.staffed ?? false;
    const readiness = dto.readiness ?? BedReadiness.UNAVAILABLE;
    if (readiness === BedReadiness.READY && !staffed) {
      throw new BadRequestException({ code: 'NOT_STAFFED', message: 'A space cannot be marked ready without assigned staff' });
    }
    const bed = await this.prisma.bed.create({
      data: {
        wardId,
        label: dto.label,
        staffed,
        readiness,
        responsiblePerson: dto.responsiblePerson ?? actor.id,
        lastConfirmedAt: new Date(),
      },
    });
    await this.audit.record({
      actorId: actor.id,
      action: 'BED_CREATED',
      entity: 'Bed',
      entityId: bed.id,
      after: { wardId, label: bed.label, staffed: bed.staffed, readiness: bed.readiness },
    });
    return bed;
  }

  async updateBed(bedId: string, dto: UpdateBedDto, actor: { id: string; role: string }) {
    const existing = await this.prisma.bed.findUnique({ where: { id: bedId } });
    if (!existing) throw new NotFoundException({ code: 'BED_NOT_FOUND', message: 'Bed not found' });
    const nextStaffed = dto.staffed ?? existing.staffed;
    const nextReadiness = dto.readiness ?? existing.readiness;
    if (nextReadiness === BedReadiness.READY && !nextStaffed) {
      throw new BadRequestException({
        code: 'NOT_STAFFED',
        message: 'A space cannot be marked ready without assigned staff',
      });
    }
    if (dto.readiness !== undefined && dto.readiness !== existing.readiness) {
      if (!this.isValidReadinessTransition(existing.readiness as BedReadiness, dto.readiness)) {
        throw new BadRequestException({
          code: 'INVALID_READINESS_TRANSITION',
          message: `Cannot move from ${existing.readiness} to ${dto.readiness}`,
        });
      }
    }
    const updated = await this.prisma.bed.update({
      where: { id: bedId },
      data: {
        ...(dto.label !== undefined ? { label: dto.label } : {}),
        ...(dto.staffed !== undefined ? { staffed: dto.staffed } : {}),
        ...(dto.readiness !== undefined
          ? { readiness: dto.readiness, lastConfirmedAt: new Date(), responsiblePerson: dto.responsiblePerson ?? actor.id }
          : {}),
        ...(dto.readiness === undefined && dto.responsiblePerson !== undefined
          ? { responsiblePerson: dto.responsiblePerson }
          : {}),
      },
    });
    await this.audit.record({
      actorId: actor.id,
      action: 'BED_UPDATED',
      entity: 'Bed',
      entityId: bedId,
      before: { label: existing.label, staffed: existing.staffed, readiness: existing.readiness, responsiblePerson: existing.responsiblePerson },
      after: { label: updated.label, staffed: updated.staffed, readiness: updated.readiness, responsiblePerson: updated.responsiblePerson },
    });
    const result = this.withStaleFlag(updated);
    if (dto.readiness !== undefined) {
      this.realtime.emitToRoom('dispatch', 'bed.updated', result);
    }
    return result;
  }

  async deleteBed(bedId: string, actor: { id: string; role: string }) {
    const existing = await this.prisma.bed.findUnique({ where: { id: bedId } });
    if (!existing) throw new NotFoundException({ code: 'BED_NOT_FOUND', message: 'Bed not found' });
    await this.prisma.bed.delete({ where: { id: bedId } });
    await this.audit.record({
      actorId: actor.id,
      action: 'BED_DELETED',
      entity: 'Bed',
      entityId: bedId,
      before: { label: existing.label },
    });
    return { deleted: true, id: bedId };
  }
  async setBedReadiness(bedId: string, readiness: BedReadiness, actor: { id: string; role: string }) {
    const bed = await this.prisma.bed.findUnique({ where: { id: bedId } });
    if (!bed) throw new NotFoundException({ code: 'BED_NOT_FOUND', message: 'Bed not found' });
    if (readiness === BedReadiness.READY && !bed.staffed) {
      throw new BadRequestException({ code: 'NOT_STAFFED', message: 'A space cannot be marked ready without assigned staff' });
    }
    if (readiness !== bed.readiness && !this.isValidReadinessTransition(bed.readiness as BedReadiness, readiness)) {
      throw new BadRequestException({
        code: 'INVALID_READINESS_TRANSITION',
        message: `Cannot move from ${bed.readiness} to ${readiness}`,
      });
    }
    const updated = await this.prisma.bed.update({ where: { id: bedId }, data: { readiness, responsiblePerson: actor.id, lastConfirmedAt: new Date() } });
    await this.audit.record({ actorId: actor.id, action: 'BED_READINESS', entity: 'Bed', entityId: bedId, before: { readiness: bed.readiness }, after: { readiness } });
    const result = this.withStaleFlag(updated);
    this.realtime.emitToRoom('dispatch', 'bed.updated', result);
    return result;
  }
  private isHospitalScopedRole(role: string) {
    return [Role.HOSPITAL_RECEPTION, Role.CLINICIAN, Role.DUTY_COORDINATOR, Role.WARD_MANAGER].includes(role as Role);
  }

  private assertPreAlertHospitalScope(hospitalId: string, actor: { role: string; hospitalId?: string }) {
    if (this.isHospitalScopedRole(actor.role) && actor.hospitalId !== hospitalId) {
      throw new ForbiddenException({ code: 'HOSPITAL_SCOPE_FORBIDDEN', message: 'You can only access pre-alerts for your hospital' });
    }
  }

  private presentPreAlert(alert: any, actor: { role: string }) {
    if (actor.role !== Role.HOSPITAL_RECEPTION) return alert;
    const { clinicalSummary: _clinicalSummary, ...operationalAlert } = alert;
    return operationalAlert;
  }

  async listPreAlerts(actor: { id: string; role: string; hospitalId?: string }) {
    if (this.isHospitalScopedRole(actor.role) && !actor.hospitalId) {
      throw new ForbiddenException({ code: 'HOSPITAL_SCOPE_REQUIRED', message: 'Your account is not assigned to a hospital' });
    }
    const alerts = await this.prisma.preAlert.findMany({
      where: this.isHospitalScopedRole(actor.role) ? { hospitalId: actor.hospitalId } : {},
      orderBy: { sentAt: 'desc' },
      include: {
        hospital: { select: { id: true, name: true } },
        owner: { select: { id: true, fullName: true, role: true } },
        case: { select: { id: true, caseNumber: true, status: true, priority: true } },
      },
    });
    return alerts.map((alert: any) => this.presentPreAlert(alert, actor));
  }

  async getPreAlert(id: string, actor: { id: string; role: string; hospitalId?: string }) {
    const alert = await this.prisma.preAlert.findUnique({ where: { id }, include: { owner: { select: { id: true, fullName: true, role: true } } } });
    if (!alert) throw new NotFoundException({ code: 'PREALERT_NOT_FOUND', message: 'Pre-alert not found' });
    this.assertPreAlertHospitalScope(alert.hospitalId, actor);
    return this.presentPreAlert(alert, actor);
  }

  async preAlert(caseId: string, dto: PreAlertDto, actor: { id: string; role: string }) {
    // Guard: prevent duplicate pending pre-alerts for the same case
    const existing = await this.prisma.preAlert.findFirst({
      where: { caseId, status: 'PENDING' },
    });
    if (existing) {
      throw new BadRequestException({
        code: 'PREALERT_ALREADY_PENDING',
        message: 'A pending pre-alert already exists for this case',
      });
    }

    // Resolve the duty coordinator for the receiving hospital as the escalation owner
    const dutyCoordinator = await this.prisma.user.findFirst({
      where: { hospitalId: dto.hospitalId, role: 'DUTY_COORDINATOR', active: true },
      select: { id: true },
    });

    // Atomic: pre-alert row + case event + hospitalId update in one transaction
    const p = await this.prisma.$transaction(async (tx) => {
      const alert = await tx.preAlert.create({
        data: {
          caseId,
          hospitalId: dto.hospitalId,
            ownerId: dutyCoordinator?.id,
          requiredService: dto.requiredService,
          clinicalSummary: dto.clinicalSummary,
          priority: dto.priority,
          etaMinutes: dto.etaMinutes,
        },
      });
      await tx.emergencyCase.update({
        where: { id: caseId },
        data: {
          hospitalId: dto.hospitalId,
          events: {
            create: {
              type: 'PREALERT_SENT',
              authorId: actor.id,
              eventTime: new Date(),
              payload: { hospitalId: dto.hospitalId, preAlertId: alert.id },
            },
          },
        },
      });
      return alert;
    });

    // Reception shares the hospital room, so broadcast only non-clinical fields.
    const { clinicalSummary: _clinicalSummary, ...operationalAlert } = p;
    this.realtime.emitToRoom('dispatch', 'prealert.created', operationalAlert);
    this.realtime.emitToRoom('hospital:' + dto.hospitalId, 'prealert.created', operationalAlert);
    await this.escalation.createAlert({ caseId, preAlertId: p.id, ownerId: dutyCoordinator?.id ?? null, kind: 'HOSPITAL_PREALERT' });
    return p;
  }
  async acknowledgePreAlert(id: string, body: { receivingClinician: string; bedId?: string }, actor: { id: string; role: string }) {
    const p = await this.prisma.preAlert.findUnique({ where: { id } });
    if (!p) throw new NotFoundException({ code: 'PREALERT_NOT_FOUND', message: 'Pre-alert not found' });
    const updated = await this.prisma.preAlert.update({ where: { id }, data: { status: 'ACKNOWLEDGED', acknowledgedAt: new Date(), acknowledgedBy: actor.id, receivingClinician: body.receivingClinician, bedId: body.bedId } });
    await this.prisma.caseEvent.create({ data: { caseId: p.caseId, type: 'PREALERT_ACKNOWLEDGED', authorId: actor.id, eventTime: new Date(), payload: { receivingClinician: body.receivingClinician } } });
    await this.audit.record({ actorId: actor.id, action: 'PREALERT_ACK', entity: 'PreAlert', entityId: id });
    await this.escalation.acknowledgePreAlert(id);
      const { clinicalSummary: _clinicalSummary, ...operationalAlert } = updated;
      this.realtime.emitToRoom('case:' + p.caseId, 'prealert.acknowledged', operationalAlert);
      this.realtime.emitToRoom('dispatch', 'prealert.acknowledged', operationalAlert);
      return this.presentPreAlert(updated, actor);
  }
  async recordArrival(caseId: string, actor: { id: string; role: string }) {
    const c = await this.prisma.emergencyCase.findUnique({ where: { id: caseId } });
    if (!c) throw new NotFoundException({ code: 'CASE_NOT_FOUND', message: 'Case not found' });
    if (c.status !== CaseStatus.TRANSPORTING) throw new BadRequestException({ code: 'INVALID_STATE', message: 'Arrival can only be recorded while transporting' });
    const updated = await this.prisma.emergencyCase.update({ where: { id: caseId }, data: { status: CaseStatus.AT_HOSPITAL, events: { create: { type: 'ARRIVAL', authorId: actor.id, eventTime: new Date() } } } });
    this.realtime.emitToCase(caseId, 'case.updated', updated);
    return updated;
  }
  async recordHandover(caseId: string, body: { receivingClinician: string; unresolvedIssues?: string; nextResponsibleTeam?: string }, actor: { id: string; role: string }) {
    const c = await this.prisma.emergencyCase.findUnique({ where: { id: caseId } });
    if (!c) throw new NotFoundException({ code: 'CASE_NOT_FOUND', message: 'Case not found' });
    if (c.status !== CaseStatus.AT_HOSPITAL) throw new BadRequestException({ code: 'INVALID_STATE', message: 'Handover requires arrival first' });
    const updated = await this.prisma.emergencyCase.update({ where: { id: caseId }, data: { status: CaseStatus.HANDOVER_ACCEPTED, events: { create: { type: 'HANDOVER_ACCEPTED', authorId: actor.id, eventTime: new Date(), payload: body } } } });
    await this.audit.record({ actorId: actor.id, action: 'HANDOVER', entity: 'EmergencyCase', entityId: caseId, after: body });
    this.realtime.emitToCase(caseId, 'case.updated', updated);
    return updated;
  }
}
