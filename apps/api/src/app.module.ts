import { Module, MiddlewareConsumer } from '@nestjs/common';
import { BedModule } from './bed/bed.module';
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
import { StaffingModule } from './staffing/staffing.module';
import { CareTasksModule } from './care-tasks/care-tasks.module';
import { CommonModule } from './common/common.module';
import { IdempotencyMiddleware } from './common/idempotency.middleware';
import { HealthController } from './health.controller';

@Module({
  imports: [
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
    StaffingModule,
    CareTasksModule,
    CommonModule,
    BedModule,
  ],
  controllers: [HealthController],
})
export class AppModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(IdempotencyMiddleware).forRoutes('*');
  }
}
