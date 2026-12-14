import { Module } from '@nestjs/common';
import { BedController } from './bed.controller';
import { BedService } from './bed.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  // Keep Prisma available for BedService database access.
  imports: [PrismaModule],
  controllers: [BedController],
  providers: [BedService],
})
export class BedModule {}