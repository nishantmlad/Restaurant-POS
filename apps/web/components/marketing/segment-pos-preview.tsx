import { Mic, Search, ShoppingCart, UtensilsCrossed } from "lucide-react";

interface PreviewItem {
  name: string;
  price: number;
  halfPrice?: number;
  isVeg?: boolean;
  tint?: string;
}

const SEGMENT_MENUS: Record<
  string,
  { branch: string; categories: string[]; items: PreviewItem[] }
> = {
  qsr: {
    branch: "Main Counter",
    categories: ["All 8", "Burgers 3", "Wraps & Rolls 2", "Fries & Sides 2", "Beverages 1"],
    items: [
      { name: "Crispy Veg Burger", price: 120, isVeg: true },
      { name: "Double Cheese Burger", price: 180, isVeg: true },
      { name: "Paneer Tikka Wrap", price: 150, isVeg: true },
      { name: "Peri Peri Fries", price: 110, halfPrice: 75, isVeg: true },
      { name: "Loaded Nachos", price: 160, isVeg: true },
      { name: "Classic Cold Coffee", price: 130, isVeg: true },
    ],
  },
  cafe: {
    branch: "Café Brew Bar",
    categories: ["All 8", "Hot Coffee 3", "Cold Brews 2", "Bakery 2", "Sandwiches 1"],
    items: [
      { name: "Cappuccino", price: 160, halfPrice: 120, isVeg: true },
      { name: "Hazelnut Latte", price: 190, isVeg: true },
      { name: "Iced Caramel Macchiato", price: 210, isVeg: true },
      { name: "Butter Croissant", price: 140, isVeg: true },
      { name: "Pesto Grilled Sandwich", price: 220, isVeg: true },
      { name: "Belgian Chocolate Brownie", price: 150, isVeg: true },
    ],
  },
  "fine-dine": {
    branch: "Vesu Branch",
    categories: ["All 12", "Starters & Tandoor 4", "Main Course 4", "Tandoori Breads 4"],
    items: [
      { name: "Paneer Tikka Angara", price: 290, halfPrice: 170, isVeg: true },
      { name: "Dal Makhani Royal", price: 260, halfPrice: 160, isVeg: true },
      { name: "Paneer Lababdar", price: 330, halfPrice: 200, isVeg: true },
      { name: "Butter Naan", price: 65, isVeg: true },
      { name: "Jeera Rice (Desi Ghee)", price: 180, halfPrice: 110, isVeg: true },
      { name: "Subz Hyderabadi Biryani", price: 250, halfPrice: 150, isVeg: true },
    ],
  },
  "bar-brewery": {
    branch: "Taproom Floor",
    categories: ["All 8", "Craft Beer 3", "Cocktails 2", "Bar Bites 3"],
    items: [
      { name: "House Craft IPA (Pint)", price: 340, isVeg: true },
      { name: "Belgian Wheat Pitcher", price: 950, isVeg: true },
      { name: "Classic Mint Mojito", price: 280, isVeg: true },
      { name: "Crispy Corn Pepper Salt", price: 220, isVeg: true },
      { name: "Tandoori Malai Broccoli", price: 290, isVeg: true },
      { name: "Peri Peri Chicken Wings", price: 340, isVeg: false },
    ],
  },
  pizzeria: {
    branch: "Oven Kitchen",
    categories: ["All 8", "Wood-Fired Pizzas 4", "Garlic Breads 2", "Beverages 2"],
    items: [
      { name: "Classic Margherita", price: 299, halfPrice: 199, isVeg: true },
      { name: "Farmhouse Fresh", price: 399, halfPrice: 249, isVeg: true },
      { name: "Paneer Makhani Pizza", price: 429, halfPrice: 269, isVeg: true },
      { name: "Stuffed Garlic Bread", price: 169, isVeg: true },
      { name: "Cheesy Jalapeno Dip", price: 49, isVeg: true },
      { name: "Peach Iced Tea", price: 110, isVeg: true },
    ],
  },
  bakery: {
    branch: "Bakehouse Counter",
    categories: ["All 8", "Cakes 3", "Pastries 3", "Breads 2"],
    items: [
      { name: "Belgian Truffle Cake (500g)", price: 550, isVeg: true },
      { name: "Red Velvet Pastry", price: 140, isVeg: true },
      { name: "Blueberry Cheesecake", price: 190, isVeg: true },
      { name: "Artisan Sourdough Loaf", price: 180, isVeg: true },
      { name: "Garlic Herb Focaccia", price: 150, isVeg: true },
      { name: "Choco Chip Muffin", price: 95, isVeg: true },
    ],
  },
  "cloud-kitchens": {
    branch: "Delivery Hub",
    categories: ["All 8", "Meal Bowls 3", "Biryani 2", "Swiggy/Zomato Combos 3"],
    items: [
      { name: "Paneer Makhani Bowl", price: 230, isVeg: true },
      { name: "Dal Tadka Rice Bowl", price: 190, isVeg: true },
      { name: "Subz Hyderabadi Biryani", price: 250, halfPrice: 150, isVeg: true },
      { name: "Executive Thali Combo", price: 299, isVeg: true },
      { name: "2× Butter Naan + Gravy", price: 279, isVeg: true },
      { name: "Gulab Jamun (2 pcs)", price: 70, isVeg: true },
    ],
  },
  "food-courts": {
    branch: "Counter #4",
    categories: ["All 8", "South Indian 3", "Chaat 3", "Shakes 2"],
    items: [
      { name: "Masala Dosa", price: 130, isVeg: true },
      { name: "Mysore Cheese Dosa", price: 170, isVeg: true },
      { name: "Panipuri (8 pcs)", price: 40, isVeg: true },
      { name: "Dahi Papdi Chaat", price: 90, isVeg: true },
      { name: "Pav Bhaji (Butter)", price: 140, isVeg: true },
      { name: "Mango Thick Shake", price: 120, isVeg: true },
    ],
  },
  dhaba: {
    branch: "Highway Kitchen",
    categories: ["All 8", "Tandoor 3", "Gravy 3", "Lassi & Chaas 2"],
    items: [
      { name: "Aloo Paratha (2 pcs)", price: 120, isVeg: true },
      { name: "Dal Tadka (Desi Ghee)", price: 190, halfPrice: 110, isVeg: true },
      { name: "Kadai Paneer", price: 280, halfPrice: 170, isVeg: true },
      { name: "Tandoori Roti (Butter)", price: 35, isVeg: true },
      { name: "Royal Dry Fruit Lassi", price: 140, isVeg: true },
      { name: "Masala Chaas", price: 60, isVeg: true },
    ],
  },
  "hotel-restaurant": {
    branch: "All-Day Dining",
    categories: ["All 8", "Breakfast 3", "Main Course 3", "Beverages 2"],
    items: [
      { name: "Executive Breakfast Platter", price: 320, isVeg: true },
      { name: "Club Sandwich", price: 220, isVeg: true },
      { name: "Paneer Butter Masala", price: 320, halfPrice: 190, isVeg: true },
      { name: "Steamed Basmati Rice", price: 140, isVeg: true },
      { name: "Fresh Lime Soda", price: 90, isVeg: true },
      { name: "Masala Chai", price: 60, isVeg: true },
    ],
  },
  chains: {
    branch: "Flagship Outlet",
    categories: ["All 8", "Bestsellers 3", "Combos 3", "Coolers 2"],
    items: [
      { name: "Signature Paneer Bowl", price: 240, isVeg: true },
      { name: "Crispy Corn Pepper Salt", price: 220, halfPrice: 130, isVeg: true },
      { name: "Shahi Paneer Biryani", price: 280, halfPrice: 170, isVeg: true },
      { name: "Lunch Value Combo", price: 299, isVeg: true },
      { name: "Garlic Cheese Naan", price: 110, isVeg: true },
      { name: "Mint Mojito Cooler", price: 120, isVeg: true },
    ],
  },
  "sweet-mithai": {
    branch: "Mithai Counter",
    categories: ["All 8", "Kaju & Dry Fruit 3", "Ghee Sweets 3", "Gift Boxes 2"],
    items: [
      { name: "Kaju Katli", price: 520, halfPrice: 270, isVeg: true },
      { name: "Motichoor Ladoo", price: 280, halfPrice: 150, isVeg: true },
      { name: "Mohanthal (Desi Ghee)", price: 340, halfPrice: 180, isVeg: true },
      { name: "Kesar Pista Barfi", price: 420, halfPrice: 220, isVeg: true },
      { name: "Assorted Gift Box (1kg)", price: 750, isVeg: true },
      { name: "Dry Fruit Halwa", price: 380, isVeg: true },
    ],
  },
};

export function SegmentPosPreview({ slug }: { slug: string }) {
  const menu = SEGMENT_MENUS[slug] ?? SEGMENT_MENUS["fine-dine"];

  return (
    <div className="mt-12 overflow-hidden rounded-2xl border border-border bg-card shadow-lg">
      <div className="flex items-center justify-between border-b border-border bg-muted/30 px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2 font-semibold text-foreground">
          <span className="size-2 rounded-full bg-primary" />
          <span>Vetron POS</span>
          <span className="text-muted-foreground font-normal">· {menu.branch}</span>
        </div>
        <span className="rounded-md border border-border bg-background px-2 py-0.5 text-[11px] text-muted-foreground">
          Live POS Preview
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 p-4 lg:grid-cols-[1fr_240px]">
        <div className="flex flex-col gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <div className="flex h-9 w-full items-center justify-between rounded-lg border border-border bg-background pl-8 pr-3 text-xs text-muted-foreground">
              <span>Search menu by item name...</span>
              <Mic className="size-3.5 text-muted-foreground" />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {menu.categories.map((cat, idx) => (
              <span
                key={cat}
                className={
                  idx === 0
                    ? "rounded-full bg-primary px-3 py-1 text-[11px] font-semibold text-primary-foreground"
                    : "rounded-full bg-secondary px-3 py-1 text-[11px] font-medium text-muted-foreground"
                }
              >
                {cat}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {menu.items.map((item, idx) => {
              const tints = [
                "from-amber-500/20 to-orange-500/10 text-amber-700",
                "from-emerald-500/20 to-teal-500/10 text-emerald-700",
                "from-rose-500/20 to-pink-500/10 text-rose-700",
                "from-sky-500/20 to-indigo-500/10 text-sky-700",
              ];
              const tint = tints[idx % tints.length];
              return (
                <div
                  key={item.name}
                  className="flex flex-col justify-between rounded-xl border border-border/80 bg-background p-3 shadow-2xs"
                >
                  <div className="flex items-start gap-2.5">
                    <div
                      className={`flex size-11 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${tint}`}
                    >
                      <UtensilsCrossed className="size-4 opacity-80" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span
                        className={`mb-1 inline-block size-2 rounded-full ${
                          item.isVeg === false ? "bg-red-500" : "bg-emerald-500"
                        }`}
                      />
                      <p className="text-xs font-bold leading-snug text-foreground line-clamp-2">
                        {item.name}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-baseline justify-between border-t border-border/40 pt-2">
                    <span className="text-xs font-black tabular-nums text-foreground">
                      ₹{item.price.toFixed(2)}
                    </span>
                    {item.halfPrice != null && (
                      <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-muted-foreground">
                        Half ₹{item.halfPrice.toFixed(2)}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-border bg-background p-3">
          <div>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1 text-center text-[11px] font-medium">
              <span className="rounded-md bg-background py-1 font-semibold text-foreground shadow-2xs">
                Dine-in
              </span>
              <span className="py-1 text-muted-foreground">Takeaway</span>
              <span className="py-1 text-muted-foreground">Delivery</span>
            </div>
            <div className="mt-8 flex flex-col items-center justify-center py-6 text-center text-muted-foreground">
              <ShoppingCart className="size-6 opacity-40" />
              <p className="mt-2 text-xs font-medium">Cart is empty</p>
              <p className="text-[11px]">Tap any item to add</p>
            </div>
          </div>
          <div className="border-t border-border pt-3">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span>Subtotal (incl. tax)</span>
              <span>₹0.00</span>
            </div>
            <div className="mt-2 rounded-lg bg-primary/80 py-2 text-center text-xs font-semibold text-primary-foreground">
              Send to kitchen
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
