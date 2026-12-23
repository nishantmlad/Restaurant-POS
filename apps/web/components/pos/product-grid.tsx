"use client";

import { useMemo, useState } from "react";
import { Mic, MicOff, Search, X } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { QueryError } from "@/components/ui/query-error";
import { Skeleton } from "@/components/ui/skeleton";
import { useCategories, useMenuItems, type MenuItem } from "@/hooks/use-menu";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

export function ProductGrid({
  branchId,
  onSelect,
  voiceOrderingEnabled = false,
}: {
  branchId: string | null;
  onSelect: (item: MenuItem, qty?: number) => void;
  voiceOrderingEnabled?: boolean;
}) {
  const { data: categories } = useCategories(branchId);
  const [activeCategoryId, setActiveCategoryId] = useState<string | undefined>(undefined);
  const [search, setSearch] = useState("");
  const [listening, setListening] = useState(false);
  const { data: items, isLoading, isError, error, refetch, isFetching } = useMenuItems(branchId, activeCategoryId);

  const filtered = useMemo(() => {
    if (!items) return [];
    if (!search.trim()) return items;
    const q = search.toLowerCase();
    return items.filter((i) => i.name.toLowerCase().includes(q));
  }, [items, search]);

  const allCategories = useMemo(() => {
    if (!categories) return [];
    const totalCount = categories.reduce((sum, c) => sum + (c._count?.items ?? 0), 0);
    return [
      { id: undefined as string | undefined, name: "All", count: totalCount },
      ...categories.map((c) => ({
        id: c.id as string | undefined,
        name: c.name,
        count: c._count?.items as number | undefined,
      })),
    ];
  }, [categories]);

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col gap-2.5 sm:gap-3">
      {/* Top Search & Category Listing Bar */}
      <div className="flex flex-col gap-2 shrink-0">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <Input
            placeholder="Search menu by item name…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 sm:h-10 pl-9 pr-8 text-xs sm:text-sm bg-muted/20 border-border/80 focus-visible:bg-background"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground text-xs"
              aria-label="Clear search"
            >
              <X className="h-3 w-3" />
            </button>
          )}
          {voiceOrderingEnabled && (
            <button
              type="button"
              onClick={() => {
                const SR =
                  (window as any).SpeechRecognition ||
                  (window as any).webkitSpeechRecognition;
                if (!SR) {
                  toast.error("Voice ordering is not supported in this browser (requires Chrome + HTTPS/localhost).");
                  return;
                }
                const recognition = new SR();
                recognition.lang = "en-IN";
                recognition.interimResults = false;
                recognition.maxAlternatives = 1;
                setListening(true);
                recognition.onresult = (event: any) => {
                  const transcript = String(event.results?.[0]?.[0]?.transcript ?? "").trim();
                  setListening(false);
                  if (!transcript) return;
                  const WORD_NUMS: Record<string, number> = {
                    one: 1, a: 1, an: 1, ek: 1,
                    two: 2, to: 2, too: 2, do: 2,
                    three: 3, teen: 3,
                    four: 4, for: 4, char: 4,
                    five: 5, paanch: 5,
                    six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
                  };
                  const toQty = (tok: string): number | null => {
                    if (/^\d+$/.test(tok)) return Math.min(20, Math.max(1, Number(tok)));
                    return WORD_NUMS[tok.toLowerCase()] ?? null;
                  };
                  const tokens = transcript
                    .toLowerCase()
                    .replace(/[^\w\s]/g, " ")
                    .split(/\s+/)
                    .filter((t) => t && !["add", "please", "plate", "plates", "piece", "pieces"].includes(t));

                  let qty = 1;
                  let queryTokens = tokens;
                  if (tokens.length > 1) {
                    const firstQty = toQty(tokens[0]);
                    const lastQty = toQty(tokens[tokens.length - 1]);
                    if (firstQty !== null) {
                      qty = firstQty;
                      queryTokens = tokens.slice(1);
                    } else if (lastQty !== null) {
                      qty = lastQty;
                      queryTokens = tokens.slice(0, -1);
                    }
                  }
                  const query = queryTokens.join(" ").trim();
                  const available = (items ?? []).filter((i) => !i.isOutOfStock);
                  const found =
                    available.find((i) => i.name.toLowerCase() === query) ??
                    available.find((i) => i.name.toLowerCase().includes(query)) ??
                    available.find((i) => queryTokens.every((w) => i.name.toLowerCase().includes(w)));
                  if (!found) {
                    setSearch(query || transcript);
                    toast.error(`No menu item matched "${transcript}"`);
                    return;
                  }
                  onSelect(found, qty);
                  toast.success(`Added ${qty} × ${found.name}`);
                };
                recognition.onerror = () => {
                  setListening(false);
                  toast.error("Could not capture voice — check microphone permission (HTTPS/localhost required).");
                };
                recognition.onend = () => setListening(false);
                recognition.start();
              }}
              className={cn(
                "absolute top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-md transition-colors",
                search ? "right-9" : "right-2",
                listening
                  ? "bg-red-600 text-white animate-pulse"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground",
              )}
              title="Speak to add item"
              aria-label="Speak to add item"
            >
              {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>

        {/* Horizontal Category Scroll Bar */}
        {allCategories.length > 0 && (
          <div className="relative -mx-1 px-1">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-0.5 no-scrollbar scroll-smooth">
              {allCategories.map((c) => {
                const active = c.id === activeCategoryId;
                return (
                  <button
                    key={c.id ?? "all"}
                    type="button"
                    onClick={() => setActiveCategoryId(c.id)}
                    className={cn(
                      "shrink-0 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all select-none",
                      active
                        ? "bg-primary text-primary-foreground shadow-xs ring-2 ring-primary/20 scale-[1.01]"
                        : "bg-secondary/60 text-muted-foreground hover:bg-secondary hover:text-foreground active:scale-95",
                    )}
                  >
                    <span>{c.name}</span>
                    {c.count !== undefined && (
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums",
                          active
                            ? "bg-primary-foreground/20 text-primary-foreground"
                            : "bg-background/80 text-muted-foreground border border-border/50",
                        )}
                      >
                        {c.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Item List Grid */}
      <div className="flex min-h-0 flex-1 flex-col">
        {isError && !items ? (
          <QueryError error={error} what="the menu" onRetry={() => void refetch()} retrying={isFetching} />
        ) : (
          <div className="grid flex-1 auto-rows-min grid-cols-2 gap-2.5 sm:gap-3 overflow-y-auto pb-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-5 pr-1">
            {isLoading &&
              Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
            {filtered?.map((item) => {
              const isOutOfStock = Boolean(item.isOutOfStock);
              return (
                <button
                  key={item.id}
                  disabled={isOutOfStock}
                  onClick={() => !isOutOfStock && onSelect(item)}
                  className={cn(
                    "group relative flex min-h-24 sm:min-h-28 flex-col justify-between rounded-xl sm:rounded-2xl border border-border/80 bg-card p-3 sm:p-3.5 text-left shadow-xs transition-all",
                    isOutOfStock
                      ? "opacity-50 bg-muted/40 cursor-not-allowed border-dashed"
                      : "hover:border-primary/50 hover:shadow-md hover:-translate-y-0.5 active:scale-[0.98] active:translate-y-0",
                  )}
                >
                  <div className="flex items-start gap-2.5 w-full">
                    {item.imageUrl ? (
                      <div className="h-14 w-14 sm:h-16 sm:w-16 shrink-0 overflow-hidden rounded-lg bg-muted/30">
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                    ) : null}
                    <div className="flex flex-1 min-w-0 flex-col gap-1">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={cn(
                            "h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-full shrink-0",
                            item.isVeg ? "bg-emerald-500 ring-2 ring-emerald-500/20" : "bg-red-500 ring-2 ring-red-500/20",
                          )}
                          title={item.isVeg ? "Vegetarian" : "Non-Vegetarian"}
                        />
                        {isOutOfStock ? (
                          <span className="text-[10px] font-bold text-destructive bg-destructive/15 px-1.5 py-0.2 rounded-md uppercase">
                            Out of Stock
                          </span>
                        ) : item.modifierGroups && item.modifierGroups.length > 0 ? (
                          <span className="text-[10px] font-medium text-primary bg-primary/10 px-1.5 py-0.2 rounded-md">
                            Custom
                          </span>
                        ) : null}
                      </div>
                      <span
                        className={cn(
                          "text-xs sm:text-sm font-bold leading-snug line-clamp-2 transition-colors",
                          isOutOfStock ? "text-muted-foreground line-through" : "text-foreground group-hover:text-primary",
                        )}
                      >
                        {item.name}
                      </span>
                    </div>
                  </div>

                  <div className="flex w-full items-baseline justify-between gap-1.5 pt-2 border-t border-border/40 mt-2">
                    <span
                      className={cn(
                        "text-xs sm:text-sm font-black tabular-nums",
                        isOutOfStock ? "text-muted-foreground" : "text-foreground",
                      )}
                    >
                      {formatCurrency(item.price)}
                    </span>
                    {item.halfPrice != null && (
                      <span className="text-[10px] sm:text-[11px] font-medium tabular-nums text-muted-foreground bg-secondary/70 px-1.5 py-0.5 rounded-md shrink-0">
                        Half {formatCurrency(item.halfPrice)}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
            {filtered?.length === 0 && !isLoading && (
              <p className="col-span-full py-12 text-center text-sm text-muted-foreground">
                {search ? <>No items match &quot;{search}&quot;</> : "No items in this category yet"}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
