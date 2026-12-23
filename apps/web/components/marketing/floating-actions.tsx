"use client";

import { ArrowUp, MessageCircle } from "lucide-react";
import { useEffect, useState } from "react";

const WHATSAPP_URL =
  "https://wa.me/918490035101?text=Hi%20VetronPOS%20Team!%20%F0%9F%91%8B%20I%20was%20checking%20out%20VetronPOS%20and%20would%20love%20a%20quick%20demo%20%26%20help%20picking%20the%20best%20plan%20for%20my%20restaurant.";

export function FloatingActions() {
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 300);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="fixed right-5 bottom-5 z-50 flex flex-col items-end gap-2.5">
      <a
        href={WHATSAPP_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg ring-1 ring-emerald-500/30 transition-all duration-200 hover:-translate-y-0.5 hover:bg-emerald-700 hover:shadow-xl active:translate-y-0"
      >
        <MessageCircle className="size-4" />
        Talk on WhatsApp
      </a>

      {showTop && (
        <button
          type="button"
          onClick={scrollToTop}
          aria-label="Back to top"
          className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-background/95 px-3.5 py-2 text-xs font-semibold text-foreground shadow-lg backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:bg-muted hover:shadow-xl active:translate-y-0"
        >
          <ArrowUp className="size-3.5 text-primary" />
          Top
        </button>
      )}
    </div>
  );
}
