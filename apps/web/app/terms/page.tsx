import { MarketingFooter } from "@/components/marketing/marketing-footer";
import { MarketingNav } from "@/components/marketing/marketing-nav";

export default function TermsOfServicePage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <MarketingNav />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-14 sm:px-6 sm:py-20">
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">
          Legal &amp; Access
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Terms of Service
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Last updated: December 2026 · Vetron POS
        </p>

        <div className="mt-8 space-y-6 rounded-2xl border border-border/70 bg-card p-6 text-sm leading-relaxed text-muted-foreground shadow-xs sm:p-8">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">1. Service Scope</h2>
            <p>
              Vetron POS provides point-of-sale, kitchen display (KDS), table management,
              inventory, and aggregator sync software for restaurants and food chains.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">2. Zero Order Commission</h2>
            <p>
              Subscriptions are billed on a flat, predictable plan per outlet. Vetron POS
              charges ₹0 per-order commission on dine-in, takeaway, or QR orders.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">3. Account Responsibility</h2>
            <p>
              Operators are responsible for maintaining staff role permissions (RBAC),
              protecting login credentials, and ensuring accurate local tax/GST settings.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">4. Support</h2>
            <p>
              Questions regarding these terms can be sent to{" "}
              <span className="font-medium text-foreground">inquiry@vetron.in</span>.
            </p>
          </section>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
