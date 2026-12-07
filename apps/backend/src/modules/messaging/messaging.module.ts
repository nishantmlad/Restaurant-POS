import { Global, Module } from '@nestjs/common';
import { AuditModule } from '../../audit/audit.module';
import { EmailModule } from '../email/email.module';
import { MessagingService } from './messaging.service';

@Global()
@Module({
  imports: [AuditModule, EmailModule],
  providers: [MessagingService],
  exports: [MessagingService],
})
export class MessagingModule {}
