import { Module } from '@nestjs/common';
import { MessagingModule } from '../messaging/messaging.module';
import { InventoryModule } from '../inventory/inventory.module';
import { NotificationsModule } from '../../notifications/notifications.module';
import { OrdersModule } from '../orders/orders.module';
import { PublicKioskController } from './public-kiosk.controller';
import { PublicKioskService } from './public-kiosk.service';
import { PublicMenuController } from './public-menu.controller';
import { PublicMenuService } from './public-menu.service';

@Module({
  imports: [OrdersModule, NotificationsModule, InventoryModule, MessagingModule],
  controllers: [PublicMenuController, PublicKioskController],
  providers: [PublicMenuService, PublicKioskService],
  exports: [PublicKioskService, PublicMenuService],
})
export class PublicModule {}
