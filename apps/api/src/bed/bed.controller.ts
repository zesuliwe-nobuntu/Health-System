import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { BedService } from './bed.service';
import { UpdateBedDto } from './dto/update-bed.dto';

@Controller()
export class BedController {
  constructor(private readonly bedService: BedService) {}

  @Get('wards/:wardId/beds')
  getBedsByWard(@Param('wardId') wardId: string) {
    return this.bedService.getBedsByWard(wardId);
  }

  @Patch('beds/:id/readiness')
  updateReadiness(@Param('id') id: string, @Body() dto: UpdateBedDto) {
    return this.bedService.updateReadiness(id, dto);
  }
}