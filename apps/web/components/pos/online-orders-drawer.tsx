"use client";

import { useState } from "react";
import { Check, Eye, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useAcceptOrder, useManagedOrders, useRejectOrder, type ManagedOrder } from "@/hooks/use-orders";
import { ApiError } from "@/lib/api";
import { formatCurrency } from "@/lib/format";

function channelLabel(channel?: string) {
  switch (channel) {
    case "SWIGGY":
      return { text: "Swiggy", cls: "bg-orange-500/15 text-orange-700 dark:text-orange-300" };
    case "ZOMATO":
      return { text: "Zomato", cls: "bg-red-500/15 text-red-700 dark:text-red-300" };
    case "URBANPIPER":
      return { text: "UrbanPiper", cls: "bg-purple-500/15 text-purple-700 dark:text-purple-300" };
    case "ONLINE":
      return { text: "QR / Online", cls: "bg-blue-500/15 text-blue-700 dark:text-blue-300" };
    default:
      return { text: channel ?? "Online", cls: "bg-muted text-muted-foreground" };
  }
}

export function OnlineOrdersDrawer({
  branchId,
  open,
  onOpenChange,
  initialOrderId,
  onClearInitialOrder,
}: {
  branchId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialOrderId?: string | null;
  onClearInitialOrder?: () => void;
}) {
  const { data: orders, isLoading } = useManagedOrders(branchId, "pending");
  const accept = useAcceptOrder(branchId);
  const reject = useRejectOrder(branchId);
  const [selected, setSelected] = useState<ManagedOrder | null>(null);

  const pendingOrders = (orders ?? []).filter(
    (o) => o.acceptance === "PENDING" && o.status !== "CANCELLED",
  );
  const activeSelected =
    selected ??
    (initialOrderId ? pendingOrders.find((o) => o.id === initialOrderId) ?? null : null);

  const handleAccept = (orderId: string) => {
    accept.mutate(orderId, {
      onSuccess: () => {
        toast.success("Order accepted and sent to kitchen");
        if (selected?.id === orderId) setSelected(null);
      },
      onError: (err) =>
        toast.error(err instanceof ApiError ? err.message : "Could not accept order"),
    });
  };

  const handleReject = (orderId: string) => {
    reject.mutate(
      { orderId, reason: "Rejected from POS" },
      {
        onSuccess: () => {
          toast.success("Order rejected");
          if (selected?.id === orderId) setSelected(null);
        },
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : "Could not reject order"),
      },
    );
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="flex w-full flex-col sm:max-w-md">
          <SheetHeader className="border-b border-border pb-3">
            <SheetTitle>Online Orders ({pendingOrders.length})</SheetTitle>
          </SheetHeader>

          <div className="flex flex-1 flex-col gap-3 overflow-y-auto py-3">
            {isLoading ? (
              <p className="text-sm text-muted-foreground">Loading online orders…</p>
            ) : pendingOrders.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No pending online orders right now.
              </p>
            ) : (
              pendingOrders.map((order) => {
                const ch = channelLabel(order.channel);
                return (
                  <div
                    key={order.id}
                    className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-3.5 shadow-2xs"
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelected(order)}
                      onKeyDown={(e) => e.key === "Enter" && setSelected(order)}
                      className="flex cursor-pointer items-start justify-between gap-2 text-left"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-sm text-foreground">
                            #{order.orderNumber}
                          </span>
                          <Badge className={ch.cls}>{ch.text}</Badge>
                        </div>
                        <p className="mt-1 truncate text-xs text-muted-foreground">
                          {order.guestName ?? "Guest"} · {order.items.length} items
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-bold text-sm tabular-nums">
                          {formatCurrency(order.totalAmount)}
                        </span>
                        <Eye className="h-3.5 w-3.5 text-muted-foreground" />
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        className="h-8 flex-1 text-xs font-semibold"
                        disabled={accept.isPending || reject.isPending}
                        onClick={() => handleAccept(order.id)}
                      >
                        <Check className="mr-1 h-3.5 w-3.5" />
                        Accept
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 text-xs text-destructive hover:text-destructive"
                        disabled={accept.isPending || reject.isPending}
                        onClick={() => handleReject(order.id)}
                      >
                        <X className="mr-1 h-3.5 w-3.5" />
                        Reject
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </SheetContent>
      </Sheet>

      <Dialog
        open={!!activeSelected}
        onOpenChange={(o) => {
          if (!o) {
            setSelected(null);
            onClearInitialOrder?.();
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <span>#{activeSelected?.orderNumber}</span>
              {activeSelected && (
                <Badge className={channelLabel(activeSelected.channel).cls}>
                  {channelLabel(activeSelected.channel).text}
                </Badge>
              )}
            </DialogTitle>
          </DialogHeader>
          {activeSelected && (
            <>
              <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                <div>
                  Customer: <span className="font-medium text-foreground">{activeSelected.guestName ?? "Guest"}</span>
                </div>
                {(activeSelected as { deliveryAddress?: string | null }).deliveryAddress && (
                  <div>
                    Address:{" "}
                    <span className="font-medium text-foreground">
                      {(activeSelected as { deliveryAddress?: string | null }).deliveryAddress}
                    </span>
                  </div>
                )}
                <div>
                  Payment:{" "}
                  <span className="font-medium text-foreground">
                    {(activeSelected as { paymentStatus?: string | null }).paymentStatus === "PAID" ||
                    String(activeSelected.channel) === "SWIGGY" ||
                    String(activeSelected.channel) === "ZOMATO" ||
                    String(activeSelected.channel) === "URBANPIPER"
                      ? "Prepaid (Online)"
                      : "Pay at Counter / COD"}
                  </span>
                </div>
              </div>
              <div className="flex max-h-64 flex-col divide-y divide-border overflow-y-auto">
                {activeSelected.items.map((it) => (
                  <div key={it.id} className="flex items-center justify-between py-2 text-sm">
                    <span>
                      {it.quantity} × {it.nameSnapshot}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between border-t border-border pt-3 text-base font-bold">
                <span>Total</span>
                <span className="tabular-nums">{formatCurrency(activeSelected.totalAmount)}</span>
              </div>
              <DialogFooter className="gap-2 sm:gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="text-destructive hover:text-destructive"
                  disabled={accept.isPending || reject.isPending}
                  onClick={() => handleReject(activeSelected.id)}
                >
                  Reject
                </Button>
                <Button
                  type="button"
                  disabled={accept.isPending || reject.isPending}
                  onClick={() => handleAccept(activeSelected.id)}
                >
                  Accept Order
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
