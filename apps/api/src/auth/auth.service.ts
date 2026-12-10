import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
@Injectable()
export class AuthService {
  constructor(private prisma: PrismaService, private jwt: JwtService) {}
    async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !user.active || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new UnauthorizedException({ code: 'BAD_CREDENTIALS', message: 'Invalid credentials' });
    }
    if (user.mfaEnabled) {
      // Defer to MFA challenge; the caller (AuthController) handles issuing the challenge
      return { mfaRequired: true as const, userId: user.id };
    }
    return this.issue(user);
  }
  async issueForUser(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.active) throw new UnauthorizedException({ code: 'NO_USER', message: 'User not found' });
    return this.issue(user);
  }
  private issue(user: any) {
    const payload = { sub: user.id, role: user.role, email: user.email, hospitalId: user.hospitalId, ambulanceId: user.ambulanceId };
    return {
      accessToken: this.jwt.sign(payload),
      refreshToken: this.jwt.sign(payload, { secret: process.env.JWT_REFRESH_SECRET ?? 'dev-refresh', expiresIn: Number(process.env.JWT_REFRESH_TTL ?? 604800) }),
      user: { id: user.id, role: user.role, email: user.email, fullName: user.fullName, hospitalId: user.hospitalId, ambulanceId: user.ambulanceId },
    };
  }
  async refresh(token: string) {
    try {
      const d: any = this.jwt.verify(token, { secret: process.env.JWT_REFRESH_SECRET ?? 'dev-refresh' });
      const user = await this.prisma.user.findUnique({ where: { id: d.sub } });
      if (!user || !user.active) throw new Error();
      return this.issue(user);
    } catch { throw new UnauthorizedException({ code: 'BAD_REFRESH', message: 'Invalid refresh token' }); }
  }
}
