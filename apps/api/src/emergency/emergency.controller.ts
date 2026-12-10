import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { IsIn } from 'class-validator';
import { CreateEmergencyRequestDto } from '@ecp/shared-types';
import { EmergencyService } from './emergency.service';
import { AuditService } from '../audit/audit.service';
import { Roles } from '../common/auth.decorators';
import { RolesGuard } from '../common/roles.guard';

class PriorityDto {
  @IsIn(['P1', 'P2', 'P3'])
  priority!: 'P1' | 'P2' | 'P3';
}

@Controller('emergency')
export class EmergencyController {
  constructor(
    private readonly service: EmergencyService,
    private readonly audit: AuditService,
  ) {}

  // Public: requesting help is never blocked by registration
  @Post('requests')
  create(@Body() dto: CreateEmergencyRequestDto) {
    return this.service.createRequest(dto);
  }

  @Post('cases/:id/callback')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('CALL_HANDLER' as any, 'CLINICAL_SUPERVISOR' as any)
  callback(@Param('id') id: string, @Req() req: any) {
    return this.service.confirmCallback(id, req.user);
  }

  @Post('cases/:id/triage')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('CALL_HANDLER' as any, 'CLINICAL_SUPERVISOR' as any)
  triage(@Param('id') id: string, @Body() dto: PriorityDto, @Req() req: any) {
    return this.service.setPriority(id, dto.priority, req.user);
  }

  @Get('queue')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('CALL_HANDLER' as any, 'CLINICAL_SUPERVISOR' as any, 'DUTY_COORDINATOR' as any)
  queue() {
    return this.service.listQueue();
  }

  @Get('cases/:id')
  @UseGuards(AuthGuard('jwt'))
  async one(@Param('id') id: string, @Req() req: any) {
    const reason = req.headers['x-break-glass-reason'] as string | undefined;
    if (reason && reason.length >= 5) {
      await this.audit.recordBreakGlass({
        actorId: req.user.id,
        entity: 'EmergencyCase',
        entityId: id,
        reason,
        requestId: req.headers['x-request-id'] as string | undefined,
      });
    }
    return this.service.getOne(id);
  }

  @Get('cases/:id/timeline')
  @UseGuards(AuthGuard('jwt'))
  timeline(@Param('id') id: string) {
    return this.service.timeline(id);
  }
}