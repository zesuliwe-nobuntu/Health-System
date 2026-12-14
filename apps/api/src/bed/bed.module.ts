import { Module } from '@nestjs/common';
import { BedController } from './bed.controller';
import { BedService } from './bed.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  // Keep the database dependency explicit for this feature module.
  imports: [PrismaModule],
  controllers: [BedController],
  providers: [BedService],
})
export class BedModule {}
