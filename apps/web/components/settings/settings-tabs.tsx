"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { openProFeatureModal } from "@/lib/trial-limit";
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
  const planStatus = (user as { planStatus?: string } | undefined)?.planStatus;
  const isTrial = planStatus !== "ACTIVE";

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
              onClick={() => openProFeatureModal(tab.label)}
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
    </>
  );
}
