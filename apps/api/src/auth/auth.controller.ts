import { Body, Controller, Post, UseGuards, Req, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { IsEmail, IsString, Length, MinLength } from 'class-validator';
import { AuthService } from './auth.service';
import { MfaService } from './mfa.service';

class LoginDto {
  @IsEmail() email!: string;
  @IsString() password!: string;
}

class RefreshDto {
  @IsString() refreshToken!: string;
}

class VerifyChallengeDto {
  @IsString() challengeToken!: string;
  @IsString() @Length(6, 10) code!: string;
}

class VerifyEnrolmentDto {
  @IsString() @Length(6, 6) code!: string;
}

class DisableMfaDto {
  @IsString() password!: string;
  @IsString() @Length(6, 10) code!: string;
}

@Controller('auth')
export class AuthController {
  constructor(
    private auth: AuthService,
    private mfa: MfaService,
  ) {}

  @Post('login')
  async login(@Body() dto: LoginDto) {
    const result = await this.auth.login(dto.email, dto.password);
    if ('mfaRequired' in result) {
      const challengeToken = await this.mfa.createChallenge(result.userId);
      return { data: { mfaRequired: true, challengeToken } };
    }
    return result;
  }

  @Post('refresh')
  refresh(@Body() dto: RefreshDto) {
    return this.auth.refresh(dto.refreshToken);
  }

  @Post('mfa/enrol')
  @UseGuards(AuthGuard('jwt'))
  enrol(@Req() req: any) {
    return this.mfa.enrol(req.user.id);
  }

  @Post('mfa/verify-enrolment')
  @UseGuards(AuthGuard('jwt'))
  verifyEnrolment(@Body() dto: VerifyEnrolmentDto, @Req() req: any) {
    return this.mfa.verifyEnrolment(req.user.id, dto.code);
  }

  @Post('mfa/verify')
  async verifyChallenge(@Body() dto: VerifyChallengeDto) {
    const user = await this.mfa.verifyChallenge(dto.challengeToken, dto.code);
    return this.auth.issueForUser(user.id);
  }

  @Post('mfa/disable')
  @UseGuards(AuthGuard('jwt'))
  disable(@Body() dto: DisableMfaDto, @Req() req: any) {
    return this.mfa.disable(req.user.id, dto.password, dto.code);
  }
}