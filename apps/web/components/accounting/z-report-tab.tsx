"use client";

import { Mail, Printer } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useEmailZReport, useZReport, type ZReportData } from "@/hooks/use-accounting";
import { ApiError } from "@/lib/api";
import { escapeHtml } from "@/lib/escape-html";
import { formatCurrency } from "@/lib/format";

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

function printZReport(z: ZReportData) {
  const win = window.open("", "_blank", "width=420,height=720");
  if (!win) {
    toast.error("Please allow popups to print the Z-Report");
    return;
  }
  const printedAt = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  const paymentRows = z.paymentBreakdown
    .map(
      (p) => `
      <tr>
        <td>${p.method} (${p.count})</td>
        <td class="right bold">${formatCurrency(p.net)}</td>
      </tr>
      ${p.refunds > 0 ? `<tr><td class="sub" colspan="2">Gross ${formatCurrency(p.gross)} · Refunds ${formatCurrency(p.refunds)}</td></tr>` : ""}`,
    )
    .join("");

  const driverRows = z.driverReconciliation.drivers
    .map(
      (d) => `
      <div class="item">
        <table class="kv-table">
          <tr>
            <td class="bold">${d.driverName} (${d.deliveredCount})</td>
            <td class="right bold">${formatCurrency(d.totalCollected)}</td>
          </tr>
        </table>
        <div class="sub">Cash ${formatCurrency(d.cashCollected)} · UPI ${formatCurrency(d.upiCollected)} · ${
          d.settled ? `Settled (${d.collectedByName})` : "Pending Handover"
        }</div>
      </div>`,
    )
    .join("");

  const gstRows = z.gst.rows
    .map(
      (r) => `
      <tr>
        <td>${r.ratePercent}% (${formatCurrency(r.taxableValue)})</td>
        <td class="right bold">${formatCurrency(r.tax)}</td>
      </tr>`,
    )
    .join("");

  win.document.write(`
    <html><head><title>Z-Report ${escapeHtml(String(z.date))} - ${escapeHtml(z.branch.name)}</title>
    <style>
      @page { size: 80mm auto; margin: 0; }
      * { box-sizing: border-box; color: #000 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      body { font-family: Arial, Helvetica, sans-serif; padding: 3mm 4mm 6mm; color: #000; width: 80mm; max-width: 100%; margin: 0 auto; font-size: 12px; font-weight: 500; line-height: 1.35; }
      .center { text-align: center; }
      .title { font-size: 16px; font-weight: 800; margin: 0; }
      .sub { font-size: 11px; font-weight: 600; margin: 1px 0; }
      .badge { display: inline-block; margin-top: 4px; padding: 2px 8px; border: 1.5px solid #000; border-radius: 4px; font-size: 11px; font-weight: 800; letter-spacing: 0.4px; }
      .divider { border-top: 1.5px solid #000; margin: 7px 0; }
      .kv-table { width: 100%; border-collapse: collapse; }
      .kv-table td { padding: 1.5px 0; font-size: 12px; vertical-align: top; }
      .right { text-align: right; }
      .bold { font-weight: 700; }
      .nowrap { white-space: nowrap; }
      .total-table { width: 100%; border-collapse: collapse; border-top: 1.5px solid #000; margin-top: 4px; }
      .total-table td { padding-top: 4px; font-size: 14px; font-weight: 800; white-space: nowrap; }
      .section-title { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.4px; margin-bottom: 3px; }
      .item { padding: 3px 0; border-bottom: 1px solid #000; break-inside: avoid; }
    </style></head><body>
    <div class="center">
      <p class="title">${z.branch.restaurantName}</p>
      <p class="sub">${z.branch.name}</p>
      ${z.branch.taxNumber ? `<p class="sub">GSTIN/Tax ID: ${z.branch.taxNumber}</p>` : ""}
      <span class="badge">DAY CLOSE Z-REPORT</span>
    </div>

    <div class="divider"></div>
    <table class="kv-table">
      <tr><td>Business Date</td><td class="right bold">${z.date}</td></tr>
      <tr><td>Printed</td><td class="right bold">${printedAt}</td></tr>
      <tr><td>Paid Orders</td><td class="right bold">${z.ordersSummary.paidCount}</td></tr>
      <tr><td>Cancelled Orders</td><td class="right bold">${z.ordersSummary.cancelledCount}</td></tr>
      <tr><td>Gross Sales</td><td class="right bold">${formatCurrency(z.ordersSummary.grossSales)}</td></tr>
      <tr><td>Discounts</td><td class="right bold">${formatCurrency(z.ordersSummary.discounts)}</td></tr>
      <tr><td>Tips</td><td class="right bold">${formatCurrency(z.ordersSummary.tips)}</td></tr>
    </table>

    <div class="divider"></div>
    <div class="section-title">Payment Breakdown (Net)</div>
    <table class="kv-table">
      ${paymentRows || '<tr><td colspan="2">No payments recorded</td></tr>'}
    </table>
    <table class="total-table">
      <tr><td>Total Net Collected</td><td class="right">${formatCurrency(z.totalPaymentsNet)}</td></tr>
    </table>

    <div class="divider"></div>
    <div class="section-title">Cash Drawer (${z.cashDrawer.isClosed ? "CLOSED" : "OPEN"})</div>
    <table class="kv-table">
      <tr><td>Opening Float</td><td class="right bold">${formatCurrency(z.cashDrawer.openingFloat)}</td></tr>
      <tr><td>Cash Sales (Net)</td><td class="right bold">${formatCurrency(z.cashDrawer.cashSales)}</td></tr>
      <tr><td>Cash Expenses</td><td class="right bold">-${formatCurrency(z.cashDrawer.cashExpenses)}</td></tr>
      <tr><td>Expected Cash</td><td class="right bold">${formatCurrency(z.cashDrawer.expectedCash)}</td></tr>
      ${
        z.cashDrawer.isClosed && z.cashDrawer.countedCash !== null
          ? `
            <tr><td>Counted Cash</td><td class="right bold">${formatCurrency(z.cashDrawer.countedCash)}</td></tr>
            <tr><td>Variance</td><td class="right bold">${formatCurrency(z.cashDrawer.variance ?? 0)}</td></tr>
            <tr><td>Closed By</td><td class="right bold">${z.cashDrawer.closedByName ?? ""}</td></tr>`
          : ""
      }
    </table>

    <div class="divider"></div>
    <div class="section-title">Driver COD Reconciliation</div>
    ${driverRows || '<p class="sub">No driver deliveries on this date.</p>'}
    <table class="kv-table" style="margin-top:4px;">
      <tr><td>Driver Cash Total</td><td class="right bold">${formatCurrency(z.driverReconciliation.totalDriverCash)}</td></tr>
      <tr><td>Driver UPI Total</td><td class="right bold">${formatCurrency(z.driverReconciliation.totalDriverUpi)}</td></tr>
      <tr><td>Pending Cash Handover</td><td class="right bold">${formatCurrency(z.driverReconciliation.pendingDriverCashHandover)}</td></tr>
    </table>

    <div class="divider"></div>
    <div class="section-title">GST / Tax Summary</div>
    <table class="kv-table">
      ${gstRows || '<tr><td colspan="2">No taxable sales</td></tr>'}
    </table>
    <table class="total-table">
      <tr><td>Total Tax</td><td class="right">${formatCurrency(z.gst.totalTax)}</td></tr>
    </table>

    <script>window.onload = function() { window.print(); }</script>
    </body></html>
  `);
  win.document.close();
}

export function ZReportTab({ branchId }: { branchId: string | null }) {
  const [date, setDate] = useState(todayIso);
  const [toEmail, setToEmail] = useState("");
  const { data: z, isLoading } = useZReport(branchId, date);
  const emailZ = useEmailZReport(branchId);

  const handleEmail = (e: React.FormEvent) => {
    e.preventDefault();
    emailZ.mutate(
      { date, toEmail },
      {
        onSuccess: () => toast.success("Z-Report emailed!"),
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : "Could not send email"),
      },
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Input
            type="date"
            className="w-44"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          {z && (
            <Button
              type="button"
              variant="outline"
              onClick={() => printZReport(z)}
            >
              <Printer className="h-4 w-4 mr-1.5" />
              Print Z-Report
            </Button>
          )}
        </div>

        <form onSubmit={handleEmail} className="flex items-center gap-2">
          <Input
            type="email"
            className="w-60"
            placeholder="owner@restaurant.com"
            value={toEmail}
            onChange={(e) => setToEmail(e.target.value)}
            required
          />
          <Button type="submit" disabled={emailZ.isPending || !z}>
            <Mail className="h-4 w-4 mr-1.5" />
            {emailZ.isPending ? "Sending…" : "Email Z-Report"}
          </Button>
        </form>
      </div>

      {isLoading || !z ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Orders & Payment Split */}
          <Card className="p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <h3 className="text-base font-semibold text-foreground">
                Sales &amp; Payment Breakdown
              </h3>
              <Badge variant="secondary">
                {z.ordersSummary.paidCount} paid · {z.ordersSummary.cancelledCount} cancelled
              </Badge>
            </div>
            <div className="text-sm divide-y divide-border">
              <div className="flex justify-between py-1.5">
                <span className="text-muted-foreground">Gross Sales</span>
                <span className="font-semibold tabular-nums">{formatCurrency(z.ordersSummary.grossSales)}</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-muted-foreground">Discounts</span>
                <span className="font-semibold tabular-nums">{formatCurrency(z.ordersSummary.discounts)}</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-muted-foreground">Tips</span>
                <span className="font-semibold tabular-nums">{formatCurrency(z.ordersSummary.tips)}</span>
              </div>
              {z.paymentBreakdown.map((p) => (
                <div key={p.method} className="flex justify-between py-1.5">
                  <span className="text-muted-foreground">
                    {p.method} ({p.count})
                    {p.refunds > 0 ? ` · Refunds -${formatCurrency(p.refunds)}` : ""}
                  </span>
                  <span className="font-semibold tabular-nums">{formatCurrency(p.net)}</span>
                </div>
              ))}
              <div className="flex justify-between pt-2 font-bold text-base">
                <span>Total Net Collected</span>
                <span className="tabular-nums">{formatCurrency(z.totalPaymentsNet)}</span>
              </div>
            </div>
          </Card>

          {/* Cash Drawer Closing */}
          <Card className="p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <h3 className="text-base font-semibold text-foreground">
                Cash Drawer Reconciliation
              </h3>
              <Badge variant={z.cashDrawer.isClosed ? "secondary" : "outline"}>
                {z.cashDrawer.isClosed
                  ? `Closed by ${z.cashDrawer.closedByName}`
                  : "Open (Preview)"}
              </Badge>
            </div>
            <div className="text-sm divide-y divide-border">
              <div className="flex justify-between py-1.5">
                <span className="text-muted-foreground">Opening Float</span>
                <span className="font-semibold tabular-nums">{formatCurrency(z.cashDrawer.openingFloat)}</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-muted-foreground">Cash Sales (Net of Cash Refunds)</span>
                <span className="font-semibold tabular-nums">{formatCurrency(z.cashDrawer.cashSales)}</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-muted-foreground">Cash Expenses</span>
                <span className="font-semibold tabular-nums">− {formatCurrency(z.cashDrawer.cashExpenses)}</span>
              </div>
              <div className="flex justify-between py-1.5 font-semibold">
                <span>Expected Cash in Till</span>
                <span className="tabular-nums">{formatCurrency(z.cashDrawer.expectedCash)}</span>
              </div>
              {z.cashDrawer.isClosed && z.cashDrawer.countedCash !== null && (
                <>
                  <div className="flex justify-between py-1.5">
                    <span className="text-muted-foreground">Counted Cash</span>
                    <span className="font-semibold tabular-nums">{formatCurrency(z.cashDrawer.countedCash)}</span>
                  </div>
                  <div className="flex justify-between pt-2 font-bold">
                    <span>Variance</span>
                    <span className="tabular-nums">{formatCurrency(z.cashDrawer.variance ?? 0)}</span>
                  </div>
                </>
              )}
            </div>
          </Card>

          {/* Driver COD Reconciliation */}
          <Card className="p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <h3 className="text-base font-semibold text-foreground">
                Driver COD Reconciliation
              </h3>
              <Badge variant="outline">
                Pending Cash: {formatCurrency(z.driverReconciliation.pendingDriverCashHandover)}
              </Badge>
            </div>
            {z.driverReconciliation.drivers.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">
                No driver deliveries on {z.date}.
              </p>
            ) : (
              <div className="text-sm divide-y divide-border">
                {z.driverReconciliation.drivers.map((d) => (
                  <div key={d.driverId} className="flex items-center justify-between py-2 gap-2">
                    <div>
                      <p className="font-semibold text-foreground">
                        {d.driverName} ({d.deliveredCount} delivered)
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Cash: {formatCurrency(d.cashCollected)} · UPI: {formatCurrency(d.upiCollected)}
                      </p>
                    </div>
                    <Badge variant={d.settled ? "secondary" : "outline"}>
                      {d.settled ? `Settled (${d.collectedByName})` : "Pending Handover"}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* GST Summary */}
          <Card className="p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <h3 className="text-base font-semibold text-foreground">
                GST / Tax Summary
              </h3>
              <Badge variant="secondary">{z.gst.orders} orders</Badge>
            </div>
            <div className="text-sm divide-y divide-border">
              {z.gst.rows.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">
                  No taxable sales on {z.date}.
                </p>
              ) : (
                z.gst.rows.map((r) => (
                  <div key={r.ratePercent} className="flex justify-between py-1.5">
                    <span className="text-muted-foreground">
                      {r.ratePercent}% (Taxable {formatCurrency(r.taxableValue)})
                    </span>
                    <span className="font-semibold tabular-nums">{formatCurrency(r.tax)}</span>
                  </div>
                ))
              )}
              <div className="flex justify-between pt-2 font-bold text-base">
                <span>Total Tax (Taxable: {formatCurrency(z.gst.totalTaxable)})</span>
                <span className="tabular-nums">{formatCurrency(z.gst.totalTax)}</span>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
