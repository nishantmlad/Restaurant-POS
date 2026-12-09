"use client";

import { MotionConfig } from "motion/react";
import { AuthRedirectGate } from "@/components/marketing/auth-redirect-gate";
import {
  AboutSection,
  BlogSection,
  ContactSection,
} from "@/components/marketing/extra-sections";
import { Features } from "@/components/marketing/features";
import { Hero } from "@/components/marketing/hero";
import { InstallSection } from "@/components/marketing/install-section";
import { MarketingFooter } from "@/components/marketing/marketing-footer";
import { MarketingNav } from "@/components/marketing/marketing-nav";
import { ProductShowcase } from "@/components/marketing/product-showcase";
import { SecuritySection } from "@/components/marketing/security-section";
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
      <div className="flex min-h-full flex-col">
        <AuthRedirectGate />
        <MarketingNav isSetup={isSetup} />
        <main id="main-content">
          <Hero isSetup={isSetup} />
          <div id="product">
            <ProductShowcase />
          </div>
          <Features />
          <BlogSection />
          <AboutSection />
          <SecuritySection />
          <ContactSection />
          <InstallSection />
        </main>
        <MarketingFooter />
      </div>
    </MotionConfig>
  );
}
