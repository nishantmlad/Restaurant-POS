import { Module } from '@nestjs/common';
import { AuditModule } from '../../audit/audit.module';
import { InventoryModule } from '../inventory/inventory.module';
import { BranchAccessService } from '../../common/services/branch-access.service';
import { MenuController } from './menu.controller';
import { MenuService } from './menu.service';

@Module({
  imports: [AuditModule, InventoryModule],
  controllers: [MenuController],
  providers: [MenuService, BranchAccessService],
  exports: [MenuService],
})
export class MenuModule {}
