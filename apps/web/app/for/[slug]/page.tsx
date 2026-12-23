"use client";

import Link from "next/link";
import { notFound } from "next/navigation";
import { use } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";
import { MarketingFooter } from "@/components/marketing/marketing-footer";
import { MarketingNav } from "@/components/marketing/marketing-nav";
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
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
}
