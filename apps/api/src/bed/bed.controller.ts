import { Body, Controller, Get, Param, Patch, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@ecp/shared-types';
import { BedService } from './bed.service';
import { UpdateBedDto } from './dto/update-bed.dto';
import { Roles } from '../common/auth.decorators';
import { RolesGuard } from '../common/roles.guard';

@ApiTags('Bed')
@ApiBearerAuth()
@Controller()
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class BedController {
  constructor(private readonly bedService: BedService) {}

  @Get('wards/:wardId/beds')
  @Roles(
    Role.CALL_HANDLER,
    Role.CLINICAL_SUPERVISOR,
    Role.HOSPITAL_RECEPTION,
    Role.CLINICIAN,
    Role.DUTY_COORDINATOR,
    Role.WARD_MANAGER,
    Role.SYSTEM_ADMIN,
  )
  @ApiOperation({ summary: 'List beds and readiness state for a ward' })
  getBedsByWard(@Param('wardId') wardId: string) {
    return this.bedService.getBedsByWard(wardId);
  }

  @Patch('beds/:id/readiness')
  @Roles(
    Role.HOSPITAL_RECEPTION,
    Role.CLINICIAN,
    Role.WARD_MANAGER,
    Role.DUTY_COORDINATOR,
    Role.SYSTEM_ADMIN,
  )
  @ApiOperation({ summary: 'Update bed readiness and staffing confirmation' })
  updateReadiness(
    @Param('id') id: string,
    @Body() dto: UpdateBedDto,
    @Req() req: any,
  ) {
    return this.bedService.updateReadiness(id, dto, req.user);
  }
}