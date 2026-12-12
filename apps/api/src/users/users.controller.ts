import { Body, Controller, Get, NotFoundException, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { IsEmail, IsEnum, IsOptional, IsString, MinLength } from 'class-validator';
import { Roles } from '../common/auth.decorators';
import { RolesGuard } from '../common/roles.guard';
import { Role } from '@ecp/shared-types';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcryptjs';

class CreateUserDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsString()
  fullName!: string;

  @IsEnum(Role)
  role!: Role;

  @IsOptional()
  @IsString()
  hospitalId?: string;

  @IsOptional()
  @IsString()
  ambulanceId?: string;
}

@Controller('users')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class UsersController {
  constructor(private prisma: PrismaService) {}

  @Get()
  @Roles(Role.SYSTEM_ADMIN)
  list() {
    return this.prisma.user.findMany({
      select: { id: true, email: true, fullName: true, role: true, active: true, hospitalId: true, ambulanceId: true },
    });
  }

  @Post()
  @Roles(Role.SYSTEM_ADMIN)
  async create(@Body() dto: CreateUserDto) {
    const { password, ...rest } = dto;
    const passwordHash = await bcrypt.hash(password, 10);
    return this.prisma.user.create({
      data: { ...rest, passwordHash },
      select: { id: true, email: true, role: true, active: true },
    });
  }

  @Patch(':id/deactivate')
  @Roles(Role.SYSTEM_ADMIN)
  async deactivate(@Param('id') id: string) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'User not found' });
    }
    return this.prisma.user.update({ where: { id }, data: { active: false }, select: { id: true, active: true } });
  }
}
