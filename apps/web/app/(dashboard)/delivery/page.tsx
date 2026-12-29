"use client";

import { resolveDeliveryTrackingStage } from "@nodedr-restaurant/types";
import {
  Banknote,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  MessageCircle,
  Navigation,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { DriverMobileView } from "@/components/delivery/driver-mobile-view";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { DeliveryTracker, deliveryStageLabel } from "@/components/orders/delivery-tracker";
import { useCurrentUser } from "@/hooks/use-auth";
import { isTrialLimitReached } from "@/lib/trial-limit";
import { useBranch } from "@/hooks/use-branch";
import {
  buildGoogleMapsUrl,
  useDeliveries,
  useDeliveryActions,
  useDriverCollections,
  useDriverSummary,
  useDrivers,
  useSettleDriverCash,
  useZoneActions,
  useZones,
  type DeliveryOrder,
  type DeliveryStatus,
} from "@/hooks/use-delivery";
import { ApiError } from "@/lib/api";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useConfirm } from "@/components/providers/confirm-dialog-provider";

const STATUS_LABEL: Record<DeliveryStatus, string> = {
  UNASSIGNED: "Needs driver",
  ASSIGNED: "Driver assigned",
  PICKED_UP: "Out for delivery",
  DELIVERED: "Delivered",
  FAILED: "Failed",
};

const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const errMsg = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong");

function DeliveryCard({
  order,
  branchId,
  googleMapsEnabled,
  googleMapsRegion,
}: {
  order: DeliveryOrder;
  branchId: string | null;
  googleMapsEnabled: boolean;
  googleMapsRegion: string | null;
}) {
  const { data: me } = useCurrentUser();
  const { data: drivers } = useDrivers(branchId);
  const { assign, setStatus } = useDeliveryActions(branchId);
  const status = order.deliveryStatus ?? "UNASSIGNED";
  const isDeliveryStaff = me?.user.roleName === "DELIVERY_STAFF";
  const isAssignedToAnotherDriver =
    isDeliveryStaff && !!order.driver && order.driver.id !== me?.user.id;
  const stage = resolveDeliveryTrackingStage({
    status: order.status ?? "OPEN",
    acceptance: order.acceptance ?? "ACCEPTED",
    deliveryStatus: status,
    kotStatuses: (order.kots ?? []).map((k) => k.status),
  });
  const trackUrl =
    typeof window !== "undefined" ? `${window.location.origin}/track/${order.id}` : `/track/${order.id}`;
  const move = (next: DeliveryStatus, collectCash?: boolean) =>
    setStatus.mutate(
      { orderId: order.id, status: next, ...(collectCash ? { collectCash: true } : {}) },
      {
        onSuccess: () => {
          if (collectCash) toast.success("Cash collected & delivery completed");
        },
        onError: (e) => toast.error(errMsg(e)),
      },
    );

  const paidSum = (order.payments ?? []).reduce((s, p) => s + Number(p.amount), 0);
  const balanceDue = Math.max(0, Number(order.totalAmount) - paidSum);
  const isPaid = order.status === "PAID" || balanceDue <= 0.009;

  const copyTrackLink = async () => {
    try {
      await navigator.clipboard.writeText(trackUrl);
      toast.success("Tracking link copied");
    } catch {
      toast.error("Could not copy link");
    }
  };

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-foreground">
            #{order.orderNumber} · {order.guestName ?? "Guest"}
          </p>
          <p className="text-xs text-muted-foreground">
            {order.deliveryAddress ?? "Address in notes"}
            {order.deliveryPincode && ` · ${order.deliveryPincode}`}
          </p>
          {order.deliveryPhone && (
            <a href={`tel:${order.deliveryPhone}`} className="text-xs text-primary underline underline-offset-2">
              {order.deliveryPhone}
            </a>
          )}
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-foreground">
            {deliveryStageLabel(stage)}
          </span>
          {isPaid ? (
            <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              PAID
            </span>
          ) : (
            <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
              COD · Collect {formatCurrency(balanceDue)}
            </span>
          )}
        </div>
      </div>
      <DeliveryTracker
        compact
        stage={stage}
        driverName={order.driver?.name}
        etaAt={order.deliveryEtaAt}
        deliveredAt={order.deliveredAt}
      />
      <p className="text-xs text-muted-foreground">
        {formatCurrency(order.totalAmount)} + {formatCurrency(order.deliveryFee)} delivery
        {order.deliveryZone && ` · ${order.deliveryZone.name}`}
        {order.deliveryEtaAt && ` · ETA ${time(order.deliveryEtaAt)}`}
        {order.scheduledFor && ` · scheduled ${time(order.scheduledFor)}`}
      </p>
      {order.notes && <p className="text-xs italic text-muted-foreground">{order.notes}</p>}
      <div className="flex flex-wrap items-center gap-2">
        {isAssignedToAnotherDriver ? (
          <span className="rounded-md bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
            Assigned to {order.driver?.name}
          </span>
        ) : (
          <>
            {(status === "UNASSIGNED" || status === "ASSIGNED") && (
              <select
                aria-label="Driver"
                value={order.driver?.id ?? ""}
                onChange={(e) =>
                  e.target.value &&
                  assign.mutate(
                    { orderId: order.id, driverId: e.target.value },
                    { onError: (err) => toast.error(errMsg(err)) },
                  )
                }
                className="rounded-lg border border-border bg-background px-2 py-1.5 text-sm"
              >
                <option value="">Assign driver…</option>
                {drivers?.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            )}
            {status === "PICKED_UP" && order.driver && (
              <span className="text-xs text-muted-foreground">Driver: {order.driver.name}</span>
            )}
            {status === "ASSIGNED" && <Button size="sm" onClick={() => move("PICKED_UP")}>Picked up</Button>}
            {status === "PICKED_UP" && (
              <Button
                size="sm"
                disabled={setStatus.isPending}
                onClick={() => move("DELIVERED", !isPaid)}
              >
                {isPaid ? "Delivered" : `Collect Cash (${formatCurrency(balanceDue)}) & Delivered`}
              </Button>
            )}
            {status !== "DELIVERED" && status !== "FAILED" && (
              <Button size="sm" variant="outline" onClick={() => move("FAILED")}>
                Mark failed
              </Button>
            )}
          </>
        )}
        <div className="ml-auto flex items-center gap-1.5">
          <Button type="button" size="sm" variant="ghost" className="h-8 px-2 text-xs" onClick={copyTrackLink}>
            <Copy className="mr-1 h-3.5 w-3.5" />
            Copy link
          </Button>
          <a
            href={`/track/${order.id}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-8 items-center rounded-md px-2 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
            title="Open live tracking page"
          >
            <ExternalLink className="mr-1 h-3.5 w-3.5" />
            Track
          </a>
          {googleMapsEnabled &&
            (() => {
              const mapsUrl = buildGoogleMapsUrl(
                order.deliveryAddress,
                order.deliveryPincode,
                googleMapsRegion,
              );
              if (!mapsUrl) return null;
              return (
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-8 items-center rounded-md px-2 text-xs font-medium text-sky-700 hover:bg-sky-500/10 dark:text-sky-400"
                  title="Open delivery address in Google Maps"
                >
                  <Navigation className="mr-1 h-3.5 w-3.5" />
                  Maps
                </a>
              );
            })()}
          {order.deliveryPhone && (
            <a
              href={`https://wa.me/${order.deliveryPhone.replace(/[^\d]/g, "")}?text=${encodeURIComponent(
                `Hi ${order.guestName ?? ""}, track your order #${order.orderNumber} live here: ${trackUrl}`,
              )}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-8 items-center rounded-md px-2 text-xs font-medium text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-400"
              title="Send tracking link on WhatsApp"
            >
              <MessageCircle className="mr-1 h-3.5 w-3.5" />
              WhatsApp
            </a>
          )}
        </div>
      </div>
    </Card>
  );
}

function ZonesTab({ branchId }: { branchId: string | null }) {
  const { data: zones, isLoading } = useZones(branchId);
  const { create, remove, update } = useZoneActions(branchId);
  const confirm = useConfirm();
  const [form, setForm] = useState({ name: "", fee: "40", minOrderAmount: "0", etaMinutes: "45", pincodes: "" });
  const [errors, setErrors] = useState<{ name?: string; pincodes?: string; fee?: string }>({});

  const validate = () => {
    const errs: typeof errors = {};
    const pincodes = form.pincodes.split(/[\s,]+/).filter(Boolean);
    if (!form.name.trim()) errs.name = "Zone name is required";
    if (pincodes.length === 0) errs.pincodes = "Enter at least one pincode";
    if (isNaN(Number(form.fee)) || Number(form.fee) < 0) errs.fee = "Enter a valid fee";
    return errs;
  };

  const { data: authData } = useCurrentUser();
  const planStatus = (authData?.user as { planStatus?: string } | undefined)?.planStatus;
  const submit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isTrialLimitReached(zones?.length ?? 0, "Delivery", planStatus)) return;
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      toast.error(Object.values(errs)[0]);
      return;
    }
    setErrors({});
    const pincodes = form.pincodes.split(/[\s,]+/).filter(Boolean);
    create.mutate(
      {
        name: form.name.trim(),
        fee: form.fee,
        minOrderAmount: form.minOrderAmount,
        etaMinutes: Number(form.etaMinutes),
        pincodes,
        isActive: true,
      },
      {
        onSuccess: () => {
          toast.success("Zone added");
          setForm({ ...form, name: "", pincodes: "" });
          setErrors({});
        },
        onError: (e) => toast.error(errMsg(e)),
      },
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <Card className="p-4">
        <form onSubmit={submit} noValidate className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 items-start">
            <div className="flex flex-col gap-1">
              <Input
                placeholder="Zone name *"
                value={form.name}
                aria-invalid={Boolean(errors.name)}
                onChange={(e) => {
                  setForm({ ...form, name: e.target.value });
                  if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                }}
              />
              {errors.name && <p className="text-xs font-medium text-destructive">{errors.name}</p>}
            </div>
            <div className="flex flex-col gap-1">
              <Input
                placeholder="Fee"
                inputMode="decimal"
                value={form.fee}
                aria-invalid={Boolean(errors.fee)}
                onChange={(e) => {
                  setForm({ ...form, fee: e.target.value });
                  if (errors.fee) setErrors((prev) => ({ ...prev, fee: undefined }));
                }}
              />
              {errors.fee && <p className="text-xs font-medium text-destructive">{errors.fee}</p>}
            </div>
            <div className="flex flex-col gap-1">
              <Input
                placeholder="Min order"
                inputMode="decimal"
                value={form.minOrderAmount}
                onChange={(e) => setForm({ ...form, minOrderAmount: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-1">
              <Input
                placeholder="ETA (min)"
                inputMode="numeric"
                value={form.etaMinutes}
                onChange={(e) => setForm({ ...form, etaMinutes: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-1">
              <Input
                placeholder="Pincodes (e.g. 395007) *"
                value={form.pincodes}
                aria-invalid={Boolean(errors.pincodes)}
                onChange={(e) => {
                  setForm({ ...form, pincodes: e.target.value });
                  if (errors.pincodes) setErrors((prev) => ({ ...prev, pincodes: undefined }));
                }}
              />
              {errors.pincodes && <p className="text-xs font-medium text-destructive">{errors.pincodes}</p>}
            </div>
            <div className="sm:col-span-2 lg:col-span-5">
              <Button type="submit" disabled={create.isPending}>
                {create.isPending ? "Adding…" : "Add zone"}
              </Button>
              <p className="mt-2 text-xs text-muted-foreground">
                Until you add a zone, delivery orders are accepted from anywhere with no fee. Once a zone exists, only
                its pincodes can order delivery.
              </p>
            </div>
          </div>
        </form>
      </Card>
      <Card className="flex flex-col divide-y divide-border p-2">
        {isLoading ? (
          <Skeleton className="m-4 h-12" />
        ) : zones && zones.length > 0 ? (
          zones.map((z) => (
            <div key={z.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
              <div>
                <p className={cn("font-medium", !z.isActive && "text-muted-foreground line-through")}>{z.name}</p>
                <p className="text-xs text-muted-foreground">
                  {formatCurrency(z.fee)} fee · min {formatCurrency(z.minOrderAmount)} · {z.etaMinutes} min ·{" "}
                  {z.pincodes.join(", ")}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => update.mutate({ id: z.id, dto: { isActive: !z.isActive } }, { onError: (e) => toast.error(errMsg(e)) })}
                >
                  {z.isActive ? "Disable" : "Enable"}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    const ok = await confirm({
                      title: `Delete zone "${z.name}"?`,
                      description: "Orders will no longer be matched to this delivery zone.",
                      confirmText: "Delete zone",
                      variant: "destructive",
                      icon: "trash",
                    });
                    if (ok) remove.mutate(z.id);
                  }}
                >
                  Delete
                </Button>
              </div>
            </div>
          ))
        ) : (
          <p className="p-6 text-center text-sm text-muted-foreground">No delivery zones yet.</p>
        )}
      </Card>
    </div>
  );
}

function DriverCollectionsTab({ branchId }: { branchId: string | null }) {
  const today = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  })();
  const [date, setDate] = useState(today);
  const [expandedDriverId, setExpandedDriverId] = useState<string | null>(null);
  const { data, isLoading } = useDriverCollections(branchId, date);
  const settle = useSettleDriverCash(branchId);
  const confirm = useConfirm();

  const drivers = data?.drivers ?? [];
  const totalCash = drivers.reduce((s, d) => s + d.cashCollected, 0);
  const totalUpi = drivers.reduce((s, d) => s + d.upiCollected, 0);
  const totalPendingCash = drivers
    .filter((d) => !d.settlement)
    .reduce((s, d) => s + d.cashCollected, 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <label htmlFor="collections-date" className="text-xs font-medium text-muted-foreground">
            Date:
          </label>
          <Input
            id="collections-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="h-9 w-40"
          />
        </div>

        <div className="flex flex-wrap gap-3 text-xs">
          <span className="rounded-lg border border-border bg-card px-3 py-1.5">
            Cash: <strong>{formatCurrency(totalCash)}</strong>
          </span>
          <span className="rounded-lg border border-border bg-card px-3 py-1.5">
            UPI: <strong>{formatCurrency(totalUpi)}</strong>
          </span>
          <span className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-amber-800 dark:text-amber-300">
            Pending Cash Handover: <strong>{formatCurrency(totalPendingCash)}</strong>
          </span>
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-40 w-full rounded-xl" />
      ) : drivers.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          No delivery drivers found for this branch.
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {drivers.map((row) => {
            const expanded = expandedDriverId === row.driverId;
            return (
              <Card key={row.driverId} className="p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold text-foreground">
                        {row.driverName}
                      </h3>
                      <Badge variant="secondary" className="text-[11px]">
                        {row.deliveredCount} delivered
                      </Badge>
                      {row.settlement ? (
                        <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-[11px]">
                          <CheckCircle2 className="h-3 w-3 mr-1" />
                          Collected by {row.settlement.collectedByName} ({time(row.settlement.settledAt)})
                        </Badge>
                      ) : row.cashCollected > 0 ? (
                        <Badge className="bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30 text-[11px]">
                          Pending Cash Handover
                        </Badge>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Cash: <strong className="text-foreground">{formatCurrency(row.cashCollected)}</strong> ·
                      UPI: <strong className="text-foreground ml-1">{formatCurrency(row.upiCollected)}</strong> ·
                      Total: <strong className="text-foreground ml-1">{formatCurrency(row.totalCollected)}</strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 text-xs"
                      onClick={() =>
                        setExpandedDriverId(expanded ? null : row.driverId)
                      }
                    >
                      {expanded ? (
                        <>
                          <ChevronUp className="h-3.5 w-3.5 mr-1" />
                          Hide Orders
                        </>
                      ) : (
                        <>
                          <ChevronDown className="h-3.5 w-3.5 mr-1" />
                          View Orders ({row.orders.length})
                        </>
                      )}
                    </Button>

                    {!row.settlement && row.deliveredCount > 0 && (
                      <Button
                        type="button"
                        size="sm"
                        className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                        disabled={settle.isPending}
                        onClick={async () => {
                          const ok = await confirm({
                            title: `Collect ${formatCurrency(row.cashCollected)} from ${row.driverName}?`,
                            description: `Marks ${row.driverName}'s cash collection for ${date} as handed over and settled (UPI: ${formatCurrency(row.upiCollected)}).`,
                            confirmText: "Confirm Cash Collected",
                          });
                          if (!ok) return;
                          settle.mutate(
                            { driverId: row.driverId, date },
                            {
                              onSuccess: () =>
                                toast.success(`Cash collected from ${row.driverName}`),
                              onError: (e) => toast.error(errMsg(e)),
                            },
                          );
                        }}
                      >
                        <Banknote className="h-3.5 w-3.5 mr-1" />
                        Collect Cash ({formatCurrency(row.cashCollected)})
                      </Button>
                    )}
                  </div>
                </div>

                {expanded && (
                  <div className="border-t border-border/70 pt-3">
                    {row.orders.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        No delivered orders on {date}.
                      </p>
                    ) : (
                      <div className="rounded-lg border border-border divide-y divide-border text-xs">
                        {row.orders.map((o) => {
                          const methods = [
                            ...new Set((o.payments ?? []).map((p) => p.method)),
                          ].join(" + ");
                          return (
                            <div
                              key={o.id}
                              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                            >
                              <div>
                                <span className="font-semibold text-foreground">
                                  #{o.orderNumber}
                                </span>
                                <span className="text-muted-foreground ml-2">
                                  {o.guestName ?? "Guest"} · {methods || "PREPAID"}
                                </span>
                              </div>
                              <div className="flex items-center gap-3">
                                {o.deliveredAt && (
                                  <span className="text-muted-foreground">
                                    {time(o.deliveredAt)}
                                  </span>
                                )}
                                <span className="font-bold tabular-nums text-foreground">
                                  {formatCurrency(o.totalAmount)}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function DeliveryPage() {
  const { branchId } = useBranch();
  const { data: me } = useCurrentUser();
  const isDeliveryStaff = me?.user.roleName === "DELIVERY_STAFF";
  const [tab, setTab] = useState<"active" | "history" | "collections" | "zones" | "driver">("active");
  const { data: orders, isLoading } = useDeliveries(branchId, tab === "history");
  const { data: summary } = useDriverSummary(branchId);

  if (isDeliveryStaff) {
    return <DriverMobileView branchId={branchId} />;
  }

  const googleMapsEnabled = summary?.googleMapsEnabled ?? true;
  const googleMapsRegion = summary?.googleMapsRegion ?? null;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-[32px] font-semibold tracking-tight text-foreground">Delivery</h1>
        <p className="text-sm text-muted-foreground">Assign drivers, track deliveries, collect COD cash, and manage zones</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: "active", label: "Active" },
            { key: "history", label: "History" },
            { key: "collections", label: "Driver Collections" },
            { key: "zones", label: "Zones" },
            { key: "driver", label: "Driver Mobile View" },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={cn(
              "rounded-full border px-3.5 py-1 text-xs transition-colors",
              tab === t.key
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-muted-foreground hover:bg-secondary",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === "driver" ? (
        <DriverMobileView branchId={branchId} />
      ) : tab === "collections" ? (
        <DriverCollectionsTab branchId={branchId} />
      ) : tab === "zones" ? (
        <ZonesTab branchId={branchId} />
      ) : isLoading ? (
        <Skeleton className="h-24" />
      ) : orders && orders.length > 0 ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {orders.map((o) => (
            <DeliveryCard
              key={o.id}
              order={o}
              branchId={branchId}
              googleMapsEnabled={googleMapsEnabled}
              googleMapsRegion={googleMapsRegion}
            />
          ))}
        </div>
      ) : (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          {tab === "active" ? "No active deliveries." : "No completed deliveries yet."}
        </Card>
      )}
    </div>
  );
}
