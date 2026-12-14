"use client";

import { kitchenProgress, type PaymentMethodDto } from "@nodedr-restaurant/types";
import {
  ArrowLeft,
  CheckCircle2,
  ChefHat,
  Pencil,
  Printer,
} from "lucide-react";
import { OrderShareActions } from "@/components/pos/order-share-actions";
import { uuid } from "@/lib/uuid";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { StatusNote, useNoteToast } from "@/components/ui/status-note";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { QueryError } from "@/components/ui/query-error";
import { PaymentMethodButtons } from "@/components/pos/payment-method-buttons";
import {
  planSplitPayments,
  SplitPaymentEditor,
  type SplitPaymentRow,
} from "@/components/pos/split-payment-editor";
import { CustomerPicker } from "@/components/pos/customer-picker";
import type { Customer } from "@/hooks/use-customers";
import { lookupGiftCard } from "@/hooks/use-gift-cards";
import { CancelOrderDialog, useCanCancelOrders } from "@/components/orders/cancel-order-dialog";
import { EditBillDialog } from "@/components/orders/edit-bill-dialog";
import { hasPermission, useCurrentUser } from "@/hooks/use-auth";
import {
  useBillPreview,
  useCheckoutOrder,
  useOrder,
  type BillPreview,
  type CheckoutResult,
  type CreatedOrder,
} from "@/hooks/use-orders";
import { usePrintKot, usePrintOrderUsb, type PrintJobResult } from "@/hooks/use-print";
import {
  getEnabledPaymentMethods,
  usePosPaymentInfo,
  useSettings,
} from "@/hooks/use-settings";
import { api, ApiError } from "@/lib/api";
import { discountSummary, parseMoney, planPayment } from "@/lib/bill";
import { formatCurrency } from "@/lib/format";
import { publishDisplay, subscribeDisplayRequests } from "@/lib/customer-display";
import { playPaymentReceived } from "@/lib/celebrate";
import { buildUpiUri } from "@/lib/upi";
import { QRCodeSVG } from "qrcode.react";
import { openKotPrint, openReceiptPrint } from "@/lib/print";
import { round2 } from "@/lib/pricing-preview";

const METHODS: PaymentMethodDto[] = ["CASH", "CARD", "UPI", "OTHER"];

const KITCHEN_LABEL: Record<string, string> = {
  NEW: "Waiting for the kitchen",
  ACCEPTED: "Kitchen accepted",
  PREPARING: "Being prepared",
  READY: "Ready to serve",
  SERVED: "Served",
};

/** Re-evaluates a value after the user has stopped changing it for `ms`. */
function useDebounced<T>(value: T, ms = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

export function CheckoutPanel({
  order: orderSnapshot,
  branchId,
  initialCustomer = null,
  onDone,
}: {
  order: CreatedOrder;
  branchId: string | null;
  initialCustomer?: Customer | null;
  onDone: () => void;
}) {
  // The order passed in is a snapshot from when it was sent; the live copy
  // carries edits (removed lines, new totals), payments already taken, the
  // kitchen's progress, and a cancel/pay by someone else.
  const { data: live } = useOrder(branchId, orderSnapshot.id);
  const order: CreatedOrder = live
    ? {
        ...orderSnapshot,
        type: live.type,
        guestName: live.guestName,
        deliveryAddress: live.deliveryAddress,
        deliveryPincode: live.deliveryPincode,
        deliveryPhone: live.deliveryPhone,
        customer: live.customer,
        subtotal: live.subtotal,
        taxAmount: live.taxAmount,
        totalAmount: live.totalAmount,
        status: live.status,
      }
    : orderSnapshot;
  const [method, setMethod] = useState<PaymentMethodDto>("CASH");
  const [amountText, setAmountText] = useState("");
  const [splitPayMode, setSplitPayMode] = useState(false);
  const [splitRows, setSplitRows] = useState<SplitPaymentRow[]>([
    { method: "CASH", amountText: "" },
    { method: "UPI", amountText: "" },
  ]);
  const [discountPercent, setDiscountPercent] = useState("0");
  const [tipAmount, setTipAmount] = useState("0");
  const [pointsToRedeem, setPointsToRedeem] = useState("0");
  const [giftCardCode, setGiftCardCode] = useState("");
  const [giftCardBalance, setGiftCardBalance] = useState<number | null>(null);
  const [checkingGiftCard, setCheckingGiftCard] = useState(false);
  const [splitCount, setSplitCount] = useState("1");
  const [customer, setCustomer] = useState<Customer | null>(initialCustomer);
  const [billingName, setBillingName] = useState<string | null>(null);
  const [billingPhone, setBillingPhone] = useState<string | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState("");
  const checkout = useCheckoutOrder(branchId);
  const { note, clear: clearNote, toast } = useNoteToast();
  const canCancelRole = useCanCancelOrders();
  const { data: me } = useCurrentUser();
  const canEditRole = hasPermission(me?.user, "orders.edit");
  const canDiscount = hasPermission(me?.user, "discounts.apply");
  const [cancelOpen, setCancelOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [codConfirmed, setCodConfirmed] = useState(false);
  const [codPending, setCodPending] = useState(false);
  const printUsb = usePrintOrderUsb(branchId);
  const printKot = usePrintKot(branchId);
  const onPrinted = (r: PrintJobResult) =>
    r.unsupportedChars?.length
      ? toast.warning(`Sent, but ${r.unsupportedChars.join(" ")} cannot be printed by this printer's code page. Use browser print for the full text.`)
      : toast.success("Sent to the thermal printer");
  // First print sends only tickets not yet printed. If they already went out
  // (e.g. a double tap or retry) the server refuses to print a duplicate and we
  // offer an explicit, REPRINT-stamped copy instead.
  const printKotNow = (reprint: boolean) =>
    printKot.mutate(
      { orderId: order.id, reprint },
      {
        onSuccess: (r) => {
          onPrinted(r);
          if (reprint) toast.success("Reprint sent — marked REPRINT on paper");
        },
        onError: (err) => {
          if (err instanceof ApiError && err.code === "ALREADY_PRINTED") {
            toast.info("The kitchen ticket was already printed", {
              action: { label: "Print a REPRINT", onClick: () => printKotNow(true) },
            });
            return;
          }
          toast.error(err instanceof ApiError ? err.message : "Could not print to the kitchen printer", {
            action: branchId
              ? { label: "Use browser print", onClick: () => openKotPrint(order.id, branchId) }
              : undefined,
          });
        },
      },
    );
  const [completed, setCompleted] = useState<CheckoutResult | null>(null);
  const [autoPrintType, setAutoPrintType] = useState<"auto" | "thermal" | "browser" | "off">(() => {
    if (typeof window === "undefined") return "auto";
    const saved = localStorage.getItem("pos_auto_print_type");
    if (saved === "thermal" || saved === "browser" || saved === "off" || saved === "auto") {
      return saved;
    }
    return "auto";
  });

  const handleAutoPrintChange = (type: "auto" | "thermal" | "browser" | "off") => {
    setAutoPrintType(type);
    if (typeof window !== "undefined") {
      localStorage.setItem("pos_auto_print_type", type);
    }
  };

  const triggerAutoPrint = (completedResult: CheckoutResult) => {
    if (autoPrintType === "off") return;

    const isCash = completedResult.payments?.some((p) => p.method === "CASH");

    if (autoPrintType === "browser") {
      if (branchId) {
        openReceiptPrint(completedResult.id, branchId);
      }
      return;
    }

    if (autoPrintType === "thermal") {
      printUsb.mutate(
        { orderId: completedResult.id, drawer: isCash },
        {
          onSuccess: (r) => {
            onPrinted(r);
          },
          onError: (err) => {
            toast.error(err instanceof ApiError ? err.message : "Could not print to thermal printer");
          },
        },
      );
      return;
    }

    // Default "auto": try direct thermal printer first; if not reachable / fails, automatically open browser print dialog
    printUsb.mutate(
      { orderId: completedResult.id, drawer: isCash },
      {
        onSuccess: (r) => {
          onPrinted(r);
        },
        onError: () => {
          if (branchId) {
            openReceiptPrint(completedResult.id, branchId);
          }
        },
      },
    );
  };

  const { data: settings } = useSettings(branchId);
  const { data: posPayment } = usePosPaymentInfo();
  const paymentInfo = posPayment ?? settings?.branch;
  const enabledMethods = useMemo(
    () => getEnabledPaymentMethods(paymentInfo),
    [paymentInfo],
  );
  const codEnabled = paymentInfo?.codPaymentEnabled ?? true;

  useEffect(() => {
    if (enabledMethods.length > 0 && !enabledMethods.includes(method)) {
      setMethod(enabledMethods[0]);
    }
  }, [enabledMethods, method]);

  useEffect(() => {
    if (enabledMethods.length === 0) return;
    const hasDisabled = splitRows.some((r) => !enabledMethods.includes(r.method));
    if (hasDisabled) {
      setSplitRows((prev) =>
        prev.map((r, i) =>
          enabledMethods.includes(r.method)
            ? r
            : { ...r, method: enabledMethods[i % enabledMethods.length] },
        ),
      );
    }
  }, [enabledMethods, splitRows]);

  // What the guest has typed in, as numbers. Once a payment has been taken the
  // server locks the figures, so these stop mattering (and are not sent).
  const adjustments = useMemo(
    () => ({
      discountPercent: Number(discountPercent) || 0,
      tipAmount: Number(tipAmount) || 0,
      loyaltyPointsToRedeem: Math.max(0, Math.floor(Number(pointsToRedeem) || 0)),
      couponCode: appliedCoupon || undefined,
    }),
    [discountPercent, tipAmount, pointsToRedeem, appliedCoupon],
  );
  const settled = useDebounced(adjustments);
  // Once any payment is on the bill the server fixes its figures and refuses
  // further adjustments, so none are sent from then on.
  const hasPayments = (live?.payments.length ?? 0) > 0;

  // The server prices the bill: this is the single source for the figures on
  // screen, on the printed bill, and at checkout.
  const billQuery = useBillPreview(
    branchId,
    order.id,
    hasPayments ? {} : settled,
    order.status === "OPEN",
  );
  const bill: BillPreview | undefined = billQuery.data;
  const locked = (bill?.locked ?? false) || hasPayments;
  const repricing = adjustments !== settled;

  // A coupon is checked when applied, so the bill above only ever sees a valid
  // code (or none) and never drops the happy-hour discount on an error.
  const applyCoupon = async () => {
    const code = couponInput.trim();
    if (!code) return setAppliedCoupon("");
    try {
      // Validate this code on its own before adopting it.
      await api.post(`/orders/${order.id}/bill-preview?branchId=${branchId}`, { couponCode: code });
      setAppliedCoupon(code);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not apply coupon");
    }
  };

  const balance = bill?.balanceDue ?? 0;
  const giftCardApplied = giftCardBalance !== null ? round2(Math.min(giftCardBalance, balance)) : 0;
  const remainingDue = round2(balance - giftCardApplied);
  const entered = parseMoney(amountText);
  const singlePlan = planPayment({ remaining: remainingDue, entered, method });
  const splitPlan = planSplitPayments(splitRows, remainingDue);
  const plan = splitPayMode
    ? {
        valid: splitPlan.valid,
        applied: splitPlan.applied,
        change: splitPlan.change,
        balanceAfter: splitPlan.balanceAfter,
        partial: splitPlan.partial,
        clamped: false,
        tendered: undefined,
      }
    : singlePlan;
  const split = Math.max(1, Math.floor(Number(splitCount) || 1));

  const checkGiftCard = async () => {
    if (!giftCardCode) return;
    setCheckingGiftCard(true);
    try {
      const card = await lookupGiftCard(branchId, giftCardCode);
      if (!card) {
        toast.error("No gift card found with that code");
        setGiftCardBalance(null);
        return;
      }
      setGiftCardBalance(Number(card.balance));
    } finally {
      setCheckingGiftCard(false);
    }
  };

  // What the QR asks the guest to pay: the amount being recorded now.
  const upiAmount = splitPayMode
    ? splitPlan.upiRowAmount
    : plan.valid
      ? plan.applied
      : remainingDue;
  const upiVpa =
    posPayment?.upiVpa ?? settings?.branch.upiVpa;
  const upiName =
    posPayment?.upiPayeeName ||
    posPayment?.name ||
    settings?.branch.upiPayeeName ||
    settings?.restaurant.name;
  const upiEnabledForQr = splitPayMode ? splitPlan.upiRowAmount > 0 : method === "UPI";
  const upiUri =
    !upiEnabledForQr || !upiVpa || !(upiAmount > 0)
      ? null
      : buildUpiUri({
          vpa: upiVpa,
          name: upiName,
          amount: upiAmount,
          note: `Order ${order.id.slice(-6).toUpperCase()}`,
          ref: order.id,
        });

  // Mirror to the customer-facing screen: UPI QR while UPI is selected, or
  // order lines while reviewing the bill, and clear it when completed.
  useEffect(() => {
    if (completed) return;
    const broadcast = () => {
      if (upiUri) {
        publishDisplay({ kind: "upi", total: upiAmount, uri: upiUri, payee: upiName || "" });
      } else if (order.items && order.items.length > 0) {
        publishDisplay({
          kind: "cart",
          lines: order.items.map((i) => ({
            name: i.nameSnapshot,
            quantity: i.quantity,
            total: Number(i.lineTotal),
          })),
          subtotal: Number(order.totalAmount || order.subtotal),
        });
      }
    };
    broadcast();
    const unsub = subscribeDisplayRequests(broadcast);
    return () => unsub();
  }, [upiUri, upiAmount, upiName, completed, order]);

  // One id per distinct attempt: a retry after a dropped connection (same
  // payload) reuses it, so the server records the payment once.
  const attempt = useRef<{ key: string; id: string } | null>(null);
  const requestIdFor = (payload: unknown) => {
    const key = JSON.stringify(payload);
    if (attempt.current?.key !== key) {
      attempt.current = { key, id: uuid() };
    }
    return attempt.current.id;
  };

  const isDeliveryOrder = order.type === "DELIVERY";
  const effectiveDeliveryName = (
    billingName ??
    order.guestName ??
    customer?.name ??
    order.customer?.name ??
    ""
  ).trim();
  const effectiveDeliveryPhone = (
    billingPhone ??
    order.deliveryPhone ??
    customer?.phone ??
    order.customer?.phone ??
    ""
  ).trim();
  const deliveryBillingMissing =
    isDeliveryOrder && (!effectiveDeliveryName || effectiveDeliveryPhone.length < 6);

  const ensureDeliveryBillingSaved = async () => {
    if (!isDeliveryOrder || !branchId) return true;
    if (deliveryBillingMissing) {
      toast.error("Customer name and phone number (min 6 digits) are required for delivery billing");
      return false;
    }
    const needsSave =
      effectiveDeliveryName !== (order.guestName ?? "").trim() ||
      effectiveDeliveryPhone !== (order.deliveryPhone ?? "").trim();
    if (needsSave) {
      try {
        await api.patch(`/orders/${order.id}?branchId=${branchId}`, {
          guestName: effectiveDeliveryName,
          deliveryPhone: effectiveDeliveryPhone,
        });
      } catch (err) {
        toast.error(err instanceof ApiError ? err.message : "Could not save delivery billing details");
        return false;
      }
    }
    return true;
  };

  const handleCheckout = () => {
    if (!bill || repricing) return;
    if (deliveryBillingMissing) {
      toast.error("Customer name and phone number (min 6 digits) are required for delivery billing");
      return;
    }
    const payments = splitPayMode
      ? splitPlan.payments
      : plan.applied > 0
        ? [
            {
              method,
              amount: plan.applied,
              ...(plan.tendered ? { tendered: plan.tendered } : {}),
            },
          ]
        : [];
    const dto = {
      customerId: customer?.id,
      ...(isDeliveryOrder
        ? {
            guestName: effectiveDeliveryName,
            deliveryPhone: effectiveDeliveryPhone,
          }
        : {}),
      ...(locked ? {} : settled),
      giftCardCode: giftCardBalance !== null ? giftCardCode : undefined,
      payments,
      allowPartial: plan.partial || undefined,
    };
    checkout.mutate(
      { orderId: order.id, dto: { ...dto, requestId: requestIdFor(dto) } },
      {
        onSuccess: (result) => {
          attempt.current = null;
          setAmountText("");
          if (result.settlement.fullyPaid) {
            setCompleted(result);
            publishDisplay({ kind: "paid", total: Number(result.totalAmount), method });
            playPaymentReceived(formatCurrency(result.totalAmount));
            toast.success("Payment recorded");
            triggerAutoPrint(result);
          } else {
            toast.success(
              `Part payment of ${formatCurrency(result.settlement.amountPaid)} recorded — ${formatCurrency(result.settlement.balanceDue)} still due`,
            );
          }
        },
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : "Checkout failed"),
      },
    );
  };

  const printBill = async () => {
    if (!branchId) return;
    if (!(await ensureDeliveryBillingSaved())) return;
    openReceiptPrint(order.id, branchId, locked ? {} : settled);
  };
  const printBillThermal = async () => {
    if (!(await ensureDeliveryBillingSaved())) return;
    printUsb.mutate(
      { orderId: order.id, adjustments: locked ? {} : settled },
      {
        onSuccess: onPrinted,
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : "Could not print to the thermal printer", {
            action: { label: "Use browser print", onClick: () => void printBill() },
          }),
      },
    );
  };

  const handleMarkCod = async () => {
    if (!branchId) return;
    if (deliveryBillingMissing) {
      toast.error("Customer name and phone number (min 6 digits) are required for delivery billing");
      return;
    }
    setCodPending(true);
    try {
      await api.post(`/orders/${order.id}/cod?branchId=${branchId}`, {
        customerId: customer?.id,
        guestName: effectiveDeliveryName,
        deliveryPhone: effectiveDeliveryPhone,
      });
      setCodConfirmed(true);
      toast.success("Order confirmed as Cash on Delivery (COD)");
      if (autoPrintType === "browser") {
        openReceiptPrint(order.id, branchId, locked ? {} : settled);
      } else if (autoPrintType === "thermal") {
        printUsb.mutate({ orderId: order.id, adjustments: locked ? {} : settled });
      } else if (autoPrintType === "auto") {
        printUsb.mutate(
          { orderId: order.id, adjustments: locked ? {} : settled },
          { onError: () => openReceiptPrint(order.id, branchId, locked ? {} : settled) },
        );
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not mark order as Cash on Delivery");
    } finally {
      setCodPending(false);
    }
  };

  const sharePhone = effectiveDeliveryPhone || customer?.phone || order.customer?.phone || "";
  const shareDigits = sharePhone.replace(/[^\d]/g, "");
  const shareName = effectiveDeliveryName || customer?.name || order.customer?.name || order.guestName || "";
  const shareTrackUrl =
    isDeliveryOrder
      ? typeof window !== "undefined"
        ? `${window.location.origin}/track/${order.id}`
        : `/track/${order.id}`
      : "";
  const canShareOrder = isDeliveryOrder || shareDigits.length >= 6;

  if (codConfirmed) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
        <StatusNote note={note} onClear={clearNote} className="w-full text-left" />
        <CheckCircle2 className="h-10 w-10 text-amber-600" />
        <p className="text-lg font-semibold text-foreground">
          Order #{order.orderNumber} — Cash on Delivery (COD)
        </p>
        <p className="text-2xl font-semibold tabular-nums text-foreground">
          {formatCurrency(bill?.totalDue ?? order.totalAmount)}
        </p>
        <p className="rounded-lg bg-amber-500/10 px-4 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400">
          Collect cash on delivery · Driver can collect &amp; mark delivered
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          <Button
            variant="outline"
            className="h-11"
            onClick={() => branchId && openReceiptPrint(order.id, branchId, locked ? {} : settled)}
          >
            Print receipt (browser)
          </Button>
          <Button
            variant="outline"
            className="h-11"
            disabled={printUsb.isPending}
            onClick={() => void printBillThermal()}
          >
            {printUsb.isPending ? "Printing…" : "Thermal receipt"}
          </Button>
          <Button className="h-11" onClick={onDone}>New order</Button>
        </div>
        {canShareOrder && (
          <OrderShareActions
            orderId={order.id}
            branchId={branchId}
            orderNumber={order.orderNumber}
            customerName={shareName}
            phone={sharePhone}
            email={customer?.email}
            items={order.items}
            totalAmount={bill?.totalDue ?? order.totalAmount}
            trackUrl={shareTrackUrl}
          />
        )}
      </div>
    );
  }

  if (completed) {
    const { settlement } = completed;
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
        <StatusNote note={note} onClear={clearNote} className="w-full text-left" />
        <CheckCircle2 className="h-10 w-10 text-success" />
        <p className="text-lg font-semibold text-foreground">
          Order #{order.orderNumber} paid
        </p>
        <p className="text-2xl font-semibold tabular-nums text-foreground">
          {formatCurrency(completed.totalAmount)}
        </p>
        {settlement.changeDue > 0 && (
          <p className="rounded-lg bg-success/10 px-4 py-2 text-lg font-semibold tabular-nums text-success">
            Change due {formatCurrency(settlement.changeDue)}
          </p>
        )}
        {Number(completed.loyaltyDiscountAmount) > 0 && (
          <p className="text-xs text-muted-foreground">
            {completed.loyaltyPointsRedeemed} points redeemed
          </p>
        )}
        <div className="flex items-center gap-2 rounded-xl border border-border/80 bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground">
          <Printer className="h-3.5 w-3.5 text-primary shrink-0" />
          <span>Auto-print:</span>
          <select
            value={autoPrintType}
            onChange={(e) => handleAutoPrintChange(e.target.value as any)}
            className="rounded border border-border bg-background px-1.5 py-0.5 text-xs font-semibold text-foreground"
          >
            <option value="auto">Auto (Thermal or Browser)</option>
            <option value="thermal">Thermal printer only</option>
            <option value="browser">Browser print only</option>
            <option value="off">Off (Manual)</option>
          </select>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <Button
            variant="outline"
            className="h-11"
            onClick={() => branchId && openReceiptPrint(completed.id, branchId)}
          >
            Print receipt (browser)
          </Button>
          <Button
            variant="outline"
            className="h-11"
            disabled={printUsb.isPending}
            onClick={() =>
              printUsb.mutate({ orderId: completed.id, drawer: completed.payments?.some((p) => p.method === "CASH") }, {
                onSuccess: onPrinted,
                onError: (err) =>
                  toast.error(err instanceof ApiError ? err.message : "Could not print to the thermal printer", {
                    action: branchId
                      ? { label: "Use browser print", onClick: () => openReceiptPrint(completed.id, branchId) }
                      : undefined,
                  }),
              })
            }
          >
            {printUsb.isPending ? "Printing…" : "Thermal receipt"}
          </Button>
          <Button className="h-11" onClick={onDone}>New order</Button>
        </div>
        {canShareOrder && (
          <OrderShareActions
            orderId={order.id}
            branchId={branchId}
            orderNumber={order.orderNumber}
            customerName={shareName}
            phone={sharePhone}
            email={customer?.email}
            items={order.items}
            totalAmount={completed.totalAmount}
            trackUrl={shareTrackUrl}
          />
        )}
      </div>
    );
  }

  // Someone else (another terminal) already closed this bill.
  if (order.status === "CANCELLED" || (order.status === "PAID" && !completed)) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
        <StatusNote note={note} onClear={clearNote} className="w-full text-left" />
        <p className="text-sm font-medium text-foreground">
          Order #{order.orderNumber} was {order.status === "CANCELLED" ? "cancelled" : "already paid"}
        </p>
        <p className="text-xs text-muted-foreground">
          {order.status === "CANCELLED"
            ? "The kitchen tickets were withdrawn and the table is free again. The order stays in History."
            : "This order is paid in full. You can reprint the GST receipt below."}
        </p>
        {order.status === "PAID" && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button
              variant="outline"
              className="h-11"
              onClick={() => branchId && openReceiptPrint(order.id, branchId)}
            >
              <Printer className="mr-1.5 h-4 w-4" /> Print receipt (browser)
            </Button>
            <Button
              variant="outline"
              className="h-11"
              disabled={printUsb.isPending}
              onClick={() =>
                printUsb.mutate(
                  { orderId: order.id, drawer: order.payments?.some((p) => p.method === "CASH") },
                  {
                    onSuccess: onPrinted,
                    onError: (err) =>
                      toast.error(
                        err instanceof ApiError ? err.message : "Could not print to the thermal printer",
                        {
                          action: branchId
                            ? { label: "Use browser print", onClick: () => openReceiptPrint(order.id, branchId) }
                            : undefined,
                        },
                      ),
                  },
                )
              }
            >
              <Printer className="mr-1.5 h-4 w-4" /> {printUsb.isPending ? "Printing…" : "Thermal receipt"}
            </Button>
          </div>
        )}
        <Button className="h-11" onClick={onDone}>Done</Button>
      </div>
    );
  }

  const kitchen = live ? kitchenProgress(live.kots.map((k) => k.status)) : null;
  const paidSoFar = live?.payments ?? [];
  const partialLabel = `Record partial payment · ${formatCurrency(plan.applied)}`;

  return (
    <div className="flex h-full flex-col gap-5 overflow-y-auto">
      <StatusNote note={note} onClear={clearNote} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-2 shrink-0 text-muted-foreground"
          onClick={onDone}
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Button>
        <div className="flex flex-wrap justify-end gap-2">
          {canEditRole && !locked && (
            <Button type="button" variant="outline" size="sm" onClick={() => setEditOpen(true)}>
              <Pencil className="h-4 w-4" />
              Edit bill
            </Button>
          )}
          {canCancelRole && !locked && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-destructive hover:text-destructive"
              onClick={() => setCancelOpen(true)}
            >
              Cancel order
            </Button>
          )}
        </div>
        <CancelOrderDialog
          branchId={branchId}
          orderId={order.id}
          orderNumber={order.orderNumber}
          open={cancelOpen}
          onOpenChange={setCancelOpen}
        />
        <EditBillDialog branchId={branchId} orderId={order.id} open={editOpen} onOpenChange={setEditOpen} />
      </div>

      <div>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">Order #{order.orderNumber} sent to kitchen</p>
            {kitchen && (
              <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-foreground">
                <ChefHat className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                {KITCHEN_LABEL[kitchen]}
              </p>
            )}
          </div>
          <div className="flex shrink-0 flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0"
            onClick={() => branchId && openKotPrint(order.id, branchId)}
          >
            <Printer className="h-4 w-4" />
            KOT (browser)
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0"
            disabled={printKot.isPending}
            onClick={() => printKotNow(false)}
          >
            <Printer className="h-4 w-4" />
            {printKot.isPending ? "Printing…" : "KOT (thermal)"}
          </Button>
          </div>
        </div>
        {!locked && (
          <p className="mt-2 rounded-lg bg-secondary/60 px-3 py-2 text-xs text-muted-foreground">
            No need to pay right now — tap <span className="font-medium text-foreground">Back</span> to
            help another table and come bill this one later from here or the Tables page.
          </p>
        )}
      </div>

      {paidSoFar.length > 0 && (
        <div className="rounded-xl border border-border px-3 py-2">
          <p className="text-xs font-medium text-muted-foreground">Payments so far</p>
          <ul className="mt-1 flex flex-col gap-0.5 text-sm">
            {paidSoFar.map((p) => (
              <li key={p.id} className="flex justify-between tabular-nums">
                <span>{p.method}</span>
                <span>{formatCurrency(p.amount)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs text-muted-foreground">
            Discount, tip and points are locked until this bill is settled.
          </p>
        </div>
      )}

      {isDeliveryOrder && (
        <div className="flex flex-col gap-2 rounded-xl border border-border/80 bg-secondary/15 p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Delivery Billing Details (Required)
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Input
              placeholder="Customer name *"
              value={billingName ?? order.guestName ?? customer?.name ?? order.customer?.name ?? ""}
              disabled={locked}
              onChange={(e) => setBillingName(e.target.value)}
            />
            <Input
              placeholder="Phone number *"
              inputMode="tel"
              value={
                billingPhone ?? order.deliveryPhone ?? customer?.phone ?? order.customer?.phone ?? ""
              }
              disabled={locked}
              onChange={(e) => setBillingPhone(e.target.value)}
            />
          </div>
          {deliveryBillingMissing && (
            <p className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
              Customer name and phone number (min 6 digits) are required before printing or completing payment.
            </p>
          )}
        </div>
      )}

      <CustomerPicker
        branchId={branchId}
        customer={customer}
        onSelect={(picked) => {
          setCustomer(picked);
          if (picked && isDeliveryOrder) {
            if (!effectiveDeliveryName && picked.name) setBillingName(picked.name);
            if (!effectiveDeliveryPhone && picked.phone) setBillingPhone(picked.phone);
          }
        }}
      />

      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="discount">Discount %</Label>
          <Input
            id="discount"
            type="number"
            min="0"
            max="100"
            className="h-11"
            value={discountPercent}
            disabled={locked || !canDiscount}
            onChange={(e) => setDiscountPercent(e.target.value)}
          />
          {!canDiscount && (
            <p className="text-[11px] text-muted-foreground">Your role cannot apply discounts.</p>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="tip">Tip</Label>
          <Input
            id="tip"
            type="number"
            min="0"
            className="h-11"
            value={tipAmount}
            disabled={locked}
            onChange={(e) => setTipAmount(e.target.value)}
          />
        </div>
      </div>

      {customer && customer.loyaltyPoints > 0 && !locked && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="points">Redeem loyalty points</Label>
            <button
              type="button"
              className="text-xs font-medium text-primary hover:underline"
              onClick={() =>
                setPointsToRedeem(String(Math.min(customer.loyaltyPoints, Math.floor(bill?.totalDue ?? 0))))
              }
            >
              Max ({customer.loyaltyPoints} available)
            </button>
          </div>
          <Input
            id="points"
            type="number"
            min="0"
            max={customer.loyaltyPoints}
            className="h-11"
            value={pointsToRedeem}
            onChange={(e) => setPointsToRedeem(e.target.value)}
          />
        </div>
      )}

      {canDiscount && !locked && (
        <div className="flex flex-col gap-2">
          <Label htmlFor="coupon">Coupon code (optional)</Label>
          <div className="flex gap-2">
            <Input
              id="coupon"
              className="h-11"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value)}
              placeholder="e.g. SAVE10"
            />
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={!couponInput.trim() && !appliedCoupon}
              onClick={applyCoupon}
            >
              Apply
            </Button>
          </div>
        </div>
      )}

      {!locked && (
        <div className="flex flex-col gap-2">
          <Label htmlFor="gift-card">Gift card code (optional)</Label>
          <div className="flex gap-2">
            <Input
              id="gift-card"
              className="h-11"
              value={giftCardCode}
              onChange={(e) => {
                setGiftCardCode(e.target.value);
                setGiftCardBalance(null);
              }}
              placeholder="e.g. 8A7B629E8EEA"
            />
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={!giftCardCode || checkingGiftCard}
              onClick={checkGiftCard}
            >
              {checkingGiftCard ? "…" : "Check"}
            </Button>
          </div>
          {giftCardBalance !== null && (
            <p className="text-xs text-success">
              Balance {formatCurrency(giftCardBalance)} — applying {formatCurrency(giftCardApplied)}
            </p>
          )}
        </div>
      )}

      {billQuery.isError && !bill ? (
        <QueryError
          error={billQuery.error}
          what="the bill"
          onRetry={() => void billQuery.refetch()}
          retrying={billQuery.isFetching}
        />
      ) : (
        <>
          {remainingDue > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <Label>Payment method</Label>
                {enabledMethods.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSplitPayMode((v) => !v)}
                    className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                  >
                    {splitPayMode ? "Single payment" : "+ Split payment (Cash + UPI)"}
                  </button>
                )}
              </div>
              {enabledMethods.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
                  No payment methods are enabled in Settings → Payment Method.
                </p>
              ) : splitPayMode ? (
                <SplitPaymentEditor
                  rows={splitRows}
                  onChange={setSplitRows}
                  remainingDue={remainingDue}
                  upiVpa={upiVpa}
                  upiName={upiName}
                  orderId={order.id}
                  orderNumber={order.orderNumber}
                  enabledMethods={enabledMethods}
                />
              ) : (
                <PaymentMethodButtons methods={enabledMethods} value={method} onChange={setMethod} />
              )}
            </div>
          )}

          {remainingDue > 0 && !splitPayMode && (
            <div className="flex flex-col gap-2">
              <Label htmlFor="amount">{method === "CASH" ? "Cash received" : "Amount to pay now"}</Label>
              <Input
                id="amount"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                className="h-12 text-lg tabular-nums"
                value={amountText}
                placeholder={String(remainingDue)}
                onChange={(e) => setAmountText(e.target.value)}
              />
              {plan.valid && plan.change > 0 && (
                <p className="rounded-lg bg-success/10 px-3 py-2 text-base font-semibold tabular-nums text-success" role="status">
                  Change due {formatCurrency(plan.change)}
                </p>
              )}
              {plan.valid && plan.partial && (
                <p className="rounded-lg bg-warning/10 px-3 py-2 text-sm text-warning" role="status">
                  Part payment — {formatCurrency(plan.balanceAfter)} will stay due and the table stays open.
                </p>
              )}
              {plan.clamped && (
                <p className="text-xs text-muted-foreground" role="status">
                  {method} can only pay the balance ({formatCurrency(remainingDue)}); only that will be charged.
                </p>
              )}
            </div>
          )}

          {method === "UPI" && !splitPayMode && remainingDue > 0 && (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-border bg-white p-4">
              {upiUri ? (
                <>
                  <QRCodeSVG value={upiUri} size={176} level="M" marginSize={1} />
                  <p className="text-xs font-medium text-[#17251d]">
                    Scan with any UPI app · {formatCurrency(upiAmount)} pre-filled
                  </p>
                  <p className="text-[11px] text-neutral-500">Also shown on the customer display</p>
                </>
              ) : (
                <p className="text-center text-xs text-neutral-600">
                  No UPI id set yet. <Link href="/settings" className="font-medium underline">Add your UPI id in Settings → Restaurant</Link> to show a payment QR here.
                </p>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
            <Label htmlFor="split" className="text-xs text-muted-foreground">
              Split between
            </Label>
            <div className="flex items-center gap-2">
              <Input
                id="split"
                type="number"
                min="1"
                value={splitCount}
                onChange={(e) => setSplitCount(e.target.value)}
                className="h-8 w-16 text-center"
              />
              <span className="text-xs text-muted-foreground">guests</span>
            </div>
          </div>
          {split > 1 && bill && (
            <p className="-mt-2 text-center text-xs text-muted-foreground">
              {formatCurrency(round2(balance / split))} each — enter each guest&apos;s share as a part
              payment, or collect separately and complete payment once for the whole table.
            </p>
          )}
        </>
      )}

      <div className="mt-auto flex flex-col gap-3 border-t border-border pt-4">
        <BillSummary bill={bill} giftCardApplied={giftCardApplied} pending={repricing || billQuery.isFetching} />

        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-11"
            disabled={!bill || deliveryBillingMissing}
            onClick={() => void printBill()}
            title="Prints the bill for the guest. Nothing is charged and the table stays open."
          >
            <Printer className="h-4 w-4" />
            Print bill
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11"
            disabled={!bill || printUsb.isPending || deliveryBillingMissing}
            onClick={() => void printBillThermal()}
            title="Prints the bill on the thermal printer. Nothing is charged and the cash drawer stays shut."
          >
            <Printer className="h-4 w-4" />
            {printUsb.isPending ? "Printing…" : "Print bill (thermal)"}
          </Button>
        </div>

        <Button
          className="h-12 text-base"
          disabled={
            checkout.isPending ||
            !bill ||
            repricing ||
            !plan.valid ||
            deliveryBillingMissing ||
            (remainingDue > 0 && enabledMethods.length === 0)
          }
          onClick={handleCheckout}
        >
          {checkout.isPending
            ? "Processing…"
            : plan.partial
              ? partialLabel
              : plan.change > 0
                ? `Complete payment · change ${formatCurrency(plan.change)}`
                : "Complete payment"}
        </Button>

        {isDeliveryOrder && codEnabled && remainingDue > 0 && !hasPayments && (
          <Button
            type="button"
            variant="outline"
            className="h-11 border-amber-500/40 bg-amber-500/10 font-semibold text-amber-800 hover:bg-amber-500/20 dark:text-amber-300"
            disabled={codPending || !bill || repricing || deliveryBillingMissing}
            onClick={() => void handleMarkCod()}
          >
            {codPending
              ? "Confirming COD…"
              : `Cash on Delivery (COD · ${formatCurrency(remainingDue)})`}
          </Button>
        )}

        {canShareOrder && (
          <OrderShareActions
            orderId={order.id}
            branchId={branchId}
            orderNumber={order.orderNumber}
            customerName={shareName}
            phone={sharePhone}
            email={customer?.email}
            items={order.items}
            totalAmount={bill?.totalDue ?? order.totalAmount}
            trackUrl={shareTrackUrl}
            compact
          />
        )}

        <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
          <label className="flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoPrintType !== "off"}
              onChange={(e) => handleAutoPrintChange(e.target.checked ? "auto" : "off")}
              className="h-3.5 w-3.5 rounded border-border text-primary focus:ring-primary accent-primary"
            />
            <span className="font-medium text-foreground">Auto-print bill on payment</span>
          </label>
          {autoPrintType !== "off" && (
            <select
              value={autoPrintType}
              onChange={(e) => handleAutoPrintChange(e.target.value as any)}
              className="rounded border border-border bg-background px-1.5 py-0.5 text-[11px] font-medium text-foreground"
            >
              <option value="auto">Auto (Thermal/Browser)</option>
              <option value="thermal">Thermal only</option>
              <option value="browser">Browser only</option>
            </select>
          )}
        </div>
      </div>
    </div>
  );
}

// The settlement summary: every figure on the printed bill, in the same order.
function BillSummary({
  bill,
  giftCardApplied,
  pending,
}: {
  bill: BillPreview | undefined;
  giftCardApplied: number;
  pending: boolean;
}) {
  if (!bill) {
    return <p className="text-sm text-muted-foreground">Pricing the bill…</p>;
  }
  const source = bill.couponCode
    ? `coupon ${bill.couponCode}`
    : bill.promotionName
      ? bill.promotionName
      : bill.discountType === "FIXED"
        ? "flat discount"
        : null;
  return (
    <div className={pending ? "opacity-70" : undefined} aria-busy={pending}>
      <dl className="flex flex-col gap-1 text-sm">
        <Row label="Subtotal" value={formatCurrency(bill.subtotal)} />
        {bill.discountAmount > 0 && (
          <Row
            label={`Discount${source ? ` (${source})` : ""}`}
            value={`− ${discountSummary(bill.discountPercent, bill.discountAmount, formatCurrency)}`}
            accent
          />
        )}
        <Row label="Tax (included)" value={formatCurrency(bill.taxAmount)} muted />
        {bill.loyaltyDiscountAmount > 0 && (
          <Row
            label={`Loyalty (${bill.loyaltyPointsRedeemed} pts)`}
            value={`− ${formatCurrency(bill.loyaltyDiscountAmount)}`}
            accent
          />
        )}
        {bill.tipAmount > 0 && <Row label="Tip" value={formatCurrency(bill.tipAmount)} />}
        {bill.deliveryFee > 0 && <Row label="Delivery fee" value={formatCurrency(bill.deliveryFee)} />}
      </dl>
      <div className="mt-2 flex items-center justify-between border-t border-border pt-2">
        <span className="text-sm font-medium text-foreground">Total due</span>
        <span className="text-lg font-semibold tabular-nums text-foreground">{formatCurrency(bill.totalDue)}</span>
      </div>
      {bill.amountPaid > 0 && (
        <dl className="mt-1 flex flex-col gap-1 text-sm">
          <Row label="Paid so far" value={formatCurrency(bill.amountPaid)} />
        </dl>
      )}
      {giftCardApplied > 0 && <Row label="Gift card" value={`− ${formatCurrency(giftCardApplied)}`} accent />}
      <div className="mt-1 flex items-center justify-between">
        <span className="text-sm text-muted-foreground">Balance due</span>
        <span className="text-base font-semibold tabular-nums text-foreground">
          {formatCurrency(Math.max(round2(bill.balanceDue - giftCardApplied), 0))}
        </span>
      </div>
    </div>
  );
}

function Row({ label, value, accent, muted }: { label: string; value: string; accent?: boolean; muted?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className={muted ? "text-xs text-muted-foreground" : "text-muted-foreground"}>{label}</dt>
      <dd className={`tabular-nums ${accent ? "text-success" : muted ? "text-xs text-muted-foreground" : "text-foreground"}`}>
        {value}
      </dd>
    </div>
  );
}
