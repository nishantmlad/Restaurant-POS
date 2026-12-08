"use client";

import { formatTokenLabel, resolveDeliveryTrackingStage } from "@nodedr-restaurant/types";
import {
  ArrowLeft,
  Bike,
  CheckCircle2,
  ChefHat,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  History,
  MapPin,
  Phone,
  Printer,
  Receipt,
  RefreshCw,
  User,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { CancelOrderDialog, useCanCancelOrders } from "@/components/orders/cancel-order-dialog";
import { ChannelBadge, TypeBadge } from "@/components/orders/channel-badges";
import { DeliveryTracker } from "@/components/orders/delivery-tracker";
import { RefundDialog } from "@/components/orders/refund-dialog";
import { SettleOrderDialog } from "@/components/orders/settle-order-dialog";
import { OrderShareActions } from "@/components/pos/order-share-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { QueryError } from "@/components/ui/query-error";
import { Skeleton } from "@/components/ui/skeleton";
import { hasPermission, useCurrentUser } from "@/hooks/use-auth";
import { useBranch } from "@/hooks/use-branch";
import { useOrder } from "@/hooks/use-orders";
import { usePrintOrderUsb } from "@/hooks/use-print";
import { ApiError } from "@/lib/api";
import { formatCurrency } from "@/lib/format";
import { openReceiptPrint } from "@/lib/print";

function formatAuditAction(action: string): string {
  return action
    .replace(/^order\./, "")
    .replace(/^delivery\./, "Delivery: ")
    .replace(/^kot\./, "Kitchen: ")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function OrderViewPage() {
  const params = useParams<{ id: string }>();
  const orderId = params?.id ?? null;
  const { branchId } = useBranch();
  const { data: order, isLoading, isError, error, refetch, isFetching } = useOrder(branchId, orderId);
  const { data: me } = useCurrentUser();
  const canCancel = useCanCancelOrders();
  const canRefund = hasPermission(me?.user, "refunds.process");
  const printUsb = usePrintOrderUsb(branchId);
  const [settleOpen, setSettleOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-64" />
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-64 lg:col-span-2" />
          <Skeleton className="h-64" />
        </div>
      </div>
    );
  }

  if (isError || !order) {
    return (
      <div className="space-y-4">
        <Link href="/orders" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />
          Back to Orders
        </Link>
        <QueryError error={error} what="the order" onRetry={() => void refetch()} retrying={isFetching} />
      </div>
    );
  }

  const paidSum = order.payments.reduce((s, p) => s + Number(p.amount), 0);
  const refundedSum = (order.refunds ?? []).reduce((s, r) => s + Number(r.amount), 0);
  const refundableRemaining = Math.max(0, Math.round((paidSum - refundedSum) * 100) / 100);
  const totalAmount = Number(order.totalAmount || 0);
  const balanceDue = Math.max(0, Math.round((totalAmount - paidSum) * 100) / 100);

  const downloadInvoicePdf = async () => {
    if (!branchId) return;
    setDownloadingPdf(true);
    try {
      const res = await fetch(
        `/api/v1/orders/${order.id}/invoice.pdf?branchId=${encodeURIComponent(branchId)}`,
        { credentials: "include" },
      );
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.message || "Failed to generate PDF");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `invoice-${order.orderNumber}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`Downloaded invoice-${order.orderNumber}.pdf`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not download Tax Invoice PDF");
    } finally {
      setDownloadingPdf(false);
    }
  };
  const tokenLabel = formatTokenLabel(order.dailyToken, order.orderNumber);
  const customerName = order.customer?.name || order.guestName || "Walk-in guest";
  const phone = order.deliveryPhone || order.customer?.phone || null;
  const trackUrl =
    order.type === "DELIVERY" && typeof window !== "undefined"
      ? `${window.location.origin}/track/${order.id}`
      : "";
  const deliveryStage =
    order.type === "DELIVERY"
      ? resolveDeliveryTrackingStage({
          status: order.status,
          acceptance: order.acceptance,
          deliveryStatus: order.deliveryStatus,
          kotStatuses: order.kots.map((k) => k.status),
        })
      : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <Link
            href="/orders"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Orders
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Order #{order.orderNumber}
            </h1>
            {tokenLabel && (
              <Badge className="bg-primary/15 text-primary border-0 font-bold">
                Token {tokenLabel}
              </Badge>
            )}
            <ChannelBadge channel={order.channel} />
            <TypeBadge type={order.type} />
            <Badge
              variant={order.status === "PAID" ? "default" : order.status === "CANCELLED" ? "destructive" : "secondary"}
            >
              {order.status}
            </Badge>
            {order.type === "DELIVERY" && order.status === "OPEN" && (
              <Badge className="border border-amber-500/40 bg-amber-500/15 font-bold text-amber-800 dark:text-amber-300">
                CASH ON DELIVERY (COD)
              </Badge>
            )}
            {order.type === "KIOSK" && order.status === "OPEN" && (
              <Badge className="border border-amber-500/40 bg-amber-500/15 font-bold text-amber-800 dark:text-amber-300">
                PAY AT COUNTER
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Created {new Date(order.createdAt).toLocaleString()}
            {order.table ? ` · Table ${order.table.name ?? order.table.number}` : ""}
            {order.guestCount ? ` · ${order.guestCount} guests` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void refetch()} disabled={isFetching}>
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          {branchId && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => openReceiptPrint(order.id, branchId)}
            >
              <Printer className="mr-1.5 h-3.5 w-3.5" />
              Print (Browser)
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            disabled={printUsb.isPending}
            onClick={() =>
              printUsb.mutate(
                { orderId: order.id },
                {
                  onSuccess: () => toast.success("Sent to thermal printer"),
                  onError: (err) =>
                    toast.error(
                      err instanceof ApiError ? err.message : "Could not print to the thermal printer",
                      branchId
                        ? {
                            action: {
                              label: "Use browser print",
                              onClick: () => openReceiptPrint(order.id, branchId),
                            },
                          }
                        : undefined,
                    ),
                },
              )
            }
          >
            <Printer className="mr-1.5 h-3.5 w-3.5" />
            {printUsb.isPending ? "Printing…" : "Print (Thermal)"}
          </Button>
          {branchId && (
            <Button
              variant="outline"
              size="sm"
              disabled={downloadingPdf}
              onClick={() => void downloadInvoicePdf()}
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              {downloadingPdf ? "Generating PDF…" : "Tax Invoice PDF"}
            </Button>
          )}
          {order.status === "PAID" && canRefund && refundableRemaining > 0 && (
            <RefundDialog
              branchId={branchId}
              orderId={order.id}
              orderNumber={order.orderNumber}
              maxAmount={refundableRemaining}
              triggerLabel="Process Refund"
            />
          )}
          {(order.status === "OPEN" || order.status === "BILLED") && canCancel && (
            <Button
              variant="outline"
              size="sm"
              className="border-destructive/40 text-destructive hover:bg-destructive/10"
              onClick={() => setCancelOpen(true)}
            >
              <XCircle className="mr-1.5 h-3.5 w-3.5" />
              Cancel Order
            </Button>
          )}
          {order.status === "OPEN" && balanceDue > 0 && (
            <Button size="sm" onClick={() => setSettleOpen(true)}>
              <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
              Collect Payment ({formatCurrency(balanceDue)})
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left 2 columns: Items, Payments, Kitchen & Activity Timeline */}
        <div className="space-y-6 lg:col-span-2">
          {/* Items & Bill Summary */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-foreground">
                <Receipt className="h-4 w-4 text-primary" />
                <h2>Order Items &amp; Bill</h2>
              </div>
              <span className="text-xs text-muted-foreground">
                {order.items.reduce((s, i) => s + i.quantity, 0)} items
              </span>
            </div>

            <div className="divide-y divide-border rounded-lg border border-border">
              {order.items.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-3 px-3.5 py-2.5 text-sm">
                  <div className="space-y-0.5">
                    <p className="font-medium text-foreground">
                      {item.quantity}× {item.nameSnapshot}
                    </p>
                    {item.modifiers.length > 0 && (
                      <p className="text-xs text-muted-foreground">
                        + {item.modifiers.map((m) => m.nameSnapshot).join(", ")}
                      </p>
                    )}
                    {item.kitchenNote && (
                      <p className="text-xs italic text-muted-foreground">Note: {item.kitchenNote}</p>
                    )}
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="font-medium text-foreground">{formatCurrency(item.lineTotal)}</p>
                    <p className="text-[11px] text-muted-foreground">
                      @ {formatCurrency(item.unitPriceSnapshot)}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-1.5 rounded-lg bg-secondary/40 p-3.5 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatCurrency(order.subtotal)}</span>
              </div>
              {Number(order.discountAmount) > 0 && (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                  <span>Discount</span>
                  <span className="tabular-nums">-{formatCurrency(order.discountAmount)}</span>
                </div>
              )}
              {Number(order.loyaltyDiscountAmount) > 0 && (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                  <span>Loyalty ({order.loyaltyPointsRedeemed} pts)</span>
                  <span className="tabular-nums">-{formatCurrency(order.loyaltyDiscountAmount)}</span>
                </div>
              )}
              {Number(order.deliveryFee || 0) > 0 && (
                <div className="flex justify-between text-muted-foreground">
                  <span>Delivery Fee</span>
                  <span className="tabular-nums">{formatCurrency(order.deliveryFee ?? 0)}</span>
                </div>
              )}
              {Number(order.tipAmount) > 0 && (
                <div className="flex justify-between text-muted-foreground">
                  <span>Tip</span>
                  <span className="tabular-nums">{formatCurrency(order.tipAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-muted-foreground">
                <span>Tax</span>
                <span className="tabular-nums">{formatCurrency(order.taxAmount)}</span>
              </div>
              <div className="flex justify-between border-t border-border pt-2 text-base font-bold text-foreground">
                <span>Grand Total</span>
                <span className="tabular-nums">{formatCurrency(order.totalAmount)}</span>
              </div>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Total Paid</span>
                <span className="tabular-nums font-semibold text-foreground">{formatCurrency(paidSum)}</span>
              </div>
              {balanceDue > 0 && (
                <div className="flex justify-between text-xs font-semibold text-amber-700 dark:text-amber-400">
                  <span>Balance Due</span>
                  <span className="tabular-nums">{formatCurrency(balanceDue)}</span>
                </div>
              )}
            </div>
          </Card>

          {/* Payment History */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-foreground">
                <CreditCard className="h-4 w-4 text-primary" />
                <h2>Payment &amp; Refund History</h2>
              </div>
              <Badge variant="outline">
                {order.payments.length} {order.payments.length === 1 ? "payment" : "payments"}
              </Badge>
            </div>

            {order.payments.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No payments recorded yet.
                {order.type === "DELIVERY" && order.status === "OPEN" ? " Marked as Cash on Delivery (COD)." : ""}
              </p>
            ) : (
              <div className="divide-y divide-border rounded-lg border border-border">
                {order.payments.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-sm">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="font-semibold">
                          {p.method}
                        </Badge>
                        {p.reference && (
                          <span className="text-xs font-mono text-muted-foreground">Ref: {p.reference}</span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {new Date(p.createdAt).toLocaleString()}
                        {p.tendered && Number(p.changeGiven || 0) > 0
                          ? ` · Tendered ${formatCurrency(p.tendered)} · Change ${formatCurrency(p.changeGiven ?? 0)}`
                          : ""}
                      </p>
                    </div>
                    <span className="font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {formatCurrency(p.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {order.refunds && order.refunds.length > 0 && (
              <div className="space-y-2 pt-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-destructive">Refunds</p>
                <div className="divide-y divide-border rounded-lg border border-destructive/30 bg-destructive/5">
                  {order.refunds.map((r) => (
                    <div key={r.id} className="flex items-center justify-between gap-2 px-3.5 py-2 text-xs">
                      <div>
                        <p className="font-medium text-foreground">{r.reason}</p>
                        <p className="text-muted-foreground">{new Date(r.createdAt).toLocaleString()}</p>
                      </div>
                      <span className="font-bold text-destructive tabular-nums">
                        -{formatCurrency(r.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>

          {/* Full Order Activity / Audit Timeline */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center gap-2 font-semibold text-foreground">
              <History className="h-4 w-4 text-primary" />
              <h2>Full Order Timeline &amp; History</h2>
            </div>

            <div className="space-y-3">
              {order.kots.map((kot) => (
                <div
                  key={kot.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/20 px-3.5 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <ChefHat className="h-4 w-4 text-primary" />
                    <span className="font-semibold text-foreground">
                      Kitchen Ticket {kot.ticketNumber ? `#${kot.ticketNumber}` : ""}
                      {kot.station?.name ? ` (${kot.station.name})` : ""}
                    </span>
                    <Badge variant="outline">{kot.status}</Badge>
                  </div>
                  <div className="text-muted-foreground space-x-2">
                    {kot.acceptedAt && <span>Accepted {new Date(kot.acceptedAt).toLocaleTimeString()}</span>}
                    {kot.readyAt && <span>· Ready {new Date(kot.readyAt).toLocaleTimeString()}</span>}
                    {kot.servedAt && <span>· Served {new Date(kot.servedAt).toLocaleTimeString()}</span>}
                    <span>· Printed {kot.printedCount}×</span>
                  </div>
                </div>
              ))}

              {order.auditLogs && order.auditLogs.length > 0 ? (
                <div className="relative space-y-3 border-l-2 border-border pl-4 ml-2">
                  {order.auditLogs.map((log) => (
                    <div key={log.id} className="relative text-xs">
                      <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-primary" />
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="font-semibold text-foreground">
                          {formatAuditAction(log.action)}
                        </span>
                        <span className="text-muted-foreground">
                          {new Date(log.createdAt).toLocaleString()}
                        </span>
                      </div>
                      {log.user?.name && (
                        <p className="text-muted-foreground">By {log.user.name}</p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Clock className="h-3.5 w-3.5" />
                  <span>Order placed on {new Date(order.createdAt).toLocaleString()}</span>
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Right column: Customer & Delivery History */}
        <div className="space-y-6">
          <Card className="p-5 space-y-4">
            <div className="flex items-center gap-2 font-semibold text-foreground">
              <User className="h-4 w-4 text-primary" />
              <h2>Customer Details</h2>
            </div>

            <div className="space-y-2 text-sm">
              <p className="font-semibold text-foreground">{customerName}</p>
              {phone && (
                <a href={`tel:${phone}`} className="flex items-center gap-1.5 text-xs text-primary hover:underline">
                  <Phone className="h-3.5 w-3.5" />
                  {phone}
                </a>
              )}
              {order.customer?.email && (
                <p className="text-xs text-muted-foreground">{order.customer.email}</p>
              )}
              {order.deliveryAddress && (
                <div className="flex items-start gap-1.5 text-xs text-muted-foreground pt-1">
                  <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>
                    {order.deliveryAddress}
                    {order.deliveryPincode ? `, ${order.deliveryPincode}` : ""}
                  </span>
                </div>
              )}
              {order.notes && (
                <p className="rounded-lg bg-secondary/40 px-3 py-2 text-xs text-muted-foreground">
                  Note: {order.notes}
                </p>
              )}
            </div>

            {(phone || order.type === "DELIVERY") && (
              <OrderShareActions
                orderId={order.id}
                branchId={branchId}
                orderNumber={order.orderNumber}
                customerName={customerName}
                phone={phone}
                email={order.customer?.email}
                items={order.items}
                totalAmount={order.totalAmount}
                trackUrl={trackUrl}
                compact
              />
            )}
          </Card>

          {order.type === "DELIVERY" && deliveryStage && (
            <Card className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-semibold text-foreground">
                  <Bike className="h-4 w-4 text-primary" />
                  <h2>Delivery History</h2>
                </div>
                <a
                  href={`/track/${order.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  Live Tracker <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              <DeliveryTracker
                stage={deliveryStage}
                driverName={order.driver?.name}
                etaAt={order.deliveryEtaAt}
                deliveredAt={order.deliveredAt}
              />

              <div className="space-y-1.5 border-t border-border pt-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Delivery Status</span>
                  <span className="font-semibold text-foreground">
                    {order.deliveryStatus ?? "UNASSIGNED"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Assigned Driver</span>
                  <span className="font-semibold text-foreground">
                    {order.driver?.name ?? "Not assigned yet"}
                  </span>
                </div>
                {order.deliveryZone && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Zone</span>
                    <span className="font-medium text-foreground">{order.deliveryZone.name}</span>
                  </div>
                )}
                {order.deliveryEtaAt && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Estimated Time</span>
                    <span className="font-medium text-foreground">
                      {new Date(order.deliveryEtaAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                )}
                {order.deliveredAt && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Delivered At</span>
                    <span className="font-medium text-emerald-700 dark:text-emerald-400">
                      {new Date(order.deliveredAt).toLocaleString()}
                    </span>
                  </div>
                )}
              </div>
            </Card>
          )}
        </div>
      </div>

      <SettleOrderDialog
        open={settleOpen}
        onOpenChange={setSettleOpen}
        branchId={branchId}
        order={order}
        onSettled={() => void refetch()}
      />
      <CancelOrderDialog
        branchId={branchId}
        orderId={order.id}
        orderNumber={order.orderNumber}
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        onCancelled={() => void refetch()}
      />
    </div>
  );
}
