
import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { LocationService } from './location.service';
import {
  IsNumber,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

class PingDto {
  @IsNumber()
  lat!: number;

  @IsNumber()
  lng!: number;

  @IsOptional()
  @IsNumber()
  accuracyMeters?: number;
}

class CorrectLocationDto {
  @IsNumber()
  lat!: number;

  @IsNumber()
  lng!: number;

  @IsString()
  @MinLength(5)
  reason!: string;
}

@Controller('location')
export class LocationController {
  constructor(private service: LocationService) {}

  @Post('cases/:id')
  patient(
    @Param('id') id: string,
    @Body() dto: PingDto,
  ) {
    return this.service.patientPing(
      id,
      dto.lat,
      dto.lng,
      dto.accuracyMeters,
    );
  }

  @Post('ambulances/:id')
  @UseGuards(AuthGuard('jwt'))
  ambulance(
    @Param('id') id: string,
    @Body() dto: PingDto,
  ) {
    return this.service.ambulancePing(
      id,
      dto.lat,
      dto.lng,
    );
  }

  @Get('cases/:id')
  @UseGuards(AuthGuard('jwt'))
  latest(@Param('id') id: string) {
    return this.service.latestForCase(id);
  }

  @Post('cases/:id/correct')
  @UseGuards(AuthGuard('jwt'))
  correct(
    @Param('id') id: string,
    @Body() dto: CorrectLocationDto,
    @Req() req: any,
  ) {
    return this.service.correctCaseLocation(
      id,
      dto.lat,
      dto.lng,
      dto.reason,
      req.user,
    );
  }
}
