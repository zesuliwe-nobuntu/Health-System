import { Controller, Get, Inject } from '@nestjs/common';
import { PrismaService } from './prisma/prisma.service';
@Controller('health')
export class HealthController {
  constructor(private prisma: PrismaService, @Inject('REDIS') private redis: any) {}
  @Get()
  async health() {
    const [db, redis] = await Promise.all([
      this.prisma.$queryRaw`SELECT 1`.then(() => 'up').catch(() => 'down'),
      this.redis.ping().then(() => 'up').catch(() => 'down'),
    ]);
    return { api: 'up', database: db, redis, time: new Date().toISOString() };
  }
}
