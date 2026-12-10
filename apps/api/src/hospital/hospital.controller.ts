
import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiProperty } from '@nestjs/swagger';
import {
  IsEnum,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';

import { HospitalService } from './hospital.service';
import { Roles } from '../common/auth.decorators';
import { RolesGuard } from '../common/roles.guard';
import { BedReadiness, Priority } from '@ecp/shared-types';

class BedDto {
  @IsIn(Object.values(BedReadiness))
  readiness!: BedReadiness;
}

class PreAlertBodyDto {
  @ApiProperty({ example: 'cmxhdbwhb0000uidpeyf3ptms' })
  @IsString()
  hospitalId!: string;

  @ApiProperty({ example: 'trauma' })
  @IsString()
  requiredService!: string;

  @ApiProperty({
    example: 'Patient transported by ambulance. Clinical handover to follow.',
  })
  @IsString()
  clinicalSummary!: string;

  @ApiProperty({ enum: Priority, example: Priority.P3 })
  @IsEnum(Priority)
  priority!: Priority;

  @ApiProperty({ example: 15, required: false })
  @IsOptional()
  @IsNumber()
  etaMinutes?: number;
}

class AckDto {
  @IsString()
  receivingClinician!: string;

  @IsOptional()
  @IsString()
  bedId?: string;
}

class HandoverDto {
  @IsString()
  receivingClinician!: string;

  @IsOptional()
  @IsString()
  unresolvedIssues?: string;

  @IsOptional()
  @IsString()
  nextResponsibleTeam?: string;
}

@Controller('hospital')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class HospitalController {
  constructor(private service: HospitalService) {}

  @Get('hospitals')
  list() {
    return this.service.listHospitals();
  }

  @Post('beds/:id/readiness')
  @Roles(
    'HOSPITAL_RECEPTION' as any,
    'CLINICIAN' as any,
    'WARD_MANAGER' as any,
    'DUTY_COORDINATOR' as any,
  )
  bed(@Param('id') id: string, @Body() dto: BedDto, @Req() req: any) {
    return this.service.setBedReadiness(id, dto.readiness, req.user);
  }

  @Post('cases/:caseId/prealert')
  @Roles('AMBULANCE_CREW' as any)
  preAlert(
    @Param('caseId') caseId: string,
    @Body() dto: PreAlertBodyDto,
    @Req() req: any,
  ) {
    return this.service.preAlert(caseId, dto, req.user);
  }

  @Post('prealerts/:id/acknowledge')
  @Roles(
    'HOSPITAL_RECEPTION' as any,
    'CLINICIAN' as any,
    'DUTY_COORDINATOR' as any,
  )
  ack(@Param('id') id: string, @Body() dto: AckDto, @Req() req: any) {
    return this.service.acknowledgePreAlert(id, dto, req.user);
  }

  @Post('cases/:caseId/arrival')
  @Roles('HOSPITAL_RECEPTION' as any, 'CLINICIAN' as any)
  arrival(@Param('caseId') caseId: string, @Req() req: any) {
    return this.service.recordArrival(caseId, req.user);
  }

  @Post('cases/:caseId/handover')
  @Roles('CLINICIAN' as any, 'DUTY_COORDINATOR' as any)
  handover(
    @Param('caseId') caseId: string,
    @Body() dto: HandoverDto,
    @Req() req: any,
  ) {
    return this.service.recordHandover(caseId, dto, req.user);
  }
}
