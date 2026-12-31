"use client";

import { useEffect } from "react";
import { usePublicBranding } from "@/hooks/use-settings";

const DEFAULT_FAVICON = "/icons/favicon-32.png";
const DEFAULT_APPLE_ICON = "/icons/icon-192.png";

function upsertIconLink(rel: string, href: string) {
  let link = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!link) {
    link = document.createElement("link");
    link.rel = rel;
    document.head.appendChild(link);
  }
  link.href = href;
}

export function FaviconSync() {
  const { data } = usePublicBranding();

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.pathname === "/") {
      upsertIconLink("icon", DEFAULT_FAVICON);
      upsertIconLink("shortcut icon", DEFAULT_FAVICON);
      upsertIconLink("apple-touch-icon", DEFAULT_APPLE_ICON);
      return;
    }
    if (!data) return;
    const iconHref = data.faviconUrl || DEFAULT_FAVICON;
    const appleHref = data.faviconUrl || DEFAULT_APPLE_ICON;
    upsertIconLink("icon", iconHref);
    upsertIconLink("shortcut icon", iconHref);
    upsertIconLink("apple-touch-icon", appleHref);
  }, [data]);

  return null;
}
