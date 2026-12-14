import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { BedService } from './bed.service';
import { UpdateBedDto } from './dto/update-bed.dto';

@Controller()
@UseGuards(AuthGuard('jwt'))
export class BedController {
  constructor(private readonly bedService: BedService) {}

  /** Returns all beds belonging to a ward. */
  @Get('wards/:wardId/beds')
  getBedsByWard(@Param('wardId') wardId: string) {
    return this.bedService.getBedsByWard(wardId);
  }

  /** Applies a partial readiness or staffing update to a bed. */
  @Patch('beds/:id/readiness')
  updateReadiness(@Param('id') id: string, @Body() dto: UpdateBedDto) {
    return this.bedService.updateReadiness(id, dto);
  }
}
