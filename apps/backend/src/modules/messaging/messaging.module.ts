import { Global, Module } from '@nestjs/common';
import { AuditModule } from '../../audit/audit.module';
import { MessagingService } from './messaging.service';

@Global()
@Module({
  imports: [AuditModule],
  providers: [MessagingService],
  exports: [MessagingService],
})
export class MessagingModule {}
