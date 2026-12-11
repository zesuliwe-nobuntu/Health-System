import { Module } from '@nestjs/common';
import { EmergencyController } from './emergency.controller';
import { EmergencyService } from './emergency.service';
import { EncryptionModule } from '../common/encryption.module';

@Module({
  imports: [EncryptionModule],
  controllers: [EmergencyController],
  providers: [EmergencyService],
})
export class EmergencyModule {}