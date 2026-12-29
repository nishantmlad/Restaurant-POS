import { CalendarPlus, ChefHat, LayoutGrid, ShoppingCart, UtensilsCrossed } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

const ACTIONS = [
  { href: "/pos", label: "New order", icon: ShoppingCart, primary: true },
  { href: "/tables", label: "Tables", icon: LayoutGrid },
  { href: "/reservations", label: "New reservation", icon: CalendarPlus },
  { href: "/kds", label: "Kitchen display", icon: ChefHat },
  { href: "/menu", label: "Menu", icon: UtensilsCrossed },
];

// One-tap jumps into the flows staff reach for most during service — sits
// right under the header so it's the first thing visible, not buried below
// the stat cards.
export function QuickActions() {
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {ACTIONS.map((action) => (
        <Button
          key={action.href}
          variant={action.primary ? "default" : "outline"}
          size="sm"
          className={
            action.primary
              ? "h-9 rounded-xl px-4 font-semibold shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              : "group h-9 rounded-xl border-border/70 bg-card px-3.5 font-medium text-foreground shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:bg-primary/5 hover:text-primary hover:shadow-sm"
          }
          render={<Link href={action.href} />}
        >
          <action.icon
            className={
              action.primary
                ? "h-4 w-4"
                : "h-4 w-4 text-primary/80 transition-colors group-hover:text-primary"
            }
          />
          {action.label}
        </Button>
      ))}
    </div>
  );
}
