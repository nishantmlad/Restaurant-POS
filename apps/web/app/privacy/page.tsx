import { MarketingFooter } from "@/components/marketing/marketing-footer";
import { MarketingNav } from "@/components/marketing/marketing-nav";

export default function PrivacyPolicyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <MarketingNav />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-14 sm:px-6 sm:py-20">
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">
          Legal &amp; Access
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Privacy Policy
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Last updated: December 2026 · Vetron POS
        </p>

        <div className="mt-8 space-y-6 rounded-2xl border border-border/70 bg-card p-6 text-sm leading-relaxed text-muted-foreground shadow-xs sm:p-8">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">1. Data Ownership</h2>
            <p>
              You own 100% of your restaurant, menu, order, and customer CRM data. Vetron POS
              never sells, rents, or shares your diner or outlet data with third-party
              advertisers or competing aggregators.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">2. Information We Collect</h2>
            <p>
              We collect only the account details required to operate your outlets—such as
              restaurant name, branch configuration, staff roles, billing records, and
              support contact details.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">3. Offline-First Storage</h2>
            <p>
              Orders and KOTs created during internet outages are stored locally on your
              outlet server and synced securely once connectivity is restored.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">4. Contact</h2>
            <p>
              For privacy or data-export requests, reach us at{" "}
              <span className="font-medium text-foreground">inquiry@vetron.in</span>.
            </p>
          </section>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
