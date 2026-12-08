import { Module } from '@nestjs/common';
import { EscalationService } from './escalation.service';
import { NotificationsProcessor } from './notifications.processor';
@Module({ providers: [EscalationService, NotificationsProcessor], exports: [EscalationService] })
export class NotificationsModule {}
