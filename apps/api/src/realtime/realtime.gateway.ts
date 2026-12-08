import { WebSocketGateway, WebSocketServer, OnGatewayConnection } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
@WebSocketGateway({ cors: { origin: process.env.WEB_ORIGIN?.split(',') ?? '*' } })
export class RealtimeGateway implements OnGatewayConnection {
  @WebSocketServer() server!: Server;
  handleConnection(socket: Socket) {
    const auth: any = socket.handshake.auth ?? {};
    if (!auth.role) { socket.disconnect(); return; }
    socket.join(auth.role);
    if (auth.caseId) socket.join('case:' + auth.caseId);
    if (auth.hospitalId) socket.join('hospital:' + auth.hospitalId);
    if (auth.ambulanceId) socket.join('ambulance:' + auth.ambulanceId);
  }
  emitToCase(caseId: string, event: string, payload: any) {
    this.server?.to('case:' + caseId).to('CALL_HANDLER').to('CLINICAL_SUPERVISOR').to('DUTY_COORDINATOR').emit(event, payload);
  }
  emitToRoom(room: string, event: string, payload: any) { this.server?.to(room).emit(event, payload); }
}
