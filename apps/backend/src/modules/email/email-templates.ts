export interface EndOfDaySummaryData {
  ownerName: string;
  storeName: string;
  dateLabel: string;
  currency?: string;
  totalSales: string;
  ordersDone: number;
  avgOrder: string;
  payments: { label: string; amount: string }[];
  topDishes: { name: string; volume: string; sales: string }[];
}

/**
 * Builds an email-safe HTML end-of-day operational summary matching the
 * clean card-based KPI + breakdown + top-dishes layout.
 */
export function buildEndOfDaySummaryHtml(data: EndOfDaySummaryData): string {
  const currency = data.currency ?? 'INR';

  const paymentRows = data.payments
    .map(
      (p, idx) => `
      <tr>
        <td style="padding:12px 0;font-size:14px;color:#475569;${idx > 0 ? 'border-top:1px dashed #e2e8f0;' : ''}">${p.label}</td>
        <td align="right" style="padding:12px 0;font-size:14px;font-weight:700;color:#0f172a;${idx > 0 ? 'border-top:1px dashed #e2e8f0;' : ''}">${currency} ${p.amount}</td>
      </tr>`,
    )
    .join('');

  const dishRows = data.topDishes
    .map(
      (d, idx) => `
      <tr>
        <td style="padding:12px 0;border-top:1px solid #f1f5f9;">
          <span style="display:inline-block;width:22px;height:22px;line-height:22px;text-align:center;border-radius:6px;background:#fff7ed;color:#ea580c;font-size:12px;font-weight:700;margin-right:10px;">${idx + 1}</span>
          <span style="font-size:14px;font-weight:600;color:#0f172a;">${d.name}</span>
        </td>
        <td align="center" style="padding:12px 0;border-top:1px solid #f1f5f9;font-size:13px;color:#64748b;">${d.volume}</td>
        <td align="right" style="padding:12px 0;border-top:1px solid #f1f5f9;font-size:14px;font-weight:700;color:#0f172a;">${currency} ${d.sales}</td>
      </tr>`,
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:24px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:680px;margin:0 auto;">
    <tr>
      <td style="padding-bottom:16px;font-size:15px;line-height:1.6;color:#334155;">
        Hello <strong style="color:#0f172a;">${data.ownerName}</strong>,<br/>
        Here is the official end-of-day operational summary for <strong style="color:#0f172a;">${data.storeName}</strong> on <strong style="color:#0f172a;">${data.dateLabel}</strong>:
      </td>
    </tr>

    <!-- 3 KPI Cards -->
    <tr>
      <td style="padding-bottom:16px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td width="32%" style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:18px 12px;text-align:center;">
              <div style="font-size:11px;font-weight:700;letter-spacing:0.06em;color:#64748b;text-transform:uppercase;">TOTAL SALES</div>
              <div style="margin-top:6px;font-size:18px;font-weight:800;color:#0f172a;">${currency} ${data.totalSales}</div>
            </td>
            <td width="2%"></td>
            <td width="32%" style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:18px 12px;text-align:center;">
              <div style="font-size:11px;font-weight:700;letter-spacing:0.06em;color:#64748b;text-transform:uppercase;">ORDERS DONE</div>
              <div style="margin-top:6px;font-size:18px;font-weight:800;color:#0f172a;">${data.ordersDone}</div>
            </td>
            <td width="2%"></td>
            <td width="32%" style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:18px 12px;text-align:center;">
              <div style="font-size:11px;font-weight:700;letter-spacing:0.06em;color:#64748b;text-transform:uppercase;">AVG ORDER</div>
              <div style="margin-top:6px;font-size:18px;font-weight:800;color:#0f172a;">${currency} ${data.avgOrder}</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- Payment Mode Breakdown -->
    <tr>
      <td style="padding-bottom:16px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:18px 20px;">
          <tr>
            <td colspan="2" style="padding-bottom:10px;font-size:12px;font-weight:800;letter-spacing:0.06em;color:#0f172a;text-transform:uppercase;border-bottom:1px solid #f1f5f9;">
              PAYMENT MODE BREAKDOWN
            </td>
          </tr>
          ${paymentRows}
        </table>
      </td>
    </tr>

    <!-- Top Selling Dishes Today -->
    <tr>
      <td>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:18px 20px;">
          <tr>
            <td colspan="3" style="padding-bottom:12px;font-size:12px;font-weight:800;letter-spacing:0.06em;color:#0f172a;text-transform:uppercase;">
              TOP SELLING DISHES TODAY
            </td>
          </tr>
          <tr>
            <td style="padding-bottom:8px;font-size:11px;font-weight:700;letter-spacing:0.05em;color:#64748b;text-transform:uppercase;">DISH</td>
            <td align="center" style="padding-bottom:8px;font-size:11px;font-weight:700;letter-spacing:0.05em;color:#64748b;text-transform:uppercase;">VOLUME</td>
            <td align="right" style="padding-bottom:8px;font-size:11px;font-weight:700;letter-spacing:0.05em;color:#64748b;text-transform:uppercase;">SALES</td>
          </tr>
          ${dishRows}
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
