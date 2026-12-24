"use client";

import { useState } from "react";
import { AlertTriangle, ArrowRight, CheckCircle2, XCircle } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { Reveal } from "@/components/marketing/reveal";
import { Button } from "@/components/ui/button";

type CategoryId = "core" | "chain" | "ownership";

interface ComparisonRow {
  feature: string;
  vetron: string;
  traditional: string;
  commission: string;
}

const categories: { id: CategoryId; label: string; rows: ComparisonRow[] }[] = [
  {
    id: "core",
    label: "Core POS & Speed",
    rows: [
      {
        feature: "Cashier Speed: Speak to Order",
        vetron: "Speak naturally (e.g. '2 Butter Naan') to add to cart",
        traditional: "Manual mouse/touch typing only",
        commission: "Customer tapping only; no cashier voice POS",
      },
      {
        feature: "Kitchen Display System (KDS)",
        vetron: "Included — station routing, prep timers & audio chime",
        traditional: "Costly separate add-on module",
        commission: "Limited or extra charge",
      },
      {
        feature: "Offline-First LAN Billing",
        vetron: "Keeps billing, KDS & printing when internet drops",
        traditional: "Requires bulky legacy server setup",
        commission: "Stops working without active internet",
      },
      {
        feature: "Fake QR Order Protection",
        vetron: "Built-in GPS Radius Guard (100m+ geofence)",
        traditional: "No GPS protection",
        commission: "No GPS protection",
      },
    ],
  },
  {
    id: "chain",
    label: "Multi-Branch & Sync",
    rows: [
      {
        feature: "Multi-Outlet in Single Login",
        vetron: "Switch branches in 1 click with branch-wise settings",
        traditional: "Separate license per outlet",
        commission: "Separate account setup",
      },
      {
        feature: "Swiggy & Zomato Integration",
        vetron: "Direct API & UrbanPiper sync + platform pricing",
        traditional: "Extra middleware fees",
        commission: "Not included",
      },
      {
        feature: "Inventory, Expiry & Alerts",
        vetron: "Batch/GRN expiry tracking + WhatsApp/Email alerts",
        traditional: "Manual registers or basic stock",
        commission: "No inventory intelligence",
      },
      {
        feature: "Customer CRM & Loyalty",
        vetron: "Built-in CRM, visit history & loyalty ledger",
        traditional: "Expensive 3rd-party SMS/CRM add-on",
        commission: "Platform owns diner data",
      },
    ],
  },
  {
    id: "ownership",
    label: "Ownership & Security",
    rows: [
      {
        feature: "Commission & Pricing Model",
        vetron: "Flat predictable subscription (0% commission)",
        traditional: "High upfront license + costly add-ons",
        commission: "1%–3% commission on every order",
      },
      {
        feature: "RBAC & Audit Logs",
        vetron: "Granular role permissions + refund/void audit log",
        traditional: "Usually a paid add-on",
        commission: "No staff void/reprint control",
      },
      {
        feature: "Data & Menu Ownership",
        vetron: "100% yours — exportable, self-hostable anytime",
        traditional: "Locked to proprietary vendor format",
        commission: "Platform controls customer & menu data",
      },
    ],
  },
];

export function ComparisonSection() {
  const [activeTab, setActiveTab] = useState<CategoryId>("core");
  const current = categories.find((c) => c.id === activeTab)!;

  return (
    <section
      id="compare"
      className="border-t border-border/60 bg-muted/20 px-4 py-16 sm:px-6 sm:py-20"
    >
      <div className="mx-auto max-w-6xl">
        <Reveal className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">
              Side-by-Side Comparison
            </p>
            <h2 className="mt-1.5 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              Why Vetron POS Wins
            </h2>
            <p className="mt-2 text-base text-muted-foreground">
              Flat zero-commission subscription vs high-commission QR apps &amp; costly traditional POS.
            </p>
          </div>
          <Button
            className="w-fit shrink-0"
            render={<Link href="/#contact" />}
          >
            Book a Demo
            <ArrowRight className="size-4" data-icon="inline-end" />
          </Button>
        </Reveal>

        {/* Category Filter Tabs */}
        <Reveal delay={0.08} className="mt-8 flex justify-start">
          <div
            role="tablist"
            aria-label="Comparison categories"
            className="inline-flex flex-wrap gap-1 rounded-xl border border-border/70 bg-card p-1 shadow-2xs"
          >
            {categories.map((cat) => {
              const active = activeTab === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(cat.id)}
                  className={`relative rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                    active
                      ? "text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="compare-category-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      className="absolute inset-0 rounded-lg bg-primary shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{cat.label}</span>
                </button>
              );
            })}
          </div>
        </Reveal>

        {/* Compact Comparison Table */}
        <Reveal delay={0.12} className="mt-6">
          <div className="overflow-x-auto rounded-2xl border border-border/70 bg-card shadow-sm">
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <th className="w-[24%] px-5 py-3.5">Feature / Capability</th>
                  <th className="w-[28%] bg-primary/8 px-5 py-3.5 text-primary">
                    Vetron POS
                  </th>
                  <th className="w-[24%] px-5 py-3.5">Traditional POS</th>
                  <th className="w-[24%] px-5 py-3.5">QR Commission Platforms</th>
                </tr>
              </thead>
              <AnimatePresence mode="wait">
                <motion.tbody
                  key={activeTab}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="divide-y divide-border/60"
                >
                  {current.rows.map((r) => (
                    <tr
                      key={r.feature}
                      className="transition-colors hover:bg-muted/20"
                    >
                      <td className="px-5 py-4 font-semibold text-foreground">
                        {r.feature}
                      </td>
                      <td className="bg-primary/4 px-5 py-4 font-medium text-foreground">
                        <span className="inline-flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                          <span>{r.vetron}</span>
                        </span>
                      </td>
                      <td className="px-5 py-4 text-muted-foreground">
                        <span className="inline-flex items-start gap-2">
                          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
                          <span>{r.traditional}</span>
                        </span>
                      </td>
                      <td className="px-5 py-4 text-muted-foreground">
                        <span className="inline-flex items-start gap-2">
                          <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
                          <span>{r.commission}</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </motion.tbody>
              </AnimatePresence>
            </table>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
