import { Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { authenticator } from 'otplib';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import { AuditService } from '../audit/audit.service';

const ISSUER = process.env.MFA_ISSUER ?? 'EmergencyCarePlatform';
const CHALLENGE_TTL = 300; // 5 min
const RECOVERY_CODE_COUNT = 10;

@Injectable()
export class MfaService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private encryption: EncryptionService,
    private audit: AuditService,
  ) {}

  async enrol(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException({ code: 'NO_USER', message: 'User not found' });
    if (user.mfaEnabled) {
      throw new BadRequestException({ code: 'ALREADY_ENROLLED', message: 'MFA is already enabled' });
    }

    const secret = authenticator.generateSecret();
    const otpauthUrl = authenticator.keyuri(user.email, ISSUER, secret);

    await this.prisma.user.update({
      where: { id: userId },
      data: { mfaSecret: this.encryption.encrypt(secret), mfaEnabled: false },
    });

    await this.audit.record({
      actorId: userId,
      action: 'MFA_ENROL_STARTED',
      entity: 'User',
      entityId: userId,
    });

    return { secret, otpauthUrl };
  }

  // Called from login when user.mfaEnabled — returns a short-lived challenge token
  async createChallenge(userId: string) {
    return this.jwt.sign(
      { sub: userId, scope: 'mfa_challenge' },
      { expiresIn: CHALLENGE_TTL },
    );
  }

  async verifyEnrolment(userId: string, code: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.mfaSecret) {
      throw new BadRequestException({ code: 'NO_ENROLMENT', message: 'Start enrolment first' });
    }
    const secret = this.encryption.decrypt(user.mfaSecret);
    if (!authenticator.check(code, secret)) {
      await this.audit.record({
        actorId: userId,
        action: 'MFA_ENROL_FAILED',
        entity: 'User',
        entityId: userId,
      });
      throw new UnauthorizedException({ code: 'BAD_CODE', message: 'Invalid code' });
    }

    // Generate recovery codes — show plaintext once, store hashes
    const plaintext: string[] = [];
    const rows: { userId: string; codeHash: string }[] = [];
    for (let i = 0; i < RECOVERY_CODE_COUNT; i++) {
      const code = randomBytes(5).toString('hex').toUpperCase(); // 10-char
      plaintext.push(code);
      rows.push({ userId, codeHash: await bcrypt.hash(code, 10) });
    }

    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { mfaEnabled: true } }),
      this.prisma.mfaRecoveryCode.createMany({ data: rows }),
      this.prisma.auditLog.create({
        data: {
          actorId: userId,
          action: 'MFA_ENROLLED',
          entity: 'User',
          entityId: userId,
          after: { recoveryCodesIssued: RECOVERY_CODE_COUNT },
        },
      }),
    ]);

    return { recoveryCodes: plaintext };
  }

  async verifyChallenge(challengeToken: string, code: string) {
    let payload: any;
    try {
      payload = this.jwt.verify(challengeToken);
    } catch {
      throw new UnauthorizedException({ code: 'BAD_CHALLENGE', message: 'Challenge expired or invalid' });
    }
    if (payload.scope !== 'mfa_challenge') {
      throw new UnauthorizedException({ code: 'BAD_SCOPE', message: 'Not an MFA challenge' });
    }

    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user?.mfaEnabled || !user.mfaSecret) {
      throw new UnauthorizedException({ code: 'NOT_ENROLLED', message: 'MFA not enabled' });
    }

    const secret = this.encryption.decrypt(user.mfaSecret);
    const totpOk = authenticator.check(code, secret);

    if (!totpOk) {
      const recovery = await this.tryRecoveryCode(user.id, code);
      if (!recovery) {
        await this.audit.record({
          actorId: user.id,
          action: 'MFA_VERIFY_FAILED',
          entity: 'User',
          entityId: user.id,
        });
        throw new UnauthorizedException({ code: 'BAD_CODE', message: 'Invalid code' });
      }
      await this.audit.record({
        actorId: user.id,
        action: 'MFA_RECOVERY_USED',
        entity: 'User',
        entityId: user.id,
      });
    } else {
      await this.audit.record({
        actorId: user.id,
        action: 'MFA_VERIFIED',
        entity: 'User',
        entityId: user.id,
      });
    }

    return user;
  }

  private async tryRecoveryCode(userId: string, code: string) {
    const candidates = await this.prisma.mfaRecoveryCode.findMany({
      where: { userId, usedAt: null },
    });
    for (const c of candidates) {
      if (await bcrypt.compare(code, c.codeHash)) {
        await this.prisma.mfaRecoveryCode.update({
          where: { id: c.id },
          data: { usedAt: new Date() },
        });
        return true;
      }
    }
    return false;
  }

  async disable(userId: string, password: string, code: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.mfaEnabled || !user.mfaSecret) {
      throw new BadRequestException({ code: 'NOT_ENROLLED', message: 'MFA not enabled' });
    }
    if (!(await bcrypt.compare(password, user.passwordHash))) {
      throw new UnauthorizedException({ code: 'BAD_PASSWORD', message: 'Invalid password' });
    }
    const secret = this.encryption.decrypt(user.mfaSecret);
    if (!authenticator.check(code, secret)) {
      throw new UnauthorizedException({ code: 'BAD_CODE', message: 'Invalid code' });
    }

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { mfaEnabled: false, mfaSecret: null },
      }),
      this.prisma.mfaRecoveryCode.deleteMany({ where: { userId } }),
      this.prisma.auditLog.create({
        data: { actorId: userId, action: 'MFA_DISABLED', entity: 'User', entityId: userId },
      }),
    ]);

    return { ok: true };
  }
}