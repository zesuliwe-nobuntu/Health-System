import { JwtService } from '@nestjs/jwt';
import { Role } from '@ecp/shared-types';
import { Socket } from 'socket.io';
import { RealtimeGateway } from './realtime.gateway';

describe('RealtimeGateway authentication', () => {
  const jwt = { verifyAsync: jest.fn() } as unknown as JwtService;
  const gateway = new RealtimeGateway(jwt);

  beforeEach(() => jest.resetAllMocks());

  it('rejects clients that do not provide an access token', async () => {
    const client = {
      handshake: { auth: { role: Role.SYSTEM_ADMIN } },
      disconnect: jest.fn(),
      join: jest.fn(),
    } as unknown as Socket;

    await gateway.handleConnection(client);

    expect(client.disconnect).toHaveBeenCalledWith(true);
    expect(client.join).not.toHaveBeenCalled();
    expect(jwt.verifyAsync).not.toHaveBeenCalled();
  });

  it('disconnects clients with an invalid token without joining any rooms', async () => {
    jest.mocked(jwt.verifyAsync).mockRejectedValue(new Error('Invalid token'));
    const client = {
      handshake: { auth: { accessToken: 'invalid-token' } },
      disconnect: jest.fn(),
      join: jest.fn(),
    } as unknown as Socket;

    await gateway.handleConnection(client);

    expect(client.disconnect).toHaveBeenCalledWith(true);
    expect(client.join).not.toHaveBeenCalled();
  });

  it('uses verified token claims instead of client supplied roles and facility IDs', async () => {
    jest.mocked(jwt.verifyAsync).mockResolvedValue({
      sub: 'staff-1',
      role: Role.HOSPITAL_RECEPTION,
      hospitalId: 'hospital-from-token',
      ambulanceId: null,
    });
    const client = {
      handshake: { auth: {
        accessToken: 'signed-token',
        role: Role.SYSTEM_ADMIN,
        hospitalId: 'hospital-from-browser',
        ambulanceId: 'ambulance-from-browser',
        caseId: 'case-1',
      } },
      disconnect: jest.fn(),
      join: jest.fn(),
      once: jest.fn(),
    } as unknown as Socket;

    await gateway.handleConnection(client);

    expect(jwt.verifyAsync).toHaveBeenCalledWith('signed-token');
    expect(client.join).toHaveBeenCalledWith(Role.HOSPITAL_RECEPTION);
    expect(client.join).toHaveBeenCalledWith('hospital:hospital-from-token');
    expect(client.join).not.toHaveBeenCalledWith(Role.SYSTEM_ADMIN);
    expect(client.join).not.toHaveBeenCalledWith('hospital:hospital-from-browser');
    expect(client.join).not.toHaveBeenCalledWith('ambulance:ambulance-from-browser');
    expect(client.join).not.toHaveBeenCalledWith('case:case-1');
  });
});
