import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Role } from '@ecp/shared-types';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { AuditService } from '../audit/audit.service';

/** Stores and broadcasts live patient/ambulance coordinates and audited pickup corrections. */
@Injectable()
export class LocationService {
  constructor(
    private prisma: PrismaService,
    private realtime: RealtimeGateway,
    private audit: AuditService,
  ) {}

  /** Records a patient location ping only while the case remains open; closed cases stop tracking. */
  async patientPing(caseId: string, lat: number, lng: number, accuracyMeters?: number) {
    const c = await this.prisma.emergencyCase.findUnique({ where: { id: caseId } });
    if (!c || c.status === 'CLOSED') return { accepted: false };

    const ping = await this.prisma.locationPing.create({
      data: { caseId, lat, lng, accuracyMeters, recordedAt: new Date() },
    });
    this.realtime.emitToCase(caseId, 'location.updated', {
      caseId,
      lat,
      lng,
      accuracyMeters,
      recordedAt: ping.recordedAt,
    });
    return { accepted: true };
  }

  /** Updates an ambulance's latest coordinates and broadcasts them to the dispatch room. */
  async ambulancePing(
    ambulanceId: string,
    lat: number,
    lng: number,
    actor?: { id: string; role: string; ambulanceId?: string },
  ) {
    if (actor?.role === Role.AMBULANCE_CREW && actor.ambulanceId !== ambulanceId) {
      throw new ForbiddenException({
        code: 'NOT_YOUR_VEHICLE',
        message: 'Crew can only update location for their assigned ambulance',
      });
    }

    await this.prisma.ambulance.update({
      where: { id: ambulanceId },
      data: { lastLat: lat, lastLng: lng, lastLocationAt: new Date() },
    });
    // Ping history write is best-effort so transient DB errors don't drop live telemetry.
    this.prisma.locationPing
      .create({ data: { ambulanceId, lat, lng, recordedAt: new Date() } })
      .catch(() => undefined);

    this.realtime.emitToRoom('dispatch', 'ambulance.location', { ambulanceId, lat, lng });
    return { accepted: true };
  }

  /** Returns the latest patient location ping and flags it stale if older than STALE_LOCATION_SECONDS. */
  async latestForCase(caseId: string) {
    const ping = await this.prisma.locationPing.findFirst({
      where: { caseId },
      orderBy: { recordedAt: 'desc' },
    });
    if (!ping) return null;

    const staleAfterMs = Number(process.env.STALE_LOCATION_SECONDS ?? 120) * 1000;
    return { ...ping, stale: Date.now() - ping.recordedAt.getTime() > staleAfterMs };
  }

  /** Allows authorised dispatch staff to correct a pickup coordinate with a mandatory audit reason. */
  async correctCaseLocation(
    caseId: string,
    lat: number,
    lng: number,
    reason: string,
    actor: { id: string; role: string },
  ) {
    if (!['CALL_HANDLER', 'CLINICAL_SUPERVISOR', 'DUTY_COORDINATOR'].includes(actor.role)) {
      throw new BadRequestException({
        code: 'NOT_AUTHORISED',
        message: 'You are not authorised to correct case locations',
      });
    }
    const trimmedReason = reason?.trim() ?? '';
    if (trimmedReason.length < 5) {
      throw new BadRequestException({
        code: 'INVALID_REASON',
        message: 'A correction reason of at least 5 characters is required',
      });
    }

    const existing = await this.prisma.emergencyCase.findUnique({ where: { id: caseId } });
    if (!existing) {
      throw new NotFoundException({ code: 'CASE_NOT_FOUND', message: 'Case not found' });
    }
    if (existing.status === 'CLOSED') {
      throw new BadRequestException({
        code: 'CASE_CLOSED',
        message: 'A closed case location cannot be corrected',
      });
    }

    const updated = await this.prisma.emergencyCase.update({
      where: { id: caseId },
      data: {
        latitude: lat,
        longitude: lng,
        events: {
          create: {
            type: 'LOCATION_CORRECTED',
            authorId: actor.id,
            eventTime: new Date(),
            payload: {
              previousLatitude: existing.latitude,
              previousLongitude: existing.longitude,
              correctedLatitude: lat,
              correctedLongitude: lng,
              reason: trimmedReason,
            },
          },
        },
      },
    });

    await this.audit.record({
      actorId: actor.id,
      action: 'LOCATION_CORRECTION',
      entity: 'EmergencyCase',
      entityId: caseId,
      before: { latitude: existing.latitude, longitude: existing.longitude },
      after: { latitude: lat, longitude: lng },
      reason: trimmedReason,
    });
    this.realtime.emitToCase(caseId, 'location.corrected', { caseId, lat, lng });

    return { accepted: true, caseId, latitude: updated.latitude, longitude: updated.longitude };
  }
}
