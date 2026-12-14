import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@ecp/shared-types';
import { IsNumber, IsOptional, IsString, MinLength } from 'class-validator';
import { LocationService } from './location.service';
import { Roles } from '../common/auth.decorators';
import { RolesGuard } from '../common/roles.guard';

class PingDto {
  @IsNumber()
  lat!: number;

  @IsNumber()
  lng!: number;

  @IsOptional()
  @IsNumber()
  accuracyMeters?: number;
}

class CorrectLocationDto {
  @IsNumber()
  lat!: number;

  @IsNumber()
  lng!: number;

  @IsString()
  @MinLength(5)
  reason!: string;
}

/** Patient and ambulance GPS tracking endpoints plus audited dispatcher location corrections. */
@ApiTags('Location')
@Controller('location')
export class LocationController {
  constructor(private service: LocationService) {}

  @Post('cases/:id')
  @ApiOperation({ summary: 'Submit patient location ping for an active emergency case' })
  patient(@Param('id') id: string, @Body() dto: PingDto) {
    return this.service.patientPing(id, dto.lat, dto.lng, dto.accuracyMeters);
  }

  @Post('ambulances/:id')
  @ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(Role.AMBULANCE_CREW, Role.CALL_HANDLER, Role.CLINICAL_SUPERVISOR, Role.SYSTEM_ADMIN)
  @ApiOperation({ summary: 'Submit ambulance GPS location ping' })
  ambulance(@Param('id') id: string, @Body() dto: PingDto, @Req() req: any) {
    return this.service.ambulancePing(id, dto.lat, dto.lng, req.user);
  }

  @Get('cases/:id')
  @ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(
    Role.CALL_HANDLER,
    Role.CLINICAL_SUPERVISOR,
    Role.AMBULANCE_CREW,
    Role.HOSPITAL_RECEPTION,
    Role.CLINICIAN,
    Role.DUTY_COORDINATOR,
    Role.WARD_MANAGER,
    Role.SYSTEM_ADMIN,
  )
  @ApiOperation({ summary: 'Get latest location ping and staleness flag for a case' })
  latest(@Param('id') id: string) {
    return this.service.latestForCase(id);
  }

  @Post('cases/:id/correct')
  @ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(Role.CALL_HANDLER, Role.CLINICAL_SUPERVISOR, Role.DUTY_COORDINATOR)
  @ApiOperation({ summary: 'Correct pickup location for a case with audit reason' })
  correct(@Param('id') id: string, @Body() dto: CorrectLocationDto, @Req() req: any) {
    return this.service.correctCaseLocation(id, dto.lat, dto.lng, dto.reason, req.user);
  }
}
