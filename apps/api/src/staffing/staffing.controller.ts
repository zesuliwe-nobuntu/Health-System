import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/auth.decorators';
import { RolesGuard } from '../common/roles.guard';
import { Role } from '@ecp/shared-types';
import { StaffingService } from './staffing.service';
import {
  AssignStaffToShiftDto,
  CheckInDto,
  CheckOutDto,
  CreateShiftDto,
  CreateStaffProfileDto,
  CreateWardStaffingProfileDto,
  SetAvailabilityDto,
  UpdateStaffProfileDto,
} from './dto/staffing.dto';

@ApiTags('Staffing')
@ApiBearerAuth()
@Controller('staffing')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class StaffingController {
  constructor(private readonly service: StaffingService) {}

  // ── Staff profiles ──────────────────────────────────────────────────────────

  @Post('profiles')
  @Roles(Role.SYSTEM_ADMIN, Role.DUTY_COORDINATOR)
  @ApiOperation({ summary: 'Create a staff profile for a user (Admin / Duty Coordinator)' })
  createProfile(@Body() dto: CreateStaffProfileDto, @Req() req: any) {
    return this.service.createStaffProfile(dto, req.user);
  }

  @Get('profiles/:id')
  @Roles(Role.SYSTEM_ADMIN, Role.DUTY_COORDINATOR, Role.WARD_MANAGER)
  @ApiOperation({ summary: 'Get a staff profile by ID' })
  getProfile(@Param('id') id: string) {
    return this.service.getStaffProfile(id);
  }

  @Get('hospitals/:hospitalId/profiles')
  @Roles(Role.SYSTEM_ADMIN, Role.DUTY_COORDINATOR, Role.WARD_MANAGER)
  @ApiOperation({ summary: 'List all staff profiles for a hospital' })
  listProfiles(@Param('hospitalId') hospitalId: string) {
    return this.service.listStaffProfiles(hospitalId);
  }

  @Patch('profiles/:id')
  @Roles(Role.SYSTEM_ADMIN, Role.DUTY_COORDINATOR)
  @ApiOperation({ summary: 'Update a staff profile (Admin / Duty Coordinator)' })
  updateProfile(@Param('id') id: string, @Body() dto: UpdateStaffProfileDto, @Req() req: any) {
    return this.service.updateStaffProfile(id, dto, req.user);
  }

  // ── Ward staffing profiles (versioned minimum cover) ───────────────────────

  @Post('wards/:wardId/staffing-profiles')
  @Roles(Role.SYSTEM_ADMIN, Role.DUTY_COORDINATOR)
  @ApiOperation({ summary: 'Create a new versioned staffing profile for a ward (closes the current active one)' })
  createWardStaffingProfile(
    @Param('wardId') wardId: string,
    @Body() dto: CreateWardStaffingProfileDto,
    @Req() req: any,
  ) {
    return this.service.createWardStaffingProfile(wardId, dto, req.user);
  }

  @Get('wards/:wardId/staffing-profiles')
  @Roles(Role.SYSTEM_ADMIN, Role.DUTY_COORDINATOR, Role.WARD_MANAGER)
  @ApiOperation({ summary: 'List all versioned staffing profiles for a ward (newest first)' })
  listWardStaffingProfiles(@Param('wardId') wardId: string) {
    return this.service.listWardStaffingProfiles(wardId);
  }

  @Get('wards/:wardId/staffing-profiles/active')
  @Roles(Role.SYSTEM_ADMIN, Role.DUTY_COORDINATOR, Role.WARD_MANAGER, Role.CLINICIAN)
  @ApiOperation({ summary: 'Get the currently active staffing profile for a ward' })
  getActiveWardStaffingProfile(@Param('wardId') wardId: string) {
    return this.service.getActiveWardStaffingProfile(wardId);
  }

  // ── Shifts ──────────────────────────────────────────────────────────────────

  @Post('wards/:wardId/shifts')
  @Roles(Role.SYSTEM_ADMIN, Role.DUTY_COORDINATOR, Role.WARD_MANAGER)
  @ApiOperation({ summary: 'Create a shift slot for a ward' })
  createShift(@Param('wardId') wardId: string, @Body() dto: CreateShiftDto, @Req() req: any) {
    return this.service.createShift(wardId, dto, req.user);
  }

  @Get('wards/:wardId/shifts')
  @Roles(Role.SYSTEM_ADMIN, Role.DUTY_COORDINATOR, Role.WARD_MANAGER, Role.CLINICIAN)
  @ApiOperation({ summary: 'List shifts for a ward, optionally filtered by date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'date', required: false, description: 'Filter by date (YYYY-MM-DD)' })
  listShifts(@Param('wardId') wardId: string, @Query('date') date?: string) {
    return this.service.listShifts(wardId, date);
  }

  @Delete('shifts/:shiftId')
  @Roles(Role.SYSTEM_ADMIN, Role.DUTY_COORDINATOR, Role.WARD_MANAGER)
  @ApiOperation({ summary: 'Delete an empty shift (must have no assignments)' })
  deleteShift(@Param('shiftId') shiftId: string, @Req() req: any) {
    return this.service.deleteShift(shiftId, req.user);
  }

  // ── Shift assignments ───────────────────────────────────────────────────────

  @Post('shifts/:shiftId/assignments')
  @Roles(Role.SYSTEM_ADMIN, Role.DUTY_COORDINATOR, Role.WARD_MANAGER)
  @ApiOperation({ summary: 'Assign a staff member to a shift (roster them)' })
  assignStaff(
    @Param('shiftId') shiftId: string,
    @Body() dto: AssignStaffToShiftDto,
    @Req() req: any,
  ) {
    return this.service.assignStaffToShift(shiftId, dto, req.user);
  }

  @Delete('assignments/:assignmentId')
  @Roles(Role.SYSTEM_ADMIN, Role.DUTY_COORDINATOR, Role.WARD_MANAGER)
  @ApiOperation({ summary: 'Remove a staff member from a shift' })
  removeAssignment(@Param('assignmentId') assignmentId: string, @Req() req: any) {
    return this.service.removeStaffFromShift(assignmentId, req.user);
  }

  @Patch('assignments/:assignmentId/check-in')
  @Roles(Role.SYSTEM_ADMIN, Role.DUTY_COORDINATOR, Role.WARD_MANAGER, Role.HOSPITAL_RECEPTION)
  @ApiOperation({ summary: 'Record staff check-in for a shift' })
  checkIn(@Param('assignmentId') assignmentId: string, @Body() dto: CheckInDto, @Req() req: any) {
    return this.service.checkIn(assignmentId, dto, req.user);
  }

  @Patch('assignments/:assignmentId/check-out')
  @Roles(Role.SYSTEM_ADMIN, Role.DUTY_COORDINATOR, Role.WARD_MANAGER, Role.HOSPITAL_RECEPTION)
  @ApiOperation({ summary: 'Record staff check-out for a shift' })
  checkOut(@Param('assignmentId') assignmentId: string, @Body() dto: CheckOutDto, @Req() req: any) {
    return this.service.checkOut(assignmentId, dto, req.user);
  }

  // ── Staff availability ──────────────────────────────────────────────────────

  @Post('profiles/:staffProfileId/availability')
  @Roles(Role.DUTY_COORDINATOR, Role.WARD_MANAGER, Role.CLINICIAN)
  @ApiOperation({ summary: 'Record the current on-ward availability status of a staff member' })
  setAvailability(
    @Param('staffProfileId') staffProfileId: string,
    @Body() dto: SetAvailabilityDto,
    @Req() req: any,
  ) {
    return this.service.setAvailability(staffProfileId, dto, req.user);
  }

  @Get('profiles/:staffProfileId/availability')
  @Roles(Role.SYSTEM_ADMIN, Role.DUTY_COORDINATOR, Role.WARD_MANAGER, Role.CLINICIAN)
  @ApiOperation({ summary: 'Get the current availability status of a staff member' })
  getCurrentAvailability(@Param('staffProfileId') staffProfileId: string) {
    return this.service.getCurrentAvailability(staffProfileId);
  }

  @Get('profiles/:staffProfileId/availability/history')
  @Roles(Role.SYSTEM_ADMIN, Role.DUTY_COORDINATOR, Role.WARD_MANAGER)
  @ApiOperation({ summary: 'Get availability history for a staff member (last 50 entries)' })
  getAvailabilityHistory(@Param('staffProfileId') staffProfileId: string) {
    return this.service.listAvailabilityHistory(staffProfileId);
  }
}
