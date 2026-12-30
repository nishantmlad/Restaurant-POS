"use client";

import type { DeliveryTrackingStage } from "@vetron-pos/types";
import { Bike, Check, ChefHat, Clock, Home, PackageCheck, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const STEPS: {
  key: "ACCEPTED" | "PREPARING" | "READY" | "PICKED_UP" | "DELIVERED";
  label: string;
  compactLabel: string;
  description: string;
  Icon: typeof Check;
}[] = [
    {
      key: "ACCEPTED",
      label: "Order Accepted",
      compactLabel: "Accepted",
      description: "Restaurant has confirmed your order",
      Icon: Check,
    },
    {
      key: "PREPARING",
      label: "In Preparation",
      compactLabel: "Preparing",
      description: "Kitchen is freshly preparing your food",
      Icon: ChefHat,
    },
    {
      key: "READY",
      label: "Ready for Pickup",
      compactLabel: "Ready",
      description: "Packed and waiting for rider pickup",
      Icon: PackageCheck,
    },
    {
      key: "PICKED_UP",
      label: "Picked Up",
      compactLabel: "Picked up",
      description: "Driver is on the way to you",
      Icon: Bike,
    },
    {
      key: "DELIVERED",
      label: "Delivered",
      compactLabel: "Delivered",
      description: "Order delivered — enjoy your meal!",
      Icon: Home,
    },
  ];

const STAGE_INDEX: Record<string, number> = {
  PLACED: -1,
  ACCEPTED: 0,
  PREPARING: 1,
  READY: 2,
  PICKED_UP: 3,
  DELIVERED: 4,
};

export function deliveryStageLabel(stage: DeliveryTrackingStage): string {
  switch (stage) {
    case "PLACED":
      return "Order Placed (Awaiting Acceptance)";
    case "ACCEPTED":
      return "Order Accepted";
    case "PREPARING":
      return "In Preparation";
    case "READY":
      return "Ready for Pickup";
    case "PICKED_UP":
      return "Picked Up · Out for Delivery";
    case "DELIVERED":
      return "Delivered";
    case "CANCELLED":
      return "Order Cancelled";
    case "REJECTED":
      return "Order Declined";
    case "FAILED":
      return "Delivery Failed";
  }
}

export function DeliveryTracker({
  stage,
  driverName,
  etaAt,
  deliveredAt,
  cancelReason,
  compact = false,
  className,
}: {
  stage: DeliveryTrackingStage;
  driverName?: string | null;
  etaAt?: string | null;
  deliveredAt?: string | null;
  cancelReason?: string | null;
  compact?: boolean;
  className?: string;
}) {
  const isTerminalError = stage === "CANCELLED" || stage === "REJECTED" || stage === "FAILED";
  const currentIdx = STAGE_INDEX[stage] ?? 0;

  const formatTime = (iso?: string | null) =>
    iso ? new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : null;

  if (isTerminalError) {
    return (
      <div
        className={cn(
          "flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-destructive",
          className,
        )}
      >
        <XCircle className="mt-0.5 h-5 w-5 shrink-0" />
        <div className="min-w-0">
          <p className="text-sm font-semibold">{deliveryStageLabel(stage)}</p>
          {cancelReason && <p className="text-xs opacity-90 mt-0.5">{cancelReason}</p>}
        </div>
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col gap-2.5", className)}>
      {stage === "PLACED" && (
        <div className="flex items-center gap-2 rounded-lg bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-700 dark:text-amber-300">
          <Clock className="h-3.5 w-3.5 shrink-0 animate-pulse" />
          <span>Order placed — waiting for restaurant acceptance</span>
        </div>
      )}

      {compact ? (
        <div className="rounded-xl border border-border/80 bg-secondary/20 p-2.5">
          <div className="flex items-center justify-between gap-1">
            {STEPS.map((step, idx) => {
              const Icon = step.Icon;
              const done = currentIdx > idx || stage === "DELIVERED";
              const active = currentIdx === idx && stage !== "DELIVERED";
              return (
                <div key={step.key} className="flex flex-1 items-center last:flex-none">
                  <div className="flex flex-col items-center gap-1">
                    <div
                      className={cn(
                        "flex h-6 w-6 items-center justify-center rounded-full border text-[10px] transition-all",
                        done
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : active
                            ? "border-primary bg-primary text-primary-foreground ring-4 ring-primary/20"
                            : "border-border bg-background text-muted-foreground",
                      )}
                      title={step.label}
                    >
                      <Icon className="h-3 w-3" />
                    </div>
                    <span
                      className={cn(
                        "text-[10px] font-medium whitespace-nowrap",
                        done
                          ? "text-emerald-700 dark:text-emerald-400"
                          : active
                            ? "text-foreground font-semibold"
                            : "text-muted-foreground",
                      )}
                    >
                      {step.compactLabel}
                    </span>
                  </div>
                  {idx < STEPS.length - 1 && (
                    <div
                      className={cn(
                        "mx-1 mb-4 h-0.5 flex-1 rounded-full transition-colors",
                        currentIdx > idx ? "bg-emerald-600" : "bg-border",
                      )}
                    />
                  )}
                </div>
              );
            })}
          </div>
          {(driverName || etaAt || deliveredAt) && (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-1.5 text-[11px] text-muted-foreground">
              <span>{driverName ? `Driver: ${driverName}` : "Driver not assigned yet"}</span>
              {deliveredAt ? (
                <span className="font-medium text-emerald-700 dark:text-emerald-400">
                  Delivered at {formatTime(deliveredAt)}
                </span>
              ) : (
                etaAt && <span>ETA {formatTime(etaAt)}</span>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col">
          {STEPS.map((step, idx) => {
            const Icon = step.Icon;
            const done = currentIdx > idx || stage === "DELIVERED";
            const active = currentIdx === idx && stage !== "DELIVERED";
            return (
              <div key={step.key} className="flex gap-3.5">
                <div className="flex flex-col items-center">
                  <div
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 transition-all",
                      done
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : active
                          ? "border-primary bg-primary text-primary-foreground ring-4 ring-primary/20 animate-pulse"
                          : "border-border bg-card text-muted-foreground",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  {idx < STEPS.length - 1 && (
                    <div
                      className={cn(
                        "my-1 w-0.5 flex-1 min-h-[24px] rounded-full transition-colors",
                        currentIdx > idx ? "bg-emerald-600" : "bg-border",
                      )}
                    />
                  )}
                </div>
                <div className="pb-5 pt-1">
                  <p
                    className={cn(
                      "text-sm font-semibold leading-tight",
                      done
                        ? "text-emerald-700 dark:text-emerald-400"
                        : active
                          ? "text-foreground"
                          : "text-muted-foreground",
                    )}
                  >
                    {step.label}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {step.key === "PICKED_UP" && driverName
                      ? `${driverName} is on the way with your order`
                      : step.key === "DELIVERED" && deliveredAt
                        ? `Delivered at ${formatTime(deliveredAt)}`
                        : step.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
