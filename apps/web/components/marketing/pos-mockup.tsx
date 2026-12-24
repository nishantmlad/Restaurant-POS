"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { CheckCircle2, Clock, Flame, Store, UtensilsCrossed, ShoppingBag, Bike } from "lucide-react";

type Channel = "dine-in" | "takeaway" | "aggregators";
type TicketStatus = "New" | "Preparing" | "Ready";

interface Ticket {
  id: string;
  label: string;
  items: string[];
  status: TicketStatus;
  total: string;
  elapsed: string;
}

const branches = [
  { id: "indiranagar", name: "Indiranagar Flagship", occupancy: 78, activeOrders: 14 },
  { id: "koramangala", name: "Koramangala QSR", occupancy: 92, activeOrders: 23 },
  { id: "bandra", name: "Bandra Cloud Kitchen", occupancy: 64, activeOrders: 19 },
];

const channelData: Record<Channel, Ticket[]> = {
  "dine-in": [
    { id: "t4", label: "Table 04", items: ["2x Truffle Margherita", "1x Iced Oat Latte"], status: "Preparing", total: "₹1,240", elapsed: "4m" },
    { id: "t9", label: "Table 09", items: ["1x Butter Chicken", "2x Garlic Naan"], status: "Ready", total: "₹890", elapsed: "11m" },
    { id: "t12", label: "Table 12", items: ["3x Crispy Lotus Stem", "2x Mojito"], status: "New", total: "₹1,450", elapsed: "1m" },
  ],
  takeaway: [
    { id: "tk182", label: "Token #182", items: ["2x Cold Brew", "1x Almond Croissant"], status: "Ready", total: "₹680", elapsed: "3m" },
    { id: "tk183", label: "Token #183", items: ["1x Peri-Peri Bowl", "1x Mint Cooler"], status: "Preparing", total: "₹520", elapsed: "6m" },
    { id: "tk184", label: "Token #184", items: ["4x Classic Smash Burger"], status: "New", total: "₹1,360", elapsed: "1m" },
  ],
  aggregators: [
    { id: "sw901", label: "Swiggy #901", items: ["2x Paneer Tikka Roll", "1x Masala Chai"], status: "Preparing", total: "₹740", elapsed: "5m" },
    { id: "zm442", label: "Zomato #442", items: ["1x Family Biryani Combo"], status: "New", total: "₹1,190", elapsed: "1m" },
    { id: "sw898", label: "Swiggy #898", items: ["2x Chocolate Brownie", "2x Espresso"], status: "Ready", total: "₹820", elapsed: "9m" },
  ],
};

const statusConfig: Record<TicketStatus, { badge: string; icon: typeof Clock; next: TicketStatus }> = {
  New: { badge: "bg-warning/15 text-warning border-warning/30", icon: Clock, next: "Preparing" },
  Preparing: { badge: "bg-primary/15 text-primary border-primary/30", icon: Flame, next: "Ready" },
  Ready: { badge: "bg-success/15 text-success border-success/30", icon: CheckCircle2, next: "New" },
};

const channels: { id: Channel; label: string; icon: typeof UtensilsCrossed }[] = [
  { id: "dine-in", label: "Dine-In", icon: UtensilsCrossed },
  { id: "takeaway", label: "Takeaway", icon: ShoppingBag },
  { id: "aggregators", label: "Swiggy / Zomato", icon: Bike },
];

export function PosMockup() {
  const [branchIdx, setBranchIdx] = useState(0);
  const [channel, setChannel] = useState<Channel>("dine-in");
  const [overrides, setOverrides] = useState<Record<string, TicketStatus>>({});

  const branch = branches[branchIdx];
  const tickets = channelData[channel];

  const cycleStatus = (id: string, current: TicketStatus) => {
    setOverrides((prev) => ({ ...prev, [id]: statusConfig[current].next }));
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
      className="relative mx-auto w-full max-w-4xl"
    >
      <div className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-[0_24px_80px_-20px_rgba(17,24,39,0.22)]">
        {/* Top Bar: Window controls + Branch Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 bg-muted/40 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-destructive/60" />
            <span className="size-2.5 rounded-full bg-warning/60" />
            <span className="size-2.5 rounded-full bg-success/60" />
            <span className="ml-2 text-xs font-semibold tracking-tight text-foreground">
              Vetron KDS · Live Outlet View
            </span>
          </div>

          <div className="flex items-center gap-1.5 rounded-full border border-border/60 bg-background p-1">
            {branches.map((b, i) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setBranchIdx(i)}
                className={`relative flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  branchIdx === i ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {branchIdx === i && (
                  <motion.span
                    layoutId="hero-branch-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-full bg-primary"
                  />
                )}
                <Store className="relative z-10 size-3" />
                <span className="relative z-10 hidden sm:inline">{b.name}</span>
                <span className="relative z-10 sm:hidden">{b.name.split(" ")[0]}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Channel Tabs + Hint */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/50 bg-background/60 px-4 py-2.5">
          <div className="flex items-center gap-1">
            {channels.map((c) => {
              const Icon = c.icon;
              const active = channel === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setChannel(c.id)}
                  className={`relative flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="hero-channel-tab"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      className="absolute inset-0 rounded-lg border border-border/70 bg-card shadow-xs"
                    />
                  )}
                  <Icon className="relative z-10 size-3.5 text-primary" />
                  <span className="relative z-10">{c.label}</span>
                </button>
              );
            })}
          </div>
          <span className="text-[11px] text-muted-foreground">
            Click any ticket status to advance KOT
          </span>
        </div>

        {/* Tickets Grid */}
        <AnimatePresence mode="wait">
          <motion.div
            key={`${branch.id}-${channel}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
            className="grid gap-3 p-4 sm:grid-cols-3"
          >
            {tickets.map((t) => {
              const currentStatus = overrides[t.id] ?? t.status;
              const cfg = statusConfig[currentStatus];
              const StatusIcon = cfg.icon;
              return (
                <motion.div
                  key={t.id}
                  whileHover={{ y: -2 }}
                  transition={{ duration: 0.18 }}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-border/60 bg-background p-3.5 text-left shadow-xs"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-foreground">{t.label}</span>
                      <button
                        type="button"
                        onClick={() => cycleStatus(t.id, currentStatus)}
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-transform active:scale-95 ${cfg.badge}`}
                      >
                        <StatusIcon className="size-3" />
                        {currentStatus}
                      </button>
                    </div>
                    <ul className="mt-2.5 flex flex-col gap-1">
                      {t.items.map((it) => (
                        <li key={it} className="text-xs text-muted-foreground">
                          {it}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex items-center justify-between border-t border-border/50 pt-2 text-xs">
                    <span className="font-mono font-medium text-foreground">{t.total}</span>
                    <span className="text-muted-foreground">{t.elapsed} ago</span>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Floating KPI card */}
      <motion.div
        initial={{ opacity: 0, x: 16, y: 10 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ duration: 0.4, delay: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="absolute -right-3 -bottom-5 hidden w-48 rounded-xl border border-border/60 bg-card p-3.5 shadow-xl sm:block"
      >
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-medium text-muted-foreground">Outlet capacity</p>
          <span className="size-2 rounded-full bg-success" />
        </div>
        <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">
          {branch.occupancy}%
        </p>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <motion.div
            className="h-full rounded-full bg-primary"
            initial={{ width: 0 }}
            animate={{ width: `${branch.occupancy}%` }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          />
        </div>
        <p className="mt-1.5 text-[11px] text-muted-foreground">
          {branch.activeOrders} active KOTs
        </p>
      </motion.div>
    </motion.div>
  );
}
