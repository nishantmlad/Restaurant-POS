"use client";

import { useEffect, useMemo, useState } from "react";
import { Banknote, CheckCircle2, CreditCard, DollarSign, Printer, QrCode } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCheckoutOrder } from "@/hooks/use-orders";
import {
  getEnabledPaymentMethods,
  usePosPaymentInfo,
  useSettings,
} from "@/hooks/use-settings";
import {
  planSplitPayments,
  SplitPaymentEditor,
  type SplitPaymentRow,
} from "@/components/pos/split-payment-editor";
import { formatCurrency } from "@/lib/format";
import { openReceiptPrint } from "@/lib/print";
import { playPaymentReceived } from "@/lib/celebrate";
import { buildUpiUri } from "@/lib/upi";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { PaymentMethodDto } from "@nodedr-restaurant/types";

interface SettleOrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  branchId: string | null;
  order: {
    id: string;
    orderNumber: string;
    totalAmount: number | string;
    type?: string;
    channel?: string;
    guestName?: string | null;
    deliveryPhone?: string | null;
    customer?: { name?: string | null; phone?: string | null } | null;
  } | null;
  onSettled?: () => void;
}

const METHODS: { key: PaymentMethodDto; label: string; icon: typeof Banknote }[] = [
  { key: "CASH", label: "Cash", icon: Banknote },
  { key: "UPI", label: "UPI QR", icon: QrCode },
  { key: "CARD", label: "Card", icon: CreditCard },
  { key: "OTHER", label: "Other", icon: DollarSign },
];

export function SettleOrderDialog({
  open,
  onOpenChange,
  branchId,
  order,
  onSettled,
}: SettleOrderDialogProps) {
  const [method, setMethod] = useState<PaymentMethodDto>("CASH");
  const [tenderedStr, setTenderedStr] = useState<string>("");
  const [splitPayMode, setSplitPayMode] = useState(false);
  const [splitRows, setSplitRows] = useState<SplitPaymentRow[]>([
    { method: "CASH", amountText: "" },
    { method: "UPI", amountText: "" },
  ]);
  const [printAfter, setPrintAfter] = useState(true);
  const [deliveryName, setDeliveryName] = useState("");
  const [deliveryPhone, setDeliveryPhone] = useState("");

  const checkout = useCheckoutOrder(branchId);
  const { data: settings } = useSettings(branchId);
  const { data: posPayment } = usePosPaymentInfo();
  const enabledMethodKeys = useMemo(
    () => getEnabledPaymentMethods(posPayment ?? settings?.restaurant),
    [posPayment, settings?.restaurant],
  );
  const visibleMethods = useMemo(
    () => METHODS.filter((m) => enabledMethodKeys.includes(m.key)),
    [enabledMethodKeys],
  );

  // Reset payment method, delivery billing details and cash tendered whenever a new order is opened
  useEffect(() => {
    if (open && order) {
      setMethod(enabledMethodKeys[0] ?? "CASH");
      setTenderedStr("");
      setDeliveryName(order.guestName || order.customer?.name || "");
      setDeliveryPhone(order.deliveryPhone || order.customer?.phone || "");
    }
  }, [open, order, enabledMethodKeys]);

  useEffect(() => {
    if (enabledMethodKeys.length > 0 && !enabledMethodKeys.includes(method)) {
      setMethod(enabledMethodKeys[0]);
    }
  }, [enabledMethodKeys, method]);

  useEffect(() => {
    if (enabledMethodKeys.length === 0) return;
    if (splitRows.some((r) => !enabledMethodKeys.includes(r.method))) {
      setSplitRows((prev) =>
        prev.map((r, i) =>
          enabledMethodKeys.includes(r.method)
            ? r
            : { ...r, method: enabledMethodKeys[i % enabledMethodKeys.length] },
        ),
      );
    }
  }, [enabledMethodKeys, splitRows]);

  if (!order) return null;

  const total = Number(order.totalAmount || 0);
  const tendered = parseFloat(tenderedStr) || total;
  const changeDue = Math.max(0, tendered - total);
  const splitPlan = planSplitPayments(splitRows, total);

  const payeeVpa = posPayment?.upiVpa ?? settings?.restaurant.upiVpa;
  const payeeName =
    posPayment?.upiPayeeName ||
    posPayment?.name ||
    settings?.restaurant.upiPayeeName ||
    settings?.restaurant.name ||
    "Restaurant";
  const upiUri =
    method === "UPI" && payeeVpa && total > 0
      ? buildUpiUri({
          vpa: payeeVpa,
          name: payeeName,
          amount: total,
          note: `Order #${order.orderNumber}`,
          ref: order.id,
        })
      : null;

  const isDelivery = order.type === "DELIVERY";
  const deliveryMissing =
    isDelivery && (deliveryName.trim().length < 1 || deliveryPhone.trim().length < 6);

  const handleSettle = async () => {
    if (!branchId || !order) return;
    if (deliveryMissing) {
      toast.error("Customer name and phone number (min 6 digits) are required for delivery billing");
      return;
    }
    try {
      if (total > 0 && splitPayMode && !splitPlan.valid) {
        toast.error(splitPlan.error || "Enter valid split payment amounts");
        return;
      }
      const res = await checkout.mutateAsync({
        orderId: order.id,
        dto: {
          ...(isDelivery
            ? {
                guestName: deliveryName.trim(),
                deliveryPhone: deliveryPhone.trim(),
              }
            : {}),
          payments:
            total <= 0
              ? []
              : splitPayMode
                ? splitPlan.payments
                : [
                    {
                      method,
                      amount: total,
                      tendered: method === "CASH" ? Math.max(total, tendered) : undefined,
                    },
                  ],
          allowPartial: total > 0 && splitPayMode && splitPlan.partial ? true : undefined,
        },
      });

      playPaymentReceived();
      if (splitPayMode && !res.settlement.fullyPaid) {
        toast.success(
          `Part payment recorded — ${formatCurrency(res.settlement.balanceDue)} still due`,
        );
      } else {
        toast.success(`Order #${order.orderNumber} settled successfully!`);
      }

      if (printAfter && res.settlement.fullyPaid) {
        openReceiptPrint(order.id, branchId);
      }

      onOpenChange(false);
      setTenderedStr("");
      setMethod("CASH");
      setSplitPayMode(false);
      setSplitRows([
        { method: "CASH", amountText: "" },
        { method: "UPI", amountText: "" },
      ]);
      onSettled?.();
    } catch (err: any) {
      toast.error(err?.message || "Failed to settle order");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between text-lg font-bold">
            <span>Settle Order #{order.orderNumber}</span>
            <span className="rounded-lg bg-primary/10 px-2 py-0.5 text-sm font-black text-primary">
              {formatCurrency(total)}
            </span>
          </DialogTitle>
          <DialogDescription>
            {order.type || "TAKEOUT"} · {order.channel || "Counter"} — Collect payment to mark this order settled.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {isDelivery && (
            <div className="rounded-xl border border-border/80 bg-secondary/15 p-3 space-y-2">
              <Label className="text-xs font-semibold text-muted-foreground">
                Delivery Customer Details (Required)
              </Label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Input
                  placeholder="Customer name *"
                  value={deliveryName}
                  onChange={(e) => setDeliveryName(e.target.value)}
                />
                <Input
                  placeholder="Phone number *"
                  inputMode="tel"
                  value={deliveryPhone}
                  onChange={(e) => setDeliveryPhone(e.target.value)}
                />
              </div>
              {deliveryMissing && (
                <p className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                  Name and phone number (min 6 digits) are required to bill a delivery order.
                </p>
              )}
            </div>
          )}

          {/* Method selector */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label className="text-xs font-semibold text-muted-foreground">Payment Method</Label>
              {visibleMethods.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSplitPayMode((v) => !v)}
                  className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                >
                  {splitPayMode ? "Single payment" : "+ Split payment (Cash + UPI)"}
                </button>
              )}
            </div>
            {visibleMethods.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
                No payment methods are enabled in Settings → Payment Method.
              </p>
            ) : splitPayMode ? (
              <SplitPaymentEditor
                rows={splitRows}
                onChange={setSplitRows}
                remainingDue={total}
                upiVpa={payeeVpa}
                upiName={payeeName}
                orderId={order.id}
                orderNumber={order.orderNumber}
                enabledMethods={enabledMethodKeys}
              />
            ) : (
              <div
                className="grid gap-2"
                style={{ gridTemplateColumns: `repeat(${visibleMethods.length}, minmax(0, 1fr))` }}
              >
                {visibleMethods.map((m) => {
                  const Icon = m.icon;
                  const active = method === m.key;
                  return (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => setMethod(m.key)}
                      className={cn(
                        "flex flex-col items-center justify-center gap-1.5 rounded-xl border p-2.5 text-xs font-bold transition-all",
                        active
                          ? "border-primary bg-primary/10 text-primary shadow-xs"
                          : "border-border bg-card text-muted-foreground hover:bg-secondary/50",
                      )}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Cash details */}
          {method === "CASH" && !splitPayMode && (
            <div className="rounded-xl border border-border/80 bg-secondary/15 p-3 space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="tendered-input" className="text-xs font-medium">Cash Tendered</Label>
                <span className="text-xs text-muted-foreground">Exact: {formatCurrency(total)}</span>
              </div>
              <Input
                id="tendered-input"
                type="number"
                placeholder={String(total)}
                value={tenderedStr}
                onChange={(e) => setTenderedStr(e.target.value)}
                className="h-10 text-base font-bold"
                autoFocus
              />
              {changeDue > 0 && (
                <div className="flex items-center justify-between rounded-lg bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  <span>Change to Return:</span>
                  <span className="text-sm font-extrabold">{formatCurrency(changeDue)}</span>
                </div>
              )}
            </div>
          )}

          {/* UPI QR Display */}
          {method === "UPI" && !splitPayMode && (
            <div className="flex flex-col items-center justify-center rounded-xl border border-border/80 bg-secondary/15 p-4 text-center">
              {upiUri ? (
                <>
                  <div className="rounded-xl bg-white p-2.5 shadow-sm">
                    <QRCodeSVG value={upiUri} size={150} level="M" />
                  </div>
                  <p className="mt-2 text-xs font-semibold text-muted-foreground">
                    Scan with any UPI App (GPay, PhonePe, Paytm)
                  </p>
                  <p className="text-[11px] font-mono text-muted-foreground">
                    UPI: {payeeVpa}
                  </p>
                </>
              ) : payeeVpa && total <= 0 ? (
                <div className="py-2 text-xs text-muted-foreground">
                  <p className="font-semibold text-foreground">No UPI QR needed</p>
                  <p className="mt-0.5 text-[11px]">Order total is {formatCurrency(total)}.</p>
                </div>
              ) : (
                <div className="py-2 text-xs text-muted-foreground">
                  <p className="font-semibold text-foreground">UPI Payee not configured</p>
                  <p className="mt-0.5 text-[11px]">You can still confirm UPI payment received directly.</p>
                </div>
              )}
            </div>
          )}

          {/* Card / Other notice */}
          {(method === "CARD" || method === "OTHER") && !splitPayMode && (
            <div className="rounded-xl border border-border/80 bg-secondary/15 p-3 text-center text-xs text-muted-foreground">
              Collect {formatCurrency(total)} via Card POS Terminal / Payment machine, then tap Confirm.
            </div>
          )}

          {/* Print receipt toggle */}
          <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
            <input
              type="checkbox"
              checked={printAfter}
              onChange={(e) => setPrintAfter(e.target.checked)}
              className="rounded border-border text-primary focus:ring-primary h-4 w-4"
            />
            <Printer className="h-3.5 w-3.5" />
            <span>Print tax receipt immediately upon settlement</span>
          </label>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={checkout.isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSettle}
            disabled={
              checkout.isPending ||
              deliveryMissing ||
              (total > 0 && visibleMethods.length === 0) ||
              (total > 0 && splitPayMode && !splitPlan.valid)
            }
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
          >
            <CheckCircle2 className="h-4 w-4 mr-1.5" />
            {checkout.isPending
              ? "Settling…"
              : total <= 0
                ? `Complete Order (${formatCurrency(0)})`
                : splitPayMode && splitPlan.partial
                  ? `Record Part Payment (${formatCurrency(splitPlan.applied)})`
                  : `Confirm Payment (${formatCurrency(total)})`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
