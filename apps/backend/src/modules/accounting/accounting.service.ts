import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { CashClosingDto, ExpenseDto } from '@nodedr-restaurant/types';
import { zonedRange } from '../../common/time';
import { BranchTimeService } from '../../common/services/branch-time.service';
import { PrismaService } from '../../prisma/prisma.service';
import { MessagingService } from '../messaging/messaging.service';
import { expectedCash, gstSummary, round2 } from './accounting.calc';

const dayStart = (d: string) => new Date(`${d}T00:00:00.000Z`);
const dayAfter = (d: string) => new Date(dayStart(d).getTime() + 86_400_000);

@Injectable()
export class AccountingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly time: BranchTimeService,
    @Optional() private readonly messaging?: MessagingService,
  ) {}

  // --- Expenses ------------------------------------------------------------

  listExpenses(branchId: string, from: string, to: string) {
    return this.prisma.expense.findMany({
      where: { branchId, spentOn: { gte: dayStart(from), lte: dayStart(to) } },
      orderBy: [{ spentOn: 'desc' }, { createdAt: 'desc' }],
      take: 500,
    });
  }

  createExpense(branchId: string, userId: string, dto: ExpenseDto) {
    return this.prisma.expense.create({
      data: {
        branchId,
        createdById: userId,
        spentOn: dayStart(dto.spentOn),
        category: dto.category,
        amount: dto.amount,
        note: dto.note,
        paidFromCash: dto.paidFromCash,
      },
    });
  }

  async deleteExpense(branchId: string, id: string) {
    const expense = await this.prisma.expense.findFirst({
      where: { id, branchId },
    });
    if (!expense) throw new NotFoundException('Expense not found');
    const closed = await this.prisma.cashClosing.findUnique({
      where: {
        branchId_businessDate: { branchId, businessDate: expense.spentOn },
      },
    });
    if (closed && expense.paidFromCash)
      throw new BadRequestException(
        'That day is already closed — the cash count includes this expense',
      );
    await this.prisma.expense.delete({ where: { id } });
    return { ok: true };
  }

  // --- Daily cash closing --------------------------------------------------

  /** What the till should hold for a day, before anyone counts it. */
  async closingPreview(branchId: string, date: string, openingFloat = 0) {
    const from = dayStart(date); // @db.Date column: a plain calendar date
    const range = zonedRange(date, date, await this.time.tzForBranch(branchId));
    const [sales, refunds, expenses] = await Promise.all([
      this.prisma.payment.aggregate({
        where: {
          method: 'CASH',
          createdAt: range,
          order: { branchId },
        },
        _sum: { amount: true },
      }),
      this.prisma.refund.aggregate({
        where: {
          method: 'CASH',
          createdAt: range,
          order: { branchId },
        },
        _sum: { amount: true },
      }),
      this.prisma.expense.aggregate({
        where: { branchId, spentOn: from, paidFromCash: true },
        _sum: { amount: true },
      }),
    ]);
    const cashSales = Number(sales._sum.amount ?? 0);
    const cashRefunds = Number(refunds._sum.amount ?? 0);
    const cashExpenses = Number(expenses._sum.amount ?? 0);
    return {
      businessDate: date,
      openingFloat,
      cashSales: round2(cashSales - cashRefunds),
      cashExpenses: round2(cashExpenses),
      expectedCash: expectedCash(
        openingFloat,
        cashSales,
        cashRefunds,
        cashExpenses,
      ),
    };
  }

  async closeDay(branchId: string, userId: string, dto: CashClosingDto) {
    const existing = await this.prisma.cashClosing.findUnique({
      where: {
        branchId_businessDate: {
          branchId,
          businessDate: dayStart(dto.businessDate),
        },
      },
    });
    if (existing) throw new BadRequestException('This day is already closed');
    const p = await this.closingPreview(
      branchId,
      dto.businessDate,
      dto.openingFloat,
    );
    return this.prisma.cashClosing.create({
      data: {
        branchId,
        businessDate: dayStart(dto.businessDate),
        openingFloat: dto.openingFloat,
        cashSales: p.cashSales,
        cashExpenses: p.cashExpenses,
        expectedCash: p.expectedCash,
        countedCash: dto.countedCash,
        variance: round2(dto.countedCash - p.expectedCash),
        note: dto.note,
        closedById: userId,
      },
    });
  }

  listClosings(branchId: string) {
    return this.prisma.cashClosing.findMany({
      where: { branchId },
      orderBy: { businessDate: 'desc' },
      take: 60,
    });
  }

  // --- Reports -------------------------------------------------------------

  /** Profit & loss for a period (cash-basis on bills paid in the period). */
  async profitAndLoss(branchId: string, from: string, to: string) {
    const f = dayStart(from); // date columns (expenses, payroll periods)
    const t = dayAfter(to);
    const range = zonedRange(from, to, await this.time.tzForBranch(branchId));
    const [orders, refunds, expenses, runs] = await Promise.all([
      this.prisma.order.aggregate({
        where: { branchId, status: 'PAID', billedAt: range },
        _sum: { totalAmount: true, tipAmount: true, taxAmount: true },
        _count: { _all: true },
      }),
      this.prisma.refund.aggregate({
        where: { createdAt: range, order: { branchId } },
        _sum: { amount: true },
      }),
      this.prisma.expense.groupBy({
        by: ['category'],
        where: { branchId, spentOn: { gte: f, lt: t } },
        _sum: { amount: true },
        orderBy: { category: 'asc' },
      }),
      this.prisma.payrollRun.findMany({
        where: {
          branchId,
          status: 'FINALIZED',
          periodEnd: { gte: f, lt: t },
        },
        include: { lines: true },
      }),
    ]);

    // Tips belong to staff, not the restaurant, so they are excluded from
    // revenue (and from payroll cost below).
    const collected =
      Number(orders._sum.totalAmount ?? 0) - Number(orders._sum.tipAmount ?? 0);
    const tax = Number(orders._sum.taxAmount ?? 0);
    const refunded = Number(refunds._sum.amount ?? 0);
    const netSales = round2(collected - tax - refunded);
    const expenseRows = expenses.map((e) => ({
      category: e.category,
      amount: round2(Number(e._sum.amount ?? 0)),
    }));
    const totalExpenses = round2(expenseRows.reduce((s, e) => s + e.amount, 0));
    const payrollCost = round2(
      runs
        .flatMap((r) => r.lines)
        .reduce(
          (s, l) => s + Number(l.basePay) - Number(l.unpaidLeaveDeduction),
          0,
        ),
    );
    return {
      from,
      to,
      orders: orders._count._all,
      grossCollected: round2(collected),
      taxCollected: round2(tax),
      refunds: round2(refunded),
      netSales,
      expenses: expenseRows,
      totalExpenses,
      payrollCost,
      netProfit: round2(netSales - totalExpenses - payrollCost),
    };
  }

  async gstReport(branchId: string, from: string, to: string) {
    const orders = await this.prisma.order.findMany({
      where: {
        branchId,
        status: 'PAID',
        billedAt: zonedRange(from, to, await this.time.tzForBranch(branchId)),
      },
      select: {
        subtotal: true,
        discountAmount: true,
        loyaltyDiscountAmount: true,
        items: { select: { lineTotal: true, taxRateSnapshot: true } },
      },
    });
    const lines = orders.flatMap((o) => {
      const subtotal = Number(o.subtotal);
      const charged =
        subtotal - Number(o.discountAmount) - Number(o.loyaltyDiscountAmount);
      const factor = subtotal > 0 ? Math.max(0, charged) / subtotal : 1;
      return o.items.map((i) => ({
        lineTotal: Number(i.lineTotal),
        taxRatePercent: Number(i.taxRateSnapshot),
        factor,
      }));
    });
    return { from, to, orders: orders.length, ...gstSummary(lines) };
  }

  /** Cross-branch snapshot for the whole restaurant. */
  async branchOverview(restaurantId: string, from: string, to: string) {
    const range = zonedRange(
      from,
      to,
      await this.time.tzForRestaurant(restaurantId),
    );
    const branches = await this.prisma.branch.findMany({
      where: { restaurantId, isActive: true },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
    return Promise.all(
      branches.map(async (b) => {
        const [sales, open, ingredients] = await Promise.all([
          this.prisma.order.aggregate({
            where: {
              branchId: b.id,
              status: 'PAID',
              billedAt: range,
            },
            _sum: { totalAmount: true },
            _count: { _all: true },
          }),
          this.prisma.order.count({
            where: { branchId: b.id, status: 'OPEN' },
          }),
          this.prisma.ingredient.findMany({
            where: { branchId: b.id },
            select: {
              currentStock: true,
              reorderLevel: true,
              costPerUnit: true,
            },
          }),
        ]);
        return {
          branchId: b.id,
          name: b.name,
          orders: sales._count._all,
          sales: round2(Number(sales._sum.totalAmount ?? 0)),
          openOrders: open,
          lowStockItems: ingredients.filter(
            (i) =>
              Number(i.reorderLevel) > 0 &&
              Number(i.currentStock) <= Number(i.reorderLevel),
          ).length,
          inventoryValue: round2(
            ingredients.reduce(
              (s, i) => s + Number(i.currentStock) * Number(i.costPerUnit),
              0,
            ),
          ),
        };
      }),
    );
  }

  // --- End-of-Day Z-Report -------------------------------------------------

  async zReport(branchId: string, dateStr?: string) {
    const cleanDate =
      dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
        ? dateStr
        : new Date().toISOString().slice(0, 10);
    const tz = await this.time.tzForBranch(branchId);
    const range = zonedRange(cleanDate, cleanDate, tz);

    const [
      branch,
      closing,
      preview,
      paymentGroups,
      refundGroups,
      paidOrdersAgg,
      cancelledCount,
      gst,
      deliveredOrders,
      driverSettlements,
    ] = await Promise.all([
      this.prisma.branch.findUnique({
        where: { id: branchId },
        select: {
          name: true,
          address: true,
          phone: true,
          gstNumber: true,
          taxId: true,
          restaurant: { select: { name: true, currency: true } },
        },
      }),
      this.prisma.cashClosing.findUnique({
        where: {
          branchId_businessDate: {
            branchId,
            businessDate: dayStart(cleanDate),
          },
        },
      }),
      this.closingPreview(branchId, cleanDate, 0),
      this.prisma.payment.groupBy({
        by: ['method'],
        where: { createdAt: range, order: { branchId } },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      this.prisma.refund.groupBy({
        by: ['method'],
        where: { createdAt: range, order: { branchId } },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      this.prisma.order.aggregate({
        where: { branchId, status: 'PAID', billedAt: range },
        _sum: {
          totalAmount: true,
          subtotal: true,
          discountAmount: true,
          loyaltyDiscountAmount: true,
          taxAmount: true,
          tipAmount: true,
        },
        _count: { _all: true },
      }),
      this.prisma.order.count({
        where: { branchId, status: 'CANCELLED', updatedAt: range },
      }),
      this.gstReport(branchId, cleanDate, cleanDate),
      this.prisma.order.findMany({
        where: {
          branchId,
          type: 'DELIVERY',
          status: { not: 'CANCELLED' },
          deliveryStatus: 'DELIVERED',
          deliveredAt: range,
          driverId: { not: null },
        },
        select: {
          driverId: true,
          driver: { select: { id: true, name: true } },
          payments: { select: { method: true, amount: true } },
        },
      }),
      this.prisma.driverCashSettlement.findMany({
        where: { branchId, date: cleanDate },
        include: { collectedBy: { select: { id: true, name: true } } },
      }),
    ]);

    if (!branch) throw new NotFoundException('Branch not found');

    const closedByUser = closing?.closedById
      ? await this.prisma.user.findUnique({
          where: { id: closing.closedById },
          select: { name: true },
        })
      : null;

    const refundByMethod = new Map(
      refundGroups.map((r) => [r.method, Number(r._sum.amount ?? 0)]),
    );
    const paymentByMethod = new Map(
      paymentGroups.map((p) => [
        p.method,
        {
          gross: Number(p._sum.amount ?? 0),
          count: p._count._all,
        },
      ]),
    );
    const allMethods = Array.from(
      new Set([...paymentByMethod.keys(), ...refundByMethod.keys()]),
    );
    const paymentBreakdown = allMethods.map((method) => {
      const p = paymentByMethod.get(method) ?? { gross: 0, count: 0 };
      const refunds = refundByMethod.get(method) ?? 0;
      return {
        method,
        count: p.count,
        gross: round2(p.gross),
        refunds: round2(refunds),
        net: round2(p.gross - refunds),
      };
    });

    const totalPaymentsGross = round2(
      paymentBreakdown.reduce((s, r) => s + r.gross, 0),
    );
    const totalRefunds = round2(
      paymentBreakdown.reduce((s, r) => s + r.refunds, 0),
    );
    const totalPaymentsNet = round2(totalPaymentsGross - totalRefunds);

    const settlementByDriver = new Map(
      driverSettlements.map((s) => [s.driverId, s]),
    );
    const driverBuckets = new Map<
      string,
      {
        driverId: string;
        driverName: string;
        deliveredCount: number;
        cashCollected: number;
        upiCollected: number;
      }
    >();
    for (const o of deliveredOrders) {
      if (!o.driverId) continue;
      const bucket = driverBuckets.get(o.driverId) ?? {
        driverId: o.driverId,
        driverName: o.driver?.name ?? 'Driver',
        deliveredCount: 0,
        cashCollected: 0,
        upiCollected: 0,
      };
      bucket.deliveredCount += 1;
      for (const p of o.payments) {
        if (p.method === 'CASH') bucket.cashCollected += Number(p.amount);
        if (p.method === 'UPI') bucket.upiCollected += Number(p.amount);
      }
      driverBuckets.set(o.driverId, bucket);
    }

    const drivers = Array.from(driverBuckets.values()).map((d) => {
      const cash = round2(d.cashCollected);
      const upi = round2(d.upiCollected);
      const s = settlementByDriver.get(d.driverId);
      return {
        driverId: d.driverId,
        driverName: d.driverName,
        deliveredCount: d.deliveredCount,
        cashCollected: cash,
        upiCollected: upi,
        totalCollected: round2(cash + upi),
        settled: Boolean(s),
        collectedByName: s?.collectedBy.name ?? null,
        settledAt: s?.settledAt ?? null,
      };
    });

    const totalDriverCash = round2(
      drivers.reduce((s, d) => s + d.cashCollected, 0),
    );
    const totalDriverUpi = round2(
      drivers.reduce((s, d) => s + d.upiCollected, 0),
    );
    const pendingDriverCashHandover = round2(
      drivers
        .filter((d) => !d.settled)
        .reduce((s, d) => s + d.cashCollected, 0),
    );

    const discounts =
      Number(paidOrdersAgg._sum.discountAmount ?? 0) +
      Number(paidOrdersAgg._sum.loyaltyDiscountAmount ?? 0);

    return {
      date: cleanDate,
      branch: {
        restaurantName: branch.restaurant.name,
        currency: branch.restaurant.currency,
        name: branch.name,
        address: branch.address,
        phone: branch.phone,
        taxNumber: branch.taxId ?? branch.gstNumber ?? null,
      },
      ordersSummary: {
        paidCount: paidOrdersAgg._count._all,
        cancelledCount,
        grossSales: round2(Number(paidOrdersAgg._sum.totalAmount ?? 0)),
        discounts: round2(discounts),
        taxCollected: round2(Number(paidOrdersAgg._sum.taxAmount ?? 0)),
        tips: round2(Number(paidOrdersAgg._sum.tipAmount ?? 0)),
      },
      paymentBreakdown,
      totalPaymentsGross,
      totalRefunds,
      totalPaymentsNet,
      cashDrawer: closing
        ? {
            isClosed: true,
            openingFloat: round2(Number(closing.openingFloat)),
            cashSales: round2(Number(closing.cashSales)),
            cashExpenses: round2(Number(closing.cashExpenses)),
            expectedCash: round2(Number(closing.expectedCash)),
            countedCash: round2(Number(closing.countedCash)),
            variance: round2(Number(closing.variance)),
            note: closing.note,
            closedByName: closedByUser?.name ?? null,
            closedAt: closing.createdAt,
          }
        : {
            isClosed: false,
            openingFloat: preview.openingFloat,
            cashSales: preview.cashSales,
            cashExpenses: preview.cashExpenses,
            expectedCash: preview.expectedCash,
            countedCash: null,
            variance: null,
            note: null,
            closedByName: null,
            closedAt: null,
          },
      driverReconciliation: {
        drivers,
        totalDriverCash,
        totalDriverUpi,
        pendingDriverCashHandover,
      },
      gst,
    };
  }

  async emailZReport(branchId: string, dateStr: string, toEmail: string) {
    const cleanEmail = (toEmail ?? '').trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      throw new BadRequestException('Enter a valid recipient email address');
    }
    if (!this.messaging) {
      throw new BadRequestException('MessagingService is not available');
    }
    const z = await this.zReport(branchId, dateStr);
    const cur = z.branch.currency;
    const fmt = (n: number) => `${cur} ${n.toFixed(2)}`;

    const paymentLines = z.paymentBreakdown.map(
      (p) =>
        `  - ${p.method} (${p.count}): Gross ${fmt(p.gross)} | Refunds ${fmt(p.refunds)} | Net ${fmt(p.net)}`,
    );
    const driverLines = z.driverReconciliation.drivers.map(
      (d) =>
        `  - ${d.driverName} (${d.deliveredCount} del): Cash ${fmt(d.cashCollected)} | UPI ${fmt(d.upiCollected)} | ${d.settled ? `Settled (${d.collectedByName})` : 'Pending Handover'}`,
    );
    const gstLines = z.gst.rows.map(
      (r) =>
        `  - ${r.ratePercent}%: Taxable ${fmt(r.taxableValue)} | Tax ${fmt(r.tax)} | Total ${fmt(r.total)}`,
    );

    const text = [
      `${z.branch.restaurantName} (${z.branch.name})`,
      `END-OF-DAY Z-REPORT — ${z.date}`,
      z.branch.taxNumber ? `GSTIN / Tax ID: ${z.branch.taxNumber}` : '',
      '',
      `ORDERS: ${z.ordersSummary.paidCount} paid | ${z.ordersSummary.cancelledCount} cancelled`,
      `Gross Sales: ${fmt(z.ordersSummary.grossSales)} | Discounts: ${fmt(z.ordersSummary.discounts)} | Tips: ${fmt(z.ordersSummary.tips)}`,
      '',
      'PAYMENT BREAKDOWN:',
      ...(paymentLines.length ? paymentLines : ['  No payments recorded']),
      `Net Collected: ${fmt(z.totalPaymentsNet)}`,
      '',
      `CASH DRAWER (${z.cashDrawer.isClosed ? `CLOSED by ${z.cashDrawer.closedByName}` : 'OPEN / PREVIEW'}):`,
      `  Opening Float: ${fmt(z.cashDrawer.openingFloat)}`,
      `  Cash Sales (Net): ${fmt(z.cashDrawer.cashSales)}`,
      `  Cash Expenses: ${fmt(z.cashDrawer.cashExpenses)}`,
      `  Expected Cash: ${fmt(z.cashDrawer.expectedCash)}`,
      ...(z.cashDrawer.isClosed && z.cashDrawer.countedCash !== null
        ? [
            `  Counted Cash: ${fmt(z.cashDrawer.countedCash)}`,
            `  Variance: ${fmt(z.cashDrawer.variance ?? 0)}`,
          ]
        : []),
      '',
      'DRIVER COD RECONCILIATION:',
      ...(driverLines.length ? driverLines : ['  No driver deliveries']),
      `  Pending Driver Cash Handover: ${fmt(z.driverReconciliation.pendingDriverCashHandover)}`,
      '',
      'GST / TAX SUMMARY:',
      ...(gstLines.length ? gstLines : ['  No taxable sales']),
      `  Total Taxable: ${fmt(z.gst.totalTaxable)} | Total Tax: ${fmt(z.gst.totalTax)}`,
    ]
      .filter((line) => line !== undefined)
      .join('\n');

    await this.messaging.sendEmail(branchId, {
      to: cleanEmail,
      subject: `Z-Report (${z.date}) — ${z.branch.restaurantName} · ${z.branch.name}`,
      text,
    });
    return { ok: true };
  }
}
