"use client";

import {
  Banknote,
  CheckCircle2,
  Clock,
  FileText,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  PackageCheck,
  Phone,
  Printer,
  QrCode,
  RefreshCw,
  Truck,
  XCircle,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  buildGoogleMapsUrl,
  useCreateDeliveryUpiQr,
  useDeliveryActions,
  useDriverSummary,
  useEmailDriverSummary,
  type DeliveryOrder,
  type DeliveryStatus,
  type DeliveryUpiQrSession,
  type DriverSummary,
} from "@/hooks/use-delivery";
import { ApiError } from "@/lib/api";
import { formatCurrency } from "@/lib/format";
import { escapeHtml } from "@/lib/escape-html";
import { cn } from "@/lib/utils";

const errMsg = (e: unknown) =>
  e instanceof ApiError ? e.message : "Something went wrong";

const formatTime = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : "";

function DriverOrderCard({
  order,
  branchId,
  googleMapsEnabled,
  googleMapsRegion,
  upiEnabled,
  onOpenQr,
  completedView = false,
}: {
  order: DeliveryOrder;
  branchId: string | null;
  googleMapsEnabled: boolean;
  googleMapsRegion: string | null;
  upiEnabled: boolean;
  onOpenQr?: (order: DeliveryOrder) => void;
  completedView?: boolean;
}) {
  const { setStatus } = useDeliveryActions(branchId);
  const status = order.deliveryStatus ?? "ASSIGNED";
  const paidSum = (order.payments ?? []).reduce((s, p) => s + Number(p.amount), 0);
  const balanceDue = Math.max(0, Number(order.totalAmount) - paidSum);
  const isPaid = order.status === "PAID" || balanceDue <= 0.009;
  const mapsUrl = googleMapsEnabled
    ? buildGoogleMapsUrl(order.deliveryAddress, order.deliveryPincode, googleMapsRegion)
    : null;

  const paymentMethods = [
    ...new Set((order.payments ?? []).map((p) => p.method)),
  ].join(" + ");

  const move = (next: DeliveryStatus, collectMethod?: "CASH" | "UPI") =>
    setStatus.mutate(
      {
        orderId: order.id,
        status: next,
        ...(collectMethod ? { collectMethod } : {}),
      },
      {
        onSuccess: () => {
          toast.success(
            next === "PICKED_UP"
              ? `Order #${order.orderNumber} picked up`
              : next === "DELIVERED"
                ? collectMethod === "UPI"
                  ? `UPI payment (${formatCurrency(balanceDue)}) recorded & delivered`
                  : collectMethod === "CASH"
                    ? `Cash collected (${formatCurrency(balanceDue)}) & delivered`
                    : `Order #${order.orderNumber} marked delivered`
                : `Order #${order.orderNumber} marked failed`,
          );
        },
        onError: (e) => toast.error(errMsg(e)),
      },
    );

  return (
    <Card className="flex flex-col gap-3 p-4 rounded-2xl border-border shadow-xs">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-base font-bold text-foreground">
              #{order.orderNumber}
            </span>
            <Badge
              variant={status === "PICKED_UP" ? "default" : "secondary"}
              className="text-[11px]"
            >
              {status === "ASSIGNED"
                ? "Ready for pickup"
                : status === "PICKED_UP"
                  ? "Out for delivery"
                  : "Delivered"}
            </Badge>
          </div>
          <p className="mt-0.5 text-sm font-semibold text-foreground truncate">
            {order.guestName ?? "Walk-in / Guest"}
          </p>
        </div>

        <div className="text-right shrink-0">
          <div className="text-base font-extrabold tabular-nums text-foreground">
            {formatCurrency(order.totalAmount)}
          </div>
          {isPaid ? (
            <span className="inline-block rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              PAID {paymentMethods ? `(${paymentMethods})` : ""}
            </span>
          ) : (
            <span className="inline-block rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
              COD · Collect {formatCurrency(balanceDue)}
            </span>
          )}
        </div>
      </div>

      {/* Address block */}
      <div className="rounded-xl bg-muted/40 border border-border/70 p-3 text-sm text-foreground flex items-start gap-2">
        <MapPin className="h-4 w-4 text-primary shrink-0 mt-0.5" />
        <div className="min-w-0 flex-1">
          <p className="leading-snug">
            {order.deliveryAddress ?? "Address not specified"}
            {order.deliveryPincode ? ` · ${order.deliveryPincode}` : ""}
          </p>
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
            {order.deliveryZone && <span>Zone: {order.deliveryZone.name}</span>}
            {order.deliveryEtaAt && !completedView && (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" /> ETA {formatTime(order.deliveryEtaAt)}
              </span>
            )}
            {order.deliveredAt && completedView && (
              <span>Delivered at {formatTime(order.deliveredAt)}</span>
            )}
          </div>
          {order.notes && (
            <p className="mt-1 text-xs italic text-muted-foreground">{order.notes}</p>
          )}
        </div>
      </div>

      {/* 1-tap Call Customer & Open Google Maps */}
      {(order.deliveryPhone || mapsUrl) && (
        <div className="grid grid-cols-2 gap-2">
          {order.deliveryPhone ? (
            <a
              href={`tel:${order.deliveryPhone}`}
              className={cn(
                "inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 text-sm font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300",
                !mapsUrl && "col-span-2",
              )}
            >
              <Phone className="h-4 w-4 shrink-0" />
              <span>Call Customer</span>
            </a>
          ) : null}

          {mapsUrl ? (
            <a
              href={mapsUrl}
              target="_blank"
              rel="noreferrer"
              className={cn(
                "inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-sky-500/40 bg-sky-500/10 px-3 text-sm font-semibold text-sky-700 hover:bg-sky-500/20 dark:text-sky-300",
                !order.deliveryPhone && "col-span-2",
              )}
            >
              <Navigation className="h-4 w-4 shrink-0" />
              <span>Google Maps</span>
            </a>
          ) : null}
        </div>
      )}

      {/* Primary Delivery Status Action */}
      {!completedView && (
        <div className="flex flex-col gap-2 pt-1">
          {status === "ASSIGNED" && (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                className="flex-1 h-11 text-sm font-bold"
                disabled={setStatus.isPending}
                onClick={() => move("PICKED_UP")}
              >
                <Truck className="h-4 w-4 mr-1.5" />
                Picked Up Order
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-11 px-3 text-destructive border-destructive/30 hover:bg-destructive/10"
                disabled={setStatus.isPending}
                onClick={() => move("FAILED")}
                title="Mark delivery failed"
              >
                <XCircle className="h-4 w-4" />
              </Button>
            </div>
          )}

          {status === "PICKED_UP" && isPaid && (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                className="flex-1 h-11 text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
                disabled={setStatus.isPending}
                onClick={() => move("DELIVERED")}
              >
                <CheckCircle2 className="h-4 w-4 mr-1.5" />
                Mark Delivered
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-11 px-3 text-destructive border-destructive/30 hover:bg-destructive/10"
                disabled={setStatus.isPending}
                onClick={() => move("FAILED")}
                title="Mark delivery failed"
              >
                <XCircle className="h-4 w-4" />
              </Button>
            </div>
          )}

          {status === "PICKED_UP" && !isPaid && (
            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  className="h-11 text-xs sm:text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
                  disabled={setStatus.isPending}
                  onClick={() => move("DELIVERED", "CASH")}
                >
                  <Banknote className="h-4 w-4 mr-1 shrink-0" />
                  Cash ({formatCurrency(balanceDue)})
                </Button>
                {upiEnabled ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 text-xs sm:text-sm font-bold border-sky-500/50 bg-sky-500/10 text-sky-800 hover:bg-sky-500/20 dark:text-sky-300"
                    disabled={setStatus.isPending}
                    onClick={() => move("DELIVERED", "UPI")}
                  >
                    <QrCode className="h-4 w-4 mr-1 shrink-0" />
                    UPI Paid
                  </Button>
                ) : (
                  <div />
                )}
              </div>
              <div className="flex items-center gap-2">
                {upiEnabled && onOpenQr && (
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1 h-10 text-xs font-semibold"
                    onClick={() => onOpenQr(order)}
                  >
                    <QrCode className="h-3.5 w-3.5 mr-1.5" />
                    Show Google Pay / UPI QR ({formatCurrency(balanceDue)})
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-10 px-3 text-destructive border-destructive/30 hover:bg-destructive/10"
                  disabled={setStatus.isPending}
                  onClick={() => move("FAILED")}
                  title="Mark delivery failed"
                >
                  <XCircle className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

function DeliveryUpiQrDialog({
  session,
  order,
  branchId,
  onClose,
}: {
  session: DeliveryUpiQrSession;
  order?: DeliveryOrder;
  branchId: string | null;
  onClose: () => void;
}) {
  const { setStatus } = useDeliveryActions(branchId);
  const isAlreadyPaid =
    order?.status === "PAID" && order?.deliveryStatus === "DELIVERED";

  useEffect(() => {
    if (isAlreadyPaid) {
      toast.success(`Payment received & Order #${session.orderNumber} delivered!`);
      const t = setTimeout(onClose, 1400);
      return () => clearTimeout(t);
    }
  }, [isAlreadyPaid, session.orderNumber, onClose]);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Scan &amp; Pay via Google Pay / UPI</DialogTitle>
          <DialogDescription>
            Order #{session.orderNumber} · {formatCurrency(session.amount)}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-3 py-2">
          {isAlreadyPaid ? (
            <div className="flex flex-col items-center gap-2 py-6 text-emerald-600">
              <CheckCircle2 className="h-12 w-12" />
              <p className="text-sm font-bold">Payment Received &amp; Order Delivered</p>
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
                <QRCodeSVG value={session.upiUri} size={200} />
              </div>
              <div className="text-center text-xs text-muted-foreground space-y-0.5">
                <p className="font-semibold text-foreground">{session.payeeName}</p>
                {session.upiVpa && <p className="font-mono">{session.upiVpa}</p>}
                {session.razorpayEnabled && (
                  <p className="text-[11px] text-sky-600 dark:text-sky-400">
                    Waiting for Razorpay webhook confirmation…
                  </p>
                )}
              </div>
            </>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
          {!isAlreadyPaid && (
            <Button
              type="button"
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
              disabled={setStatus.isPending}
              onClick={() =>
                setStatus.mutate(
                  {
                    orderId: session.orderId,
                    status: "DELIVERED",
                    collectMethod: "UPI",
                  },
                  {
                    onSuccess: () => {
                      toast.success(
                        `UPI payment (${formatCurrency(session.amount)}) confirmed & delivered`,
                      );
                      onClose();
                    },
                    onError: (e) => toast.error(errMsg(e)),
                  },
                )
              }
            >
              <CheckCircle2 className="h-4 w-4 mr-1.5" />
              Confirm UPI Paid &amp; Delivered
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EndOfDutyReportDialog({
  summary,
  branchId,
  onClose,
}: {
  summary: DriverSummary;
  branchId: string | null;
  onClose: () => void;
}) {
  const emailMutation = useEmailDriverSummary(branchId);
  const [ownerPhone, setOwnerPhone] = useState("");
  const [toEmail, setToEmail] = useState("");

  const buildReportText = () => {
    const lines = summary.completedToday.map((o) => {
      const cash = (o.payments ?? [])
        .filter((p) => p.method === "CASH")
        .reduce((s, p) => s + Number(p.amount), 0);
      const upi = (o.payments ?? [])
        .filter((p) => p.method === "UPI")
        .reduce((s, p) => s + Number(p.amount), 0);
      const mode = cash > 0 && upi > 0 ? "CASH+UPI" : upi > 0 ? "UPI" : cash > 0 ? "CASH" : "PREPAID";
      return `#${o.orderNumber} (${mode}): ${formatCurrency(o.totalAmount)}`;
    });

    return [
      `${summary.restaurantName} - ${summary.branchName}`,
      `End of Duty Delivery Report (${summary.date})`,
      `Delivery Boy: ${summary.driverName}${summary.driverPhone ? ` (${summary.driverPhone})` : ""}`,
      `Delivered Orders: ${summary.deliveredCountToday}`,
      `Cash Collected: ${formatCurrency(summary.cashCollectedToday)}`,
      `UPI Collected: ${formatCurrency(summary.upiCollectedToday)}`,
      `Total Collection: ${formatCurrency(summary.totalCollectedToday)}`,
      summary.cashSettledToday
        ? `Cash Handover: Settled (${summary.cashSettledToday.collectedByName})`
        : `Cash to Hand Over: ${formatCurrency(summary.cashCollectedToday)}`,
      "",
      ...(lines.length > 0 ? lines : ["No deliveries completed today."]),
    ].join("\n");
  };

  const handlePrint = () => {
    const win = window.open("", "_blank", "width=420,height=680");
    if (!win) {
      toast.error("Please allow popups to print the report");
      return;
    }
    const printedAt = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    const orderRowsHtml = summary.completedToday
      .map((o) => {
        const cash = (o.payments ?? [])
          .filter((p) => p.method === "CASH")
          .reduce((s, p) => s + Number(p.amount), 0);
        const upi = (o.payments ?? [])
          .filter((p) => p.method === "UPI")
          .reduce((s, p) => s + Number(p.amount), 0);
        const mode =
          cash > 0 && upi > 0
            ? "CASH+UPI"
            : upi > 0
              ? "UPI"
              : cash > 0
                ? "CASH"
                : "PREPAID";
        const timeStr = o.deliveredAt ? formatTime(o.deliveredAt) : "";
        return `
          <div class="order-item">
            <table class="kv-table">
              <tr>
                <td class="bold nowrap">#${escapeHtml(o.orderNumber)}</td>
                <td class="bold nowrap right">${formatCurrency(o.totalAmount)}</td>
              </tr>
            </table>
            <div class="order-meta">${escapeHtml(o.guestName ?? "Guest")} · ${mode}${timeStr ? ` · ${timeStr}` : ""}</div>
          </div>`;
      })
      .join("");

    win.document.write(`
      <html><head><title>End of Duty Report - ${escapeHtml(summary.driverName)}</title>
      <style>
        @page { size: 80mm auto; margin: 0; }
        * { box-sizing: border-box; color: #000 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        body { font-family: Arial, Helvetica, sans-serif; padding: 3mm 4mm 6mm; color: #000; width: 80mm; max-width: 100%; margin: 0 auto; font-size: 13px; font-weight: 500; line-height: 1.4; }
        .center { text-align: center; }
        .title { font-size: 18px; font-weight: 800; margin: 0; }
        .sub { font-size: 13px; font-weight: 600; margin: 3px 0; }
        .badge { display: inline-block; margin-top: 6px; padding: 3px 10px; border: 1.5px solid #000; border-radius: 4px; font-size: 12px; font-weight: 800; letter-spacing: 0.4px; }
        .divider { border-top: 1.5px solid #000; margin: 10px 0; }
        .kv-table { width: 100%; border-collapse: collapse; }
        .kv-table td { padding: 2px 0; font-size: 13px; vertical-align: top; }
        .right { text-align: right; }
        .bold { font-weight: 700; }
        .nowrap { white-space: nowrap; }
        .total-table { width: 100%; border-collapse: collapse; border-top: 1.5px solid #000; margin-top: 6px; }
        .total-table td { padding-top: 6px; font-size: 15px; font-weight: 800; white-space: nowrap; }
        .section-title { font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.4px; margin-bottom: 4px; }
        .order-item { padding: 6px 0; border-bottom: 1px solid #000; }
        .order-meta { font-size: 12px; font-weight: 600; margin-top: 2px; }
        .signs-table { width: 100%; border-collapse: collapse; margin-top: 24px; }
        .signs-table td { width: 46%; border-top: 1.5px solid #000; padding-top: 4px; text-align: center; font-size: 12px; font-weight: 700; }
        .signs-table td.spacer { width: 8%; border-top: none; }
      </style></head><body>
      <div class="center">
        <p class="title">${summary.restaurantName}</p>
        <p class="sub">${summary.branchName}</p>
        <span class="badge">END OF DUTY REPORT</span>
      </div>

      <div class="divider"></div>
      <div class="section-title">Delivery Boy Details</div>
      <table class="kv-table">
        <tr><td>Name</td><td class="right bold">${summary.driverName}</td></tr>
        ${summary.driverPhone ? `<tr><td>Phone</td><td class="right bold">${summary.driverPhone}</td></tr>` : ""}
        <tr><td>Duty Date</td><td class="right bold">${summary.date}</td></tr>
        <tr><td>Printed</td><td class="right bold">${printedAt}</td></tr>
      </table>

      <div class="divider"></div>
      <div class="section-title">Collection Summary</div>
      <table class="kv-table">
        <tr><td>Delivered Orders</td><td class="right bold">${summary.deliveredCountToday}</td></tr>
        <tr><td>Cash Collected</td><td class="right bold">${formatCurrency(summary.cashCollectedToday)}</td></tr>
        <tr><td>UPI Collected</td><td class="right bold">${formatCurrency(summary.upiCollectedToday)}</td></tr>
      </table>
      <table class="total-table">
        <tr>
          <td>Total Collection</td>
          <td class="right">${formatCurrency(summary.totalCollectedToday)}</td>
        </tr>
      </table>
      <table class="kv-table" style="margin-top:4px;">
        <tr>
          <td>Cash Status</td>
          <td class="right bold">${
            summary.cashSettledToday
              ? `Settled (${summary.cashSettledToday.collectedByName})`
              : `To Hand Over: ${formatCurrency(summary.cashCollectedToday)}`
          }</td>
        </tr>
      </table>

      <div class="divider"></div>
      <div class="section-title">Delivered Orders (${summary.completedToday.length})</div>
      ${orderRowsHtml || '<p class="sub">No deliveries completed today.</p>'}

      <table class="signs-table">
        <tr>
          <td>Driver Sign</td>
          <td class="spacer"></td>
          <td>Owner / Cashier</td>
        </tr>
      </table>
      <script>window.onload = function() { window.print(); }</script>
      </body></html>
    `);
    win.document.close();
  };

  const whatsappUrl = `https://wa.me/${ownerPhone.replace(/[^\d]/g, "")}?text=${encodeURIComponent(
    buildReportText(),
  )}`;

  const handleEmail = (e: React.FormEvent) => {
    e.preventDefault();
    emailMutation.mutate(toEmail, {
      onSuccess: () => toast.success("End of Duty report emailed!"),
      onError: (err) => toast.error(errMsg(err)),
    });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>End of Duty Report ({summary.date})</DialogTitle>
          <DialogDescription>
            Today&apos;s delivery collection breakdown — Cash, UPI &amp; Total.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Delivery Boy Details */}
          <div className="rounded-xl border border-border bg-card p-3 text-xs space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Delivery Boy</span>
              <span className="font-semibold text-foreground">{summary.driverName}</span>
            </div>
            {summary.driverPhone && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Phone</span>
                <span className="font-medium text-foreground">{summary.driverPhone}</span>
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Branch</span>
              <span className="font-medium text-foreground">{summary.branchName}</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-xl border border-border bg-muted/30 p-3 text-center">
            <div>
              <span className="text-[11px] text-muted-foreground block">Cash</span>
              <span className="text-sm font-bold tabular-nums text-foreground">
                {formatCurrency(summary.cashCollectedToday)}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-muted-foreground block">UPI</span>
              <span className="text-sm font-bold tabular-nums text-foreground">
                {formatCurrency(summary.upiCollectedToday)}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-muted-foreground block">Total</span>
              <span className="text-sm font-extrabold tabular-nums text-primary">
                {formatCurrency(summary.totalCollectedToday)}
              </span>
            </div>
          </div>

          <div className="max-h-40 overflow-y-auto rounded-lg border border-border divide-y divide-border text-xs">
            {summary.completedToday.length > 0 ? (
              summary.completedToday.map((o) => {
                const cash = (o.payments ?? [])
                  .filter((p) => p.method === "CASH")
                  .reduce((s, p) => s + Number(p.amount), 0);
                const upi = (o.payments ?? [])
                  .filter((p) => p.method === "UPI")
                  .reduce((s, p) => s + Number(p.amount), 0);
                const mode = cash > 0 && upi > 0 ? "CASH+UPI" : upi > 0 ? "UPI" : cash > 0 ? "CASH" : "PREPAID";
                return (
                  <div key={o.id} className="flex items-center justify-between px-3 py-2">
                    <div>
                      <span className="font-semibold">#{o.orderNumber}</span>
                      <span className="text-muted-foreground ml-1.5">
                        {o.guestName ?? "Guest"} · {mode}
                      </span>
                    </div>
                    <span className="font-bold tabular-nums">{formatCurrency(o.totalAmount)}</span>
                  </div>
                );
              })
            ) : (
              <p className="p-3 text-center text-muted-foreground">No deliveries completed today.</p>
            )}
          </div>

          <Button type="button" variant="outline" className="w-full" onClick={handlePrint}>
            <Printer className="h-4 w-4 mr-2" />
            Print Report
          </Button>

          <div className="space-y-2 rounded-xl border border-border p-3">
            <Label htmlFor="wa-owner-phone" className="text-xs font-semibold">
              Send via WhatsApp to Owner
            </Label>
            <div className="flex gap-2">
              <Input
                id="wa-owner-phone"
                value={ownerPhone}
                onChange={(e) => setOwnerPhone(e.target.value)}
                placeholder="Owner phone (e.g. 919876543210)"
              />
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex shrink-0 h-9 items-center gap-1.5 rounded-md bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                WhatsApp
              </a>
            </div>
          </div>

          <form onSubmit={handleEmail} className="space-y-2 rounded-xl border border-border p-3">
            <Label htmlFor="report-email" className="text-xs font-semibold">
              Email Report to Owner / Admin
            </Label>
            <div className="flex gap-2">
              <Input
                id="report-email"
                type="email"
                value={toEmail}
                onChange={(e) => setToEmail(e.target.value)}
                placeholder="owner@restaurant.com"
                required
              />
              <Button type="submit" size="sm" disabled={emailMutation.isPending}>
                <Mail className="h-3.5 w-3.5 mr-1.5" />
                {emailMutation.isPending ? "Sending…" : "Email"}
              </Button>
            </div>
          </form>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function DriverMobileView({ branchId }: { branchId: string | null }) {
  const { data: summary, isLoading, refetch, isFetching } = useDriverSummary(branchId);
  const createQr = useCreateDeliveryUpiQr(branchId);
  const [tab, setTab] = useState<"assigned" | "completed">("assigned");
  const [qrSession, setQrSession] = useState<DeliveryUpiQrSession | null>(null);
  const [reportOpen, setReportOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="flex w-full flex-col gap-4">
        <Skeleton className="h-32 w-full rounded-2xl" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Skeleton className="h-56 w-full rounded-2xl" />
          <Skeleton className="h-56 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  const activeOrders = summary?.activeOrders ?? [];
  const completedToday = summary?.completedToday ?? [];
  const googleMapsEnabled = summary?.googleMapsEnabled ?? true;
  const googleMapsRegion = summary?.googleMapsRegion ?? null;
  const upiEnabled = summary?.upiEnabled ?? true;

  const handleOpenQr = (order: DeliveryOrder) => {
    createQr.mutate(order.id, {
      onSuccess: (session) => setQrSession(session),
      onError: (e) => toast.error(errMsg(e)),
    });
  };

  const liveQrOrder = qrSession
    ? [...activeOrders, ...completedToday].find((o) => o.id === qrSession.orderId)
    : undefined;

  return (
    <div className="flex w-full flex-col gap-5 pb-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl lg:text-[32px] font-bold tracking-tight text-foreground">
            My Deliveries
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Assigned orders &amp; end-of-shift Cash / UPI collection summary
          </p>
        </div>
        <div className="flex items-center gap-2">
          {summary && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setReportOpen(true)}
              className="h-9 px-3"
            >
              <FileText className="h-3.5 w-3.5 mr-1.5" />
              End of Duty Report
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="h-9 px-3"
          >
            <RefreshCw className={cn("h-3.5 w-3.5 mr-1.5", isFetching && "animate-spin")} />
            Refresh
          </Button>
        </div>
      </div>

      {/* COD Settlement Summary (single card on mobile, 3-column KPI cards on laptop/desktop) */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <Card className="rounded-2xl border-amber-500/30 bg-amber-500/5 p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300">
              <Banknote className="h-4 w-4 shrink-0" />
              End of Shift COD Cash to Hand Over
            </div>
            {summary?.cashSettledToday ? (
              <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-[11px] shrink-0">
                Settled
              </Badge>
            ) : (
              <Badge variant="secondary" className="text-[11px] shrink-0">
                {summary?.deliveredCountToday ?? 0} delivered today
              </Badge>
            )}
          </div>
          <div className="text-3xl font-extrabold tabular-nums text-foreground">
            {formatCurrency(summary?.totalCodCashToHandOver ?? 0)}
          </div>
          <div className="grid grid-cols-3 gap-2 border-t border-amber-500/20 pt-2.5 text-xs md:hidden">
            <div>
              <span className="text-muted-foreground block">Cash</span>
              <span className="font-bold text-sm tabular-nums text-foreground">
                {formatCurrency(summary?.cashCollectedToday ?? 0)}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground block">UPI</span>
              <span className="font-bold text-sm tabular-nums text-foreground">
                {formatCurrency(summary?.upiCollectedToday ?? 0)}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground block">Pending COD</span>
              <span className="font-bold text-sm tabular-nums text-foreground">
                {formatCurrency(summary?.pendingCodToCollect ?? 0)}
              </span>
            </div>
          </div>
        </Card>

        <Card className="hidden md:flex rounded-2xl border-border p-4 flex-col justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Today&apos;s Collection (Cash + UPI)
          </span>
          <div className="text-3xl font-extrabold tabular-nums text-foreground">
            {formatCurrency(summary?.totalCollectedToday ?? 0)}
          </div>
          <span className="text-xs text-muted-foreground">
            Cash: <strong>{formatCurrency(summary?.cashCollectedToday ?? 0)}</strong> · UPI:{" "}
            <strong>{formatCurrency(summary?.upiCollectedToday ?? 0)}</strong>
          </span>
        </Card>

        <Card className="hidden md:flex rounded-2xl border-border p-4 flex-col justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Pending COD &amp; Active Orders
          </span>
          <div className="text-3xl font-extrabold tabular-nums text-foreground">
            {formatCurrency(summary?.pendingCodToCollect ?? 0)}
          </div>
          <span className="text-xs text-muted-foreground">
            {activeOrders.length} active · {summary?.deliveredCountToday ?? 0} delivered today
          </span>
        </Card>
      </div>

      {/* Tabs */}
      <div className="grid w-full grid-cols-2 gap-2 rounded-xl bg-muted/60 p-1 sm:inline-grid sm:w-auto sm:self-start">
        <button
          type="button"
          onClick={() => setTab("assigned")}
          className={cn(
            "flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition-colors",
            tab === "assigned"
              ? "bg-background text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Truck className="h-4 w-4" />
          Assigned ({activeOrders.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("completed")}
          className={cn(
            "flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition-colors",
            tab === "completed"
              ? "bg-background text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <PackageCheck className="h-4 w-4" />
          Completed ({completedToday.length})
        </button>
      </div>

      {/* Orders List (1 col on mobile, 2 cols on tablet/laptop, 3 cols on wide desktop) */}
      {tab === "assigned" ? (
        activeOrders.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {activeOrders.map((order) => (
              <DriverOrderCard
                key={order.id}
                order={order}
                branchId={branchId}
                googleMapsEnabled={googleMapsEnabled}
                googleMapsRegion={googleMapsRegion}
                upiEnabled={upiEnabled}
                onOpenQr={handleOpenQr}
              />
            ))}
          </div>
        ) : (
          <Card className="p-8 text-center text-sm text-muted-foreground rounded-2xl">
            No orders currently assigned to you.
          </Card>
        )
      ) : completedToday.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {completedToday.map((order) => (
            <DriverOrderCard
              key={order.id}
              order={order}
              branchId={branchId}
              googleMapsEnabled={googleMapsEnabled}
              googleMapsRegion={googleMapsRegion}
              upiEnabled={upiEnabled}
              completedView
            />
          ))}
        </div>
      ) : (
        <Card className="p-8 text-center text-sm text-muted-foreground rounded-2xl">
          No deliveries completed today yet.
        </Card>
      )}

      {qrSession && (
        <DeliveryUpiQrDialog
          session={qrSession}
          order={liveQrOrder}
          branchId={branchId}
          onClose={() => setQrSession(null)}
        />
      )}

      {reportOpen && summary && (
        <EndOfDutyReportDialog
          summary={summary}
          branchId={branchId}
          onClose={() => setReportOpen(false)}
        />
      )}
    </div>
  );
}
