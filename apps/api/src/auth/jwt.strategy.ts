import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({ jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(), secretOrKey: process.env.JWT_ACCESS_SECRET ?? 'dev' });
  }
  validate(payload: any) {
    return { id: payload.sub, role: payload.role, email: payload.email, hospitalId: payload.hospitalId, ambulanceId: payload.ambulanceId };
  }
}
