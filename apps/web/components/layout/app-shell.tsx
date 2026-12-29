"use client";

import type { SessionUser } from "@nodedr-restaurant/types";
import { ArrowLeft, ArrowRight, CheckCircle2, Lock, Menu, Send, Sparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { getDummyEmailError } from "@/lib/email-validation";
import { TRIAL_ENTRY_LIMIT, TRIAL_LIMIT_EVENT } from "@/lib/trial-limit";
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
        <main className="flex-1 overflow-y-auto p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 print:p-0 print:pb-0 print:overflow-visible">{children}</main>
        <div className="print:hidden">
          <EntityDialogHost />
        </div>
        <TrialLimitDialog />
      </div>
      <div className="print:hidden">
        <MobileBottomNav user={user} onMore={() => setMobileOpen(true)} />
      </div>
    </div>
  );
}

function TrialLimitDialog() {
  const [moduleLabel, setModuleLabel] = useState<string | null>(null);
  const [mode, setMode] = useState<"limit" | "pro">("limit");
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ moduleLabel?: string; mode?: "limit" | "pro" }>).detail;
      const mod = detail?.moduleLabel ?? "this module";
      const nextMode = detail?.mode ?? "limit";
      setModuleLabel(mod);
      setMode(nextMode);
      setShowForm(false);
      setMessage(
        nextMode === "pro"
          ? `Upgrade request to unlock ${mod} (Pro feature).`
          : `Upgrade request from 7-Day Trial (reached 5-entry limit in ${mod}).`,
      );
    };
    window.addEventListener(TRIAL_LIMIT_EVENT, handler);
    return () => window.removeEventListener(TRIAL_LIMIT_EVENT, handler);
  }, []);

  const handleInquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailErr = getDummyEmailError(email);
    if (emailErr) {
      toast.error(emailErr);
      return;
    }
    setSubmitting(true);
    try {
      await api.post("/public/contact", { name, email, phone, message });
      toast.success("Upgrade inquiry sent to inquiry@vetron.in! Our team will contact you shortly.");
      setModuleLabel(null);
      setShowForm(false);
    } catch {
      toast.error("Could not send inquiry right now. Please email inquiry@vetron.in directly.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={Boolean(moduleLabel)}
      onOpenChange={(open) => {
        if (!open) {
          setModuleLabel(null);
          setShowForm(false);
        }
      }}
    >
      <DialogContent className="overflow-hidden p-0 sm:max-w-md">
        <div className="border-b border-border/60 bg-gradient-to-br from-primary/10 via-primary/5 to-transparent px-6 pt-6 pb-5">
          <div className="flex items-center justify-between">
            <div className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <Lock className="size-5" />
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-card px-2.5 py-1 text-[11px] font-semibold text-primary">
              <Sparkles className="size-3" />
              7-Day Free Trial
            </span>
          </div>
          <DialogHeader className="mt-4 text-left">
            <DialogTitle className="text-xl font-bold tracking-tight text-foreground">
              {showForm
                ? "Request Plan Upgrade"
                : mode === "pro"
                  ? "Pro Feature Locked"
                  : "Trial Limit Reached"}
            </DialogTitle>
            <DialogDescription className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {showForm ? (
                "Send your details to inquiry@vetron.in and our team will activate your plan."
              ) : mode === "pro" ? (
                <>
                  Upgrade to the <strong>Full Plan</strong> to access{" "}
                  <strong>{moduleLabel}</strong>.
                </>
              ) : (
                <>
                  You&apos;ve reached the <strong>{TRIAL_ENTRY_LIMIT}-entry</strong> trial
                  limit for <strong>{moduleLabel}</strong>.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
        </div>

        {showForm ? (
          <form onSubmit={handleInquirySubmit} className="space-y-3.5 px-6 py-5">
            <div className="space-y-1">
              <Label htmlFor="tl-name">Your Name</Label>
              <Input
                id="tl-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Manish Patel"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="tl-email">Email</Label>
                <Input
                  id="tl-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@restaurant.com"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="tl-phone">Phone / WhatsApp</Label>
                <Input
                  id="tl-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="tl-msg">Message</Label>
              <Textarea
                id="tl-msg"
                rows={2}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </div>
            <div className="flex items-center justify-between border-t border-border/60 pt-3">
              <Button type="button" variant="ghost" size="sm" onClick={() => setShowForm(false)}>
                <ArrowLeft className="size-4" />
                Back
              </Button>
              <Button type="submit" disabled={submitting}>
                <Send className="size-4" />
                {submitting ? "Sending…" : "Send Inquiry"}
              </Button>
            </div>
          </form>
        ) : (
          <>
            <div className="space-y-4 px-6 py-5">
              {mode === "limit" && (
                <div className="rounded-xl border border-border/70 bg-muted/40 p-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-foreground">{moduleLabel} Usage</span>
                    <span className="font-mono font-semibold text-primary">
                      {TRIAL_ENTRY_LIMIT} / {TRIAL_ENTRY_LIMIT} entries
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div className="h-full w-full rounded-full bg-primary" />
                  </div>
                </div>
              )}

              <ul className="space-y-2 text-xs text-muted-foreground">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 shrink-0 text-success" />
                  <span>Unlimited entries across all modules &amp; branches</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 shrink-0 text-success" />
                  <span>0% per-order commission forever</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 shrink-0 text-success" />
                  <span>Cloud Managed or Self-Hosted on your own server</span>
                </li>
              </ul>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-border/60 bg-muted/20 px-6 py-4">
              <Button variant="outline" onClick={() => setModuleLabel(null)}>
                Maybe Later
              </Button>
              <Button onClick={() => setShowForm(true)}>
                Upgrade Plan
                <ArrowRight className="size-4" data-icon="inline-end" />
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
