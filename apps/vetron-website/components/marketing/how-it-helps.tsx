import {
  BarChart3,
  BellRing,
  ChefHat,
  LayoutGrid,
  Mic,
  Package,
  Plug,
  QrCode,
  ShieldCheck,
  Truck,
  Users,
  WifiOff,
} from "lucide-react";
import { Reveal, RevealGroup, RevealItem } from "@/components/marketing/reveal";

const cards = [
  {
    icon: QrCode,
    badge: "Zero Errors",
    problem: "Waiter forgets orders",
    title: "Direct QR to Kitchen",
    desc: "Guests scan table QR, pick dishes, and send orders straight to the kitchen — zero missed items and faster table turns.",
  },
  {
    icon: ChefHat,
    badge: "Zero Paper",
    problem: "Kitchen misses paper KOTs",
    title: "Live KDS + Audio Alert",
    desc: "Orders land on kitchen screens with chime alerts, spice notes, and prep-time timers. No lost paper slips.",
  },
  {
    icon: LayoutGrid,
    badge: "1-Click GST",
    problem: "Cashier makes wrong bills",
    title: "Controlled POS Billing",
    desc: "Auto-calculated GST, live table layout, split bills, and 1-click 80mm thermal receipts. Prices and taxes stay locked.",
  },
  {
    icon: ShieldCheck,
    badge: "Anti-Theft",
    problem: "Unauthorized voids or discounts",
    title: "RBAC + Audit Logs",
    desc: "Every refund, cancellation, and discount is gated by role permissions and logged with who, when, and why.",
  },
  {
    icon: WifiOff,
    badge: "Offline Ready",
    problem: "Internet goes down mid-rush",
    title: "100% Offline Billing",
    desc: "Wi-Fi drops during peak dinner? Keep taking orders, generating UPI QRs, and printing 80mm bills on your LAN.",
  },
  {
    icon: Package,
    badge: "Zero Waste",
    problem: "Raw stock expires & wastes",
    title: "Inventory + Stock Alerts",
    desc: "Track ingredient levels and GRN batch expiry in real time, with automated WhatsApp & Email low-stock alerts.",
  },
  {
    icon: Users,
    badge: "Repeat Visits",
    problem: "Customers don't repeat",
    title: "Customer CRM & Loyalty",
    desc: "Track guest visit history, phone numbers, and earn-and-redeem loyalty points to bring first-timers back.",
  },
  {
    icon: BarChart3,
    badge: "Live Numbers",
    problem: "Owner doesn't know daily sales",
    title: "Daily EOD Z-Reports",
    desc: "See Cash vs UPI, driver COD reconciliation, top sellers, and GST summaries — plus scheduled email reports.",
  },
  {
    icon: BellRing,
    badge: "Instant Ping",
    problem: "Waiter is busy during rush",
    title: "1-Tap Call Waiter Alerts",
    desc: "Diners request water, cutlery, or the final bill right from their phone. Alerts ping staff immediately.",
  },
  {
    icon: Mic,
    badge: "Voice POS",
    problem: "Typing orders slows down rush hour",
    title: "Speak to Order",
    desc: "Speak dish names and quantities naturally (e.g. '2 Butter Naan') to add items straight to the POS cart.",
  },
  {
    icon: Plug,
    badge: "Aggregators",
    problem: "Juggling Swiggy & Zomato tablets",
    title: "Swiggy & Zomato Sync",
    desc: "Accept Swiggy, Zomato & UrbanPiper orders in one POS drawer with separate platform menu pricing.",
  },
  {
    icon: Truck,
    badge: "Driver App",
    problem: "Delivery cash settlement errors",
    title: "Delivery & Driver Settlement",
    desc: "Assign drivers, 1-tap Google Maps navigation, Cash/UPI split collection, and End-of-Duty reports.",
  },
];

export function HowItHelps() {
  return (
    <section id="features" className="border-t border-border/60 bg-muted/20 px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">
            Everything Your Restaurant Needs
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            How It Helps You
          </h2>
        </Reveal>

        <RevealGroup className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((c) => (
            <RevealItem
              key={c.title}
              className="group flex flex-col rounded-xl border border-border/70 bg-card p-6 shadow-2xs transition-all duration-200 hover:-translate-y-1 hover:border-primary/50 hover:shadow-md"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <c.icon className="size-5" />
                </div>
                <span className="rounded-md border border-border bg-muted/50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  {c.badge}
                </span>
              </div>
              <p className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-primary">
                Problem: {c.problem}
              </p>
              <h3 className="mt-1 text-base font-semibold text-foreground">{c.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{c.desc}</p>
            </RevealItem>
          ))}
        </RevealGroup>
      </div>
    </section>
  );
}
