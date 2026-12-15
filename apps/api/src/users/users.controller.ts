import { Body, Controller, Delete, Get, NotFoundException, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { IsEmail, IsEnum, IsOptional, IsString, MinLength } from 'class-validator';
import { Roles } from '../common/auth.decorators';
import { RolesGuard } from '../common/roles.guard';
import { Role } from '@ecp/shared-types';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcryptjs';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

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

class RegisterFcmTokenDto {
  @IsString()
  @MinLength(10)
  fcmToken!: string;
}

@Controller('users')
@ApiTags('Users')
@ApiBearerAuth()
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

  @Get('call-handlers')
  @Roles(Role.CLINICAL_SUPERVISOR, Role.SYSTEM_ADMIN)
  @ApiOperation({ summary: 'List active call handlers available for case reassignment' })
  listCallHandlers() {
    return this.prisma.user.findMany({
      where: { role: Role.CALL_HANDLER, active: true },
      select: { id: true, fullName: true },
      orderBy: { fullName: 'asc' },
    });
  }

  @Get(':id')
  async getUser(@Param('id') id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        active: true,
        hospitalId: true,
        ambulanceId: true,
        createdAt: true,
      },
    });
    if (!user) {
      throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'User not found' });
    }
    return user;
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

  @Patch(':id')
  @Roles(Role.SYSTEM_ADMIN)
  async update(@Param('id') id: string, @Body() dto: Partial<CreateUserDto>) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'User not found' });
    }
    const { password, ...rest } = dto;
    const updateData: any = { ...rest };
    if (password) {
      updateData.passwordHash = await bcrypt.hash(password, 10);
    }
    return this.prisma.user.update({
      where: { id },
      data: updateData,
      select: { id: true, email: true, fullName: true, role: true, active: true },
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

  // Push Notification Endpoints for Mobile App
  @Post('me/fcm-token')
  async registerFcmToken(@Req() req: any, @Body() dto: RegisterFcmTokenDto) {
    const userId = req.user.id;
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        fcmToken: dto.fcmToken,
        fcmTokenUpdatedAt: new Date(),
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        fcmTokenUpdatedAt: true,
      },
    });
    return {
      message: 'FCM token registered successfully',
      user: updated,
    };
  }

  @Delete('me/fcm-token')
  async removeFcmToken(@Req() req: any) {
    const userId = req.user.id;
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        fcmToken: null,
        fcmTokenUpdatedAt: null,
      },
    });
    return {
      message: 'FCM token removed successfully',
    };
  }

  @Get('me/fcm-token')
  async getFcmTokenStatus(@Req() req: any) {
    const userId = req.user.id;
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fcmTokenUpdatedAt: true,
      },
    });
    return {
      hasToken: !!user?.fcmTokenUpdatedAt,
      lastUpdated: user?.fcmTokenUpdatedAt,
    };
  }
}
