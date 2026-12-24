export interface SegmentInfo {
  slug: string;
  title: string;
  subtitle: string;
  headline: string;
  description: string;
  highlights: { title: string; detail: string }[];
  workflow?: { step: string; title: string; detail: string }[];
}

export const SEGMENTS: SegmentInfo[] = [
  {
    slug: "qsr",
    title: "QSR",
    subtitle: "Counter QR, fast billing",
    headline: "Built for high-speed QSR counters",
    description:
      "Serve rush-hour queues without bottlenecks — fast keyboard/touch billing, self-order kiosk, TV token display, and instant thermal KOTs.",
    highlights: [
      { title: "Fast Counter Billing", detail: "1-tap item add, Speak to Order voice entry, and split Cash/UPI/Card checkout." },
      { title: "Self-Order Kiosk & Counter QR", detail: "Let walk-in guests scan or tap to order, cutting counter wait times." },
      { title: "Live TV Token Board", detail: "Display Preparing and Ready tokens on a counter TV with audio chime." },
      { title: "Swiggy & Zomato Sync", detail: "Accept aggregator orders from a single POS drawer with auto KOT routing." },
    ],
  },
  {
    slug: "cafe",
    title: "Café",
    subtitle: "Photo menus, small teams",
    headline: "Simple, fast POS for modern cafés",
    description:
      "Visual photo menus, milk/size modifiers, loyalty points, and compact tablet billing designed for lean café teams.",
    highlights: [
      { title: "Modifiers & Customizations", detail: "Handle sizes, milk options, toppings, and add-ons effortlessly." },
      { title: "Loyalty & Repeat Guests", detail: "Phone-based customer profiles with earn-and-redeem loyalty points." },
      { title: "Tablet-First POS", detail: "Run the full counter on an Android tablet with Bluetooth 80mm thermal printing." },
      { title: "Table & Takeaway Modes", detail: "Switch seamlessly between dine-in tables and quick takeaway cups." },
    ],
  },
  {
    slug: "fine-dine",
    title: "Fine Dine",
    subtitle: "Table service, live kitchen",
    headline: "Precision table service & course-ready KDS",
    description:
      "Visual floor plans, waitlist management, table transfers, split/merge bills, and station-routed kitchen tickets.",
    highlights: [
      { title: "Visual Floor Plan & Waitlist", detail: "Track Available, Occupied, Reserved, and Cleaning tables in real time." },
      { title: "Split & Merge Bills", detail: "Split checks by guest or merge table tabs without slowing down service." },
      { title: "Table QR Ordering", detail: "Guests scan table QR to browse, preview orders, and call the waiter or request the bill." },
      { title: "Station-Routed KDS", detail: "Route starters, mains, tandoor, and desserts to their dedicated kitchen screens." },
    ],
  },
  {
    slug: "bar-brewery",
    title: "Bar & Brewery",
    subtitle: "Running tabs, bar KOTs",
    headline: "Keep running tabs and bar KOTs moving",
    description:
      "Open table tabs, add rounds across shifts, route drinks straight to the bar printer/screen, and settle with split payments.",
    highlights: [
      { title: "Open Running Tabs", detail: "Add rounds to existing table bills anytime before final settlement." },
      { title: "Dedicated Bar Station Routing", detail: "Send drink items straight to the Bar KDS or printer separate from kitchen food." },
      { title: "Shift & Cash Drawer Control", detail: "Track opening float, cash drops, and end-of-day Z-Report reconciliation." },
      { title: "Role-Based Permissions", detail: "Restrict voids, discounts, and refunds with granular staff RBAC." },
    ],
  },
  {
    slug: "pizzeria",
    title: "Pizzeria",
    subtitle: "Modifiers, oven timers",
    headline: "Crusts, toppings & prep-time alerts",
    description:
      "Handle Half/Full sizes, custom toppings, KDS prep-time SLA alerts, and delivery driver tracking in one place.",
    highlights: [
      { title: "Half/Full & Custom Modifiers", detail: "Configure crusts, extra cheese, and toppings with automatic pricing." },
      { title: "KDS Prep-Time Escalation", detail: "Highlight overdue tickets automatically so pizzas never sit past target prep time." },
      { title: "In-House Delivery & Tracking", detail: "Assign drivers, share live tracking links, and settle COD/UPI collections." },
      { title: "Aggregator Integration", detail: "Receive Swiggy & Zomato orders with platform-specific menu pricing." },
    ],
  },
  {
    slug: "bakery",
    title: "Bakery",
    subtitle: "Display + counter POS",
    headline: "Quick counter checkout & batch expiry tracking",
    description:
      "Sell fresh display items fast at the counter while tracking ingredient batches, expiry dates, and daily waste.",
    highlights: [
      { title: "Fast Touch & Voice Billing", detail: "Ring up pastries, breads, and custom cakes in seconds." },
      { title: "Batch & Expiry Alerts", detail: "Track GRN batches and receive automated WhatsApp/Email expiry alerts." },
      { title: "Pre-Orders & Reservations", detail: "Manage custom cake bookings and advance payments cleanly." },
      { title: "GST & EOD Z-Reports", detail: "Print thermal receipts, GST tax invoices, and daily closing reports." },
    ],
  },
  {
    slug: "cloud-kitchens",
    title: "Cloud Kitchens",
    subtitle: "Swiggy, Zomato & delivery",
    headline: "Built for delivery-first cloud kitchens",
    description:
      "Unify Swiggy, Zomato, UrbanPiper, and direct delivery orders into one KDS workflow with platform-wise reconciliation.",
    highlights: [
      { title: "Unified Aggregator Drawer", detail: "Accept or reject Swiggy & Zomato orders right from the POS screen." },
      { title: "Per-Platform Pricing", detail: "Maintain separate Swiggy, Zomato, and direct menu prices & stock toggles." },
      { title: "Driver Mobile View", detail: "1-tap Google Maps navigation, customer call, and End-of-Duty cash/UPI report." },
      { title: "Recipe & Inventory Costing", detail: "Track ingredient consumption, low-stock alerts, and food cost margins." },
    ],
  },
  {
    slug: "food-courts",
    title: "Food Courts",
    subtitle: "Shared seating, token TV",
    headline: "High-volume token & pickup management",
    description:
      "Handle shared seating with fast takeaway billing, QR self-ordering, and a live TV token board for pickup.",
    highlights: [
      { title: "Live TV Order Status", detail: "Customers see their Token # move from Preparing to Ready for Pickup." },
      { title: "Kiosk & Counter QR", detail: "Reduce queue length during peak mall and food-court hours." },
      { title: "Multi-Payment Checkout", detail: "Accept UPI QR, Cash, Card, or split payments in seconds." },
      { title: "Real-Time Sales Reports", detail: "Track peak hours, top-selling items, and category revenue." },
    ],
  },
  {
    slug: "dhaba",
    title: "Dhaba",
    subtitle: "Fast, simple billing",
    headline: "Rugged, offline-ready billing for busy dhabas",
    description:
      "Works reliably on your local LAN even when internet drops, with Half/Full portions, Hindi/English voice entry, and 80mm thermal printing.",
    highlights: [
      { title: "Offline-First Reliability", detail: "Keep taking orders, printing KOTs, and settling bills even if WAN internet drops." },
      { title: "Half & Full Portions", detail: "Built-in Half/Full pricing on every dish with 1-tap selection." },
      { title: "Speak to Order", detail: "Say item names and quantities hands-free to speed up rush-hour billing." },
      { title: "Simple Shift Closing", detail: "Clear Cash vs UPI breakdown and printable End-of-Day Z-Report." },
    ],
  },
  {
    slug: "hotel-restaurant",
    title: "Hotel Restaurant",
    subtitle: "Room + dining, multi-outlet",
    headline: "Multi-outlet dining & GST-compliant invoicing",
    description:
      "Manage multiple dining outlets, reservations, GST tax invoices, and role-based staff access from one central system.",
    highlights: [
      { title: "Multi-Branch Management", detail: "Configure menus, payment methods, and printers per outlet." },
      { title: "GST Tax Invoices (PDF)", detail: "Generate compliant GST invoices with CGST/SGST breakdown and GSTIN." },
      { title: "Table Reservations", detail: "Manage advance bookings with automated confirmation and waitlist." },
      { title: "Scheduled Email Reports", detail: "Receive daily/weekly/monthly sales & GST reports automatically by email." },
    ],
  },
  {
    slug: "chains",
    title: "Chains",
    subtitle: "Multi-branch, one dashboard",
    headline: "Centralized control across all your outlets",
    description:
      "Switch branches in one click, isolate branch-level settings, enforce RBAC permissions, and compare performance across outlets.",
    highlights: [
      { title: "Branch-Wise Isolation", detail: "Separate menus, payment toggles, webhooks, and printers per branch." },
      { title: "Centralized Analytics", detail: "Monitor revenue, kitchen queues, and recent transactions per outlet." },
      { title: "Granular RBAC & Audit Logs", detail: "Control every permission by role and audit refunds, voids, and settings changes." },
      { title: "Inter-Branch Transfers", detail: "Track ingredient stock transfers and procurement across locations." },
    ],
  },
  {
    slug: "sweet-mithai",
    title: "Sweet & Mithai",
    subtitle: "Weight & combo billing",
    headline: "Fast counter billing for sweet & mithai shops",
    description:
      "Handle variants, festival gift boxes, GST billing, and batch expiry tracking with zero counter slowdown.",
    highlights: [
      { title: "Variants & Gift Combos", detail: "Configure 250g / 500g / 1kg variants and festive combo boxes cleanly." },
      { title: "Batch & Expiry Tracking", detail: "Monitor shelf life on perishable sweets with automated expiry alerts." },
      { title: "UPI QR & Cash Checkout", detail: "Instant dynamic UPI QR display and fast cash tendering." },
      { title: "Festival Rush Ready", detail: "Keyboard shortcuts, Speak to Order, and high-speed 80mm thermal receipts." },
    ],
  },
];
