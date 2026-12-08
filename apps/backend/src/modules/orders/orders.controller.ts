import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  ServiceUnavailableException,
  UsePipes,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import {
  addOrderItemsSchema,
  billPreviewSchema,
  checkoutSchema,
  createOrderSchema,
  cancelOrderSchema,
  deleteOrdersSchema,
  mergeOrdersSchema,
  refundSchema,
  rejectOrderSchema,
  removeOrderItemSchema,
  sendOrderNotificationSchema,
  updateOrderItemSchema,
  updateOrderSchema,
  type BillPreviewDto,
  type CheckoutDto,
  type RemoveOrderItemDto,
  type SendOrderNotificationDto,
  type UpdateOrderDto,
  type UpdateOrderItemDto,
  type SessionUser,
} from '@nodedr-restaurant/types';
import { Auth } from '../../common/decorators/auth.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { BranchAccessService } from '../../common/services/branch-access.service';
import {
  buildDeliveryTrackingUrl,
  buildKotTestSlip,
  buildOpenDrawer,
  buildReceiptEscPosJob,
  buildTestSlip,
  resolveProfile,
  type EscposKotOrder,
  type EscposReceiptOrder,
  type PrintResult,
} from './escpos-receipt';
import { probeNetworkPrinter } from './escpos-network';
import {
  PrinterNotFoundError,
  findPrinterDescriptor,
  probeCharDevices,
} from './escpos-usb';
import {
  isPrinterHealthy,
  listWindowsPrinters,
} from './escpos-winspool';
import { KotPrintService } from './kot-print.service';
import {
  sendToBranchPrinter,
  type BranchPrinterTarget,
} from './printer-transport';
import { OrdersService } from './orders.service';
import { buildKotHtml } from './kot.html';
import { buildInvoicePdf } from './invoice.pdf';
import { buildReceiptHtml } from './receipt.html';
import { VerifactuService } from '../verifactu/verifactu.service';
import { MessagingService } from '../messaging/messaging.service';

type ReceiptData = Awaited<ReturnType<OrdersService['getReceiptData']>>;

function branchPrinterProfile(branch: {
  printerPaperWidthMm: number;
  printerCodepage: string;
  printerColumns: number | null;
}) {
  return resolveProfile({
    paperWidthMm: branch.printerPaperWidthMm,
    codepage: branch.printerCodepage,
    columns: branch.printerColumns,
  });
}

function toKotOrder(order: ReceiptData): EscposKotOrder {
  const customerName = order.customer?.name || order.guestName || null;
  return {
    orderNumber: order.orderNumber,
    dailyToken: (order as any).dailyToken ?? null,
    type: order.type,
    createdAt: order.createdAt,
    table: order.table
      ? { label: order.table.name ?? `#${order.table.number}` }
      : null,
    customer: customerName ? { name: customerName } : null,
    notes: order.notes,
    items: order.items.map((item) => ({
      nameSnapshot: item.nameSnapshot,
      quantity: item.quantity,
      kitchenNote: item.kitchenNote,
      modifiers: item.modifiers.map((m) => ({ nameSnapshot: m.nameSnapshot })),
    })),
  };
}

// Figures that replace the stored ones on a printed bill (an open order's
// bill is priced from what the cashier entered, not from what is saved yet).
type BillOverrides = {
  subtotal: number;
  discountAmount: number;
  discountPercent: number;
  taxAmount: number;
  tipAmount: number;
  loyaltyPointsRedeemed: number;
  loyaltyDiscountAmount: number;
  totalAmount: number;
  amountPaid: number;
  balanceDue: number;
  isProvisional: boolean;
};

function toEscposOrder(
  order: ReceiptData,
  overrides?: BillOverrides,
  headers?: Request['headers'],
): EscposReceiptOrder {
  const customerName = order.customer?.name || order.guestName || null;
  const customerPhone = order.deliveryPhone || order.customer?.phone || null;
  return {
    trackingUrl: buildDeliveryTrackingUrl(order.id, order.type, headers),
    orderNumber: order.orderNumber,
    dailyToken: (order as any).dailyToken ?? null,
    type: order.type,
    createdAt: order.createdAt,
    table: order.table
      ? { label: order.table.name ?? `#${order.table.number}` }
      : null,
    customer:
      customerName || customerPhone
        ? { name: customerName ?? 'Guest', phone: customerPhone }
        : null,
    deliveryAddress: order.deliveryAddress ?? null,
    deliveryPincode: order.deliveryPincode ?? null,
    deliveryPhone: order.deliveryPhone ?? null,
    subtotal: Number(order.subtotal),
    discountAmount: Number(order.discountAmount),
    taxAmount: Number(order.taxAmount),
    tipAmount: Number(order.tipAmount),
    loyaltyPointsRedeemed: order.loyaltyPointsRedeemed,
    loyaltyDiscountAmount: Number(order.loyaltyDiscountAmount),
    totalAmount: Number(order.totalAmount),
    ...overrides,
    items: order.items.map((item) => ({
      nameSnapshot: item.nameSnapshot,
      quantity: item.quantity,
      unitPriceSnapshot: Number(item.unitPriceSnapshot),
      lineTotal: Number(item.lineTotal),
      taxRateSnapshot: Number(item.taxRateSnapshot),
      modifiers: item.modifiers.map((m) => ({
        nameSnapshot: m.nameSnapshot,
        priceAdjSnapshot: Number(m.priceAdjSnapshot),
      })),
    })),
    payments: order.payments.map((p) => ({
      method: p.method,
      amount: Number(p.amount),
      tendered: p.tendered ? Number(p.tendered) : null,
      changeGiven: p.changeGiven ? Number(p.changeGiven) : null,
    })),
  };
}

// Typing a discount or coupon onto a bill needs discounts.apply, whether it is
// being previewed, printed or charged.
function assertMayAdjust(user: SessionUser, adj: BillPreviewDto) {
  if (
    ((adj.discountPercent ?? 0) > 0 ||
      (adj.discountFlat ?? 0) > 0 ||
      !!adj.couponCode) &&
    !user.permissions.includes('discounts.apply')
  ) {
    throw new ForbiddenException(
      'Missing permission to apply a discount at checkout',
    );
  }
}

@ApiTags('orders')
@Controller('v1/orders')
export class OrdersController {
  constructor(
    private readonly ordersService: OrdersService,
    private readonly branchAccess: BranchAccessService,
    private readonly kotPrint: KotPrintService,
    private readonly verifactu: VerifactuService,
    private readonly messaging: MessagingService,
  ) {}

  @Auth('orders.create')
  @Get()
  async listOpen(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Query('tableId') tableId?: string,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    return this.ordersService.listOpen(branchId, tableId);
  }

  @Auth('orders.create')
  @Get('manage')
  async listForManagement(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Query('tab') tab?: 'pending' | 'active' | 'history' | 'all',
    @Query('channel') channel?: 'STAFF' | 'ONLINE',
    @Query('type') type?: string,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    return this.ordersService.listForManagement(branchId, {
      tab,
      channel,
      type,
    });
  }

  @Auth('orders.create')
  @Get(':id')
  async getOrder(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Param('id') id: string,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    return this.ordersService.getOrder(branchId, id);
  }

  @Auth('orders.create')
  @Post()
  @UsePipes(new ZodValidationPipe(createOrderSchema))
  async createOrder(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Body() body: unknown,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    return this.ordersService.createOrder(branchId, user.id, body as never);
  }

  @Auth('orders.edit')
  @Post(':id/items')
  @UsePipes(new ZodValidationPipe(addOrderItemsSchema))
  async addItems(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    const { items } = body as { items: never };
    return this.ordersService.addItems(branchId, id, items);
  }

  @Auth('orders.accept')
  @Post(':id/accept')
  async accept(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Param('id') id: string,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    return this.ordersService.acceptOrder(branchId, id, user.id);
  }

  @Auth('orders.accept')
  @Post(':id/reject')
  @UsePipes(new ZodValidationPipe(rejectOrderSchema))
  async reject(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    const { reason } = body as { reason: string };
    return this.ordersService.rejectOrder(branchId, id, user.id, reason);
  }

  @Auth('orders.cancel')
  @Post(':id/cancel')
  async cancel(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Param('id') id: string,
    @Body() body?: unknown,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    const { reason, confirmStarted, source } = cancelOrderSchema
      .partial()
      .parse(body ?? {});
    return this.ordersService.cancelOrder(branchId, id, user.id, reason, {
      confirmStarted,
      source,
    });
  }

  // --- Bill corrections (open bills only) -----------------------------------
  // Paid bills are never edited in place: they go through refund (money and,
  // where chosen, stock), which keeps the ledger and audit trail intact.

  @Auth('orders.edit')
  @Patch(':id')
  @UsePipes(new ZodValidationPipe(updateOrderSchema))
  async update(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    return this.ordersService.updateOrder(
      branchId,
      id,
      user.id,
      body as UpdateOrderDto,
    );
  }

  @Auth('orders.edit')
  @Patch(':id/items/:itemId')
  @UsePipes(new ZodValidationPipe(updateOrderItemSchema))
  async updateItem(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body() body: unknown,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    return this.ordersService.updateOrderItem(
      branchId,
      id,
      itemId,
      user.id,
      body as UpdateOrderItemDto,
    );
  }

  @Auth('orders.edit')
  @Post(':id/items/:itemId/remove')
  @UsePipes(new ZodValidationPipe(removeOrderItemSchema))
  async removeItem(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body() body: unknown,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    return this.ordersService.removeOrderItem(
      branchId,
      id,
      itemId,
      user.id,
      (body as RemoveOrderItemDto).reason,
    );
  }

  // What discount checkout would apply right now (happy hour and/or a
  // coupon), so the bill screen shows the real amount due before paying.
  @Auth('bills.print')
  @Post(':id/discount-preview')
  async discountPreview(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Param('id') id: string,
    @Body() body: { couponCode?: string },
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    if (body?.couponCode && !user.permissions.includes('discounts.apply')) {
      throw new ForbiddenException('Missing permission to apply a coupon');
    }
    return this.ordersService.previewDiscount(branchId, id, body?.couponCode);
  }

  // The bill as it would settle right now, priced by the server. Read-only.
  @Auth('bills.print')
  @Post(':id/bill-preview')
  @UsePipes(new ZodValidationPipe(billPreviewSchema))
  async billPreview(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    const adj = body as BillPreviewDto;
    assertMayAdjust(user, adj);
    return this.ordersService.previewBill(branchId, id, adj);
  }

  @Auth('bills.print')
  @Post(':id/checkout')
  @UsePipes(new ZodValidationPipe(checkoutSchema))
  async checkout(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    const dto = body as CheckoutDto;
    assertMayAdjust(user, dto);
    // `bills.print` (required above) only covers settling a bill at its
    // already-priced total — discounting it further is a distinct,
    // separately-grantable permission (see packages/types/src/permissions.ts;
    // WAITER holds bills.print but not discounts.apply by default). Without
    // this check, any role that can checkout could zero out a bill via
    // discountPercent=100, bypassing the manager/cashier-only control.
    // A coupon code is a discount too, so it needs the same permission
    // (the automatic happy-hour discount does not — no one chooses it).
    if (
      ((dto.discountPercent ?? 0) > 0 ||
        (dto.discountFlat ?? 0) > 0 ||
        !!dto.couponCode) &&
      !user.permissions.includes('discounts.apply')
    ) {
      throw new ForbiddenException(
        'Missing permission to apply a discount at checkout',
      );
    }
    return this.ordersService.checkout(branchId, id, user.id, dto);
  }

  // The bill / receipt page. For an open order it is the BILL as priced from
  // the adjustments in the query (same fields as bill-preview) and says
  // "payment pending"; for a paid order it is the receipt. Either way it only
  // reads: printing it any number of times never charges or closes anything.
  @Auth('bills.print')
  @Get(':id/receipt')
  async receipt(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Param('id') id: string,
    @Query() query: Record<string, string>,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    const adj = billPreviewSchema.parse(query);
    assertMayAdjust(user, adj);
    const { order, overrides } = await this.ordersService.getBillForPrint(
      branchId,
      id,
      adj,
    );
    if (overrides.isProvisional) {
      await this.ordersService.recordBillPrinted(branchId, id, user.id);
    }
    const html = buildReceiptHtml({
      restaurantName: order.branch.restaurant.name,
      restaurantLogoUrl: order.branch.restaurant.logoUrl,
      currency: order.branch.restaurant.currency,
      template: (order.branch.printTemplate as any)?.bill,
      branch: {
        name: order.branch.name,
        address: order.branch.address,
        phone: order.branch.phone,
        gstNumber: order.branch.gstNumber,
        taxRegime: order.branch.taxRegime,
        taxMode: order.branch.taxMode,
        taxLabel: order.branch.taxLabel,
        taxId: order.branch.taxId,
      },
      order: {
        ...toEscposOrder(order, overrides, req.headers),
        verifactu: overrides.isProvisional
          ? null
          : await this.verifactu.qrForOrder(order.id),
      },
    });
    res.type('html').send(html);
  }

  @Auth('bills.print')
  @Get(':id/invoice.pdf')
  async invoicePdf(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Param('id') id: string,
    @Query() query: Record<string, string>,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    const adj = billPreviewSchema.parse(query);
    assertMayAdjust(user, adj);
    const { order, overrides } = await this.ordersService.getBillForPrint(
      branchId,
      id,
      adj,
    );
    const pdf = await buildInvoicePdf({
      restaurantName: order.branch.restaurant.name,
      currency: order.branch.restaurant.currency,
      branch: {
        name: order.branch.name,
        address: order.branch.address,
        phone: order.branch.phone,
        gstNumber: order.branch.gstNumber,
        taxRegime: order.branch.taxRegime,
        taxMode: order.branch.taxMode,
        taxLabel: order.branch.taxLabel,
        taxId: order.branch.taxId,
      },
      order: toEscposOrder(order, overrides, req.headers),
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="invoice-${order.orderNumber}.pdf"`,
    );
    res.send(pdf);
  }

  @Auth('orders.create')
  @Get(':id/kot')
  async kot(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    const order = await this.ordersService.getReceiptData(branchId, id);
    const html = buildKotHtml({
      branchName: order.branch.name,
      order: toKotOrder(order),
      template: (order.branch.printTemplate as any)?.kot,
    });
    res.type('html').send(html);
  }

  // --- Direct-USB thermal printing (ESC/POS) ---------------------------------
  // Ported from nodedr-pos, which has real hardware to verify against; this
  // app's transport/byte-building code is identical in structure (see
  // escpos-usb.ts/escpos-receipt.ts file comments) but has only been
  // structurally verified here (module loads, correct 503 with no printer
  // attached) — no physical thermal printer in this dev environment.

  @Auth('bills.print')
  @Get('print/diagnostics')
  async printDiagnostics(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId?: string,
  ) {
    const lpDevices = await probeCharDevices();
    const libusbPrinter = findPrinterDescriptor();
    const allWinPrinters = await listWindowsPrinters();
    const windowsPrinters = allWinPrinters.filter((p) => !p.isVirtual);
    let network: {
      host: string;
      port: number;
      reachable: boolean;
      error: string | null;
    } | null = null;
    let connection = 'USB';
    if (branchId) {
      await this.branchAccess.assertAccess(user.restaurantId, branchId);
      const target = await this.ordersService.printerTarget(branchId);
      connection = target.printerConnection;
      if (connection === 'NETWORK' && target.printerHost) {
        network = {
          host: target.printerHost,
          port: target.printerPort,
          ...(await probeNetworkPrinter({
            host: target.printerHost,
            port: target.printerPort,
          })),
        };
      }
    }
    const healthyWinPrinters = windowsPrinters.filter(isPrinterHealthy);
    const canPrint =
      connection === 'NETWORK'
        ? network?.reachable === true
        : lpDevices.length > 0 ||
          libusbPrinter !== null ||
          healthyWinPrinters.length > 0;
    return {
      connection,
      lpDevices,
      libusbPrinter,
      windowsPrinters,
      network,
      canPrint,
      notes: canPrint
        ? []
        : connection === 'NETWORK'
          ? [
              network
                ? `Cannot reach ${network.host}:${network.port} from the server${network.error ? ` (${network.error})` : ''}.`
                : 'Network printing is selected but no printer address is set.',
            ]
          : [
              'No printer detected. On the till, check `lsusb` lists it and `ls -l /dev/usb/lp0` exists; the backend container needs the USB passthrough from docker-compose.yml (Linux host only). A server in the cloud cannot reach a USB or LAN printer - use a network printer the server can reach, or the browser print buttons.',
            ],
    };
  }

  // Test slip. kind=kot prints a sample kitchen ticket so the kitchen printer
  // can be checked end to end (paper width, code page, wording).
  @Auth('bills.print')
  @Post('print/test')
  async printTest(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId?: string,
    @Query('kind') kind?: string,
  ) {
    let profile = resolveProfile();
    let target: BranchPrinterTarget = {
      printerConnection: 'USB',
      printerHost: null,
      printerPort: 9100,
    };
    if (branchId) {
      await this.branchAccess.assertAccess(user.restaurantId, branchId);
      profile = await this.ordersService.printerProfile(branchId);
      target = await this.ordersService.printerTarget(
        branchId,
        kind === 'kot' ? 'kot' : 'bill',
      );
    }
    const buffer =
      kind === 'kot'
        ? buildKotTestSlip(profile).buffer
        : buildTestSlip(profile);
    await this.deliver(target, buffer);
    return { ok: true, profile };
  }

  // Opens the cash drawer wired to the thermal printer ("No sale" / test).
  @Auth('bills.print')
  @Post('print/drawer')
  async openDrawer(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId?: string,
  ) {
    let target: BranchPrinterTarget = {
      printerConnection: 'USB',
      printerHost: null,
      printerPort: 9100,
    };
    if (branchId) {
      await this.branchAccess.assertAccess(user.restaurantId, branchId);
      target = await this.ordersService.printerTarget(branchId);
    }
    await this.deliver(target, buildOpenDrawer());
    return { ok: true };
  }

  // Bill on the thermal printer: native ESC/POS text, branch paper width and
  // code page (`width` = 58|80 overrides the branch setting for this job).
  @Auth('bills.print')
  @Post(':id/print/usb')
  async printUsb(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Param('id') id: string,
    @Req() req: Request,
    @Query('width') width?: string,
    @Query('drawer') drawer?: string,
    @Query() query: Record<string, string> = {},
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    const adj = billPreviewSchema.parse(query);
    assertMayAdjust(user, adj);
    const { order, overrides } = await this.ordersService.getBillForPrint(
      branchId,
      id,
      adj,
    );
    if (overrides.isProvisional) {
      await this.ordersService.recordBillPrinted(branchId, id, user.id);
    }
    const stored = branchPrinterProfile(order.branch);
    const profile =
      width === '58' || width === '80'
        ? resolveProfile({
            paperWidthMm: Number(width),
            codepage: stored.codepage,
          })
        : stored;
    const job = buildReceiptEscPosJob({
      restaurantName: order.branch.restaurant.name,
      currency: order.branch.restaurant.currency,
      branch: {
        name: order.branch.name,
        address: order.branch.address,
        phone: order.branch.phone,
        gstNumber: order.branch.gstNumber,
        taxRegime: order.branch.taxRegime,
        taxMode: order.branch.taxMode,
        taxLabel: order.branch.taxLabel,
        taxId: order.branch.taxId,
      },
      order: {
        ...toEscposOrder(order, overrides, req.headers),
        verifactu: overrides.isProvisional
          ? null
          : await this.verifactu.qrForOrder(order.id),
      },
      profile,
      template: (order.branch.printTemplate as any)?.bill,
      // A bill handed over before payment never pops the till.
      openDrawer: drawer === 'true' && !overrides.isProvisional,
    });
    return this.sendJob(job, {
      ...order.branch,
      printerComPort: (order.branch.printTemplate as any)?.bill?.comPort ?? null,
      printerName: (order.branch.printTemplate as any)?.bill?.printerName ?? null,
    });
  }

  // Kitchen tickets of an order on the thermal printer: one ticket per kitchen
  // round/station, only those not printed yet. A repeat call answers 409
  // ALREADY_PRINTED instead of printing a duplicate; `reprint=true` prints
  // every ticket again, stamped REPRINT.
  @Auth('orders.create')
  @Post(':id/print/kot')
  async printKot(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Param('id') id: string,
    @Query('reprint') reprint?: string,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    return this.kotPrint.printOrder(branchId, id, reprint === 'true');
  }

  // Kept for older clients; same behaviour as POST :id/print/kot.
  @Auth('orders.create')
  @Post(':id/print/kot/usb')
  async printKotUsb(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Param('id') id: string,
    @Query('reprint') reprint?: string,
  ) {
    return this.printKot(user, branchId, id, reprint);
  }

  private async deliver(target: BranchPrinterTarget, buffer: Buffer) {
    try {
      await sendToBranchPrinter(target, buffer);
    } catch (err) {
      if (err instanceof PrinterNotFoundError) {
        throw new ServiceUnavailableException(err.message);
      }
      throw err;
    }
  }

  private async sendJob(job: PrintResult, target: BranchPrinterTarget) {
    await this.deliver(target, job.buffer);
    return {
      ok: true,
      // Non-empty when the code page could not represent some characters;
      // the ticket says so on paper and the UI offers the browser fallback.
      unsupportedChars: job.unsupportedChars,
    };
  }

  @Auth('refunds.process')
  @Post(':id/refund')
  @UsePipes(new ZodValidationPipe(refundSchema))
  async refund(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    return this.ordersService.refund(branchId, id, user.id, body as never);
  }

  @Auth('orders.delete')
  @Post('delete-bulk')
  @UsePipes(new ZodValidationPipe(deleteOrdersSchema))
  async deleteBulk(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Body() body: unknown,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    const { orderIds, password } = body as {
      orderIds: string[];
      password: string;
    };
    return this.ordersService.deleteFinishedOrders(
      branchId,
      user,
      orderIds,
      password,
    );
  }

  @Auth('orders.edit')
  @Post(':id/merge')
  @UsePipes(new ZodValidationPipe(mergeOrdersSchema))
  async merge(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    const { sourceOrderId } = body as { sourceOrderId: string };
    return this.ordersService.mergeOrders(branchId, id, sourceOrderId);
  }

  @Auth('orders.create')
  @Post(':id/cod')
  async markCashOnDelivery(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Param('id') id: string,
    @Body()
    body: {
      customerId?: string;
      guestName?: string;
      deliveryPhone?: string;
    },
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    return this.ordersService.markCashOnDelivery(branchId, id, body);
  }

  @Auth('orders.create')
  @Post(':id/notify')
  @UsePipes(new ZodValidationPipe(sendOrderNotificationSchema))
  async notifyCustomer(
    @CurrentUser() user: SessionUser,
    @Query('branchId') branchId: string,
    @Param('id') id: string,
    @Body() body: SendOrderNotificationDto,
    @Req() req: Request,
  ) {
    await this.branchAccess.assertAccess(user.restaurantId, branchId);
    const order = await this.ordersService.getReceiptData(branchId, id);
    const customerName = order.customer?.name || order.guestName || '';
    const phone = order.deliveryPhone || order.customer?.phone || '';
    const email = order.customer?.email || '';
    const to =
      body.to?.trim() || (body.channel === 'EMAIL' ? email : phone);
    if (!to) {
      throw new ForbiddenException(
        body.channel === 'EMAIL'
          ? 'Customer email address is required'
          : 'Customer phone number is required',
      );
    }

    const trackingUrl = buildDeliveryTrackingUrl(
      order.id,
      order.type,
      req.headers,
    );
    const itemsSummary = order.items
      .slice(0, 8)
      .map((i) => `${i.quantity}x ${i.nameSnapshot}`)
      .join(', ');
    const message = [
      customerName ? `Hi ${customerName},` : 'Hello,',
      `Your order #${order.orderNumber} (${order.branch.restaurant.currency} ${Number(order.totalAmount).toFixed(2)}) at ${order.branch.restaurant.name} is confirmed.`,
      itemsSummary ? `Items: ${itemsSummary}` : null,
      trackingUrl ? `Track your live delivery status here:\n${trackingUrl}` : null,
    ]
      .filter(Boolean)
      .join('\n');

    if (body.channel === 'WHATSAPP') {
      await this.messaging.sendWhatsApp(branchId, { to, message });
    } else if (body.channel === 'SMS') {
      await this.messaging.sendSms(branchId, { to, message });
    } else {
      await this.messaging.sendEmail(branchId, {
        to,
        subject: `${order.branch.restaurant.name} — Order #${order.orderNumber}`,
        text: message,
      });
    }

    return { ok: true, channel: body.channel, to };
  }
}
