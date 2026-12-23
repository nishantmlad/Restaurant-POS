"use client";

import { ArrowUpRight, CheckCircle2, Mail, ShieldCheck, WifiOff } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/layout/logo";
import { usePublicBranding } from "@/hooks/use-settings";

const columns = [
  {
    title: "Product",
    links: [
      { href: "/#product", label: "Product Overview" },
      { href: "/#features", label: "Features" },
      { href: "/#offline-billing", label: "Offline Billing" },
      { href: "/#compare", label: "Why Vetron POS" },
    ],
  },
  {
    title: "Kitchens",
    links: [
      { href: "/for/qsr", label: "QSR & Fast Food" },
      { href: "/for/cafe", label: "Café & Bakery" },
      { href: "/for/fine-dine", label: "Fine Dine" },
      { href: "/for/cloud-kitchens", label: "Cloud Kitchens" },
    ],
  },
  {
    title: "Resources",
    links: [
      { href: "/#setup-steps", label: "4-Step Setup" },
      { href: "/#faq", label: "FAQ" },
      { href: "/docs/accessibility", label: "Accessibility statement" },
      { href: "/docs/compliance-india", label: "India compliance notes" },
    ],
  },
  {
    title: "Connect",
    links: [
      { href: "/login", label: "Sign in to POS" },
      { href: "/#contact", label: "Book a Live Demo" },
      { href: "mailto:inquiry@vetron.in", label: "inquiry@vetron.in" },
    ],
  },
];

function scrollToSection(e: React.MouseEvent<HTMLAnchorElement>, href: string) {
  if (
    typeof window !== "undefined" &&
    window.location.pathname === "/" &&
    href.startsWith("/#")
  ) {
    const id = href.replace(/^\/#/, "");
    const el = document.getElementById(id);
    if (el) {
      e.preventDefault();
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
}

export function MarketingFooter() {
  const { data: branding, isLoading } = usePublicBranding();

  return (
    <footer className="relative overflow-hidden border-t border-white/10 bg-gradient-to-b from-[#160e12] via-[#120b0e] to-[#0d080a] px-4 pt-16 pb-10 text-white sm:px-6">
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-10 lg:grid-cols-[1.6fr_repeat(4,1fr)]">
          <div className="space-y-4">
            <Link href="/" className="inline-flex items-center gap-2.5">
              {branding?.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- uploaded branding asset
                <img
                  src={branding.logoUrl}
                  alt={branding.name ?? "Vetron POS"}
                  className="h-8 w-8 rounded-lg object-contain"
                />
              ) : isLoading ? (
                <span className="h-8 w-8 rounded-lg bg-white/10" aria-hidden />
              ) : (
                <Logo size={30} />
              )}
              <span className="text-base font-bold tracking-tight text-white">
                Vetron POS
              </span>
            </Link>
            <p className="max-w-xs text-sm leading-relaxed text-white/70">
              Offline-first restaurant POS, KDS, voice-to-order, and GST
              accounting — built for high-speed Indian kitchens.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-white/90">
                <WifiOff className="size-3 text-rose-400" />
                Offline-First
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-white/90">
                <ShieldCheck className="size-3 text-emerald-400" />
                0% Commission
              </span>
            </div>
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <h3 className="text-xs font-bold tracking-wider text-white/90 uppercase">
                {col.title}
              </h3>
              <ul className="mt-4 flex flex-col gap-2.5">
                {col.links.map((l) => {
                  const isExternal = l.href.startsWith("mailto:");
                  return (
                    <li key={l.label}>
                      {l.href.startsWith("/") && !l.href.startsWith("/#") ? (
                        <Link
                          href={l.href}
                          className="group inline-flex items-center gap-1 text-sm text-white/65 transition-colors hover:text-white"
                        >
                          {l.label}
                          <ArrowUpRight className="size-3 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
                        </Link>
                      ) : (
                        <a
                          href={l.href}
                          onClick={(e) => scrollToSection(e, l.href)}
                          className="group inline-flex items-center gap-1.5 text-sm text-white/65 transition-colors hover:text-white"
                        >
                          {isExternal && <Mail className="size-3.5 text-rose-400" />}
                          {l.label}
                        </a>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 sm:flex-row">
          <p className="text-xs text-white/55">
            &copy; {new Date().getFullYear()} Vetron POS. All rights reserved.
          </p>
          <div className="flex items-center gap-4 text-xs text-white/60">
            <span className="inline-flex items-center gap-1.5 text-emerald-400">
              <CheckCircle2 className="size-3.5" />
              LAN &amp; Cloud Ready
            </span>
            <span>•</span>
            <span>Made in India</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
