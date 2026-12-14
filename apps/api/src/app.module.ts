<<<<<<< HEAD
﻿import { Module, MiddlewareConsumer } from '@nestjs/common';
=======
import { BedModule } from './bed/bed.module';
import { Module, MiddlewareConsumer } from '@nestjs/common';
>>>>>>> origin/main
import { PrismaModule } from './prisma/prisma.module';
import { RedisModule } from './redis/redis.module';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { EmergencyModule } from './emergency/emergency.module';
import { DispatchModule } from './dispatch/dispatch.module';
import { LocationModule } from './location/location.module';
import { NotificationsModule } from './notifications/notifications.module';
import { RealtimeModule } from './realtime/realtime.module';
import { HospitalModule } from './hospital/hospital.module';
import { CommonModule } from './common/common.module';
import { IdempotencyMiddleware } from './common/idempotency.middleware';
import { HealthController } from './health.controller';

@Module({
  imports: [
<<<<<<< HEAD
    PrismaModule, RedisModule, RealtimeModule, AuditModule, NotificationsModule,
    AuthModule, UsersModule, EmergencyModule, DispatchModule, LocationModule,
    HospitalModule, CommonModule,
=======
    CommonModule,
    PrismaModule,
    RedisModule,
    RealtimeModule,
    AuditModule,
    NotificationsModule,
    AuthModule,
    UsersModule,
    EmergencyModule,
    DispatchModule,
    LocationModule,
    HospitalModule,
    BedModule,
>>>>>>> origin/main
  ],
  controllers: [HealthController],
})
export class AppModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(IdempotencyMiddleware).forRoutes('*');
  }
}
