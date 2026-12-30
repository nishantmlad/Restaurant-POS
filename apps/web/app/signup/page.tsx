"use client";

import { zodResolver } from "@/lib/zod-resolver";
import { registerSchema, type RegisterDto } from "@vetron-pos/types";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  ArrowRight,
  CheckCircle2,
  GitBranch,
  Lock,
  Mail,
  QrCode,
  Store,
  TrendingUp,
  User,
  UtensilsCrossed,
  WifiOff,
  Zap,
} from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { useRegister } from "@/hooks/use-auth";
import { ApiError } from "@/lib/api";
import { getDummyEmailError } from "@/lib/email-validation";

type StepId = "qr" | "kds" | "pos" | "payout";

const workflowSteps: {
  id: StepId;
  label: string;
  badge: string;
  title: string;
  desc: string;
  metricLabel: string;
  metricValue: string;
  footer: string;
}[] = [
    {
      id: "qr",
      label: "1. QR Order",
      badge: "QR Scanned",
      title: "Direct Table Ordering",
      desc: "Guests scan the table QR code and place orders directly without waiting for staff.",
      metricLabel: "Order Speed",
      metricValue: "0s Waiter Lag",
      footer: "Auto-routed to kitchen display",
    },
    {
      id: "kds",
      label: "2. Kitchen KDS",
      badge: "Preparing",
      title: "Station KOT Routing",
      desc: "Tickets route straight to grill, bar, or fryer screens with live prep-time alerts.",
      metricLabel: "Prep Time",
      metricValue: "4m 12s Avg",
      footer: "Audio chime + color-coded timers",
    },
    {
      id: "pos",
      label: "3. Counter POS",
      badge: "Settled",
      title: "Offline-First Billing",
      desc: "Print GST bills and thermal receipts over local LAN even if internet drops.",
      metricLabel: "Uptime",
      metricValue: "100% Local LAN",
      footer: "Auto-syncs when online",
    },
    {
      id: "payout",
      label: "4. 0% Cut",
      badge: "0% Fee",
      title: "Keep Every Rupee",
      desc: "Flat predictable subscription with zero per-order commissions across all outlets.",
      metricLabel: "Platform Fee",
      metricValue: "₹0 Per Order",
      footer: "Direct settlement to your bank",
    },
  ];

export default function SignupPage() {
  const router = useRouter();
  const register = useRegister();
  const [activeStep, setActiveStep] = useState<StepId>("qr");
  const prefersReducedMotion = useReducedMotion();

  const {
    register: field,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RegisterDto>({ resolver: zodResolver(registerSchema) });

  const onSubmit = (dto: RegisterDto) => {
    const emailError = getDummyEmailError(dto.email);
    if (emailError) {
      setError("email", { type: "manual", message: emailError });
      return;
    }
    register.mutate(dto, {
      onSuccess: () => router.push("/dashboard"),
      onError: (err) => {
        toast.error(err instanceof ApiError ? err.message : "Something went wrong");
      },
    });
  };

  const currentStep = workflowSteps.find((s) => s.id === activeStep)!;

  return (
    <main className="flex min-h-screen w-full flex-col bg-card lg:flex-row">
      {/* Left Panel: Full-Bleed Food-Chain Showcase */}
      <section className="relative hidden flex-col justify-between overflow-hidden bg-[#140d10] p-8 text-white lg:flex lg:w-[58%] xl:p-12">
        {/* eslint-disable-next-line @next/next/no-img-element -- local marketing asset */}
        <img
          src="/images/marketing/pos-counter.jpg"
          alt="Vetron POS counter in active service"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-40"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#120b0e]/95 via-[#120b0e]/80 to-[#120b0e]/50"
        />

        {/* Top Brand Mark */}
        <div className="relative z-10 flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 rounded-xl bg-white/10 px-3 py-2 backdrop-blur-md transition-colors hover:bg-white/15"
          >
            <Logo size={26} />
            <span className="text-sm font-semibold tracking-tight text-white">
              Vetron POS
            </span>
          </Link>
        </div>

        {/* Center Content */}
        <div className="relative z-10 my-auto max-w-2xl py-8">
          <motion.h2
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="text-3xl font-bold tracking-tight text-white xl:text-4xl"
          >
            Run your <span className="text-rose-400">food-chain</span>
            <br />
            smarter with Vetron POS.
          </motion.h2>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-white/75">
            From table QR orders to kitchen KDS, offline billing, and zero-commission
            payouts, launch your first outlet in under 60 seconds.
          </p>

          {/* Interactive 4-Step Workflow Card */}
          <div className="mt-6 overflow-hidden rounded-2xl border border-white/15 bg-white/95 text-foreground shadow-2xl backdrop-blur-md">
            <div className="grid grid-cols-4 gap-1 border-b border-border/60 bg-muted/50 p-1.5">
              {workflowSteps.map((step) => {
                const active = activeStep === step.id;
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => setActiveStep(step.id)}
                    className={`relative rounded-lg px-2 py-1.5 text-center text-[11px] font-semibold transition-colors ${active ? "text-primary" : "text-muted-foreground hover:text-foreground"
                      }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="signup-workflow-tab"
                        transition={{ type: "spring", stiffness: 380, damping: 30 }}
                        className="absolute inset-0 rounded-lg bg-card shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{step.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid gap-4 p-4 sm:grid-cols-2">
              <div className="rounded-xl border border-border/60 bg-muted/30 p-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <UtensilsCrossed className="size-3.5 text-primary" />
                    Table 04 · Dine-In
                  </span>
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                    {currentStep.badge}
                  </span>
                </div>
                <div className="mt-2.5 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="font-medium text-foreground">2x Paneer Butter Masala</span>
                    <span className="font-mono text-muted-foreground">₹480</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-medium text-foreground">4x Butter Garlic Naan</span>
                    <span className="font-mono text-muted-foreground">₹160</span>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-2 text-xs">
                  <span className="text-muted-foreground">No waiter wait</span>
                  <span className="font-mono font-semibold text-foreground">Total ₹640</span>
                </div>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={currentStep.id}
                  initial={prefersReducedMotion ? false : { opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, x: -8 }}
                  transition={{ duration: 0.18 }}
                  className="flex flex-col justify-between p-1"
                >
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      <QrCode className="size-3.5 text-primary" />
                      {currentStep.title}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                      {currentStep.desc}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-2 text-xs">
                    <span className="text-muted-foreground">{currentStep.metricLabel}</span>
                    <span className="font-semibold text-success">{currentStep.metricValue}</span>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="flex items-center justify-between border-t border-border/60 bg-muted/30 px-4 py-2 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="size-3.5 text-success" />
                {currentStep.footer}
              </span>
              <span className="font-mono font-medium text-foreground">Order #104 · Live</span>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-md">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                <WifiOff className="size-3.5" />
                Offline-First Floor Engine
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-white/75">
                KOT, billing &amp; printing work without internet — zero revenue lost on network drops.
              </p>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-md">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                <TrendingUp className="size-3.5" />
                ₹0 Platform Fee. Always.
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-white/75">
                Vetron POS charges nothing per order — every rupee earned goes straight to your pocket.
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-white/70">
          <span className="inline-flex items-center gap-1.5">
            <Zap className="size-3.5 text-amber-400" />
            Instant setup · Multi-branch ready
          </span>
          <span className="rounded-full border border-amber-400/30 bg-amber-500/15 px-3 py-1 text-[11px] font-medium text-amber-200">
            0% Aggregator Commission Forever
          </span>
        </div>
      </section>

      {/* Right Panel: Clean Signup Form */}
      <section className="relative flex flex-1 flex-col justify-between bg-card px-6 py-8 sm:px-12 lg:w-[42%]">
        <div className="flex items-center justify-between lg:justify-end">
          <Link href="/" className="inline-flex items-center gap-2 lg:hidden">
            <Logo size={28} />
            <span className="text-sm font-semibold text-foreground">Vetron POS</span>
          </Link>
          <Link
            href="/"
            className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            ← Back to home
          </Link>
        </div>

        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto my-auto w-full max-w-sm py-6"
        >
          <div className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Set up your restaurant
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Set up in 60 seconds · No credit card required
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-3.5">
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="restaurantName">Restaurant name</Label>
                <div className="relative">
                  <Store className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="restaurantName"
                    autoComplete="organization"
                    className="h-10 bg-muted/40 pl-9"
                    placeholder="e.g. Spice Route"
                    {...field("restaurantName")}
                  />
                </div>
                {errors.restaurantName && (
                  <p className="text-xs text-destructive">{errors.restaurantName.message}</p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ownerName">Your name</Label>
                <div className="relative">
                  <User className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="ownerName"
                    autoComplete="name"
                    className="h-10 bg-muted/40 pl-9"
                    placeholder="e.g. Priya Sharma"
                    {...field("ownerName")}
                  />
                </div>
                {errors.ownerName && (
                  <p className="text-xs text-destructive">{errors.ownerName.message}</p>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="branchName">First branch name</Label>
              <div className="relative">
                <GitBranch className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="branchName"
                  className="h-10 bg-muted/40 pl-9"
                  placeholder="Main Branch"
                  defaultValue="Main Branch"
                  {...field("branchName")}
                />
              </div>
              {errors.branchName && (
                <p className="text-xs text-destructive">{errors.branchName.message}</p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email">Email Address</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  className="h-10 bg-muted/40 pl-9"
                  placeholder="you@restaurant.com"
                  {...field("email")}
                />
              </div>
              {errors.email && (
                <p className="text-xs text-destructive">{errors.email.message}</p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="password">Create Password</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3 z-10 size-4 -translate-y-1/2 text-muted-foreground" />
                <PasswordInput
                  id="password"
                  autoComplete="new-password"
                  className="h-10 bg-muted/40 pl-9"
                  placeholder="At least 8 characters"
                  {...field("password")}
                />
              </div>
              {errors.password && (
                <p className="text-xs text-destructive">{errors.password.message}</p>
              )}
            </div>

            <Button
              type="submit"
              className="mt-2 h-11 text-sm font-semibold shadow-sm"
              disabled={register.isPending}
            >
              {register.isPending ? "Creating your restaurant…" : "Create Restaurant & Continue"}
              {!register.isPending && <ArrowRight className="size-4" data-icon="inline-end" />}
            </Button>
          </form>

          <p className="mt-5 text-center text-xs text-muted-foreground">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-primary hover:underline">
              Sign in here
            </Link>
          </p>
        </motion.div>

        <div className="flex items-center justify-end gap-4 text-xs text-muted-foreground">
          <Link href="/privacy" className="hover:text-foreground">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-foreground">
            Terms
          </Link>
        </div>
      </section>
    </main>
  );
}
