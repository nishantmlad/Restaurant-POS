"use client";

import { useParams } from "next/navigation";
import LoginPage from "@/app/login/page";

/**
 * Tenant-specific temporary 7-day trial login URL: /t/[slug]/login
 * Renders the split-screen login experience scoped to the registered outlet slug.
 */
export default function TenantTrialLoginPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug;

  return (
    <div data-trial-slug={slug}>
      <LoginPage />
    </div>
  );
}
