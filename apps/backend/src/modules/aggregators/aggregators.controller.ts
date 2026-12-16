import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { SessionUser } from '@nodedr-restaurant/types';
import { Auth } from '../../common/decorators/auth.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AggregatorsService, type SaveConnectionDto } from './aggregators.service';

@ApiTags('aggregators')
@Controller('v1/aggregators')
export class AggregatorsController {
  constructor(private readonly aggregators: AggregatorsService) {}

  @Auth('settings.manage')
  @Get()
  getOverview(@CurrentUser() user: SessionUser) {
    return this.aggregators.getOverview(user.restaurantId);
  }

  @Auth('settings.manage')
  @Get('connections')
  listConnections(@CurrentUser() user: SessionUser) {
    return this.aggregators.listConnections(user.restaurantId);
  }

  @Auth('settings.manage')
  @Post('connections')
  upsertConnection(@CurrentUser() user: SessionUser, @Body() body: SaveConnectionDto) {
    return this.aggregators.upsertConnection(user.restaurantId, user.id, body);
  }

  @Auth('settings.manage')
  @Patch('connections/:id')
  updateConnection(
    @CurrentUser() user: SessionUser,
    @Param('id') _id: string,
    @Body() body: SaveConnectionDto,
  ) {
    return this.aggregators.upsertConnection(user.restaurantId, user.id, body);
  }

  @Auth('settings.manage')
  @Post('connections/:id/test')
  testConnection(@CurrentUser() user: SessionUser, @Param('id') id: string) {
    return this.aggregators.testConnection(user.restaurantId, user.id, id);
  }

  @Auth('settings.manage')
  @Post('connections/:id/enable')
  enable(@CurrentUser() user: SessionUser, @Param('id') id: string) {
    return this.aggregators.setEnabled(user.restaurantId, user.id, id, true);
  }

  @Auth('settings.manage')
  @Post('connections/:id/disable')
  disable(@CurrentUser() user: SessionUser, @Param('id') id: string) {
    return this.aggregators.setEnabled(user.restaurantId, user.id, id, false);
  }

  @Auth('settings.manage')
  @Post('connections/:id/disconnect')
  disconnect(@CurrentUser() user: SessionUser, @Param('id') id: string) {
    return this.aggregators.disconnect(user.restaurantId, user.id, id);
  }

  @Auth('settings.manage')
  @Post('menu/sync')
  syncMenu(@CurrentUser() user: SessionUser, @Body() body: { connectionId: string }) {
    return this.aggregators.syncMenu(user.restaurantId, user.id, body.connectionId);
  }

  @Auth('settings.manage')
  @Get('menu/sync-logs')
  listSyncLogs(@CurrentUser() user: SessionUser) {
    return this.aggregators.listSyncLogs(user.restaurantId);
  }

  @Auth('settings.manage')
  @Get('menu-pricing')
  getMenuPricing(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
  ) {
    return this.aggregators.getMenuPricing(user.restaurantId, branchId);
  }

  @Auth('settings.manage')
  @Post('menu-pricing')
  saveMenuPricing(
    @CurrentUser() user: SessionUser,
    @Body()
    body: {
      branchId: string;
      platformCode: 'SWIGGY' | 'ZOMATO';
      items: Array<{
        menuItemId: string;
        price: number;
        halfPrice?: number | null;
        isAvailable: boolean;
      }>;
    },
  ) {
    return this.aggregators.saveMenuPricing(user.restaurantId, user.id, body);
  }

  @Auth('settings.manage')
  @Get('orders')
  listOrders(@CurrentUser() user: SessionUser) {
    return this.aggregators.listOrders(user.restaurantId);
  }

  @Auth('settings.manage')
  @Get('orders/:id')
  getOrder(@CurrentUser() user: SessionUser, @Param('id') id: string) {
    return this.aggregators.getOrder(user.restaurantId, id);
  }

  @Auth('settings.manage')
  @Post('orders/:id/accept')
  acceptOrder(@CurrentUser() user: SessionUser, @Param('id') id: string) {
    return this.aggregators.acceptOrder(user.restaurantId, user.id, id);
  }

  @Auth('settings.manage')
  @Post('orders/:id/reject')
  rejectOrder(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() body: { reason?: string },
  ) {
    return this.aggregators.rejectOrder(user.restaurantId, user.id, id, body?.reason);
  }

  @Auth('settings.manage')
  @Get('reconciliation')
  getReconciliation(@CurrentUser() user: SessionUser) {
    return this.aggregators.getReconciliation(user.restaurantId);
  }

  @Auth('settings.manage')
  @Get('logs')
  getLogs(@CurrentUser() user: SessionUser) {
    return this.aggregators.getLogs(user.restaurantId);
  }

  @Post('webhooks/:provider/:webhookToken')
  handleWebhook(
    @Param('provider') provider: string,
    @Param('webhookToken') webhookToken: string,
    @Body() payload: Record<string, unknown>,
    @Headers('x-aggregator-signature') aggSig?: string,
    @Headers('x-razorpay-signature') rzpSig?: string,
    @Headers('x-urbanpiper-signature') upSig?: string,
  ) {
    return this.aggregators.handleWebhook(
      provider,
      webhookToken,
      payload,
      aggSig ?? upSig ?? rzpSig,
    );
  }
}
