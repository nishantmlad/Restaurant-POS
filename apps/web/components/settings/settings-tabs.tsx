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
import { hasPermission, useCurrentUser } from "@/hooks/use-auth";
import { useNavBadges } from "@/hooks/use-nav-badges";
import { useBranch } from "@/hooks/use-branch";
import { useSettings } from "@/hooks/use-settings";
import { cn } from "@/lib/utils";
import { NavDot } from "@/components/layout/nav-dot";

interface SettingsTab {
  label: string;
  href: string;
  /** Omit to show the tab to anyone who can reach /settings at all. */
  permission?: string;
  /** Only shown for branches in this country (ISO code). */
  country?: string;
  /** Requires Full Plan (locked with Pro badge during 7-day trial). */
  proOnly?: boolean;
}

const TABS: SettingsTab[] = [
  { label: "General", href: "/settings" },
  { label: "Branches", href: "/settings/branches", permission: "settings.manage" },
  { label: "Messaging", href: "/settings/messaging", permission: "settings.manage" },
  { label: "Payment Method", href: "/settings/payments", permission: "settings.manage" },
  { label: "Staff", href: "/settings/staff", permission: "users.manage" },
  { label: "Roles", href: "/settings/roles", permission: "roles.manage" },
  { label: "Audit Log", href: "/settings/audit-log", permission: "audit_log.view", proOnly: true },
  { label: "Backup", href: "/settings/backup", permission: "backup.manage", proOnly: true },
  { label: "Updates", href: "/settings/updates", permission: "system.update" },
  { label: "Server Sync", href: "/settings/sync", permission: "settings.manage", proOnly: true },
  { label: "API Keys", href: "/settings/api-keys", proOnly: true },
  { label: "Security", href: "/settings/security" },
  { label: "Webhooks", href: "/settings/webhooks", permission: "settings.manage", proOnly: true },
  { label: "Online Aggregators", href: "/settings/aggregators", permission: "settings.manage", proOnly: true },
  { label: "VERI*FACTU", href: "/settings/verifactu", permission: "settings.manage", country: "ES" },
];

export function SettingsTabs() {
  const pathname = usePathname();
  const { data } = useCurrentUser();
  const user = data?.user;
  const badges = useNavBadges();
  const { branchId } = useBranch();
  const branchCountry = useSettings(branchId).data?.branch.country;
  const [lockedTab, setLockedTab] = useState<string | null>(null);
  const isTrial = (user as { planStatus?: string } | undefined)?.planStatus !== "ACTIVE";

  const visibleTabs = TABS.filter(
    (tab) =>
      (!tab.permission || hasPermission(user, tab.permission)) &&
      (!tab.country || branchCountry === tab.country),
  );

  return (
    <>
    <nav className="flex flex-wrap gap-1 border-b border-border">
      {visibleTabs.map((tab) => {
        const isActive =
          tab.href === "/settings" ? pathname === "/settings" : pathname?.startsWith(tab.href);
        const isLocked = isTrial && tab.proOnly;

        if (isLocked) {
          return (
            <button
              key={tab.href}
              type="button"
              onClick={() => setLockedTab(tab.label)}
              className="flex cursor-pointer items-center gap-1.5 border-b-2 border-transparent px-3 pb-3 text-sm font-medium text-muted-foreground/70 transition-colors hover:text-foreground"
            >
              <span>{tab.label}</span>
              <span className="rounded border border-amber-500/30 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                Pro
              </span>
            </button>
          );
        }

        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "flex items-center gap-2 border-b-2 px-3 pb-3 text-sm font-medium transition-colors",
              isActive
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
            {badges.settingsTabs[tab.href] ? <NavDot className="ml-0" /> : null}
          </Link>
        );
      })}
    </nav>

    <Dialog
      open={Boolean(lockedTab)}
      onOpenChange={(open) => {
        if (!open) setLockedTab(null);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mb-2 flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Sparkles className="size-5" />
          </div>
          <DialogTitle className="text-lg">
            Unlock {lockedTab} in Full Plan
          </DialogTitle>
          <DialogDescription className="pt-1 text-sm leading-relaxed">
            You are currently using the <strong>7-Day Free Trial</strong>. Upgrade to
            the Full Plan or deploy Vetron POS on your own server to unlock{" "}
            <strong>{lockedTab}</strong>.
          </DialogDescription>
        </DialogHeader>
        <div className="mt-2 flex flex-col gap-2.5 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={() => setLockedTab(null)}>
            Maybe Later
          </Button>
          <Button render={<Link href="/contact" onClick={() => setLockedTab(null)} />}>
            Contact to Upgrade
          </Button>
        </div>
      </DialogContent>
    </Dialog>
    </>
  );
}
