import { AlertTriangle, ArrowRight, CheckCircle2, XCircle } from "lucide-react";
import Link from "next/link";
import { Reveal } from "@/components/marketing/reveal";
import { Button } from "@/components/ui/button";

const rows = [
  {
    feature: "Commission & Pricing Model",
    vetron: "Flat predictable subscription (0% commission)",
    traditional: "High upfront license + costly add-ons",
    qrApps: "1%–3% commission on every order",
  },
  {
    feature: "Cashier Speed: Speak to Order",
    vetron: "Speak naturally (e.g. '2 Butter Naan') to add to cart",
    traditional: "Manual mouse/touch typing only",
    qrApps: "Customer tapping only; no cashier voice POS",
  },
  {
    feature: "Kitchen Display System (KDS)",
    vetron: "Included — station routing, prep-time alerts & audio chime",
    traditional: "Costly separate add-on module",
    qrApps: "Limited or extra charge",
  },
  {
    feature: "Offline-First LAN Billing",
    vetron: "Keeps billing, KDS & printing when internet drops",
    traditional: "Requires bulky legacy server setup",
    qrApps: "Stops working without active internet",
  },
  {
    feature: "Fake QR Order Protection",
    vetron: "Built-in GPS Radius Guard (100m+ geofence)",
    traditional: "No GPS protection",
    qrApps: "No GPS protection",
  },
  {
    feature: "RBAC & Audit Logs",
    vetron: "Granular role permissions + refund/void audit log",
    traditional: "Usually a paid add-on",
    qrApps: "No staff void/reprint control",
  },
  {
    feature: "Customer CRM & Loyalty Points",
    vetron: "Built-in CRM, visit history & loyalty ledger",
    traditional: "Expensive 3rd-party SMS/CRM add-on",
    qrApps: "Platform owns diner data",
  },
  {
    feature: "Multi-Outlet in Single Login",
    vetron: "Switch branches in 1 click with branch-wise settings",
    traditional: "Separate license per outlet",
    qrApps: "Separate account setup",
  },
  {
    feature: "Swiggy & Zomato Integration",
    vetron: "Direct API & UrbanPiper sync + platform pricing",
    traditional: "Extra middleware fees",
    qrApps: "Not included",
  },
  {
    feature: "Inventory, Expiry & Alerts",
    vetron: "Batch/GRN expiry tracking + WhatsApp/Email alerts",
    traditional: "Manual registers or basic stock",
    qrApps: "No inventory intelligence",
  },
];

export function ComparisonSection() {
  return (
    <section id="compare" className="border-t border-border/60 bg-muted/20 px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <Reveal className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">
              Honest Market Comparison
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              Why Vetron POS Wins
            </h2>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">
              Flat zero-commission subscription vs high-commission QR apps &amp; costly traditional POS.
            </p>
          </div>
          <Button size="lg" render={<Link href="/#contact" />} className="shrink-0">
            Book a Demo
            <ArrowRight className="size-4" data-icon="inline-end" />
          </Button>
        </Reveal>

        <div className="mt-10 overflow-x-auto rounded-2xl border border-border bg-card shadow-sm">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-3.5 font-semibold">Feature / Capability</th>
                <th className="bg-primary/10 px-4 py-3.5 font-bold text-primary">
                  Vetron POS
                </th>
                <th className="px-4 py-3.5 font-semibold">Traditional POS</th>
                <th className="px-4 py-3.5 font-semibold">QR Commission Platforms</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.feature} className="hover:bg-muted/20">
                  <td className="px-4 py-3.5 font-medium text-foreground">{r.feature}</td>
                  <td className="bg-primary/5 px-4 py-3.5 font-medium text-foreground">
                    <span className="inline-flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                      <span>{r.vetron}</span>
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-muted-foreground">
                    <span className="inline-flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-500" />
                      <span>{r.traditional}</span>
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-muted-foreground">
                    <span className="inline-flex items-start gap-2">
                      <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
                      <span>{r.qrApps}</span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
