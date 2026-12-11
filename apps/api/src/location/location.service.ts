
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class LocationService {
  constructor(
    private prisma: PrismaService,
    private realtime: RealtimeGateway,
    private audit: AuditService,
  ) {}

  async patientPing(
    caseId: string,
    lat: number,
    lng: number,
    accuracyMeters?: number,
  ) {
    const c = await this.prisma.emergencyCase.findUnique({
      where: { id: caseId },
    });

    if (!c || c.status === 'CLOSED') {
      return { accepted: false };
    }

    const ping = await this.prisma.locationPing.create({
      data: {
        caseId,
        lat,
        lng,
        accuracyMeters,
        recordedAt: new Date(),
      },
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

  async ambulancePing(ambulanceId: string, lat: number, lng: number) {
    await this.prisma.ambulance.update({
      where: { id: ambulanceId },
      data: {
        lastLat: lat,
        lastLng: lng,
        lastLocationAt: new Date(),
      },
    });

    this.prisma.locationPing
      .create({
        data: {
          ambulanceId,
          lat,
          lng,
          recordedAt: new Date(),
        },
      })
      .catch(() => undefined);

    this.realtime.emitToRoom('dispatch', 'ambulance.location', {
      ambulanceId,
      lat,
      lng,
    });

    return { accepted: true };
  }

  async latestForCase(caseId: string) {
    const ping = await this.prisma.locationPing.findFirst({
      where: { caseId },
      orderBy: { recordedAt: 'desc' },
    });

    if (!ping) return null;

    const staleAfter =
      Number(process.env.STALE_LOCATION_SECONDS ?? 120) * 1000;

    return {
      ...ping,
      stale: Date.now() - ping.recordedAt.getTime() > staleAfter,
    };
  }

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

    if (!reason || reason.trim().length < 5) {
      throw new BadRequestException({
        code: 'INVALID_REASON',
        message: 'A correction reason of at least 5 characters is required',
      });
    }

    const existing = await this.prisma.emergencyCase.findUnique({
      where: { id: caseId },
    });

    if (!existing) {
      throw new NotFoundException({
        code: 'CASE_NOT_FOUND',
        message: 'Case not found',
      });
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
              reason: reason.trim(),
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
      before: {
        latitude: existing.latitude,
        longitude: existing.longitude,
      },
      after: {
        latitude: lat,
        longitude: lng,
      },
      reason: reason.trim(),
    });

    this.realtime.emitToCase(caseId, 'location.corrected', {
      caseId,
      lat,
      lng,
    });

    return {
      accepted: true,
      caseId,
      latitude: updated.latitude,
      longitude: updated.longitude,
    };
  }
}
