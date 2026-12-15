import { Body, Controller, Get, HttpCode, Param, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiParam, ApiProperty, ApiTags } from '@nestjs/swagger';
import {
  IsArray,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  Max,
  Min,
} from 'class-validator';
import { CaseStatus, CreateEmergencyRequestDto, Role } from '@ecp/shared-types';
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

class AdviceDto {
  @ApiProperty({ example: 'Keep the patient warm and monitor breathing.' })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  advice!: string;
}

class ReassignCaseDto {
  @ApiProperty({ example: 'active-call-handler-user-id' })
  @IsString()
  @IsNotEmpty()
  ownerId!: string;

  @ApiProperty({ example: 'Shift handover', minLength: 5, maxLength: 500 })
  @IsString()
  @MinLength(5)
  @MaxLength(500)
  reason!: string;
}

@ApiTags('Emergency')
@Controller('emergency')
export class EmergencyController {
  constructor(
    private readonly service: EmergencyService,
    private readonly audit: AuditService,
  ) {}

  @Post('requests')
  @ApiOperation({ summary: 'Create an emergency request without requiring registration' })
  create(@Body() dto: CreateEmergencyRequestBodyDto) {
    return this.service.createRequest(dto);
  }

  @Post('cases/:id/callback')
  @ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(Role.CALL_HANDLER, Role.CLINICAL_SUPERVISOR)
  @ApiOperation({ summary: 'Confirm caller callback on an emergency case' })
  callback(@Param('id') id: string, @Req() req: any) {
    return this.service.confirmCallback(id, req.user);
  }

  @Post('cases/:id/triage')
  @ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(Role.CALL_HANDLER, Role.CLINICAL_SUPERVISOR)
  @ApiOperation({ summary: 'Set triage priority on an emergency case' })
  triage(@Param('id') id: string, @Body() dto: PriorityDto, @Req() req: any) {
    return this.service.setPriority(id, dto.priority, req.user);
  }

  @Post('cases/:id/advice')
  @ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(Role.CALL_HANDLER, Role.CLINICAL_SUPERVISOR)
  @ApiOperation({ summary: 'Record staff advice on a case timeline' })
  @ApiParam({ name: 'id', description: 'Emergency case ID' })
  @ApiBody({ type: AdviceDto })
  advice(@Param('id') id: string, @Body() dto: AdviceDto, @Req() req: any) {
    return this.service.recordAdvice(id, dto.advice, req.user);
  }

  @Post('cases/:id/reassign')
  @HttpCode(200)
  @ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(Role.CLINICAL_SUPERVISOR)
  @ApiOperation({ summary: 'Reassign a case to an active call handler' })
  @ApiParam({ name: 'id', description: 'Emergency case ID' })
  @ApiBody({ type: ReassignCaseDto })
  reassign(@Param('id') id: string, @Body() dto: ReassignCaseDto, @Req() req: any) {
    return this.service.reassignCase(id, dto.ownerId, dto.reason, req.user);
  }

  @Post('cases/:id/close')
  @ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(Role.CALL_HANDLER, Role.CLINICAL_SUPERVISOR, Role.DUTY_COORDINATOR)
  @ApiOperation({ summary: 'Close an emergency case after reconciliation' })
  close(@Param('id') id: string, @Req() req: any) {
    return this.service.transition(
      id,
      CaseStatus.CLOSED,
      req.user,
      'CASE_CLOSED',
    );
  }

  @Get('queue')
  @ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(Role.CALL_HANDLER, Role.CLINICAL_SUPERVISOR, Role.DUTY_COORDINATOR)
  @ApiOperation({ summary: 'List open emergency cases in priority queue' })
  queue() {
    return this.service.listQueue();
  }

  @Post(['cases/:id/claim', ':id/claim'])
  @ApiBearerAuth()
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(Role.CALL_HANDLER, Role.CLINICAL_SUPERVISOR)
  @ApiOperation({ summary: 'Claim ownership of an emergency case' })
  claim(@Param('id') id: string, @Req() req: any) {
    return this.service.claimCase(id, req.user);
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
  @ApiOperation({ summary: 'Get emergency case details scoped by role' })
  async one(@Param('id') id: string, @Req() req: any) {
    const reason = (req.headers['x-break-glass-reason'] as string | undefined)?.trim();
    const hasBreakGlass = Boolean(reason && reason.length >= 5);
    if (hasBreakGlass && reason) {
      await this.audit.recordBreakGlass({
        actorId: req.user.id,
        entity: 'EmergencyCase',
        entityId: id,
        reason,
        requestId: req.headers['x-request-id'] as string | undefined,
      });
    }
    return this.service.getOne(id, req.user, hasBreakGlass);
  }

  @Get('cases/:id/timeline')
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
  @ApiOperation({ summary: 'Get role-filtered timeline events for an emergency case' })
  timeline(@Param('id') id: string, @Req() req: any) {
    return this.service.timeline(id, req.user);
  }
}
