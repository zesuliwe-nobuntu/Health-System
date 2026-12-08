import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Roles } from '../common/auth.decorators';
import { RolesGuard } from '../common/roles.guard';
import { Role } from '@ecp/shared-types';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcryptjs';
@Controller('users')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class UsersController {
  constructor(private prisma: PrismaService) {}
  @Get() @Roles(Role.SYSTEM_ADMIN)
  list() { return this.prisma.user.findMany({ select: { id: true, email: true, fullName: true, role: true, active: true, hospitalId: true, ambulanceId: true } }); }
  @Post() @Roles(Role.SYSTEM_ADMIN)
  async create(@Body() body: any) {
    const passwordHash = await bcrypt.hash(body.password, 10);
    return this.prisma.user.create({ data: { ...body, passwordHash }, select: { id: true, email: true, role: true, active: true } });
  }
  @Patch(':id/deactivate') @Roles(Role.SYSTEM_ADMIN)
  deactivate(@Param('id') id: string) { return this.prisma.user.update({ where: { id }, data: { active: false }, select: { id: true, active: true } }); }
}
