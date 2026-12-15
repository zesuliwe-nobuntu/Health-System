import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiParam, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { AmbulanceStatus, Role } from '@ecp/shared-types';
import { IsBoolean, IsIn, IsOptional, IsString } from 'class-validator';
import { DispatchService } from './dispatch.service';
import { Roles } from '../common/auth.decorators';
import { RolesGuard } from '../common/roles.guard';

class AssignDto {
  @ApiProperty({ example: 'ambulance-id' })
  @IsString()
  ambulanceId!: string;

  @ApiPropertyOptional({ example: 'hospital-id', description: 'Optional receiving hospital destination' })
  @IsOptional()
  @IsString()
  hospitalId?: string;
}

class RespondDto {
  @IsBoolean()
  accept!: boolean;

  @IsOptional()
  @IsString()
  reason?: string;
}

class StatusDto {
  @IsIn(Object.values(AmbulanceStatus))
  status!: AmbulanceStatus;

  @IsOptional()
  @IsString()
  delayReason?: string;

  @IsOptional()
  @IsBoolean()
  cleaningCompleted?: boolean;

  @IsOptional()
  @IsBoolean()
  restockingCompleted?: boolean;

  @IsOptional()
  @IsBoolean()
  readinessConfirmed?: boolean;
}

/** Dispatch and ambulance status endpoints for call handlers, supervisors, and crews. */
@ApiTags('Dispatch')
@ApiBearerAuth()
@Controller('dispatch')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class DispatchController {
  constructor(private service: DispatchService) {}

  @Get('ambulances/available')
  @Roles(Role.CALL_HANDLER, Role.CLINICAL_SUPERVISOR)
  @ApiOperation({ summary: 'List ambulances confirmed clean, restocked, and ready' })
  available() {
    return this.service.available();
  }

  @Post('cases/:caseId/assign')
  @Roles(Role.CALL_HANDLER, Role.CLINICAL_SUPERVISOR)
  @ApiOperation({ summary: 'Assign an available ambulance to an emergency case' })
  @ApiParam({ name: 'caseId', description: 'Emergency case ID' })
  @ApiBody({ type: AssignDto })
  assign(@Param('caseId') caseId: string, @Body() dto: AssignDto, @Req() req: any) {
    return this.service.assign(caseId, dto.ambulanceId, req.user, dto.hospitalId);
  }

  @Post('cases/:caseId/assignments/:assignmentId/respond')
  @Roles(Role.AMBULANCE_CREW)
  @ApiOperation({ summary: 'Accept or decline an ambulance dispatch assignment' })
  respond(
    @Param('caseId') caseId: string,
    @Param('assignmentId') assignmentId: string,
    @Body() dto: RespondDto,
    @Req() req: any,
  ) {
    return this.service.respond(caseId, assignmentId, dto.accept, req.user, dto.reason);
  }

  @Post('ambulances/:id/status')
  @Roles(Role.AMBULANCE_CREW, Role.CLINICAL_SUPERVISOR)
  @ApiOperation({ summary: 'Update ambulance status and readiness checks' })
  status(@Param('id') id: string, @Body() dto: StatusDto, @Req() req: any) {
    return this.service.setAmbulanceStatus(id, dto.status, req.user, dto.delayReason, {
      cleaningCompleted: dto.cleaningCompleted,
      restockingCompleted: dto.restockingCompleted,
      readinessConfirmed: dto.readinessConfirmed,
    });
  }
}
