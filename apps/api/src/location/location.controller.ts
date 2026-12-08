import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { LocationService } from './location.service';
import { IsNumber, IsOptional } from 'class-validator';
class PingDto { @IsNumber() lat!: number; @IsNumber() lng!: number; @IsOptional() @IsNumber() accuracyMeters?: number; }
@Controller('location')
export class LocationController {
  constructor(private service: LocationService) {}
  @Post('cases/:id') patient(@Param('id') id: string, @Body() dto: PingDto) { return this.service.patientPing(id, dto.lat, dto.lng, dto.accuracyMeters); }
  @Post('ambulances/:id') @UseGuards(AuthGuard('jwt')) ambulance(@Param('id') id: string, @Body() dto: PingDto) { return this.service.ambulancePing(id, dto.lat, dto.lng); }
  @Get('cases/:id') @UseGuards(AuthGuard('jwt')) latest(@Param('id') id: string) { return this.service.latestForCase(id); }
}
