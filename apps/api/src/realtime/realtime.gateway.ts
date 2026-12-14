import { JwtService } from '@nestjs/jwt';
import { OnGatewayConnection, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Role } from '@ecp/shared-types';
import { Server, Socket } from 'socket.io';

/**
 * Authenticated Socket.IO gateway that scopes live updates to role, case, hospital, and vehicle rooms.
 */
@WebSocketGateway({ cors: { origin: process.env.WEB_ORIGIN?.split(',') ?? '*' } })
export class RealtimeGateway implements OnGatewayConnection {
  constructor(private readonly jwt: JwtService) {}

  @WebSocketServer() server!: Server;

  async handleConnection(socket: Socket): Promise<void> {
    const token: unknown = socket.handshake.auth?.accessToken;
    if (typeof token !== 'string' || token.length === 0) {
      socket.disconnect(true);
      return;
    }

    try {
      // Never trust role or facility IDs supplied separately by the browser.
      const claims = await this.jwt.verifyAsync<{
        sub: string;
        role: Role;
        hospitalId?: string | null;
        ambulanceId?: string | null;
        exp?: number;
      }>(token);
      if (!claims.sub || !Object.values(Role).includes(claims.role)) {
        socket.disconnect(true);
        return;
      }

      socket.join(claims.role);
      const caseId: unknown = socket.handshake.auth?.caseId;
      if (
        [Role.CALL_HANDLER, Role.CLINICAL_SUPERVISOR, Role.DUTY_COORDINATOR].includes(claims.role) &&
        typeof caseId === 'string'
      ) {
        socket.join(`case:${caseId}`);
      }
      if (claims.hospitalId) socket.join(`hospital:${claims.hospitalId}`);
      if (claims.ambulanceId) socket.join(`ambulance:${claims.ambulanceId}`);

      // Expired tokens must not leave a socket connected to protected event rooms.
      if (claims.exp) {
        const expiryTimer = setTimeout(() => socket.disconnect(true), Math.max(0, claims.exp * 1000 - Date.now()));
        socket.once('disconnect', () => clearTimeout(expiryTimer));
      }
    } catch {
      socket.disconnect(true);
    }
  }

  emitToCase(caseId: string, event: string, payload: unknown) {
    this.server?.to(`case:${caseId}`).to(Role.CALL_HANDLER).to(Role.CLINICAL_SUPERVISOR).to(Role.DUTY_COORDINATOR).emit(event, payload);
  }

  emitToRoom(room: string, event: string, payload: unknown) {
    this.server?.to(room).emit(event, payload);
  }
}
