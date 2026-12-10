
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { MfaService } from './mfa.service';
import { JwtStrategy } from './jwt.strategy';
import { EncryptionModule } from '../common/encryption.module';

@Module({
  imports: [
    PassportModule,
    EncryptionModule,
    JwtModule.registerAsync({
      useFactory: () => ({
        secret: process.env.JWT_ACCESS_SECRET ?? 'dev',
        signOptions: {
          expiresIn: Number(process.env.JWT_ACCESS_TTL ?? 900),
        },
      }),
    }),
  ],
  providers: [AuthService, MfaService, JwtStrategy],
  controllers: [AuthController],
})
export class AuthModule {}
