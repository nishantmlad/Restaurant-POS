import { MarketingFooter } from "@/components/marketing/marketing-footer";
import { MarketingNav } from "@/components/marketing/marketing-nav";

export default function RefundPolicyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <MarketingNav />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-14 sm:px-6 sm:py-20">
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">
          Legal &amp; Access
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Refund Policy
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Last updated: December 2026 · Vetron POS
        </p>

        <div className="mt-8 space-y-6 rounded-2xl border border-border/70 bg-card p-6 text-sm leading-relaxed text-muted-foreground shadow-xs sm:p-8">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">1. 7-Day Free Trial</h2>
            <p>
              Every new restaurant or food-chain account starts with a 7-day free trial so
              you can test billing, KDS, and QR ordering before committing to a paid plan.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">2. Subscription Cancellations</h2>
            <p>
              You may cancel or pause your subscription at any time before your next billing
              cycle. No cancellation penalties apply.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">3. Refund Eligibility</h2>
            <p>
              If you experience a billing error or technical issue that prevents normal POS
              operation, contact{" "}
              <span className="font-medium text-foreground">inquiry@vetron.in</span> within
              7 days of the charge for a prompt review and refund.
            </p>
          </section>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
