"use client";

import {
  BellRing,
  CheckCircle2,
  ChefHat,
  Flame,
  Monitor,
  Smartphone,
  UtensilsCrossed,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";

const FLOW_STEPS = [
  {
    id: 1,
    title: "Customer Makes Order",
    subtitle: "QR, Counter, or Online",
    icon: Smartphone,
    badge: "New Order #104",
    color: "bg-sky-500/10 text-sky-600 border-sky-500/25",
  },
  {
    id: 2,
    title: "POS",
    subtitle: "Instant KOT & GST Bill",
    icon: Monitor,
    badge: "KOT Printed",
    color: "bg-indigo-500/10 text-indigo-600 border-indigo-500/25",
  },
  {
    id: 3,
    title: "Display in Kitchen",
    subtitle: "Live KDS + Audio Alert",
    icon: BellRing,
    badge: "KDS Alert",
    color: "bg-amber-500/10 text-amber-600 border-amber-500/25",
  },
  {
    id: 4,
    title: "Accept by Cafe",
    subtitle: "Kitchen Confirms Ticket",
    icon: CheckCircle2,
    badge: "Accepted",
    color: "bg-violet-500/10 text-violet-600 border-violet-500/25",
  },
  {
    id: 5,
    title: "In Preparation",
    subtitle: "Cooking & Plating Live",
    icon: Flame,
    badge: "Preparing",
    color: "bg-orange-500/10 text-orange-600 border-orange-500/25",
  },
  {
    id: 6,
    title: "Ready for Serve",
    subtitle: "Pickup & Runner Notified",
    icon: ChefHat,
    badge: "Ready",
    color: "bg-emerald-500/10 text-emerald-600 border-emerald-500/25",
  },
  {
    id: 7,
    title: "Pickup / Serve on Table",
    subtitle: "Served Hot to Guest",
    icon: UtensilsCrossed,
    badge: "Completed",
    color: "bg-rose-500/10 text-rose-600 border-rose-500/25",
  },
];

export function OrderFlowSection() {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % FLOW_STEPS.length);
    }, 1500);
    return () => clearInterval(timer);
  }, []);

  const activeStep = FLOW_STEPS[activeIndex] ?? FLOW_STEPS[0];

  return (
    <section
      id="order-flow"
      className="border-t border-border/60 bg-muted/20 px-4 py-16 sm:px-6 sm:py-20"
    >
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold tracking-wider text-primary uppercase">
            Live Order Lifecycle
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            From order to table in real time
          </h2>
          <p className="mt-3 text-sm text-muted-foreground sm:text-base">
            Every ticket flows automatically across customer, counter POS, and
            kitchen display — zero missed orders, zero shouting.
          </p>
        </div>

        {/* Animated Flow Track */}
        <div className="mt-12 rounded-2xl border border-border/70 bg-background p-6 shadow-sm sm:p-8">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-7">
            {FLOW_STEPS.map((step, idx) => {
              const Icon = step.icon;
              const isActive = idx === activeIndex;
              const isPassed = idx < activeIndex;

              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`group relative flex flex-col items-center rounded-xl border p-4 text-center transition-all duration-300 ${
                    isActive
                      ? "scale-[1.03] border-primary bg-primary/5 shadow-md ring-2 ring-primary/20"
                      : isPassed
                        ? "border-emerald-500/30 bg-emerald-500/5"
                        : "border-border/60 bg-muted/20 hover:border-border hover:bg-muted/40"
                  }`}
                >
                  <span
                    className={`mb-2 inline-flex size-6 items-center justify-center rounded-full text-[11px] font-bold ${
                      isActive
                        ? "bg-primary text-primary-foreground"
                        : isPassed
                          ? "bg-emerald-600 text-white"
                          : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {step.id}
                  </span>

                  <div
                    className={`flex size-11 items-center justify-center rounded-xl border transition-transform duration-300 ${
                      isActive ? "scale-110" : "group-hover:scale-105"
                    } ${step.color}`}
                  >
                    <Icon className="size-5" />
                  </div>

                  <h3 className="mt-3 text-xs font-bold leading-snug text-foreground">
                    {step.title}
                  </h3>
                  <p className="mt-1 text-[11px] leading-tight text-muted-foreground">
                    {step.subtitle}
                  </p>

                  {isActive && (
                    <motion.span
                      layoutId="order-flow-pill"
                      className="mt-2.5 inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground"
                    >
                      <span className="size-1.5 animate-pulse rounded-full bg-white" />
                      {step.badge}
                    </motion.span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Live Status Bar */}
          <div className="mt-6 flex flex-col items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/30 px-4 py-3 sm:flex-row">
            <div className="flex items-center gap-2.5 text-sm">
              <span className="inline-flex size-2.5 animate-pulse rounded-full bg-emerald-500" />
              <span className="font-semibold text-foreground">
                Step {activeStep.id} of {FLOW_STEPS.length}:
              </span>
              <span className="text-muted-foreground">
                {activeStep.title} — {activeStep.subtitle}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted sm:w-48">
              <motion.div
                className="h-full bg-primary"
                animate={{
                  width: `${((activeIndex + 1) / FLOW_STEPS.length) * 100}%`,
                }}
                transition={{ duration: 0.35, ease: "easeOut" }}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
