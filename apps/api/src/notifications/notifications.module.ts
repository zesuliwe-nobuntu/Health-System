import { Global, Module } from '@nestjs/common';
import { EscalationService } from './escalation.service';
import { NotificationsProcessor } from './notifications.processor';

@Global()
@Module({
  providers: [EscalationService, NotificationsProcessor],
  exports: [EscalationService],
})
export class NotificationsModule {}