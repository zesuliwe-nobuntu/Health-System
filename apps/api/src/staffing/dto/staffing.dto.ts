import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsMin,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

// ── Staff profile ─────────────────────────────────────────────────────────────

export class CreateStaffProfileDto {
  @ApiProperty({ example: 'user-cuid-here' })
  @IsString()
  @IsNotEmpty()
  userId!: string;

  @ApiProperty({ example: 'hospital-cuid-here' })
  @IsString()
  @IsNotEmpty()
  hospitalId!: string;

  @ApiProperty({ example: 'REGISTERED_NURSE' })
  @IsString()
  @IsNotEmpty()
  professionalCategory!: string;

  @ApiPropertyOptional({ example: ['ICU', 'TRAUMA'], type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  skills?: string[];

  @ApiPropertyOptional({ example: 'RN-2024-001234' })
  @IsOptional()
  @IsString()
  registrationNumber?: string;
}

export class UpdateStaffProfileDto {
  @ApiPropertyOptional({ example: 'DOCTOR' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  professionalCategory?: string;

  @ApiPropertyOptional({ example: ['ICU', 'CARDIAC'], type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  skills?: string[];

  @ApiPropertyOptional({ example: 'RN-2024-001234' })
  @IsOptional()
  @IsString()
  registrationNumber?: string;
}

// ── Ward staffing profile (versioned minimum cover) ───────────────────────────

export class CreateWardStaffingProfileDto {
  @ApiProperty({ example: 2, description: 'Minimum number of staff required on ward' })
  @IsInt()
  @Min(1)
  minimumCover!: number;

  @ApiPropertyOptional({ example: ['REGISTERED_NURSE'], type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  requiredSkills?: string[];

  @ApiProperty({ example: 'Director of Nursing' })
  @IsString()
  @IsNotEmpty()
  approvingAuthority!: string;

  @ApiPropertyOptional({ example: 'user-cuid-here', description: 'userId of the approver' })
  @IsOptional()
  @IsString()
  approvedBy?: string;

  @ApiProperty({ example: '2026-12-14T00:00:00.000Z' })
  @IsDateString()
  effectiveFrom!: string;

  @ApiPropertyOptional({ example: '2027-06-30T23:59:59.000Z' })
  @IsOptional()
  @IsDateString()
  effectiveTo?: string;

  @ApiPropertyOptional({ example: 'Updated following ICU expansion' })
  @IsOptional()
  @IsString()
  notes?: string;
}

// ── Shifts ────────────────────────────────────────────────────────────────────

const SHIFT_TYPES = ['DAY', 'NIGHT', 'LONG_DAY', 'ON_CALL'] as const;
export type ShiftTypeValue = typeof SHIFT_TYPES[number];

export class CreateShiftDto {
  @ApiProperty({ enum: SHIFT_TYPES })
  @IsIn(SHIFT_TYPES)
  shiftType!: ShiftTypeValue;

  @ApiProperty({ example: '2026-12-15T07:00:00.000Z' })
  @IsDateString()
  startTime!: string;

  @ApiProperty({ example: '2026-12-15T19:00:00.000Z' })
  @IsDateString()
  endTime!: string;

  @ApiProperty({ example: '2026-12-15', description: 'Date of the shift (YYYY-MM-DD)' })
  @IsDateString()
  date!: string;
}

// ── Shift assignments ─────────────────────────────────────────────────────────

export class AssignStaffToShiftDto {
  @ApiProperty({ example: 'staff-profile-cuid' })
  @IsString()
  @IsNotEmpty()
  staffProfileId!: string;

  @ApiPropertyOptional({ example: 'Cover for Sr. Dlamini' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class CheckInDto {
  @ApiPropertyOptional({ example: '2026-12-15T07:05:00.000Z', description: 'Defaults to now if omitted' })
  @IsOptional()
  @IsDateString()
  checkedInAt?: string;
}

export class CheckOutDto {
  @ApiPropertyOptional({ example: '2026-12-15T19:10:00.000Z', description: 'Defaults to now if omitted' })
  @IsOptional()
  @IsDateString()
  checkedOutAt?: string;
}

// ── Staff availability ────────────────────────────────────────────────────────

const AVAILABILITY_STATUSES = [
  'AVAILABLE',
  'WITH_PATIENT',
  'IN_PROCEDURE',
  'ON_APPROVED_BREAK',
  'OFF_WARD',
  'UNKNOWN',
] as const;

export class SetAvailabilityDto {
  @ApiProperty({ enum: AVAILABILITY_STATUSES })
  @IsIn(AVAILABILITY_STATUSES)
  status!: string;

  @ApiPropertyOptional({ example: 'Meal break approved by Sr. Nkosi' })
  @IsOptional()
  @IsString()
  reason?: string;
}
