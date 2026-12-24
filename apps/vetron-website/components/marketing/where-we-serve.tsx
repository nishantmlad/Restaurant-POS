import Link from "next/link";
import {
  ArrowUpRight,
  Beer,
  Building2,
  ChefHat,
  Coffee,
  Croissant,
  GitBranch,
  Pizza,
  Sandwich,
  Store,
  Utensils,
  UtensilsCrossed,
  Wine,
} from "lucide-react";
import { Reveal, RevealGroup, RevealItem } from "@/components/marketing/reveal";
import { SEGMENTS } from "@/lib/segments";

const ICONS: Record<string, typeof Sandwich> = {
  qsr: Sandwich,
  cafe: Coffee,
  "fine-dine": Wine,
  "bar-brewery": Beer,
  pizzeria: Pizza,
  bakery: Croissant,
  "cloud-kitchens": ChefHat,
  "food-courts": Store,
  dhaba: Utensils,
  "hotel-restaurant": Building2,
  chains: GitBranch,
  "sweet-mithai": UtensilsCrossed,
};

export function WhereWeServe() {
  return (
    <section id="where-we-serve" className="border-t border-border/60 bg-muted/20 px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">
            Built for Food Chains &amp; Multi-Outlet Kitchens
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Where We Serve
          </h2>
          <p className="mt-3 text-base text-muted-foreground sm:text-lg">
            Same three screens — guest QR, kitchen, counter — tuned to how every outlet in your chain actually serves.
          </p>
        </Reveal>

        <RevealGroup className="mt-10 grid gap-5 md:grid-cols-3">
          {[
            {
              title: "QSR & Chain Counters",
              desc: "Sub-second billing, combo modifiers, and offline-first thermal printing.",
              img: "/images/marketing/pos-counter.jpg",
              href: "/for/chains",
            },
            {
              title: "High-Volume Kitchen Pass",
              desc: "Live KDS ticket routing with prep timers and aggregator sync.",
              img: "/images/marketing/kitchen-kds.jpg",
              href: "/for/cloud-kitchens",
            },
            {
              title: "Dine-In & Cafe Floors",
              desc: "Table layouts, split bills, reservations, and QR ordering.",
              img: "/images/marketing/dining-floor.jpg",
              href: "/for/fine-dine",
            },
          ].map((card) => (
            <RevealItem key={card.title}>
              <Link
                href={card.href}
                className="group relative flex flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg"
              >
                <div className="aspect-[16/10] w-full overflow-hidden bg-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element -- local marketing asset */}
                  <img
                    src={card.img}
                    alt={card.title}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="flex items-start justify-between gap-2 p-4">
                  <div>
                    <h3 className="text-base font-semibold text-foreground group-hover:text-primary transition-colors">
                      {card.title}
                    </h3>
                    <p className="mt-1 text-xs text-muted-foreground">{card.desc}</p>
                  </div>
                  <ArrowUpRight className="size-4 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" />
                </div>
              </Link>
            </RevealItem>
          ))}
        </RevealGroup>

        <RevealGroup className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SEGMENTS.map((s) => {
            const Icon = ICONS[s.slug] ?? UtensilsCrossed;
            return (
              <RevealItem key={s.slug}>
                <Link
                  href={`/for/${s.slug}`}
                  className="group flex items-start justify-between gap-3 rounded-xl border border-border/70 bg-card p-5 shadow-2xs transition-all duration-200 hover:-translate-y-1 hover:border-primary/50 hover:shadow-md"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="size-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
                        {s.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-muted-foreground">{s.subtitle}</p>
                    </div>
                  </div>
                  <ArrowUpRight className="size-4 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" />
                </Link>
              </RevealItem>
            );
          })}
        </RevealGroup>
      </div>
    </section>
  );
}
