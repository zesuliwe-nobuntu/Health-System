import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import {
  IsArray,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { CaseStatus, CreateEmergencyRequestDto } from '@ecp/shared-types';
import { EmergencyService } from './emergency.service';
import { AuditService } from '../audit/audit.service';
import { Roles } from '../common/auth.decorators';
import { RolesGuard } from '../common/roles.guard';

class CreateEmergencyRequestBodyDto implements CreateEmergencyRequestDto {
  @IsString()
  @IsNotEmpty()
  callbackNumber!: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  symptoms?: string[];

  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude!: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  accuracyMeters?: number;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  landmark?: string;

  @IsOptional()
  @IsString()
  building?: string;

  @IsOptional()
  @IsString()
  floor?: string;

  @IsOptional()
  @IsString()
  accessDirections?: string;

  @IsOptional()
  @IsString()
  onBehalfOf?: string;

  @IsOptional()
  @IsString()
  patientName?: string;
}

class PriorityDto {
  @IsIn(['P1', 'P2', 'P3'])
  priority!: 'P1' | 'P2' | 'P3';
}

@Controller('emergency')
export class EmergencyController {
  constructor(
    private readonly service: EmergencyService,
    private readonly audit: AuditService,
  ) {}

  @Post('requests')
  create(@Body() dto: CreateEmergencyRequestBodyDto) {
    return this.service.createRequest(dto);
  }

  @Post('cases/:id/callback')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('CALL_HANDLER' as any, 'CLINICAL_SUPERVISOR' as any)
  callback(@Param('id') id: string, @Req() req: any) {
    return this.service.confirmCallback(id, req.user);
  }

  @Post('cases/:id/triage')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('CALL_HANDLER' as any, 'CLINICAL_SUPERVISOR' as any)
  triage(@Param('id') id: string, @Body() dto: PriorityDto, @Req() req: any) {
    return this.service.setPriority(id, dto.priority, req.user);
  }

  @Post('cases/:id/close')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('CALL_HANDLER' as any, 'CLINICAL_SUPERVISOR' as any, 'DUTY_COORDINATOR' as any)
  close(@Param('id') id: string, @Req() req: any) {
    return this.service.transition(
      id,
      CaseStatus.CLOSED,
      req.user,
      'CASE_CLOSED',
    );
  }

  @Get('queue')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('CALL_HANDLER' as any, 'CLINICAL_SUPERVISOR' as any, 'DUTY_COORDINATOR' as any)
  queue() {
    return this.service.listQueue();
  }

  @Post(':id/claim')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('CALL_HANDLER' as any, 'CLINICAL_SUPERVISOR' as any)
  claim(@Param('id') id: string, @Req() req: any) {
    return this.service.claimCase(id, req.user);
  }

  @Get('cases/:id')
  @UseGuards(AuthGuard('jwt'))
  async one(@Param('id') id: string, @Req() req: any) {
    const reason = req.headers['x-break-glass-reason'] as string | undefined;
    if (reason && reason.length >= 5) {
      await this.audit.recordBreakGlass({
        actorId: req.user.id,
        entity: 'EmergencyCase',
        entityId: id,
        reason,
        requestId: req.headers['x-request-id'] as string | undefined,
      });
    }
    return this.service.getOne(id);
  }

  @Get('cases/:id/timeline')
  @UseGuards(AuthGuard('jwt'))
  timeline(@Param('id') id: string, @Req() req: any) {
    return this.service.timeline(id, req.user);
  }
}