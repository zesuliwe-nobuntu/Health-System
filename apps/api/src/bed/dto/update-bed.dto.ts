import { IsBoolean, IsEnum, IsOptional, IsString } from 'class-validator';
import { BedReadiness } from '@prisma/client';

export class UpdateBedDto {
  @IsOptional()
  @IsEnum(BedReadiness)
  readiness?: BedReadiness;

  @IsOptional()
  @IsBoolean()
  staffed?: boolean;

  @IsOptional()
  @IsString()
  responsiblePerson?: string;
}