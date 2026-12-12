import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MinLength } from 'class-validator';
import { Role } from '@ecp/shared-types';
import { AuditService } from './audit.service';
import { Roles } from '../common/auth.decorators';
import { RolesGuard } from '../common/roles.guard';

class ReviewDto {
  @IsIn(['APPROVED', 'FLAGGED'])
  decision!: 'APPROVED' | 'FLAGGED';

  @IsOptional()
  @IsString()
  @MinLength(3)
  note?: string;
}

@ApiTags('audit')
@ApiBearerAuth()
@Controller('audit')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get('break-glass')
  @Roles(Role.SYSTEM_ADMIN, Role.CLINICAL_SUPERVISOR)
  list(@Query('status') status?: string) {
    return this.audit.listBreakGlass(status);
  }

  @Post('break-glass/:id/review')
  @Roles(Role.SYSTEM_ADMIN, Role.CLINICAL_SUPERVISOR)
  review(@Param('id') id: string, @Body() dto: ReviewDto, @Req() req: any) {
    return this.audit.reviewBreakGlass(id, dto.decision, dto.note, req.user.id);
  }
}