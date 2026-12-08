import PDFDocument from 'pdfkit';
import {
  resolveTaxIdLabel,
  resolveTaxLabel,
  TAX_REGIME_PRESETS,
  type TaxMode,
  type TaxRegime,
} from '@nodedr-restaurant/types';
import { formatPaymentStatusLines } from './escpos-receipt';

export interface InvoicePdfInput {
  restaurantName: string;
  currency: string;
  branch: {
    name: string;
    address: string | null;
    phone: string | null;
    gstNumber: string | null;
    taxRegime: TaxRegime;
    taxMode: TaxMode;
    taxLabel: string | null;
    taxId: string | null;
  };
  order: {
    orderNumber: string;
    type: string;
    createdAt: Date;
    table: { label: string } | null;
    customer: { name: string; phone: string | null } | null;
    deliveryAddress?: string | null;
    deliveryPincode?: string | null;
    deliveryPhone?: string | null;
    subtotal: number;
    discountAmount: number;
    discountPercent?: number | null;
    taxAmount: number;
    tipAmount: number;
    loyaltyPointsRedeemed: number;
    loyaltyDiscountAmount: number;
    totalAmount: number;
    amountPaid?: number;
    balanceDue?: number;
    isProvisional?: boolean;
    items: {
      nameSnapshot: string;
      quantity: number;
      unitPriceSnapshot: number;
      lineTotal: number;
      taxRateSnapshot: number;
      modifiers: { nameSnapshot: string }[];
    }[];
    payments: {
      method: string;
      amount: number;
      tendered?: number | null;
      changeGiven?: number | null;
    }[];
  };
}

function pdfCurrencyPrefix(currency: string): string {
  if (currency === 'INR') return 'Rs. ';
  if (currency === 'USD') return '$';
  if (currency === 'EUR') return 'EUR ';
  if (currency === 'GBP') return 'GBP ';
  return `${currency} `;
}

export async function buildInvoicePdf(input: InvoicePdfInput): Promise<Buffer> {
  const { restaurantName, currency, branch, order } = input;
  const prefix = pdfCurrencyPrefix(currency);
  const money = (n: number) => `${prefix}${Number(n || 0).toFixed(2)}`;
  const taxLabel = resolveTaxLabel(branch.taxRegime, branch.taxLabel);
  const taxIdLabel = resolveTaxIdLabel(branch.taxRegime);
  const taxIdValue = branch.taxId || branch.gstNumber;
  const paymentStatus = formatPaymentStatusLines(order);

  const doc = new PDFDocument({ size: 'A4', margin: 40 });
  const chunks: Buffer[] = [];
  doc.on('data', (chunk: Buffer) => chunks.push(chunk));

  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  // Header
  doc.fontSize(18).font('Helvetica-Bold').text(restaurantName, { align: 'left' });
  doc.fontSize(10).font('Helvetica').fillColor('#444444').text(branch.name);
  if (branch.address) doc.text(branch.address);
  if (branch.phone) doc.text(`Phone: ${branch.phone}`);
  if (taxIdValue) doc.text(`${taxIdLabel}: ${taxIdValue}`);

  doc.moveUp(4);
  doc
    .fontSize(14)
    .font('Helvetica-Bold')
    .fillColor('#111111')
    .text(order.isProvisional ? 'PROFORMA BILL' : 'TAX INVOICE', {
      align: 'right',
    });
  doc.fontSize(10).font('Helvetica').fillColor('#444444');
  doc.text(`Invoice #: ${order.orderNumber}`, { align: 'right' });
  doc.text(`Date: ${new Date(order.createdAt).toLocaleString()}`, { align: 'right' });
  doc.text(`Order Type: ${order.type.replace('_', ' ')}`, { align: 'right' });
  if (order.table) doc.text(`Table: ${order.table.label}`, { align: 'right' });
  if (paymentStatus) {
    doc.font('Helvetica-Bold').fillColor('#111111').text(`Status: ${paymentStatus.label}`, {
      align: 'right',
    });
  }

  doc.moveDown(1.5);
  doc.strokeColor('#cccccc').lineWidth(1).moveTo(40, doc.y).lineTo(555, doc.y).stroke();
  doc.moveDown(0.75);

  // Customer / Delivery details
  const custName = order.customer?.name;
  const custPhone = order.deliveryPhone || order.customer?.phone;
  const fullAddr = [order.deliveryAddress, order.deliveryPincode]
    .filter(Boolean)
    .join(', ');
  if (custName || custPhone || fullAddr) {
    doc.fontSize(10).font('Helvetica-Bold').fillColor('#111111').text('Bill To / Customer');
    doc.font('Helvetica').fillColor('#333333');
    if (custName) doc.text(`Name: ${custName}`);
    if (custPhone) doc.text(`Phone: ${custPhone}`);
    if (fullAddr) doc.text(`Address: ${fullAddr}`);
    doc.moveDown(0.75);
  }

  // Items Table Header
  const tableTop = doc.y + 4;
  doc.rect(40, tableTop, 515, 22).fill('#f3f4f6');
  doc.fontSize(9).font('Helvetica-Bold').fillColor('#111111');
  doc.text('#', 48, tableTop + 7, { width: 24 });
  doc.text('Item Description', 74, tableTop + 7, { width: 225 });
  doc.text('Qty', 305, tableTop + 7, { width: 40, align: 'right' });
  doc.text('Rate', 350, tableTop + 7, { width: 70, align: 'right' });
  doc.text('Tax %', 425, tableTop + 7, { width: 45, align: 'right' });
  doc.text('Amount', 475, tableTop + 7, { width: 72, align: 'right' });

  let y = tableTop + 28;
  doc.font('Helvetica').fontSize(9.5).fillColor('#222222');

  order.items.forEach((item, idx) => {
    if (y > 700) {
      doc.addPage();
      y = 40;
    }
    const modText = item.modifiers.map((m) => `+ ${m.nameSnapshot}`).join(', ');
    const itemDesc = modText ? `${item.nameSnapshot}\n(${modText})` : item.nameSnapshot;
    const descHeight = doc.heightOfString(itemDesc, { width: 225 });
    const rowHeight = Math.max(18, descHeight + 6);

    doc.text(String(idx + 1), 48, y, { width: 24 });
    doc.text(itemDesc, 74, y, { width: 225 });
    doc.text(String(item.quantity), 305, y, { width: 40, align: 'right' });
    doc.text(money(item.unitPriceSnapshot), 350, y, { width: 70, align: 'right' });
    doc.text(
      Number(item.taxRateSnapshot) > 0 ? `${item.taxRateSnapshot}%` : '-',
      425,
      y,
      { width: 45, align: 'right' },
    );
    doc.text(money(item.lineTotal), 475, y, { width: 72, align: 'right' });

    y += rowHeight;
    doc.strokeColor('#eeeeee').lineWidth(0.5).moveTo(40, y - 2).lineTo(555, y - 2).stroke();
  });

  // Totals section
  y += 10;
  if (y > 680) {
    doc.addPage();
    y = 40;
  }

  const addTotalRow = (label: string, val: string, bold = false) => {
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 11 : 9.5).fillColor('#111111');
    doc.text(label, 330, y, { width: 130, align: 'right' });
    doc.text(val, 470, y, { width: 77, align: 'right' });
    y += bold ? 18 : 15;
  };

  if (branch.taxMode === 'EXCLUSIVE') {
    addTotalRow('Subtotal', money(order.subtotal - order.taxAmount));
  } else {
    addTotalRow('Subtotal', money(order.subtotal));
  }
  if (order.discountAmount > 0) {
    addTotalRow('Discount', `-${money(order.discountAmount)}`);
  }
  if (order.loyaltyDiscountAmount > 0) {
    addTotalRow(
      `Loyalty (${order.loyaltyPointsRedeemed} pts)`,
      `-${money(order.loyaltyDiscountAmount)}`,
    );
  }
  if (order.taxAmount > 0) {
    if (TAX_REGIME_PRESETS[branch.taxRegime].splitCgstSgst) {
      const half = Math.round((order.taxAmount / 2 + Number.EPSILON) * 100) / 100;
      const suffix = branch.taxMode === 'INCLUSIVE' ? ' (incl.)' : '';
      addTotalRow(`CGST${suffix}`, money(half));
      addTotalRow(`SGST${suffix}`, money(order.taxAmount - half));
    } else {
      const suffix = branch.taxMode === 'INCLUSIVE' ? ' (incl.)' : '';
      addTotalRow(`${taxLabel}${suffix}`, money(order.taxAmount));
    }
  }
  if (order.tipAmount > 0) {
    addTotalRow('Tip', money(order.tipAmount));
  }

  doc.strokeColor('#aaaaaa').lineWidth(0.75).moveTo(330, y).lineTo(555, y).stroke();
  y += 6;
  addTotalRow(order.isProvisional ? 'TOTAL DUE' : 'GRAND TOTAL', money(order.totalAmount), true);

  if (order.amountPaid !== undefined) {
    addTotalRow('Amount Paid', money(order.amountPaid));
  }
  if (order.balanceDue !== undefined && order.balanceDue > 0) {
    addTotalRow('Balance Due', money(order.balanceDue), true);
  }

  // Payments list
  if (order.payments.length > 0) {
    y += 8;
    doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#111111').text('Payments Recorded:', 40, y);
    y += 14;
    doc.font('Helvetica').fontSize(9).fillColor('#333333');
    for (const p of order.payments) {
      doc.text(`${p.method}: ${money(p.amount)}`, 40, y);
      y += 13;
    }
  }

  // Footer
  doc.moveDown(2);
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor('#666666')
    .text(
      order.isProvisional
        ? 'Proforma Bill - Payment Pending. Thank you!'
        : 'Thank you for dining with us! Computer generated tax invoice.',
      40,
      Math.min(y + 24, 760),
      { align: 'center', width: 515 },
    );

  doc.end();
  return done;
}
