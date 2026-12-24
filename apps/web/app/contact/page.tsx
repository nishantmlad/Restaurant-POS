import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Clock,
  Mail,
  MapPin,
  MessageSquare,
  PhoneCall,
  ShieldCheck,
} from "lucide-react";
import { ContactSection } from "@/components/marketing/extra-sections";
import { MarketingFooter } from "@/components/marketing/marketing-footer";
import { MarketingNav } from "@/components/marketing/marketing-nav";
import { Button } from "@/components/ui/button";

const policyLinks = [
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Service" },
  { href: "/refund", label: "Refund Policy" },
  { href: "/security", label: "Security & Trust" },
];

export default function ContactPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <MarketingNav />
      <main className="flex-1">
        <section className="mx-auto max-w-5xl px-4 pt-14 pb-12 sm:px-6 sm:pt-18">
          <div className="border-b border-border pb-6">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">
              Vetron POS · Sales, Onboarding, Billing &amp; Grievance Support
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Contact Us
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              Need help setting up your restaurant or food chain, requesting a subscription
              refund, or verifying account &amp; compliance details? Reach our team directly
              using the official contact channels below.
            </p>
          </div>

          {/* Business Details + Direct Support */}
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-border/70 bg-card p-6 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Building2 className="size-5" />
                </div>
                <h2 className="text-base font-bold tracking-tight text-foreground uppercase">
                  Business Details
                </h2>
              </div>

              <dl className="mt-5 space-y-3 text-sm">
                <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
                  <dt className="font-semibold text-foreground">Brand / Platform:</dt>
                  <dd className="text-muted-foreground">Vetron POS (Restaurant &amp; Food-Chain OS)</dd>
                </div>
                <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
                  <dt className="font-semibold text-foreground">Deployment:</dt>
                  <dd className="text-muted-foreground">Offline-First LAN Server &amp; Cloud VPS</dd>
                </div>
                <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
                  <dt className="font-semibold text-foreground">Support Scope:</dt>
                  <dd className="text-muted-foreground">Sales, Onboarding, Billing &amp; Multi-Branch Setup</dd>
                </div>
                <div className="flex items-center gap-2 pt-1 text-muted-foreground">

                  <span>
                    <strong className="text-foreground">Operational Location:</strong> Western business Park, UM Road, Vesu, Surat, Gujarat, India
                  </span>
                </div>
              </dl>
            </div>

            <div className="rounded-2xl border border-primary/25 bg-primary/5 p-6 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <PhoneCall className="size-5" />
                </div>
                <h2 className="text-base font-bold tracking-tight text-foreground uppercase">
                  Direct Support
                </h2>
              </div>

              <div className="mt-5 space-y-3 text-sm">
                <a
                  href="mailto:inquiry@vetron.in"
                  className="flex items-center gap-2.5 font-medium text-foreground hover:text-primary"
                >
                  <Mail className="size-4 text-primary" />
                  inquiry@vetron.in
                </a>
                <div className="flex items-center gap-2.5 text-muted-foreground">
                  <Clock className="size-4 text-primary" />
                  <span>
                    <strong className="text-foreground">Support Hours:</strong> Mon – Fri, 10:00 AM – 6:00 PM IST
                  </span>
                </div>
              </div>

              <div className="mt-6">
                <Button
                  variant="outline"
                  className="bg-card"
                  render={<a href="#contact-form" />}
                >
                  <MessageSquare className="size-4" />
                  Send a Message Below
                </Button>
              </div>
            </div>
          </div>

          {/* Policies & Billing Documentation */}
          <div className="mt-6 rounded-2xl border border-border/70 bg-card p-6 shadow-xs">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="size-5 text-primary" />
              <h2 className="text-sm font-bold tracking-wide text-foreground uppercase">
                Policies &amp; Billing Documentation
              </h2>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              For subscription terms, cancellations, data protection, and platform security,
              please review our official policy pages:
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {policyLinks.map((item) => (
                <Button
                  key={item.href}
                  variant="outline"
                  size="sm"
                  render={<Link href={item.href} />}
                >
                  {item.label}
                </Button>
              ))}
            </div>
          </div>

          {/* Bottom Trial CTA Strip */}
          <div className="mt-8 flex flex-col items-start justify-between gap-4 border-t border-border pt-6 sm:flex-row sm:items-center">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Vetron POS · Built for Food Chains
            </p>
            <Button render={<Link href="/signup" />}>
              Start 7-Day Free Trial
              <ArrowRight className="size-4" data-icon="inline-end" />
            </Button>
          </div>
        </section>

        <div id="contact-form">
          <ContactSection />
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
