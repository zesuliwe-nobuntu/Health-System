import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
@Injectable()
export class LocationService {
  constructor(private prisma: PrismaService, private realtime: RealtimeGateway) {}
  async patientPing(caseId: string, lat: number, lng: number, accuracyMeters?: number) {
    const c = await this.prisma.emergencyCase.findUnique({ where: { id: caseId } });
    if (!c || c.status === 'CLOSED') return { accepted: false };
    const ping = await this.prisma.locationPing.create({ data: { caseId, lat, lng, accuracyMeters, recordedAt: new Date() } });
    this.realtime.emitToCase(caseId, 'location.updated', { caseId, lat, lng, accuracyMeters, recordedAt: ping.recordedAt });
    return { accepted: true };
  }
  async ambulancePing(ambulanceId: string, lat: number, lng: number) {
    await this.prisma.ambulance.update({ where: { id: ambulanceId }, data: { lastLat: lat, lastLng: lng, lastLocationAt: new Date() } });
    this.prisma.locationPing.create({ data: { ambulanceId, lat, lng, recordedAt: new Date() } }).catch(() => undefined);
    this.realtime.emitToRoom('dispatch', 'ambulance.location', { ambulanceId, lat, lng });
    return { accepted: true };
  }
  async latestForCase(caseId: string) {
    const ping = await this.prisma.locationPing.findFirst({ where: { caseId }, orderBy: { recordedAt: 'desc' } });
    if (!ping) return null;
    const staleAfter = Number(process.env.STALE_LOCATION_SECONDS ?? 120) * 1000;
    return { ...ping, stale: Date.now() - ping.recordedAt.getTime() > staleAfter };
  }
}
