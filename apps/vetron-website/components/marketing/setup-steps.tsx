import { BellRing, QrCode, Store, UtensilsCrossed } from "lucide-react";
import { Reveal, RevealGroup, RevealItem } from "@/components/marketing/reveal";

const steps = [
  {
    num: "01",
    icon: Store,
    title: "Create Your Outlet",
    description:
      "Enter your restaurant name, branches, tables, and GST details. Your Vetron POS setup is ready in under 60 seconds.",
  },
  {
    num: "02",
    icon: UtensilsCrossed,
    title: "Build Your Menu",
    description:
      "Add categories, dishes, Half/Full portions, modifiers, and photos — or set separate Swiggy & Zomato prices.",
  },
  {
    num: "03",
    icon: QrCode,
    title: "Place Table QR Stands",
    description:
      "Print clean table QR codes in 1 click. Place them on tables for instant guest scanning and self-ordering.",
  },
  {
    num: "04",
    icon: BellRing,
    title: "Receive Orders Live",
    description:
      "Open POS & KDS on any phone, tablet, or counter PC. Accept dine-in, QR, Swiggy, and Zomato orders live.",
  },
];

export function SetupSteps() {
  return (
    <section className="border-t border-border/70 bg-card/50 px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">
            Simple 5-Minute Setup
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            4 Simple Steps
          </h2>
        </Reveal>

        <RevealGroup className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s) => (
            <RevealItem
              key={s.num}
              className="group flex flex-col rounded-xl border border-border/70 bg-card p-6 shadow-2xs transition-all duration-200 hover:-translate-y-1 hover:border-primary/50 hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <s.icon className="size-5" />
                </div>
                <span className="rounded-md bg-muted px-2.5 py-1 text-xs font-bold tabular-nums text-muted-foreground">
                  {s.num}
                </span>
              </div>
              <h3 className="mt-4 text-base font-semibold text-foreground">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.description}</p>
            </RevealItem>
          ))}
        </RevealGroup>
      </div>
    </section>
  );
}
