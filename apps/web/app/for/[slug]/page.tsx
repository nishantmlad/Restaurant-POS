"use client";

import Link from "next/link";
import { notFound } from "next/navigation";
import { use } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";
import { MarketingFooter } from "@/components/marketing/marketing-footer";
import { MarketingNav } from "@/components/marketing/marketing-nav";
import { SegmentPosPreview } from "@/components/marketing/segment-pos-preview";
import { Button } from "@/components/ui/button";
import { useSetupStatus } from "@/hooks/use-setup-status";
import { SEGMENTS } from "@/lib/segments";

export default function SegmentDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const segment = SEGMENTS.find((s) => s.slug === slug);
  const { data } = useSetupStatus();
  const isSetup = Boolean(data?.isSetup);

  if (!segment) {
    notFound();
  }

  return (
    <div className="flex min-h-full flex-col bg-background">
      <MarketingNav isSetup={isSetup} />

      <main className="flex-1 px-4 py-14 sm:px-6 sm:py-20">
        <div className="mx-auto max-w-4xl">
          <Link
            href="/#where-we-serve"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            All Kitchen Types
          </Link>

          <div className="mt-6">
            <span className="inline-flex rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
              Vetron POS for {segment.title}
            </span>
            <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-5xl">
              {segment.headline}
            </h1>
            <p className="mt-4 max-w-2xl text-base text-muted-foreground sm:text-lg">
              {segment.description}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button size="lg" render={<Link href="/#contact" />}>
                Book a Live Demo
                <ArrowRight className="size-4" data-icon="inline-end" />
              </Button>
              <Button variant="outline" size="lg" render={<Link href="/login" />}>
                Sign in to Dashboard
              </Button>
            </div>
          </div>

          <div className="mt-10 rounded-2xl border border-border/70 bg-card p-6 sm:p-8 shadow-2xs space-y-3">
            <h2 className="text-lg font-semibold text-foreground">
              Built Specifically for {segment.title} Operations
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              Running a {segment.title.toLowerCase()} requires speed, accuracy, and zero downtime during peak hours. Vetron POS unifies your front-of-house billing, kitchen display (KDS), inventory tracking, and online aggregator orders (Swiggy, Zomato, and Table QR) into one cohesive system that runs reliably on your local network even if your internet drops.
            </p>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              Every action — from taking orders via touch, tablet, or Speak to Order voice commands to printing 80mm thermal receipts and closing the day with an automated GST Z-Report — is protected by role-based permissions and full audit logs so owners always stay in complete control.
            </p>
          </div>

          <SegmentPosPreview slug={segment.slug} />

          <div className="mt-14 grid gap-5 sm:grid-cols-2">
            {segment.highlights.map((h) => (
              <div
                key={h.title}
                className="flex items-start gap-3 rounded-xl border border-border/70 bg-card p-5 shadow-2xs"
              >
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-primary" />
                <div>
                  <h2 className="text-base font-semibold text-foreground">{h.title}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{h.detail}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-14 rounded-2xl border border-border/70 bg-muted/20 p-6 sm:p-8">
            <h2 className="text-xl font-semibold text-foreground">
              How {segment.title} Runs on Vetron POS
            </h2>
            <div className="mt-6 grid gap-5 sm:grid-cols-3">
              {(
                segment.workflow ?? [
                  {
                    step: "01",
                    title: "Take Orders Faster",
                    detail: `Use touch POS, Speak to Order, or guest QR codes tuned for ${segment.title} service.`,
                  },
                  {
                    step: "02",
                    title: "Route to Kitchen & TV",
                    detail: "Auto-route KOTs to KDS stations, alert staff with audio chimes, and update pickup tokens.",
                  },
                  {
                    step: "03",
                    title: "Settle & Reconcile",
                    detail: "Accept Cash, UPI, Card, or Swiggy/Zomato payouts and close the day with 1-click Z-Reports.",
                  },
                ]
              ).map((w) => (
                <div key={w.step} className="rounded-xl border border-border/60 bg-card p-4">
                  <span className="text-xs font-bold text-primary">STEP {w.step}</span>
                  <h3 className="mt-1 text-sm font-semibold text-foreground">{w.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{w.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
}
