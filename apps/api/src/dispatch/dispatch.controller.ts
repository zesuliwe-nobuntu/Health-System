import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { DispatchService } from './dispatch.service';
import { Roles } from '../common/auth.decorators';
import { RolesGuard } from '../common/roles.guard';
import { AmbulanceStatus } from '@ecp/shared-types';
import { IsBoolean, IsIn, IsOptional, IsString } from 'class-validator';

class AssignDto {
  @IsString()
  ambulanceId!: string;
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

@Controller('dispatch')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class DispatchController {
  constructor(private service: DispatchService) {}

  @Get('ambulances/available')
  @Roles('CALL_HANDLER' as any, 'CLINICAL_SUPERVISOR' as any)
  available() {
    return this.service.available();
  }

  @Post('cases/:caseId/assign')
  @Roles('CALL_HANDLER' as any, 'CLINICAL_SUPERVISOR' as any)
  assign(
    @Param('caseId') caseId: string,
    @Body() dto: AssignDto,
    @Req() req: any,
  ) {
    return this.service.assign(caseId, dto.ambulanceId, req.user);
  }

  @Post('cases/:caseId/assignments/:assignmentId/respond')
  @Roles('AMBULANCE_CREW' as any)
  respond(
    @Param('caseId') caseId: string,
    @Param('assignmentId') assignmentId: string,
    @Body() dto: RespondDto,
    @Req() req: any,
  ) {
    return this.service.respond(
      caseId,
      assignmentId,
      dto.accept,
      req.user,
      dto.reason,
    );
  }

  @Post('ambulances/:id/status')
  @Roles('AMBULANCE_CREW' as any, 'CLINICAL_SUPERVISOR' as any)
  status(
    @Param('id') id: string,
    @Body() dto: StatusDto,
    @Req() req: any,
  ) {
    return this.service.setAmbulanceStatus(
      id,
      dto.status,
      req.user,
      dto.delayReason,
      {
        cleaningCompleted: dto.cleaningCompleted,
        restockingCompleted: dto.restockingCompleted,
        readinessConfirmed: dto.readinessConfirmed,
      },
    );
  }
}
