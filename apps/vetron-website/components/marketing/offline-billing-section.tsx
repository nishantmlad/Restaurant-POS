"use client";

import { useState } from "react";
import { CheckCircle2, Cloud, Printer, RefreshCw, WifiOff } from "lucide-react";
import { Reveal } from "@/components/marketing/reveal";
import { cn } from "@/lib/utils";

type SyncMode = "offline" | "syncing" | "synced";

const points = [
  {
    num: "1.",
    title: "Print Bills Without Internet",
    desc: "Generate GST bills and takeaway tokens using your connected thermal printer.",
  },
  {
    num: "2.",
    title: "Your Orders Stay Saved",
    desc: "Every offline bill is securely saved on your local server until internet returns.",
  },
  {
    num: "3.",
    title: "Automatic Server Sync",
    desc: "Once back online, saved bills sync cleanly without creating duplicate transactions.",
  },
  {
    num: "4.",
    title: "Keep Your Counter Moving",
    desc: "Staff continue serving customers and processing bills without waiting for internet.",
  },
];

export function OfflineBillingSection() {
  const [mode, setMode] = useState<SyncMode>("synced");

  return (
    <section className="border-t border-border/60 bg-background px-4 py-20 sm:px-6">
      <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-2">
        <Reveal>
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-md">
            <div className="flex items-center justify-between bg-foreground px-4 py-3 text-xs font-medium text-background">
              <span className="inline-flex items-center gap-2">
                {mode === "offline" ? (
                  <WifiOff className="size-3.5 text-amber-400" />
                ) : mode === "syncing" ? (
                  <RefreshCw className="size-3.5 animate-spin text-sky-400" />
                ) : (
                  <Cloud className="size-3.5 text-emerald-400" />
                )}
                {mode === "offline"
                  ? "OFFLINE · LOCAL LAN ACTIVE"
                  : mode === "syncing"
                    ? "SYNCING TO SERVER..."
                    : "ONLINE · SERVER SYNCED"}
              </span>
              <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                {mode === "offline" ? "LOCAL MODE" : mode === "syncing" ? "SYNCING" : "ALL SYNCED"}
              </span>
            </div>

            <div className="flex flex-col gap-3 p-5">
              <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                    Cashier Counter Status
                  </p>
                  <p className="text-sm font-bold text-foreground">
                    Zero Interruption · 100% Functional
                  </p>
                </div>
                <span className="rounded-md border border-border bg-background px-2.5 py-1 text-[11px] font-bold">
                  LOCAL POS
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-border px-4 py-2.5 text-sm">
                <span className="inline-flex items-center gap-2 font-medium">
                  <Printer className="size-4 text-muted-foreground" />
                  Table #7 GST Bill (₹640)
                </span>
                <span className="text-xs font-semibold text-emerald-600">
                  {mode === "offline" ? "SAVED LOCALLY" : "SYNCED ✓"}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-border px-4 py-2.5 text-sm">
                <span className="font-medium">Takeaway Token #42 Created</span>
                <span className="text-xs font-semibold text-emerald-600">
                  {mode === "offline" ? "SAVED LOCALLY" : "SYNCED ✓"}
                </span>
              </div>

              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="size-4" />
                    {mode === "offline"
                      ? "18 Bills Queued Safely on Local Server"
                      : mode === "syncing"
                        ? "Syncing 18 / 18 Bills..."
                        : "18 / 18 Bills Synced"}
                  </span>
                  <span className="text-[11px] uppercase text-emerald-700 dark:text-emerald-300">
                    {mode === "synced" ? "ALL SYNCED ✓" : mode.toUpperCase()}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-emerald-500/20">
                  <div
                    className={cn(
                      "h-full rounded-full bg-emerald-600 transition-all duration-300",
                      mode === "offline" ? "w-1/3" : mode === "syncing" ? "w-2/3" : "w-full",
                    )}
                  />
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground">
                  All offline orders matched &amp; synced cleanly. Zero lost bills, zero duplicates.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1">
                {(
                  [
                    { id: "offline", label: "1. Offline" },
                    { id: "syncing", label: "2. Syncing" },
                    { id: "synced", label: "3. Synced" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMode(tab.id)}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-xs font-semibold transition-colors",
                      mode === tab.id
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.1}>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
            <WifiOff className="size-3.5" />
            Works Even Without Internet
          </span>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Internet Gone? Your Billing Doesn&apos;t Stop.
          </h2>
          <p className="mt-3 text-base text-muted-foreground">
            No internet? No problem. Keep taking orders, generating bills, and printing receipts even when your Wi-Fi goes down.
          </p>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {points.map((p) => (
              <div
                key={p.num}
                className="rounded-xl border border-border/70 bg-card p-4 shadow-2xs"
              >
                <h3 className="text-sm font-semibold text-foreground">
                  {p.num} {p.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{p.desc}</p>
              </div>
            ))}
          </div>

          <p className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
            <CheckCircle2 className="size-4" />
            No internet? Your restaurant keeps running.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
