import { Test } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { authenticator } from 'otplib';
import { MfaService } from './mfa.service';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import { AuditService } from '../audit/audit.service';

describe('MfaService', () => {
  let service: MfaService;
  const prisma: any = {
    user: { findUnique: jest.fn(), update: jest.fn() },
    mfaRecoveryCode: { createMany: jest.fn(), findMany: jest.fn(), update: jest.fn(), deleteMany: jest.fn() },
    auditLog: { create: jest.fn() },
    $transaction: jest.fn(async (ops: any[]) => Promise.all(ops)),
  };
  const jwt = { sign: jest.fn(() => 'chal-token'), verify: jest.fn() };
  const encryption = { encrypt: (v: string) => `enc:${v}`, decrypt: (v: string) => v.replace(/^enc:/, '') };
  const audit = { record: jest.fn() };

  beforeEach(async () => {
    // Reset mock implementations too, so one test cannot leave JWT behavior for the next.
    jest.resetAllMocks();
    jwt.sign.mockReturnValue('chal-token');
    prisma.$transaction.mockImplementation(async (ops: any[]) => Promise.all(ops));

    const mod = await Test.createTestingModule({
      providers: [
        MfaService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwt },
        { provide: EncryptionService, useValue: encryption },
        { provide: AuditService, useValue: audit },
      ],
    }).compile();
    service = mod.get(MfaService);
  });

  it('enrol returns a secret and otpauth URL, stores secret encrypted', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'u1', email: 'a@b.test', mfaEnabled: false });
    const res = await service.enrol('u1');
    expect(res.secret).toMatch(/^[A-Z2-7]+$/);
    expect(res.otpauthUrl).toContain('otpauth://totp/');
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'u1' },
      data: { mfaSecret: expect.stringMatching(/^enc:/), mfaEnabled: false },
    });
  });

  it('verifyEnrolment rejects a bad code', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'u1', mfaSecret: 'enc:JBSWY3DPEHPK3PXP' });
    await expect(service.verifyEnrolment('u1', '000000')).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('verifyEnrolment accepts a valid code and returns 10 recovery codes', async () => {
    const secret = authenticator.generateSecret();
    prisma.user.findUnique.mockResolvedValue({ id: 'u1', mfaSecret: `enc:${secret}` });
    const code = authenticator.generate(secret);
    const res = await service.verifyEnrolment('u1', code);
    expect(res.recoveryCodes).toHaveLength(10);
    expect(prisma.mfaRecoveryCode.createMany).toHaveBeenCalled();
  });

  it('verifyChallenge rejects an expired/invalid challenge', async () => {
    jwt.verify.mockImplementation(() => { throw new Error('expired'); });
    await expect(service.verifyChallenge('bad', '123456')).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
