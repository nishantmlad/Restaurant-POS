import { buildInvoicePdf } from './invoice.pdf';

describe('buildInvoicePdf', () => {
  it('generates a valid PDF buffer for paid and unpaid delivery orders', async () => {
    const baseBranch = {
      name: 'Vesu Branch',
      address: '101 Ring Road, Surat',
      phone: '9876543210',
      gstNumber: '24AAAAA0000A1Z5',
      taxRegime: 'INDIA_GST' as const,
      taxMode: 'INCLUSIVE' as const,
      taxLabel: 'GST',
      taxId: '24AAAAA0000A1Z5',
    };

    const paidPdf = await buildInvoicePdf({
      restaurantName: 'G nine',
      currency: 'INR',
      branch: baseBranch,
      order: {
        orderNumber: 'ORD-20261208-0001',
        type: 'DINE_IN',
        createdAt: new Date('2026-12-08T10:00:00Z'),
        table: { label: 'Table 3' },
        customer: { name: 'Riya Patel', phone: '9876543210' },
        subtotal: 555,
        discountAmount: 0,
        taxAmount: 26.43,
        tipAmount: 0,
        loyaltyPointsRedeemed: 0,
        loyaltyDiscountAmount: 0,
        totalAmount: 555,
        amountPaid: 555,
        balanceDue: 0,
        isProvisional: false,
        items: [
          {
            nameSnapshot: 'Shahi Paneer Dum Biryani',
            quantity: 2,
            unitPriceSnapshot: 277.5,
            lineTotal: 555,
            taxRateSnapshot: 5,
            modifiers: [{ nameSnapshot: 'Extra Raita' }],
          },
        ],
        payments: [
          { method: 'CASH', amount: 400 },
          { method: 'UPI', amount: 155 },
        ],
      },
    });
    expect(paidPdf.subarray(0, 5).toString('utf8')).toBe('%PDF-');
    expect(paidPdf.length).toBeGreaterThan(500);

    const codPdf = await buildInvoicePdf({
      restaurantName: 'G nine',
      currency: 'INR',
      branch: baseBranch,
      order: {
        orderNumber: 'ORD-20261208-0002',
        type: 'DELIVERY',
        createdAt: new Date('2026-12-08T10:05:00Z'),
        table: null,
        customer: { name: 'Chinmay', phone: '9974420633' },
        deliveryAddress: 'Vesu, Surat',
        deliveryPincode: '395007',
        deliveryPhone: '9974420633',
        subtotal: 240,
        discountAmount: 0,
        taxAmount: 11.43,
        tipAmount: 0,
        loyaltyPointsRedeemed: 0,
        loyaltyDiscountAmount: 0,
        totalAmount: 240,
        amountPaid: 0,
        balanceDue: 240,
        isProvisional: true,
        items: [
          {
            nameSnapshot: 'Dahi Ke Kebab',
            quantity: 1,
            unitPriceSnapshot: 240,
            lineTotal: 240,
            taxRateSnapshot: 5,
            modifiers: [],
          },
        ],
        payments: [],
      },
    });
    expect(codPdf.subarray(0, 5).toString('utf8')).toBe('%PDF-');
    expect(codPdf.length).toBeGreaterThan(500);
  });
});
