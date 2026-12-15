import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { HospitalService } from './hospital.service';
import { Roles } from '../common/auth.decorators';
import { RolesGuard } from '../common/roles.guard';
import { PreAlertDto, Role } from '@ecp/shared-types';
import {
  AckPreAlertDto,
  BedReadinessDto,
  CreateBedDto,
  CreateHospitalDto,
  CreateWardDto,
  RecordHandoverDto,
  UpdateBedDto,
  UpdateHospitalDto,
  UpdateWardDto,
} from './dto/hospital.dto';

@ApiTags('Hospital')
@ApiBearerAuth()
@Controller('hospital')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class HospitalController {
  constructor(private service: HospitalService) {}

  @Get('hospitals')
  @ApiOperation({ summary: 'List all hospitals with wards and beds' })
  list() { return this.service.listHospitals(); }

  @Get('hospitals/:id')
  @ApiOperation({ summary: 'Get a hospital by ID with wards and beds' })
  getHospital(@Param('id') id: string) { return this.service.getHospital(id); }

  @Post('hospitals')
  @Roles(Role.SYSTEM_ADMIN, Role.DUTY_COORDINATOR)
  @ApiOperation({ summary: 'Create a hospital (Admin / Duty Coordinator)' })
  createHospital(@Body() dto: CreateHospitalDto, @Req() req: any) {
    return this.service.createHospital(dto, req.user);
  }

  @Patch('hospitals/:id')
  @Roles(Role.SYSTEM_ADMIN, Role.DUTY_COORDINATOR)
  @ApiOperation({ summary: 'Update a hospital (Admin / Duty Coordinator)' })
  updateHospital(@Param('id') id: string, @Body() dto: UpdateHospitalDto, @Req() req: any) {
    return this.service.updateHospital(id, dto, req.user);
  }

  @Delete('hospitals/:id')
  @Roles(Role.SYSTEM_ADMIN, Role.DUTY_COORDINATOR)
  @ApiOperation({ summary: 'Delete a hospital (Admin / Duty Coordinator)' })
  deleteHospital(@Param('id') id: string, @Req() req: any) {
    return this.service.deleteHospital(id, req.user);
  }

  @Get('hospitals/:id/services')
  @ApiOperation({ summary: 'List services and capabilities for a hospital' })
  listServices(@Param('id') id: string) { return this.service.listHospitalServices(id); }

  @Get('hospitals/:hospitalId/wards')
  @ApiOperation({ summary: 'List wards/units for a hospital' })
  listWards(@Param('hospitalId') hospitalId: string) { return this.service.listWards(hospitalId); }

  @Post('hospitals/:hospitalId/wards')
  @Roles(Role.SYSTEM_ADMIN, Role.DUTY_COORDINATOR)
  @ApiOperation({ summary: 'Create a ward/unit in a hospital (Admin / Duty Coordinator)' })
  createWard(@Param('hospitalId') hospitalId: string, @Body() dto: CreateWardDto, @Req() req: any) {
    return this.service.createWard(hospitalId, dto, req.user);
  }

  @Patch('wards/:wardId')
  @Roles(Role.SYSTEM_ADMIN, Role.DUTY_COORDINATOR)
  @ApiOperation({ summary: 'Update a ward/unit (Admin / Duty Coordinator)' })
  updateWard(@Param('wardId') wardId: string, @Body() dto: UpdateWardDto, @Req() req: any) {
    return this.service.updateWard(wardId, dto, req.user);
  }

  @Delete('wards/:wardId')
  @Roles(Role.SYSTEM_ADMIN, Role.DUTY_COORDINATOR)
  @ApiOperation({ summary: 'Delete a ward/unit (Admin / Duty Coordinator)' })
  deleteWard(@Param('wardId') wardId: string, @Req() req: any) {
    return this.service.deleteWard(wardId, req.user);
  }

  @Get('wards/:wardId/beds')
  @ApiOperation({ summary: 'List beds/treatment areas in a ward' })
  listBeds(@Param('wardId') wardId: string) { return this.service.listBeds(wardId); }

  @Get('beds/stale')
  @ApiOperation({ summary: 'List beds/treatment areas with stale readiness data' })
  @ApiQuery({ name: 'hospitalId', required: false, description: 'Filter stale beds by hospital ID' })
  listStaleBeds(@Query('hospitalId') hospitalId?: string) {
    return this.service.listStaleBeds(hospitalId);
  }

  @Post('wards/:wardId/beds')
  @Roles(Role.SYSTEM_ADMIN, Role.DUTY_COORDINATOR)
  @ApiOperation({ summary: 'Create a bed/treatment area in a ward (Admin / Duty Coordinator)' })
  createBed(@Param('wardId') wardId: string, @Body() dto: CreateBedDto, @Req() req: any) {
    return this.service.createBed(wardId, dto, req.user);
  }

  @Patch('beds/:bedId')
  @Roles(Role.SYSTEM_ADMIN, Role.DUTY_COORDINATOR)
  @ApiOperation({ summary: 'Update a bed/treatment area (Admin / Duty Coordinator)' })
  updateBed(@Param('bedId') bedId: string, @Body() dto: UpdateBedDto, @Req() req: any) {
    return this.service.updateBed(bedId, dto, req.user);
  }

  @Delete('beds/:bedId')
  @Roles(Role.SYSTEM_ADMIN, Role.DUTY_COORDINATOR)
  @ApiOperation({ summary: 'Delete a bed/treatment area (Admin / Duty Coordinator)' })
  deleteBed(@Param('bedId') bedId: string, @Req() req: any) {
    return this.service.deleteBed(bedId, req.user);
  }
  @Post('beds/:id/readiness')
  @Roles(Role.HOSPITAL_RECEPTION, Role.CLINICIAN, Role.WARD_MANAGER, Role.DUTY_COORDINATOR)
  @ApiOperation({ summary: 'Set bed readiness (must follow allowed transition sequence)' })
  setBedReadiness(@Param('id') id: string, @Body() dto: BedReadinessDto, @Req() req: any) {
    return this.service.setBedReadiness(id, dto.readiness, req.user);
  }

  @Get('prealerts')
  @Roles(
    Role.HOSPITAL_RECEPTION,
    Role.CLINICIAN,
    Role.DUTY_COORDINATOR,
    Role.WARD_MANAGER,
    Role.CLINICAL_SUPERVISOR,
    Role.SYSTEM_ADMIN,
    Role.CALL_HANDLER,
  )
  @ApiOperation({ summary: 'List pre-alerts scoped to the signed-in hospital when applicable' })
  listPreAlerts(@Req() req: any) {
    return this.service.listPreAlerts(req.user);
  }

  @Get('prealerts/:id')
  @Roles(Role.HOSPITAL_RECEPTION, Role.CLINICIAN, Role.DUTY_COORDINATOR, Role.WARD_MANAGER, Role.CALL_HANDLER, Role.CLINICAL_SUPERVISOR, Role.SYSTEM_ADMIN)
  @ApiOperation({ summary: 'Get a single pre-alert by ID' })
  getPreAlert(@Param('id') id: string, @Req() req: any) { return this.service.getPreAlert(id, req.user); }

  @Post('cases/:caseId/prealert')
  @Roles(Role.AMBULANCE_CREW)
  @ApiOperation({ summary: 'Send a structured pre-alert to the receiving hospital (Crew only)' })
  preAlert(@Param('caseId') caseId: string, @Body() dto: PreAlertDto, @Req() req: any) {
    return this.service.preAlert(caseId, dto, req.user);
  }

  @Post('prealerts/:id/acknowledge')
  @Roles(Role.HOSPITAL_RECEPTION, Role.CLINICIAN, Role.DUTY_COORDINATOR)
  @ApiOperation({ summary: 'Acknowledge a pre-alert, name the receiving clinician and allocate a bed' })
  ack(@Param('id') id: string, @Body() dto: AckPreAlertDto, @Req() req: any) {
    return this.service.acknowledgePreAlert(id, dto, req.user);
  }

  @Post('cases/:caseId/arrival')
  @Roles(Role.HOSPITAL_RECEPTION, Role.CLINICIAN)
  @ApiOperation({ summary: 'Record ambulance arrival at hospital (case must be TRANSPORTING)' })
  arrival(@Param('caseId') caseId: string, @Req() req: any) {
    return this.service.recordArrival(caseId, req.user);
  }

  @Post('cases/:caseId/handover')
  @Roles(Role.CLINICIAN, Role.DUTY_COORDINATOR)
  @ApiOperation({ summary: 'Record clinical handover — separate event from arrival' })
  handover(@Param('caseId') caseId: string, @Body() dto: RecordHandoverDto, @Req() req: any) {
    return this.service.recordHandover(caseId, dto, req.user);
  }
}
