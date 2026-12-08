import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { HospitalService } from './hospital.service';
import { Roles } from '../common/auth.decorators';
import { RolesGuard } from '../common/roles.guard';
import { BedReadiness, PreAlertDto } from '@ecp/shared-types';
import { IsIn, IsOptional, IsString } from 'class-validator';
class BedDto { @IsIn(Object.values(BedReadiness)) readiness!: BedReadiness; }
class AckDto { @IsString() receivingClinician!: string; @IsOptional() @IsString() bedId?: string; }
class HandoverDto { @IsString() receivingClinician!: string; @IsOptional() @IsString() unresolvedIssues?: string; @IsOptional() @IsString() nextResponsibleTeam?: string; }
@Controller('hospital')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class HospitalController {
  constructor(private service: HospitalService) {}
  @Get('hospitals') list() { return this.service.listHospitals(); }
  @Post('beds/:id/readiness') @Roles('HOSPITAL_RECEPTION' as any, 'CLINICIAN' as any, 'WARD_MANAGER' as any, 'DUTY_COORDINATOR' as any)
  bed(@Param('id') id: string, @Body() dto: BedDto, @Req() req: any) { return this.service.setBedReadiness(id, dto.readiness, req.user); }
  @Post('cases/:caseId/prealert') @Roles('AMBULANCE_CREW' as any)
  preAlert(@Param('caseId') caseId: string, @Body() dto: PreAlertDto, @Req() req: any) { return this.service.preAlert(caseId, dto, req.user); }
  @Post('prealerts/:id/acknowledge') @Roles('HOSPITAL_RECEPTION' as any, 'CLINICIAN' as any, 'DUTY_COORDINATOR' as any)
  ack(@Param('id') id: string, @Body() dto: AckDto, @Req() req: any) { return this.service.acknowledgePreAlert(id, dto, req.user); }
  @Post('cases/:caseId/arrival') @Roles('HOSPITAL_RECEPTION' as any, 'CLINICIAN' as any)
  arrival(@Param('caseId') caseId: string, @Req() req: any) { return this.service.recordArrival(caseId, req.user); }
  @Post('cases/:caseId/handover') @Roles('CLINICIAN' as any, 'DUTY_COORDINATOR' as any)
  handover(@Param('caseId') caseId: string, @Body() dto: HandoverDto, @Req() req: any) { return this.service.recordHandover(caseId, dto, req.user); }
}
