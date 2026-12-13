import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BedReadiness } from '@ecp/shared-types';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

export class CreateHospitalDto {
  @ApiProperty({ example: 'Groote Schuur Hospital' })
  @IsString()
  @MinLength(2)
  name!: string;

  @ApiPropertyOptional({ example: ['TRAUMA', 'CARDIAC', 'PEDIATRIC'], type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  services?: string[];
}

export class UpdateHospitalDto {
  @ApiPropertyOptional({ example: 'Groote Schuur Hospital' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @ApiPropertyOptional({ example: ['TRAUMA', 'CARDIAC', 'NEURO'], type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  services?: string[];
}

export class CreateWardDto {
  @ApiProperty({ example: 'Trauma Resuscitation Unit' })
  @IsString()
  @MinLength(2)
  name!: string;
}

export class UpdateWardDto {
  @ApiPropertyOptional({ example: 'Emergency Trauma Unit' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;
}

export class CreateBedDto {
  @ApiProperty({ example: 'Resus Bay 1' })
  @IsString()
  @MinLength(1)
  label!: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  staffed?: boolean;

  @ApiPropertyOptional({ enum: BedReadiness, default: BedReadiness.UNAVAILABLE })
  @IsOptional()
  @IsIn(Object.values(BedReadiness))
  readiness?: BedReadiness;

  @ApiPropertyOptional({ example: 'Dr. N. Mokoena' })
  @IsOptional()
  @IsString()
  responsiblePerson?: string;
}

export class UpdateBedDto {
  @ApiPropertyOptional({ example: 'Resus Bay 1A' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  label?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  staffed?: boolean;

  @ApiPropertyOptional({ enum: BedReadiness })
  @IsOptional()
  @IsIn(Object.values(BedReadiness))
  readiness?: BedReadiness;

  @ApiPropertyOptional({ example: 'Dr. N. Mokoena' })
  @IsOptional()
  @IsString()
  responsiblePerson?: string;
}

export class BedReadinessDto {
  @ApiProperty({
    enum: BedReadiness,
    description: 'Must follow the allowed sequence: UNAVAILABLE → REQUESTED → ALLOCATED → PREPARING → READY',
  })
  @IsIn(Object.values(BedReadiness))
  @IsNotEmpty()
  readiness!: BedReadiness;
}

export class AckPreAlertDto {
  @ApiProperty({ example: 'Dr Mokoena' })
  @IsString()
  @IsNotEmpty()
  receivingClinician!: string;

  @ApiPropertyOptional({ example: 'bed-id-here', description: 'ID of the allocated bed/space' })
  @IsOptional()
  @IsString()
  bedId?: string;
}

export class RecordHandoverDto {
  @ApiProperty({ example: 'Dr Mokoena' })
  @IsString()
  @IsNotEmpty()
  receivingClinician!: string;

  @ApiPropertyOptional({ example: 'CT scan pending' })
  @IsOptional()
  @IsString()
  unresolvedIssues?: string;

  @ApiPropertyOptional({ example: 'Trauma ICU' })
  @IsOptional()
  @IsString()
  nextResponsibleTeam?: string;
}
