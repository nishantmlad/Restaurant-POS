"use client";

import { ArrowRight, Menu, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { usePublicBranding } from "@/hooks/use-settings";

const links = [
  { href: "/", label: "Home" },
  { href: "/#product", label: "Product" },
  { href: "/#features", label: "Features" },
  { href: "/#where-we-serve", label: "Kitchens" },
  { href: "/#compare", label: "Compare" },
  { href: "/#faq", label: "FAQ" },
  { href: "/#contact", label: "Contact" },
];

function scrollToSection(e: React.MouseEvent<HTMLAnchorElement>, href: string) {
  if (typeof window !== "undefined" && window.location.pathname === "/") {
    const id = href.replace(/^\/?#/, "");
    const el = document.getElementById(id);
    if (el) {
      e.preventDefault();
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
}

export function MarketingNav({ isSetup = false }: { isSetup?: boolean }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { data: branding, isLoading } = usePublicBranding();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-300 ${
        scrolled
          ? "border-b border-white/10 bg-[#160e12]/95 text-white shadow-md backdrop-blur-xl"
          : "border-b border-white/10 bg-[#160e12]/90 text-white backdrop-blur-md"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="group flex items-center gap-2.5">
          {branding?.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- uploaded branding asset
            <img
              src={branding.logoUrl}
              alt={branding.name ?? "Vetron POS"}
              className="h-8 w-8 rounded-lg object-contain transition-transform duration-200 group-hover:scale-105"
            />
          ) : isLoading ? (
            <span className="h-8 w-8 rounded-lg bg-white/10" aria-hidden />
          ) : (
            <Logo size={30} />
          )}
          <div className="flex items-center gap-2">
            <span className="text-[15px] font-bold tracking-tight text-white">
              Vetron POS
            </span>
            <span className="hidden items-center gap-1 rounded-full border border-rose-400/30 bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-rose-200 uppercase lg:inline-flex">
              <Sparkles className="size-2.5" />
              AI + Offline
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-1 md:flex">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              onClick={(e) => scrollToSection(e, l.href)}
              className="rounded-full px-3.5 py-1.5 text-sm font-medium text-white/75 transition-all duration-200 hover:bg-white/10 hover:text-white"
            >
              {l.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          <Button
            variant="ghost"
            size="default"
            className="font-medium text-white/80 hover:bg-white/10 hover:text-white"
            render={<Link href="/login" />}
          >
            Sign in
          </Button>
          <Button
            variant="default"
            size="default"
            className="group gap-1.5 rounded-full bg-rose-600 px-5 text-white shadow-sm transition-all duration-200 hover:bg-rose-500 hover:shadow-md"
            render={
              <a
                href="/#contact"
                onClick={(e) => scrollToSection(e, "/#contact")}
              />
            }
          >
            Contact Us
            <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Button>
        </div>

        <button
          type="button"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          className="inline-flex size-9 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white md:hidden"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-white/10 bg-[#160e12]/98 px-4 pb-5 backdrop-blur-xl md:hidden">
          <nav className="flex flex-col gap-1 pt-3">
            {links.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={(e) => {
                  setOpen(false);
                  scrollToSection(e, l.href);
                }}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white"
              >
                {l.label}
              </a>
            ))}
            <div className="mt-3 flex flex-col gap-2 border-t border-white/10 pt-3">
              <Button
                variant="outline"
                className="border-white/20 bg-transparent text-white hover:bg-white/10"
                render={<Link href="/login" />}
              >
                Sign in
              </Button>
              <Button
                variant="default"
                className="bg-rose-600 text-white hover:bg-rose-500"
                render={
                  <a
                    href="/#contact"
                    onClick={(e) => {
                      setOpen(false);
                      scrollToSection(e, "/#contact");
                    }}
                  />
                }
              >
                Contact Us
              </Button>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
