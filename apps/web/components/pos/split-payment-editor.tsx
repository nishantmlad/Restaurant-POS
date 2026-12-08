"use client";

import type { PaymentMethodDto } from "@nodedr-restaurant/types";
import { Plus, Trash2 } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/format";
import { round2 } from "@/lib/pricing-preview";
import { buildUpiUri } from "@/lib/upi";

export interface SplitPaymentRow {
  method: PaymentMethodDto;
  amountText: string;
}

export interface PlannedSplitPayment {
  valid: boolean;
  error?: string;
  payments: Array<{
    method: PaymentMethodDto;
    amount: number;
    tendered?: number;
  }>;
  totalEntered: number;
  applied: number;
  change: number;
  balanceAfter: number;
  partial: boolean;
  upiRowAmount: number;
}

export function planSplitPayments(
  rows: SplitPaymentRow[],
  remainingDue: number,
): PlannedSplitPayment {
  const remaining = round2(Math.max(0, remainingDue));
  const parsed: Array<{ method: PaymentMethodDto; amount: number }> = [];

  for (const row of rows) {
    const raw = row.amountText.trim();
    if (!raw) continue;
    const val = round2(Number(raw));
    if (!Number.isFinite(val) || val < 0) {
      return {
        valid: false,
        error: "Enter valid positive amounts",
        payments: [],
        totalEntered: 0,
        applied: 0,
        change: 0,
        balanceAfter: remaining,
        partial: false,
        upiRowAmount: 0,
      };
    }
    if (val > 0) {
      parsed.push({ method: row.method, amount: val });
    }
  }

  if (parsed.length === 0) {
    return {
      valid: false,
      payments: [],
      totalEntered: 0,
      applied: 0,
      change: 0,
      balanceAfter: remaining,
      partial: false,
      upiRowAmount: 0,
    };
  }

  const totalEntered = round2(parsed.reduce((s, r) => s + r.amount, 0));
  const nonCashSum = round2(
    parsed.filter((r) => r.method !== "CASH").reduce((s, r) => s + r.amount, 0),
  );
  if (nonCashSum > remaining + 0.009) {
    return {
      valid: false,
      error: "Card/UPI/Other amounts cannot exceed the total due",
      payments: [],
      totalEntered,
      applied: 0,
      change: 0,
      balanceAfter: remaining,
      partial: false,
      upiRowAmount: 0,
    };
  }

  const over = round2(Math.max(0, totalEntered - remaining));
  let remainingOverToDeduct = over;
  const payments = parsed
    .map((p) => {
      if (p.method === "CASH" && remainingOverToDeduct > 0) {
        const deduct = round2(Math.min(p.amount, remainingOverToDeduct));
        remainingOverToDeduct = round2(remainingOverToDeduct - deduct);
        const appliedCash = round2(p.amount - deduct);
        if (appliedCash <= 0) return null;
        return {
          method: p.method,
          amount: appliedCash,
          tendered: p.amount,
        };
      }
      return { method: p.method, amount: p.amount };
    })
    .filter((p): p is NonNullable<typeof p> => p !== null);

  const applied = round2(Math.min(totalEntered, remaining));
  const balanceAfter = round2(Math.max(0, remaining - applied));
  const upiRowAmount = round2(
    parsed.filter((r) => r.method === "UPI").reduce((s, r) => s + r.amount, 0),
  );

  return {
    valid: payments.length > 0,
    payments,
    totalEntered,
    applied,
    change: over,
    balanceAfter,
    partial: balanceAfter > 0,
    upiRowAmount,
  };
}

const METHOD_OPTIONS: Array<{ value: PaymentMethodDto; label: string }> = [
  { value: "CASH", label: "Cash" },
  { value: "UPI", label: "UPI" },
  { value: "CARD", label: "Card" },
  { value: "OTHER", label: "Other" },
];

export function SplitPaymentEditor({
  rows,
  onChange,
  remainingDue,
  upiVpa,
  upiName,
  orderId,
  orderNumber,
  enabledMethods,
}: {
  rows: SplitPaymentRow[];
  onChange: (next: SplitPaymentRow[]) => void;
  remainingDue: number;
  upiVpa?: string | null;
  upiName?: string | null;
  orderId: string;
  orderNumber: string;
  enabledMethods?: PaymentMethodDto[];
}) {
  const plan = planSplitPayments(rows, remainingDue);
  const availableOptions = enabledMethods
    ? METHOD_OPTIONS.filter((opt) => enabledMethods.includes(opt.value))
    : METHOD_OPTIONS;

  const updateRow = (index: number, patch: Partial<SplitPaymentRow>) => {
    const next = rows.map((r, i) => (i === index ? { ...r, ...patch } : r));
    onChange(next);
  };

  const fillRemaining = (index: number) => {
    const othersSum = rows.reduce((s, r, i) => {
      if (i === index) return s;
      const v = Number(r.amountText);
      return Number.isFinite(v) && v > 0 ? s + v : s;
    }, 0);
    const rest = round2(Math.max(0, remainingDue - othersSum));
    updateRow(index, { amountText: rest > 0 ? String(rest) : "" });
  };

  const addRow = () => {
    const used = new Set(rows.map((r) => r.method));
    const nextMethod =
      availableOptions.find((m) => !used.has(m.value))?.value ??
      availableOptions[0]?.value ??
      "CASH";
    onChange([...rows, { method: nextMethod, amountText: "" }]);
  };

  const removeRow = (index: number) => {
    onChange(rows.filter((_, i) => i !== index));
  };

  const upiUri =
    plan.upiRowAmount > 0 && upiVpa
      ? buildUpiUri({
          vpa: upiVpa,
          name: upiName || "Restaurant",
          amount: plan.upiRowAmount,
          note: `Order #${orderNumber}`,
          ref: orderId,
        })
      : null;

  return (
    <div className="flex flex-col gap-2.5 rounded-xl border border-border bg-muted/20 p-3">
      <div className="space-y-2">
        {rows.map((row, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <select
              aria-label={`Payment method ${idx + 1}`}
              value={row.method}
              onChange={(e) =>
                updateRow(idx, { method: e.target.value as PaymentMethodDto })
              }
              className="h-10 w-24 shrink-0 rounded-md border border-input bg-background px-2 text-sm font-medium"
            >
              {availableOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <Input
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              placeholder="0"
              value={row.amountText}
              onChange={(e) => updateRow(idx, { amountText: e.target.value })}
              className="h-10 flex-1 tabular-nums"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-10 px-2.5 text-xs"
              onClick={() => fillRemaining(idx)}
              title="Fill remaining balance"
            >
              Rest
            </Button>
            {rows.length > 2 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-10 w-9 p-0 text-muted-foreground hover:text-destructive"
                onClick={() => removeRow(idx)}
                aria-label="Remove payment method"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        ))}
      </div>

      {rows.length < 4 && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 self-start px-2 text-xs text-primary"
          onClick={addRow}
        >
          <Plus className="mr-1 h-3.5 w-3.5" />
          Add another method
        </Button>
      )}

      {upiUri && (
        <div className="flex flex-col items-center gap-1.5 rounded-lg border border-border bg-white p-3">
          <QRCodeSVG value={upiUri} size={140} level="M" marginSize={1} />
          <p className="text-xs font-medium text-[#17251d]">
            UPI QR · {formatCurrency(plan.upiRowAmount)}
          </p>
        </div>
      )}

      {plan.error && (
        <p className="text-xs font-medium text-destructive">{plan.error}</p>
      )}

      <div className="flex items-center justify-between border-t border-border/70 pt-2 text-xs">
        <span className="text-muted-foreground">
          Entered:{" "}
          <strong className="tabular-nums text-foreground">
            {formatCurrency(plan.totalEntered)}
          </strong>
        </span>
        {plan.change > 0 ? (
          <span className="font-semibold text-success tabular-nums">
            Change due: {formatCurrency(plan.change)}
          </span>
        ) : plan.balanceAfter > 0 ? (
          <span className="font-medium text-amber-600 dark:text-amber-400 tabular-nums">
            Remaining: {formatCurrency(plan.balanceAfter)} (Part payment)
          </span>
        ) : (
          <span className="font-semibold text-success">Fully settled</span>
        )}
      </div>
    </div>
  );
}
