import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
  UsePipes,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags } from '@nestjs/swagger';
import {
  branchSettingsSchema,
  messagingSettingsSchema,
  restaurantSettingsSchema,
  testMessagingSchema,
  type MessagingSettingsDto,
  type SessionUser,
  type TestMessagingDto,
} from '@nodedr-restaurant/types';
import { Auth } from '../../common/decorators/auth.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { BranchAccessService } from '../../common/services/branch-access.service';
import {
  assertValidImageSignature,
  imageUploadOptions,
} from '../../common/upload/image-upload.config';
import { MessagingService } from '../messaging/messaging.service';
import { SettingsService } from './settings.service';

@ApiTags('settings')
@Controller('v1/settings')
export class SettingsController {
  constructor(
    private readonly settingsService: SettingsService,
    private readonly messagingService: MessagingService,
    private readonly branchAccess: BranchAccessService,
  ) {}

  @Get('restaurant/branding')
  getPublicBranding() {
    return this.settingsService.getPublicBranding();
  }

  @Auth('settings.manage')
  @Get()
  async get(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    return this.settingsService.get(user.restaurantId, branchId);
  }

  @Auth('orders.create')
  @Get('pos-payment-info')
  async getPosPaymentInfo(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId?: string,
  ) {
    if (branchId) {
      await this.branchAccess.assertAccess(user.restaurantId, branchId);
    }
    return this.settingsService.getPosPaymentInfo(user.restaurantId, branchId);
  }

  @Auth('settings.manage')
  @Patch('restaurant')
  @UsePipes(new ZodValidationPipe(restaurantSettingsSchema))
  async updateRestaurant(
    @CurrentUser() user: SessionUser,
    @Body() body: unknown,
  ) {
    return this.settingsService.updateRestaurant(
      user.restaurantId,
      user.id,
      body as never,
    );
  }

  @Auth('settings.manage')
  @Post('restaurant/logo')
  @UseInterceptors(FileInterceptor('file', imageUploadOptions))
  uploadRestaurantLogo(@UploadedFile() file?: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }
    // See menu.controller.ts's uploadItemImage — same rationale for
    // checking the bytes on disk before this URL is saved and served back
    // publicly as the restaurant's branding.
    assertValidImageSignature(file.path);
    return { url: `/api/uploads/${file.filename}` };
  }

  @Auth('settings.manage')
  @Post('restaurant/favicon')
  @UseInterceptors(FileInterceptor('file', imageUploadOptions))
  uploadRestaurantFavicon(@UploadedFile() file?: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }
    assertValidImageSignature(file.path);
    return { url: `/api/uploads/${file.filename}` };
  }

  @Auth('settings.manage')
  @Patch('branch')
  @UsePipes(new ZodValidationPipe(branchSettingsSchema))
  async updateBranch(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Body() body: unknown,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    return this.settingsService.updateBranch(branchId, user.id, body as never);
  }

  @Auth('settings.manage')
  @Post('kiosk/:action')
  async setKiosk(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Param('action') action: string,
  ) {
    if (action !== 'enable' && action !== 'rotate' && action !== 'disable') {
      throw new BadRequestException('Unknown kiosk action');
    }
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    return this.settingsService.setKioskToken(branchId, user.id, action);
  }

  @Auth('settings.manage')
  @Get('messaging')
  async getMessaging(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    return this.messagingService.getMaskedConfig(branchId);
  }

  @Auth('orders.create')
  @Get('messaging/status')
  async getMessagingStatus(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    return this.messagingService.getStatus(branchId);
  }

  @Auth('settings.manage')
  @Patch('messaging')
  @UsePipes(new ZodValidationPipe(messagingSettingsSchema))
  async updateMessaging(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Body() body: MessagingSettingsDto,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    return this.messagingService.updateConfig(branchId, user.id, body);
  }

  @Auth('settings.manage')
  @Get('messaging/dev-logs')
  async getMessagingDevLogs(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    return this.messagingService.getDevLogs(branchId);
  }

  @Auth('settings.manage')
  @Post('messaging/test')
  @UsePipes(new ZodValidationPipe(testMessagingSchema))
  async testMessaging(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Body() body: TestMessagingDto,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    return this.messagingService.testChannel(branchId, body.channel, body.to);
  }
}
