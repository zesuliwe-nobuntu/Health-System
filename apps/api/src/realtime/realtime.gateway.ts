import { OnGatewayConnection, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@ecp/shared-types';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Authenticated Socket.IO gateway that scopes live updates to role, case, hospital, and vehicle rooms.
 */
@WebSocketGateway({ cors: { origin: process.env.WEB_ORIGIN?.split(',') ?? '*' } })
export class RealtimeGateway implements OnGatewayConnection {
  @WebSocketServer() server!: Server;

  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async handleConnection(socket: Socket) {
    const token = socket.handshake.auth?.token ?? socket.handshake.headers.authorization?.replace(/^Bearer\s+/i, '');
    if (typeof token !== 'string' || !token) {
      socket.disconnect();
      return;
    }

    try {
      const claims = await this.jwt.verifyAsync<{
        sub: string;
        role: Role;
        hospitalId?: string;
        ambulanceId?: string;
      }>(token);
      if (!claims.sub || !claims.role) throw new Error('Invalid socket token claims');

      socket.join(claims.role);
      if ([Role.CALL_HANDLER, Role.CLINICAL_SUPERVISOR, Role.DUTY_COORDINATOR].includes(claims.role)) {
        socket.join('dispatch');
      }
      if (
        claims.hospitalId &&
        [Role.HOSPITAL_RECEPTION, Role.CLINICIAN, Role.DUTY_COORDINATOR, Role.WARD_MANAGER].includes(claims.role)
      ) {
        socket.join('hospital:' + claims.hospitalId);
      }
      if (claims.ambulanceId && claims.role === Role.AMBULANCE_CREW) {
        socket.join('ambulance:' + claims.ambulanceId);
      }

      const caseId = socket.handshake.auth?.caseId;
      if (typeof caseId === 'string' && caseId) {
        const emergencyCase = await this.prisma.emergencyCase.findUnique({
          where: { id: caseId },
          select: { assignedAmbulanceId: true, hospitalId: true },
        });
        const callCentreRole = [Role.CALL_HANDLER, Role.CLINICAL_SUPERVISOR, Role.DUTY_COORDINATOR, Role.SYSTEM_ADMIN]
          .includes(claims.role);
        const assignedCrew = claims.role === Role.AMBULANCE_CREW &&
          emergencyCase?.assignedAmbulanceId === claims.ambulanceId;
        const receivingClinician = claims.role === Role.CLINICIAN &&
          emergencyCase?.hospitalId === claims.hospitalId;
        if (emergencyCase && (callCentreRole || assignedCrew || receivingClinician)) {
          socket.join('case:' + caseId);
        }
      }
    } catch {
      socket.disconnect();
    }
  }

  /** Broadcasts a case event to subscribers of the case room and call-centre/coordinator roles. */
  emitToCase(caseId: string, event: string, payload: any) {
    this.server
      ?.to('case:' + caseId)
      .to('CALL_HANDLER')
      .to('CLINICAL_SUPERVISOR')
      .to('DUTY_COORDINATOR')
      .emit(event, payload);
  }

  /** Broadcasts an event to a single named Socket.IO room (e.g. `dispatch`, `hospital:<id>`). */
  emitToRoom(room: string, event: string, payload: any) {
    this.server?.to(room).emit(event, payload);
  }
}
