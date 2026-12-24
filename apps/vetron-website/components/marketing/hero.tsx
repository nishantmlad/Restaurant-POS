"use client";

import { ArrowRight, CheckCircle2, Layers, ShieldCheck, WifiOff } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PosMockup } from "@/components/marketing/pos-mockup";

const words = ["Food-chain", "software", "you", "actually", "own."];

const highlights = [
  { icon: WifiOff, label: "Offline-first billing" },
  { icon: Layers, label: "Multi-branch sync" },
  { icon: ShieldCheck, label: "0% order commission" },
];

export function Hero({ isSetup = false }: { isSetup?: boolean }) {
  return (
    <section className="relative overflow-hidden px-4 pt-12 pb-10 sm:px-6 sm:pt-16 sm:pb-12">
      {/* Ambient radial glow + subtle dot grid graphic */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[640px] bg-[radial-gradient(65%_55%_at_65%_15%,color-mix(in_oklch,var(--primary),transparent_86%),transparent)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-20 opacity-[0.35] [background-image:radial-gradient(var(--border)_1px,transparent_1px)] [background-size:24px_24px]"
      />

      <div className="mx-auto max-w-6xl">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-3">
          {/* Left Column: Editorial Copy & CTAs */}
          <div className="flex flex-col items-start text-left lg:col-span-7">
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="mb-5 inline-flex items-center gap-2 rounded-full border border-border/70 bg-card/80 px-3.5 py-1 text-xs font-medium text-muted-foreground shadow-2xs backdrop-blur-sm"
            >
              <span className="size-1.5 rounded-full bg-success" />
              Vetron POS · Offline-first · Built for food chains
            </motion.div>

            <h1 className="flex flex-wrap gap-x-3 gap-y-1 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              {words.map((word, i) => (
                <motion.span
                  key={word}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.4,
                    delay: i * 0.055,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className={word === "own." ? "text-primary" : undefined}
                >
                  {word}
                </motion.span>
              ))}
            </h1>

            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.32, ease: [0.22, 1, 0.36, 1] }}
              className="mt-5 max-w-xl text-balance text-base leading-relaxed text-muted-foreground sm:text-lg"
            >
              Centralize menus, kitchen displays, tables, inventory, CRM, and
              Swiggy &amp; Zomato orders across every outlet — with zero per-order
              commissions.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.42, ease: [0.22, 1, 0.36, 1] }}
              className="mt-8 flex flex-wrap items-center gap-3"
            >
              <Button
                size="lg"
                className="h-11 px-6 text-[15px] shadow-sm"
                render={<Link href="/contact" />}
              >
                Contact us
                <ArrowRight className="size-4" data-icon="inline-end" />
              </Button>
              {/* <Button
                variant="outline"
                size="lg"
                className="h-11 bg-card/80 px-6 text-[15px] backdrop-blur-sm"
                render={<Link href="/docs" />}
              >
                View documentation
              </Button> */}
            </motion.div>

            {/* Compact capability strip */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.52, ease: [0.22, 1, 0.36, 1] }}
              className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2.5 border-t border-border/60 pt-6"
            >
              {highlights.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className="flex items-center gap-2 text-xs font-medium text-muted-foreground sm:text-sm"
                  >
                    <Icon className="size-4 text-primary" />
                    <span>{item.label}</span>
                  </div>
                );
              })}
            </motion.div>
          </div>

          {/* Right Column: Layered Visual Graphic + Floating Motion Cards */}
          <div className="relative lg:col-span-5">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="relative overflow-hidden rounded-2xl border border-border/70 bg-card shadow-[0_24px_70px_-20px_rgba(17,24,39,0.28)]"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element -- local marketing asset */}
                <img
                  src="/images/marketing/pos-counter.jpg"
                  alt="Vetron POS terminal at a modern food-chain counter"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex items-center justify-between border-t border-border/60 bg-card/95 px-4 py-3 backdrop-blur-sm">
                <div className="flex items-center gap-2">
                  <span className="size-2 rounded-full bg-success" />
                  <span className="text-xs font-semibold text-foreground">
                    Indiranagar Flagship
                  </span>
                </div>
                <span className="font-mono text-[11px] text-muted-foreground">
                  LAN Sync · 0ms
                </span>
              </div>
            </motion.div>

            {/* Floating Live Aggregator & POS Cards */}
            <div className="mt-3 flex flex-wrap gap-3 sm:absolute sm:-bottom-5 sm:-left-4 sm:mt-0">
              <motion.div
                initial={{ opacity: 0, x: -16, y: 12 }}
                animate={{ opacity: 1, x: 0, y: 0 }}
                transition={{ duration: 0.45, delay: 0.55, ease: [0.22, 1, 0.36, 1] }}
                className="flex items-center gap-3 rounded-xl border border-border/70 bg-card/95 px-3.5 py-2.5 shadow-xl backdrop-blur-md"
              >
                <div className="flex size-8 items-center justify-center rounded-lg bg-success/15 text-success">
                  <CheckCircle2 className="size-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-foreground">
                    Swiggy #901 · KOT Sent
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Auto-synced to Kitchen Display
                  </p>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, x: -12, y: 12 }}
                animate={{ opacity: 1, x: 0, y: 0 }}
                transition={{ duration: 0.45, delay: 0.65, ease: [0.22, 1, 0.36, 1] }}
                className="flex items-center gap-3 rounded-xl border border-border/70 bg-card/95 px-3.5 py-2.5 shadow-xl backdrop-blur-md"
              >
                <div className="flex size-8 items-center justify-center rounded-lg bg-primary/15 text-primary">
                  <CheckCircle2 className="size-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-foreground">
                    POS #522 · KOT Sent
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Instant local LAN print
                  </p>
                </div>
              </motion.div>
            </div>

          </div>
        </div>

        {/* Interactive KDS / POS Explorer */}
        {/* <div className="mt-16 sm:mt-20">
          <PosMockup />
        </div> */}
      </div>
    </section>
  );
}
