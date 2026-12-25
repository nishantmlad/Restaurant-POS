"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { SessionUser } from "@nodedr-restaurant/types";
import { hasPermission } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/context";
import { useNavBadges } from "@/hooks/use-nav-badges";
import { NavDot } from "./nav-dot";
import { NAV_ITEMS } from "./nav-items";

export function SidebarNav({
  user,
  onNavigate,
}: {
  user?: SessionUser;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const { t } = useI18n();
  const badges = useNavBadges();
  const [lockedFeature, setLockedFeature] = useState<string | null>(null);

  const isTrial = (user as (SessionUser & { planStatus?: string }) | undefined)?.planStatus !== "ACTIVE";

  return (
    <nav className="flex flex-col gap-1 px-3">
      {NAV_ITEMS.filter(
        (item) => !item.permission || hasPermission(user, item.permission),
      ).map(
        (item) => {
          const isActive = pathname?.startsWith(item.href);
          const Icon = item.icon;
          const count = badges.counts?.[item.href];
          const isLocked = isTrial && !item.trialAllowed;

          if (isLocked) {
            return (
              <button
                key={item.href}
                type="button"
                onClick={() => setLockedFeature(t(item.labelKey))}
                className="flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-muted-foreground/70 opacity-70 transition-opacity hover:opacity-100"
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="size-4 shrink-0" />
                  <span>{t(item.labelKey)}</span>
                </span>
                <span className="rounded border border-amber-500/30 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                  Pro
                </span>
              </button>
            );
          }

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
              )}
            >
              <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={2} />
              <span className="truncate">{t(item.labelKey)}</span>
              {typeof count === "number" && count > 0 ? (
                <span
                  className={cn(
                    "ml-auto inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums transition-colors",
                    isActive
                      ? "bg-destructive text-destructive-foreground shadow-sm"
                      : "bg-destructive/15 text-destructive",
                  )}
                  title={`${count} items need attention`}
                >
                  {count > 99 ? "99+" : count}
                </span>
              ) : badges.nav[item.href] && !isActive ? (
                <NavDot />
              ) : null}
            </Link>
          );
        },
      )}
      <Dialog
        open={Boolean(lockedFeature)}
        onOpenChange={(open) => {
          if (!open) setLockedFeature(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="mb-2 flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Sparkles className="size-5" />
            </div>
            <DialogTitle className="text-lg">
              Unlock {lockedFeature} in Full Plan
            </DialogTitle>
            <DialogDescription className="pt-1 text-sm leading-relaxed">
              You are currently using the <strong>7-Day Free Trial</strong>. Upgrade to
              the Full Plan or deploy Vetron POS on your own server to unlock{" "}
              <strong>{lockedFeature}</strong> and all advanced modules.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-2 flex flex-col gap-2.5 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setLockedFeature(null)}>
              Maybe Later
            </Button>
            <Button
              render={<Link href="/settings" onClick={() => setLockedFeature(null)} />}
            >
              Upgrade Plan
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </nav>
  );
}
