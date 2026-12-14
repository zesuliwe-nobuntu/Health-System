import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';

export const TASK_TYPES    = ['ASSESSMENT', 'REVIEW', 'OBSERVATION', 'MEDICATION', 'PROCEDURE'] as const;
export const TASK_STATUSES = ['DUE', 'COMPLETED', 'OVERDUE', 'DEFERRED'] as const;

export type TaskType   = typeof TASK_TYPES[number];
export type TaskStatus = typeof TASK_STATUSES[number];

export class CreateCareTaskDto {
  // caseId is optional — tasks can exist without a linked emergency case
  // (e.g. routine ward observations). When provided it links to the patient journey.
  @ApiPropertyOptional({ example: 'case-cuid', description: 'Emergency case this task is linked to (optional for routine tasks)' })
  @IsOptional()
  @IsString()
  caseId?: string;

  @ApiProperty({ example: 'ward-cuid' })
  @IsString()
  @IsNotEmpty()
  wardId!: string;

  @ApiProperty({ enum: TASK_TYPES, example: 'ASSESSMENT' })
  @IsIn(TASK_TYPES)
  taskType!: TaskType;

  @ApiProperty({ example: 'Neurological assessment — GCS score and pupil response' })
  @IsString()
  @IsNotEmpty()
  description!: string;

  @ApiProperty({ example: 'user-cuid', description: 'userId of the responsible clinician or nurse' })
  @IsString()
  @IsNotEmpty()
  assigneeId!: string;

  @ApiProperty({ example: '2026-12-15T10:00:00.000Z', description: 'When the task is due' })
  @IsDateString()
  dueAt!: string;
}

export class UpdateCareTaskDto {
  @ApiPropertyOptional({ example: 'user-cuid', description: 'Reassign to a different clinician' })
  @IsOptional()
  @IsString()
  assigneeId?: string;

  @ApiPropertyOptional({ example: '2026-12-15T12:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  dueAt?: string;

  @ApiPropertyOptional({ example: 'GCS 14, pupils equal and reactive' })
  @IsOptional()
  @IsString()
  description?: string;
}

export class CompleteCareTaskDto {
  @ApiProperty({ example: 'GCS 14, pupils equal and reactive. No focal neurology.' })
  @IsString()
  @IsNotEmpty()
  outcome!: string;

  @ApiPropertyOptional({ example: '2026-12-15T10:05:00.000Z', description: 'Defaults to now if omitted' })
  @IsOptional()
  @IsDateString()
  completedAt?: string;
}

export class DeferCareTaskDto {
  @ApiProperty({ example: 'Patient taken to CT — will assess on return to ward' })
  @IsString()
  @IsNotEmpty()
  deferralReason!: string;

  @ApiPropertyOptional({ example: '2026-12-15T14:00:00.000Z', description: 'New due time (defaults to now + 2 hours)' })
  @IsOptional()
  @IsDateString()
  newDueAt?: string;
}

export class FlagForReviewDto {
  @ApiProperty({ example: 'Task record missing from system — ward staff confirm it was done verbally' })
  @IsString()
  @IsNotEmpty()
  flagNote!: string;
}

export class ListTasksQueryDto {
  @ApiPropertyOptional({ enum: TASK_STATUSES, description: 'Filter by status' })
  @IsOptional()
  @IsIn(TASK_STATUSES)
  status?: TaskStatus;
}
