"use client";

import { MotionConfig } from "motion/react";
import { AuthRedirectGate } from "@/components/marketing/auth-redirect-gate";
import {
  AboutSection,
  BlogSection,
  ContactSection,
} from "@/components/marketing/extra-sections";
import { Hero } from "@/components/marketing/hero";
import { HowItHelps } from "@/components/marketing/how-it-helps";
import { OfflineBillingSection } from "@/components/marketing/offline-billing-section";
import { MarketingFooter } from "@/components/marketing/marketing-footer";
import { MarketingNav } from "@/components/marketing/marketing-nav";
import { OrderFlowSection } from "@/components/marketing/order-flow-section";
import { ProductShowcase } from "@/components/marketing/product-showcase";
import { ComparisonSection } from "@/components/marketing/comparison-section";
import { FaqLaunchSection } from "@/components/marketing/faq-launch-section";
import { FloatingActions } from "@/components/marketing/floating-actions";
import { SetupSteps } from "@/components/marketing/setup-steps";
import { WhereWeServe } from "@/components/marketing/where-we-serve";
import { useSetupStatus } from "@/hooks/use-setup-status";

export default function MarketingHomePage() {
  const { data } = useSetupStatus();
  const isSetup = Boolean(data?.isSetup);

  return (
    // reducedMotion="user" makes every Motion animation on this page defer
    // to the OS prefers-reduced-motion setting automatically (transforms
    // swap for instant/opacity-only changes) instead of threading
    // useReducedMotion() through every component individually.
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-full flex-col bg-background bg-[radial-gradient(ellipse_80%_40%_at_50%_0%,rgba(159,18,57,0.05),transparent)]">
        <AuthRedirectGate />
        <MarketingNav isSetup={isSetup} />
        <main id="main-content">
          <Hero isSetup={isSetup} />
          <div id="product" className="border-t border-border/70 bg-card/50">
            <ProductShowcase />
          </div>
          <OrderFlowSection />
          <HowItHelps />
          <OfflineBillingSection />
          <WhereWeServe />
          <SetupSteps />
          <ComparisonSection />

          <BlogSection />
          <AboutSection />
          <FaqLaunchSection />


        </main>
        <MarketingFooter />
        <FloatingActions />
      </div>
    </MotionConfig>
  );
}
