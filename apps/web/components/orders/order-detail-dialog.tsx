"use client";

import { resolveDeliveryTrackingStage } from "@nodedr-restaurant/types";
import { Check, CheckCircle2, Copy, ExternalLink, MessageCircle, Pencil, Phone, Printer, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { StatusNote, useNoteToast } from "@/components/ui/status-note";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { ChannelBadge, TypeBadge } from "@/components/orders/channel-badges";
import { DeliveryTracker } from "@/components/orders/delivery-tracker";
import { OrderShareActions } from "@/components/pos/order-share-actions";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { CancelOrderDialog, useCanCancelOrders } from "@/components/orders/cancel-order-dialog";
import { EditBillDialog } from "@/components/orders/edit-bill-dialog";
import { ReasonDialog } from "@/components/orders/reason-dialog";
import { SettleOrderDialog } from "@/components/orders/settle-order-dialog";
import { hasPermission, useCurrentUser } from "@/hooks/use-auth";
import { useAcceptOrder, useOrder, useRejectOrder } from "@/hooks/use-orders";
import { usePrintOrderUsb } from "@/hooks/use-print";
import { ApiError } from "@/lib/api";
import { openReceiptPrint } from "@/lib/print";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

const CANCEL_SOURCE_LABEL = {
  STAFF: "Cancelled by staff",
  CUSTOMER: "Cancelled at the guest's request",
  KITCHEN_REJECTED: "Rejected by the kitchen",
  ONLINE_DECLINED: "Declined when it came in",
} as const;

export function OrderDetailDialog({
  branchId,
  orderId,
  open,
  onOpenChange,
}: {
  branchId: string | null;
  orderId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { data: order, isLoading } = useOrder(branchId, open ? orderId : null);
  const accept = useAcceptOrder(branchId);
  const reject = useRejectOrder(branchId);
  const { note, clear: clearNote, toast } = useNoteToast();
  const canCancelRole = useCanCancelOrders();
  const { data: me } = useCurrentUser();
  const canEditRole = hasPermission(me?.user, "orders.edit");
  const canAnswer = hasPermission(me?.user, "orders.accept");
  const printUsb = usePrintOrderUsb(branchId);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [declineOpen, setDeclineOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [settleOpen, setSettleOpen] = useState(false);
  const customerName = order?.guestName ?? order?.customer?.name ?? "Walk-in guest";
  const pending = order?.status === "OPEN" && order?.acceptance === "PENDING";
  const canCancel = order?.status === "OPEN" && !pending;
  const run = (fn: () => Promise<unknown>, done: string) =>
    fn().then(
      () => {
        toast.success(done);
        onOpenChange(false);
      },
      (err: unknown) => toast.error(err instanceof Error ? err.message : "Something went wrong"),
    );
  const phone = order?.deliveryPhone ?? order?.customer?.phone ?? null;
  const waHref = phone
    ? `https://wa.me/${phone.replace(/[^\d]/g, "")}?text=${encodeURIComponent(
        `Hi, this is regarding your order #${order?.orderNumber}.`,
      )}`
    : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2 pr-6">
            {order ? `Order #${order.orderNumber}` : "Order details"}
            {order && <ChannelBadge channel={order.channel} />}
            {order && (
              <Link
                href={`/orders/${order.id}`}
                onClick={() => onOpenChange(false)}
                className="ml-auto inline-flex items-center gap-1 rounded-md border border-border px-2 py-0.5 text-xs font-medium text-primary hover:bg-secondary"
              >
                Full History <ExternalLink className="h-3 w-3" />
              </Link>
            )}
          </DialogTitle>
        </DialogHeader>
        <StatusNote note={note} onClear={clearNote} />

        {isLoading || !order ? (
          <div className="flex flex-col gap-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-8 rounded-lg" />
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-4 text-sm">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <TypeBadge type={order.type} />
              <Badge variant="secondary" className="font-normal">
                {pending
                  ? "Awaiting acceptance"
                  : order.acceptance === "REJECTED"
                    ? "Rejected"
                    : order.status === "OPEN" && order.type === "KIOSK"
                      ? "Awaiting counter payment"
                      : order.status}
              </Badge>
              {order.type === "DELIVERY" && order.status === "OPEN" && (
                <Badge className="border border-amber-500/40 bg-amber-500/15 font-bold text-amber-800 hover:bg-amber-500/20 dark:text-amber-300">
                  CASH ON DELIVERY (COD)
                </Badge>
              )}
              {order.type === "DELIVERY" && order.status === "PAID" && (
                <Badge className="border border-emerald-500/40 bg-emerald-500/15 font-bold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300">
                  PAID
                </Badge>
              )}
              {order.type === "KIOSK" && order.status === "OPEN" && (
                <Badge className="border border-amber-500/40 bg-amber-500/15 font-bold text-amber-800 hover:bg-amber-500/20 dark:text-amber-300">
                  PAY AT COUNTER
                </Badge>
              )}
              {order.type === "KIOSK" && order.status === "PAID" && (
                <Badge className="border border-emerald-500/40 bg-emerald-500/15 font-bold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300">
                  PAID
                </Badge>
              )}
              {order.type === "KIOSK" && /Takeaway|Dine-in/i.test(order.notes ?? "") && (
                <Badge variant="outline" className="font-semibold text-foreground">
                  {/Takeaway/i.test(order.notes ?? "") ? "Takeaway" : "Dine-in"}
                </Badge>
              )}
              {order.table && (
                <span>Table {order.table.name ?? order.table.number}</span>
              )}
            </div>

            {order.type === "DELIVERY" && (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Delivery Tracking
                  </span>
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                      onClick={async () => {
                        const url = `${window.location.origin}/track/${order.id}`;
                        try {
                          await navigator.clipboard.writeText(url);
                          toast.success("Tracking link copied");
                        } catch {
                          toast.error("Could not copy link");
                        }
                      }}
                    >
                      <Copy className="h-3 w-3" /> Copy link
                    </button>
                    <a
                      href={`/track/${order.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground"
                    >
                      <ExternalLink className="h-3 w-3" /> Open
                    </a>
                  </div>
                </div>
                <DeliveryTracker
                  compact
                  stage={resolveDeliveryTrackingStage({
                    status: order.status,
                    acceptance: order.acceptance,
                    deliveryStatus: order.deliveryStatus,
                    kotStatuses: order.kots.map((k) => k.status),
                  })}
                  driverName={order.driver?.name}
                  etaAt={order.deliveryEtaAt}
                  deliveredAt={order.deliveredAt}
                  cancelReason={order.cancelReason}
                />
              </div>
            )}

            <div className="flex flex-col gap-1">
              <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Items
              </div>
              <div className="flex flex-col divide-y divide-border rounded-lg border border-border">
                {order.items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2 px-3 py-2">
                    <div className="flex flex-col">
                      <span className="font-medium text-foreground">
                        {item.quantity}× {item.nameSnapshot}
                      </span>
                      {item.modifiers.length > 0 && (
                        <span className="text-xs text-muted-foreground">
                          {item.modifiers.map((m) => m.nameSnapshot).join(", ")}
                        </span>
                      )}
                    </div>
                    <span className="tabular-nums text-foreground">
                      {formatCurrency(item.lineTotal)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1 rounded-lg bg-secondary/40 px-3 py-2">
              <div className="flex items-center justify-between text-muted-foreground">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatCurrency(order.subtotal)}</span>
              </div>
              <div className="flex items-center justify-between text-muted-foreground">
                <span>Tax</span>
                <span className="tabular-nums">{formatCurrency(order.taxAmount)}</span>
              </div>
              <div className="flex items-center justify-between font-medium text-foreground">
                <span>Total</span>
                <span className="tabular-nums">{formatCurrency(order.totalAmount)}</span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Customer
              </div>
              <span className="font-medium text-foreground">{customerName}</span>
              {order.deliveryAddress && (
                <span className="text-xs text-muted-foreground">
                  Address: {order.deliveryAddress}
                  {order.deliveryPincode ? `, ${order.deliveryPincode}` : ""}
                </span>
              )}
              {phone ? (
                <>
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <Phone className="h-4 w-4" /> {phone}
                  </span>
                  <div className="flex gap-2">
                    <a href={`tel:${phone}`} className={cn(buttonVariants({ size: "sm" }), "flex-1")}>
                      <Phone className="mr-1.5 h-4 w-4" /> Call
                    </a>
                  </div>
                  <OrderShareActions
                    orderId={order.id}
                    branchId={branchId}
                    orderNumber={order.orderNumber}
                    customerName={customerName}
                    phone={phone}
                    items={order.items}
                    totalAmount={order.totalAmount}
                    trackUrl={
                      order.type === "DELIVERY" && typeof window !== "undefined"
                        ? `${window.location.origin}/track/${order.id}`
                        : ""
                    }
                    compact
                  />
                </>
              ) : (
                <p className="text-xs text-muted-foreground">No phone number on file.</p>
              )}
            </div>

            {order.type === "DELIVERY" && order.status === "OPEN" && (
              <div className="rounded-xl border-2 border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-center text-sm font-extrabold tracking-wide text-amber-800 dark:text-amber-300">
                CASH ON DELIVERY (COD) · Collect {formatCurrency(order.totalAmount)}
              </div>
            )}

            {order.type === "KIOSK" && order.status === "OPEN" && (
              <div className="rounded-xl border-2 border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-center text-sm font-extrabold tracking-wide text-amber-800 dark:text-amber-300">
                PAY AT COUNTER · Collect {formatCurrency(order.totalAmount)}
              </div>
            )}

            {(() => {
              const cleanNote = (order.notes ?? "")
                .replace(/·?\s*\[COD\]/g, "")
                .replace(/^Kiosk\s*·\s*(Takeaway|Dine-in)\s*/i, "")
                .trim();
              if (!cleanNote) return null;
              return (
                <p className="rounded-lg bg-secondary/40 px-3 py-2 text-xs text-muted-foreground">
                  Note: {cleanNote}
                </p>
              );
            })()}

            {pending && canAnswer && (
              <div className="flex gap-2">
                <Button
                  className="h-11 flex-1"
                  disabled={accept.isPending}
                  onClick={() => run(() => accept.mutateAsync(order.id), "Order accepted — sent to the kitchen")}
                >
                  <Check className="mr-1.5 h-4 w-4" /> Accept order
                </Button>
                <Button variant="destructive" className="h-11 flex-1" onClick={() => setDeclineOpen(true)}>
                  <X className="mr-1.5 h-4 w-4" /> Decline
                </Button>
              </div>
            )}
            {pending && !canAnswer && (
              <p className="rounded-lg bg-secondary/40 px-3 py-2 text-xs text-muted-foreground">
                Waiting for someone with permission to accept or decline orders.
              </p>
            )}
            {order.status === "CANCELLED" && (
              <p className="rounded-lg bg-secondary/40 px-3 py-2 text-xs text-muted-foreground">
                {CANCEL_SOURCE_LABEL[order.cancelSource ?? "STAFF"]}
                {order.cancelReason ? `: ${order.cancelReason}` : ""}
              </p>
            )}
            {order.status === "PAID" && (
              <div className="flex flex-col gap-2 pt-1">
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={() => branchId && openReceiptPrint(order.id, branchId)}
                  >
                    <Printer className="mr-1.5 h-4 w-4" /> Print GST bill
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    disabled={printUsb.isPending}
                    onClick={() => {
                      if (!branchId) return;
                      printUsb.mutate(
                        {
                          orderId: order.id,
                          drawer: order.payments?.some((p) => p.method === "CASH"),
                        },
                        {
                          onSuccess: () => toast.success("Printed to thermal printer"),
                          onError: (err) =>
                            toast.error(
                              err instanceof ApiError
                                ? err.message
                                : "Could not print to thermal printer",
                              {
                                action: branchId
                                  ? {
                                      label: "Use browser print",
                                      onClick: () => openReceiptPrint(order.id, branchId),
                                    }
                                  : undefined,
                              },
                            ),
                        },
                      );
                    }}
                  >
                    <Printer className="mr-1.5 h-4 w-4" /> {printUsb.isPending ? "Printing…" : "Thermal print"}
                  </Button>
                </div>
                <p className="rounded-lg bg-secondary/40 px-3 py-2 text-xs text-muted-foreground">
                  This bill is paid. To correct it, issue a refund from the Dashboard — paid bills are never edited in place.
                </p>
              </div>
            )}
            {order.status === "OPEN" && !pending && (
              <>
                <Button
                  type="button"
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-10 shadow-sm"
                  onClick={() => setSettleOpen(true)}
                >
                  <CheckCircle2 className="mr-1.5 h-4 w-4" /> Collect Payment & Settle Bill ({formatCurrency(order.totalAmount)})
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full text-xs text-muted-foreground"
                  onClick={() => branchId && openReceiptPrint(order.id, branchId)}
                >
                  <Printer className="mr-1.5 h-3.5 w-3.5" /> Print bill / check (provisional)
                </Button>
              </>
            )}
            {canCancel && (
              <div className="flex gap-2">
                {canEditRole && (
                  <Button variant="outline" className="flex-1" onClick={() => setEditOpen(true)}>
                    <Pencil className="mr-1.5 h-4 w-4" /> Edit bill
                  </Button>
                )}
                {canCancelRole ? (
                  <Button variant="destructive" className="flex-1" onClick={() => setCancelOpen(true)}>
                    <X className="mr-1.5 h-4 w-4" /> Cancel order
                  </Button>
                ) : (
                  <p className="flex-1 self-center text-xs text-muted-foreground">
                    Cancelling needs a manager — ask one to cancel this order.
                  </p>
                )}
              </div>
            )}
            {order && (
              <>
                <SettleOrderDialog
                  open={settleOpen}
                  onOpenChange={setSettleOpen}
                  branchId={branchId}
                  order={order}
                  onSettled={() => {
                    onOpenChange(false);
                  }}
                />
                <CancelOrderDialog
                  branchId={branchId}
                  orderId={order.id}
                  orderNumber={order.orderNumber}
                  open={cancelOpen}
                  onOpenChange={setCancelOpen}
                  onCancelled={() => {
                    onOpenChange(false);
                  }}
                />
                <EditBillDialog branchId={branchId} orderId={order.id} open={editOpen} onOpenChange={setEditOpen} />
                <ReasonDialog
                  open={declineOpen}
                  onOpenChange={setDeclineOpen}
                  title={`Decline order #${order.orderNumber}?`}
                  description="The guest's order is not made. It stays in History with your reason and name, and nothing is charged."
                  reasons={["Closing soon", "Out of stock", "Too busy", "Outside delivery area"]}
                  confirmLabel="Decline order"
                  keepLabel="Go back"
                  onSubmit={(reason) =>
                    reject.mutateAsync({ orderId: order.id, reason }).then(() => {
                      toast.success("Order declined");
                      onOpenChange(false);
                    })
                  }
                />
              </>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
