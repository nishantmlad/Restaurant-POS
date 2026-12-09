"use client";

import { formatTokenLabel, type DeliveryTrackingStage } from "@nodedr-restaurant/types";
import { ArrowLeft, Bike, Clock, Headphones, Phone, RefreshCw, Store } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { DeliveryTracker, deliveryStageLabel } from "@/components/orders/delivery-tracker";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { resolveWsUrl } from "@/lib/ws-url";

interface TrackingPayload {
  orderId: string;
  branchId: string;
  orderNumber: string;
  dailyToken: number | null;
  restaurantName: string;
  branchName: string;
  branchPhone: string | null;
  logoUrl: string | null;
  stage: DeliveryTrackingStage;
  acceptance: string;
  status: string;
  kitchenStatus: string | null;
  deliveryStatus: string | null;
  driverName: string | null;
  driverPhone: string | null;
  zoneName: string | null;
  customerFirstName: string | null;
  cancelReason: string | null;
  createdAt: string;
  scheduledFor: string | null;
  etaAt: string | null;
  acceptedAt: string | null;
  readyAt: string | null;
  deliveredAt: string | null;
  items: {
    name: string;
    quantity: number;
    modifiers: string[];
  }[];
}

export default function TrackOrderPage() {
  const params = useParams<{ orderId: string }>();
  const orderId = params?.orderId;
  const [data, setData] = useState<TrackingPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async (manual = false) => {
      if (!orderId) return;
      if (manual) setRefreshing(true);
      try {
        const res = await fetch(`/api/v1/public/track/${encodeURIComponent(orderId)}`);
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          setError(body.message || "Delivery order not found");
          return;
        }
        const json: TrackingPayload = await res.json();
        setData(json);
        setError(null);
      } catch {
        setError("Connection problem — retrying automatically");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [orderId],
  );

  useEffect(() => {
    void load();
    const id = setInterval(() => void load(), 5000);
    return () => clearInterval(id);
  }, [load]);

  useEffect(() => {
    if (!data?.branchId || !orderId) return;
    let socket: Socket | null = null;
    try {
      socket = io(resolveWsUrl(), {
        query: { branchId: data.branchId, public: "true" },
        transports: ["websocket", "polling"],
      });
      const onUpdate = (payload?: { id?: string; orderId?: string }) => {
        if (!payload?.id || payload.id === orderId || payload.orderId === orderId) {
          void load();
        }
      };
      socket.on("order.updated", onUpdate);
      socket.on("kot.updated", () => void load());
    } catch {
      // Polling fallback covers updates
    }
    return () => {
      socket?.disconnect();
    };
  }, [data?.branchId, orderId, load]);

  const fmtTime = (iso?: string | null) =>
    iso ? new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : null;

  return (
    <main className="min-h-dvh bg-background py-6 px-4 flex justify-center">
      <div className="w-full max-w-lg flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <Link
            href="/track"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Track another order
          </Link>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 px-2.5 text-xs"
            onClick={() => void load(true)}
            disabled={refreshing}
          >
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>

        {loading ? (
          <Card className="p-6 flex flex-col gap-4">
            <Skeleton className="h-10 w-2/3" />
            <Skeleton className="h-44 w-full" />
          </Card>
        ) : error && !data ? (
          <Card className="p-6 text-center flex flex-col items-center gap-3">
            <p className="text-sm font-medium text-destructive">{error}</p>
            <Link href="/track" className="text-xs font-semibold text-primary underline">
              Back to order lookup
            </Link>
          </Card>
        ) : data ? (
          <>
            <Card className="p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3 border-b border-border pb-4">
                <div className="flex items-center gap-3 min-w-0">
                  {data.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={data.logoUrl}
                      alt={data.restaurantName}
                      className="h-10 w-10 rounded-xl object-cover border border-border"
                    />
                  ) : (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Store className="h-5 w-5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <h1 className="text-base font-bold text-foreground truncate">{data.restaurantName}</h1>
                    <p className="text-xs text-muted-foreground truncate">{data.branchName}</p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  {data.dailyToken != null && (
                    <span className="inline-block rounded-md bg-primary/15 px-2 py-0.5 text-xs font-bold text-primary">
                      Token {formatTokenLabel(data.dailyToken, data.orderNumber)}
                    </span>
                  )}
                  <p className="text-xs font-mono text-muted-foreground mt-0.5">#{data.orderNumber}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-secondary/40 px-3.5 py-2.5">
                <div className="flex items-center gap-2">
                  <Bike className="h-4 w-4 text-primary shrink-0" />
                  <span className="text-sm font-semibold text-foreground">
                    {deliveryStageLabel(data.stage)}
                  </span>
                </div>
                {data.etaAt && data.stage !== "DELIVERED" && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" />
                    ETA {fmtTime(data.etaAt)}
                  </span>
                )}
              </div>

              <DeliveryTracker
                stage={data.stage}
                driverName={data.driverName}
                etaAt={data.etaAt}
                deliveredAt={data.deliveredAt}
                cancelReason={data.cancelReason}
              />

              {(data.driverName || data.zoneName || data.customerFirstName) && (
                <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-border pt-3 text-xs text-muted-foreground">
                  {data.customerFirstName && (
                    <span>
                      Customer: <strong className="text-foreground">{data.customerFirstName}</strong>
                    </span>
                  )}
                  {data.driverName && (
                    <span>
                      Driver: <strong className="text-foreground">{data.driverName}</strong>
                    </span>
                  )}
                  {data.zoneName && (
                    <span>
                      Zone: <strong className="text-foreground">{data.zoneName}</strong>
                    </span>
                  )}
                </div>
              )}

              {(data.branchPhone || data.driverPhone) && (
                <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                  {data.branchPhone && (
                    <a
                      href={`tel:${data.branchPhone}`}
                      className="inline-flex flex-1 min-w-[140px] h-10 items-center justify-center gap-2 rounded-xl border border-border bg-secondary/40 px-3 text-xs font-semibold text-foreground hover:bg-secondary transition-colors"
                    >
                      <Headphones className="h-4 w-4 text-primary shrink-0" />
                      <span>Call Support</span>
                    </a>
                  )}
                  {data.driverPhone && (
                    <a
                      href={`tel:${data.driverPhone}`}
                      className="inline-flex flex-1 min-w-[140px] h-10 items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300 transition-colors"
                    >
                      <Phone className="h-4 w-4 shrink-0" />
                      <span>Call Delivery Boy</span>
                    </a>
                  )}
                </div>
              )}
            </Card>

            <Card className="p-5 flex flex-col gap-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Order Items ({data.items.reduce((s, i) => s + i.quantity, 0)})
              </h2>
              <ul className="divide-y divide-border text-sm">
                {data.items.map((item, idx) => (
                  <li key={idx} className="py-2 first:pt-0 last:pb-0">
                    <span className="font-medium text-foreground">
                      {item.quantity}× {item.name}
                    </span>
                    {item.modifiers.length > 0 && (
                      <p className="text-xs text-muted-foreground">{item.modifiers.join(", ")}</p>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          </>
        ) : null}
      </div>
    </main>
  );
}
