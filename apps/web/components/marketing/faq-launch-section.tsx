"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { Reveal } from "@/components/marketing/reveal";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const faqs = [
  {
    q: "Do customers need to download an app?",
    a: "No app needed at all. Customers simply point their phone camera at the table QR code — your menu opens instantly in their browser so they can browse, customize, and order in seconds.",
  },
  {
    q: "What happens if the internet goes down? Can we still take orders and print bills?",
    a: "Yes. Vetron POS is offline-first on your local LAN — order-taking, KDS kitchen tickets, and 80mm thermal billing continue working even when your internet connection drops.",
  },
  {
    q: "How does Vetron POS work with Swiggy and Zomato?",
    a: "Vetron POS connects via Direct Partner API or UrbanPiper middleware. Incoming Swiggy and Zomato orders appear in a live POS drawer with sound/toast alerts, and you can manage separate Swiggy/Zomato menu prices.",
  },
  {
    q: "How does Vetron POS stop unauthorized voids, discounts, and refunds?",
    a: "Every action is protected by granular Role-Based Access Control (RBAC) and logged in the Audit Log, so only authorized managers can approve refunds, cancellations, or discounts.",
  },
  {
    q: "Can someone order from home using a saved table QR code?",
    a: "No. You can enable the built-in GPS Radius Guard (Geofence) in Settings so QR orders are only accepted when the customer is physically within your restaurant's configured radius.",
  },
  {
    q: "Can I use Vetron POS on Android tablets with Bluetooth thermal printers?",
    a: "Yes. Vetron POS is optimized for tablets and supports 80mm/58mm thermal printing via RawBT Print Service on Android tablets as well as network/USB printers.",
  },
  {
    q: "Can I use Vetron POS for a small café, QSR, or multi-branch chain?",
    a: "Yes. Whether you run a single café, QSR counter, cloud kitchen, or multi-outlet chain, you can manage everything from one login with branch-wise settings.",
  },
];

export function FaqLaunchSection() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <>
      <section id="faq" className="px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-4xl">
          <Reveal className="text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">
              Common Questions Answered Simply
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              F.A.Q.
            </h2>
          </Reveal>

          <div className="mt-10 flex flex-col gap-3">
            {faqs.map((item, idx) => {
              const isOpen = openIdx === idx;
              return (
                <div
                  key={item.q}
                  className="overflow-hidden rounded-xl border border-border bg-card shadow-2xs transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setOpenIdx(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-foreground hover:bg-muted/30 sm:text-base"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={cn(
                        "size-4 shrink-0 text-primary transition-transform duration-200",
                        isOpen && "rotate-180",
                      )}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <div className="border-t border-border/60 px-5 py-3.5 text-sm leading-relaxed text-muted-foreground">
                          {item.a}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="border-y border-primary/20 bg-primary/10 px-4 py-20 text-center sm:px-6">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Ready to Run a Faster, Smarter Restaurant?
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base text-muted-foreground">
            Empower your kitchen, eliminate order delays, and manage dine-in, QR, Swiggy, and Zomato from one unified POS.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button size="lg" className="h-12 px-7 text-base" render={<Link href="/#contact" />}>
              Launch Your Restaurant
              <ArrowRight className="size-4" data-icon="inline-end" />
            </Button>
            <Button variant="outline" size="lg" className="h-12 px-7 text-base bg-background" render={<Link href="/login" />}>
              Sign in to Dashboard
            </Button>
          </div>
          <p className="mt-5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Setup in 5 Minutes &bull; Unlimited Staff Seats &bull; 0% Order Commission
          </p>
        </div>
      </section>
    </>
  );
}
