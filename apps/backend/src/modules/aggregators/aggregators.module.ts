import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { RealtimeModule } from '../../realtime/realtime.module';
import { AggregatorsController } from './aggregators.controller';
import { AggregatorsService } from './aggregators.service';

@Module({
  imports: [PrismaModule, RealtimeModule],
  controllers: [AggregatorsController],
  providers: [AggregatorsService],
  exports: [AggregatorsService],
})
export class AggregatorsModule {}
