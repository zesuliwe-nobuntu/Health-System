import {
  Body,
  Controller,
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
import { CareTasksService } from './care-tasks.service';
import {
  CompleteCareTaskDto,
  CreateCareTaskDto,
  DeferCareTaskDto,
  FlagForReviewDto,
  ListTasksQueryDto,
  TASK_STATUSES,
  UpdateCareTaskDto,
} from './dto/care-task.dto';

@ApiTags('Care Tasks')
@ApiBearerAuth()
@Controller('care-tasks')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class CareTasksController {
  constructor(private readonly service: CareTasksService) {}

  @Post()
  @Roles(Role.CLINICIAN, Role.DUTY_COORDINATOR, Role.WARD_MANAGER)
  @ApiOperation({ summary: 'Create a care task (Clinician / Coordinator / Ward Manager)' })
  create(@Body() dto: CreateCareTaskDto, @Req() req: any) {
    return this.service.createTask(dto, req.user);
  }

  // Specific routes MUST come before the generic /:id route to avoid shadowing
  @Get('ward/:wardId')
  @Roles(Role.CLINICIAN, Role.DUTY_COORDINATOR, Role.WARD_MANAGER, Role.HOSPITAL_RECEPTION)
  @ApiOperation({ summary: 'List care tasks for a ward, optionally filtered by status' })
  @ApiQuery({ name: 'status', required: false, enum: TASK_STATUSES })
  listForWard(@Param('wardId') wardId: string, @Query() query: ListTasksQueryDto) {
    return this.service.listTasksForWard(wardId, query.status);
  }

  @Get('case/:caseId')
  @Roles(Role.CLINICIAN, Role.DUTY_COORDINATOR, Role.WARD_MANAGER, Role.HOSPITAL_RECEPTION)
  @ApiOperation({ summary: 'List care tasks linked to an emergency case' })
  listForCase(@Param('caseId') caseId: string) {
    return this.service.listTasksForCase(caseId);
  }

  @Get(':id')
  @Roles(Role.CLINICIAN, Role.DUTY_COORDINATOR, Role.WARD_MANAGER, Role.HOSPITAL_RECEPTION)
  @ApiOperation({ summary: 'Get a care task by ID' })
  getOne(@Param('id') id: string) {
    return this.service.getTask(id);
  }

  @Patch(':id')
  @Roles(Role.CLINICIAN, Role.DUTY_COORDINATOR, Role.WARD_MANAGER)
  @ApiOperation({ summary: 'Update a care task description, assignee or due time' })
  update(@Param('id') id: string, @Body() dto: UpdateCareTaskDto, @Req() req: any) {
    return this.service.updateTask(id, dto, req.user);
  }

  @Patch(':id/complete')
  @Roles(Role.CLINICIAN, Role.DUTY_COORDINATOR)
  @ApiOperation({ summary: 'Mark a care task as completed with an outcome record' })
  complete(@Param('id') id: string, @Body() dto: CompleteCareTaskDto, @Req() req: any) {
    return this.service.completeTask(id, dto, req.user);
  }

  @Patch(':id/defer')
  @Roles(Role.CLINICIAN, Role.DUTY_COORDINATOR)
  @ApiOperation({ summary: 'Defer a care task — requires a reason; each deferral is audited' })
  defer(@Param('id') id: string, @Body() dto: DeferCareTaskDto, @Req() req: any) {
    return this.service.deferTask(id, dto, req.user);
  }

  @Patch(':id/flag')
  @Roles(Role.CLINICIAN, Role.DUTY_COORDINATOR, Role.WARD_MANAGER)
  @ApiOperation({ summary: 'Flag a care task for review — missing records are flagged, not treated as proof of no care' })
  flag(@Param('id') id: string, @Body() dto: FlagForReviewDto, @Req() req: any) {
    return this.service.flagForReview(id, dto, req.user);
  }
}
