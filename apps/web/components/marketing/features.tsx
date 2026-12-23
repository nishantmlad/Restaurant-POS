import {
  ChefHat,
  GitBranch,
  Gift,
  Mic,
  MonitorSmartphone,
  Package,
  Plug,
  QrCode,
  Receipt,
  ShieldCheck,
  Truck,
  UtensilsCrossed,
  WifiOff,
} from "lucide-react";
import { Reveal, RevealGroup, RevealItem } from "@/components/marketing/reveal";

const features = [
  {
    icon: UtensilsCrossed,
    title: "Dine-in POS & billing",
    description:
      "Modifiers, combos, split & merge bills, tips, gift cards, multi-payment checkout, and tax-inclusive GST pricing done right.",
  },
  {
    icon: ChefHat,
    title: "Live Kitchen Display",
    description:
      "KOTs auto-routed to the right kitchen station, reprint & priority controls, and per-station prep-time reporting.",
  },
  {
    icon: QrCode,
    title: "Tables & reservations",
    description:
      "Visual floor plan, booking with waitlist, table transfer, and per-table QR codes for a read-only public menu.",
  },
  {
    icon: Package,
    title: "Inventory & procurement",
    description:
      "Ingredients, weighted-average recipe costing, purchase orders, goods receipt with batch/lot tracking, and FIFO waste logging.",
  },
  {
    icon: Gift,
    title: "CRM, loyalty & gift cards",
    description:
      "Customer profiles, earn-and-redeem loyalty points, gift card issuance, and full visit history.",
  },
  {
    icon: WifiOff,
    title: "Offline-first by design",
    description:
      "The whole stack runs on one local server. Order-taking, billing, KDS, and printing keep working with the WAN cable unplugged.",
  },
  {
    icon: ShieldCheck,
    title: "RBAC on every action",
    description:
      "Granular, individually toggleable permissions and strict multi-tenant isolation — never a hardcoded role check.",
  },
  {
    icon: Mic,
    title: "Speak to Order",
    description:
      "Hands-free voice ordering on POS — speak item names and quantities in natural language to add them straight to the cart.",
  },
  {
    icon: Plug,
    title: "Swiggy & Zomato Sync",
    description:
      "Direct API and UrbanPiper middleware integration with live POS order alerts, per-platform menu pricing, and reconciliation.",
  },
  {
    icon: MonitorSmartphone,
    title: "Self-Order Kiosk & TV Board",
    description:
      "Touch-first customer kiosk, second-screen customer display, and live TV Order Status token board for pickup.",
  },
  {
    icon: Truck,
    title: "Delivery & Driver Settlement",
    description:
      "Assign drivers, 1-tap Google Maps navigation, Cash/UPI split collection, and printable End-of-Duty cash settlement reports.",
  },
  {
    icon: Receipt,
    title: "GST, Z-Reports & Alerts",
    description:
      "Unified End-of-Day Z-Reports, scheduled CSV/PDF/Excel email reports, and automated WhatsApp/Email low-stock & expiry alerts.",
  },
];

export function Features() {
  return (
    <section id="features" className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
      <Reveal className="mx-auto max-w-2xl text-center">
        <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Everything a real dine-in operation needs
        </h2>
        <p className="mt-4 text-lg text-muted-foreground">
          Not a retail POS bolted onto a restaurant — purpose-built for
          dine-in, takeaway, and kitchen operations from day one.
        </p>
      </Reveal>

      <RevealGroup className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {features.map((f) => (
          <RevealItem
            key={f.title}
            className="group rounded-2xl border border-border/60 bg-card p-6 transition-colors hover:border-primary/40"
          >
            <div className="inline-flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary transition-transform duration-200 group-hover:scale-110">
              <f.icon className="size-5" />
            </div>
            <h3 className="mt-4 text-[15px] font-semibold text-foreground">{f.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {f.description}
            </p>
          </RevealItem>
        ))}
      </RevealGroup>
    </section>
  );
}
