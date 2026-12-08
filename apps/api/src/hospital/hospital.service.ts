import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { BedReadiness, CaseStatus, PreAlertDto } from '@ecp/shared-types';
import { EscalationService } from '../notifications/escalation.service';
@Injectable()
export class HospitalService {
  constructor(private prisma: PrismaService, private audit: AuditService, private realtime: RealtimeGateway, private escalation: EscalationService) {}
  listHospitals() { return this.prisma.hospital.findMany({ include: { wards: { include: { beds: true } } } }); }
  async setBedReadiness(bedId: string, readiness: BedReadiness, actor: { id: string; role: string }) {
    const bed = await this.prisma.bed.findUnique({ where: { id: bedId } });
    if (!bed) throw new NotFoundException({ code: 'BED_NOT_FOUND', message: 'Bed not found' });
    if (readiness === BedReadiness.READY && !bed.staffed) throw new BadRequestException({ code: 'NOT_STAFFED', message: 'A space cannot be marked ready without assigned staff' });
    const updated = await this.prisma.bed.update({ where: { id: bedId }, data: { readiness, responsiblePerson: actor.id, lastConfirmedAt: new Date() } });
    await this.audit.record({ actorId: actor.id, action: 'BED_READINESS', entity: 'Bed', entityId: bedId, before: { readiness: bed.readiness }, after: { readiness } });
    this.realtime.emitToRoom('dispatch', 'bed.updated', updated);
    return updated;
  }
  async preAlert(caseId: string, dto: PreAlertDto, actor: { id: string; role: string }) {
    const p = await this.prisma.preAlert.create({ data: { caseId, hospitalId: dto.hospitalId, requiredService: dto.requiredService, clinicalSummary: dto.clinicalSummary, priority: dto.priority, etaMinutes: dto.etaMinutes } });
    await this.prisma.emergencyCase.update({ where: { id: caseId }, data: { hospitalId: dto.hospitalId, events: { create: { type: 'PREALERT_SENT', authorId: actor.id, eventTime: new Date(), payload: { hospitalId: dto.hospitalId } } } } });
    this.realtime.emitToRoom('hospital:' + dto.hospitalId, 'prealert.created', p);
    await this.escalation.createAlert({ caseId, ownerId: null, kind: 'HOSPITAL_PREALERT' });
    return p;
  }
  async acknowledgePreAlert(id: string, body: { receivingClinician: string; bedId?: string }, actor: { id: string; role: string }) {
    const p = await this.prisma.preAlert.findUnique({ where: { id } });
    if (!p) throw new NotFoundException({ code: 'PREALERT_NOT_FOUND', message: 'Pre-alert not found' });
    const updated = await this.prisma.preAlert.update({ where: { id }, data: { status: 'ACKNOWLEDGED', acknowledgedAt: new Date(), acknowledgedBy: actor.id, receivingClinician: body.receivingClinician, bedId: body.bedId } });
    await this.prisma.caseEvent.create({ data: { caseId: p.caseId, type: 'PREALERT_ACKNOWLEDGED', authorId: actor.id, eventTime: new Date(), payload: { receivingClinician: body.receivingClinician } } });
    await this.audit.record({ actorId: actor.id, action: 'PREALERT_ACK', entity: 'PreAlert', entityId: id });
    this.realtime.emitToRoom('case:' + p.caseId, 'prealert.acknowledged', updated);
    this.realtime.emitToRoom('dispatch', 'prealert.acknowledged', updated);
    return updated;
  }
  async recordArrival(caseId: string, actor: { id: string; role: string }) {
    const c = await this.prisma.emergencyCase.findUnique({ where: { id: caseId } });
    if (!c) throw new NotFoundException({ code: 'CASE_NOT_FOUND', message: 'Case not found' });
    if (![CaseStatus.TRANSPORTING, CaseStatus.AT_HOSPITAL].includes(c.status as CaseStatus)) throw new BadRequestException({ code: 'INVALID_STATE', message: 'Arrival only during transport' });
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
