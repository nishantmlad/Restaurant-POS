"use client";

import type { SessionUser } from "@nodedr-restaurant/types";
import { Lock, Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { EntityDialogHost } from "@/components/layout/entity-dialog-host";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { useBranch } from "@/hooks/use-branch";
import { useSettings } from "@/hooks/use-settings";
import { BrandFooter } from "./brand-footer";
import { BranchSwitcher } from "./branch-switcher";
import { LanguageSwitcher } from "./language-switcher";
import { Logo } from "./logo";
import { MobileBottomNav } from "./mobile-bottom-nav";
import { SidebarNav } from "./sidebar-nav";
import { UserMenu } from "./user-menu";

// The restaurant's own logo + name lead the sidebar header — this is
// white-label self-hosted software, so the operator's branding takes the
// prime spot an operator actually looks at. The Vetron POS product
// mark moves to a small credit line at the bottom (BrandFooter) instead of
// competing with it up here. Falls back to the product mark only until the
// restaurant sets its own logo/name under Settings.
function RestaurantBrand() {
  const { branchId } = useBranch();
  const { data } = useSettings(branchId);
  const restaurant = data?.restaurant;

  if (restaurant?.logoUrl) {
    return (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element -- uploaded asset served from the backend, not a Next-optimizable remote source */}
        <img
          src={restaurant.logoUrl}
          alt={restaurant.name}
          className="h-8 w-8 shrink-0 rounded-lg object-contain"
        />
        <span className="truncate text-sm font-semibold tracking-tight text-sidebar-foreground">
          {restaurant.name}
        </span>
      </>
    );
  }

  return (
    <>
      <Logo />
      <span className="truncate text-sm font-semibold tracking-tight text-sidebar-foreground">
        {restaurant?.name ?? "Vetron POS"}
      </span>
    </>
  );
}

export function AppShell({
  user,
  children,
}: {
  user?: SessionUser;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar lg:flex print:hidden">
        <div className="flex h-16 items-center gap-2 px-5">
          <RestaurantBrand />
        </div>
        <div className="px-3 pb-3">
          <BranchSwitcher />
        </div>
        <div className="flex-1 overflow-y-auto py-2">
          <SidebarNav user={user} />
        </div>
        <BrandFooter />
      </aside>

      {/* Mobile drawer */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-72 bg-sidebar p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <div className="flex h-16 items-center gap-2 px-5">
            <RestaurantBrand />
          </div>
          <div className="px-3 pb-3">
            <BranchSwitcher />
          </div>
          <div className="flex-1 overflow-y-auto py-2">
            <SidebarNav user={user} onNavigate={() => setMobileOpen(false)} />
          </div>
          <BrandFooter />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-border bg-background/80 px-4 backdrop-blur sm:px-6 print:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary lg:hidden"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="hidden lg:block" />
          <div className="flex items-center gap-1">
            <LanguageSwitcher compact />
            <NotificationBell />
            <UserMenu user={user} />
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 print:p-0 print:pb-0 print:overflow-visible">
          {(() => {
            const pathname = usePathname();
            const isTrial =
              (user as (SessionUser & { planStatus?: string }) | undefined)?.planStatus !== "ACTIVE";
            const proPrefixes = [
              "/reservations",
              "/customers",
              "/inventory",
              "/delivery",
              "/team",
              "/accounting",
              "/reports",
              "/marketing",
              "/operations",
              "/attendance",
              "/settings/audit-log",
              "/settings/backup",
              "/settings/sync",
              "/settings/api-keys",
              "/settings/webhooks",
              "/settings/aggregators",
            ];
            const isBlocked =
              isTrial && proPrefixes.some((p) => pathname?.startsWith(p));

            if (isBlocked) {
              return (
                <div className="mx-auto flex max-w-md flex-col items-center justify-center rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
                  <div className="mb-3 flex size-12 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600">
                    <Lock className="size-6" />
                  </div>
                  <h1 className="text-lg font-bold text-foreground">
                    Pro Feature Locked
                  </h1>
                  <p className="mt-2 text-sm text-muted-foreground">
                    This module is not available on the 7-Day Free Trial. Upgrade to the
                    Full Plan or deploy on your own server to unlock it.
                  </p>
                  <div className="mt-6 flex gap-3">
                    <Button variant="outline" render={<Link href="/dashboard" />}>
                      Back to Dashboard
                    </Button>
                    <Button render={<Link href="/settings" />}>
                      Upgrade Plan
                    </Button>
                  </div>
                </div>
              );
            }

            return children;
          })()}
        </main>
        <div className="print:hidden">
          <EntityDialogHost />
        </div>
      </div>
      <div className="print:hidden">
        <MobileBottomNav user={user} onMore={() => setMobileOpen(true)} />
      </div>
    </div>
  );
}
