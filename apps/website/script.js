// Configure the URL where your Vetron POS app is hosted (e.g. "https://pos.yourdomain.com").
// Leave as "http://localhost:3000" for local testing, or update before uploading to your web host.
const VETRON_APP_URL = "http://localhost:3000";

document.getElementById("year").textContent = String(new Date().getFullYear());

// Wire all [data-pos-link] buttons to the configured Vetron POS app URL
document.querySelectorAll("[data-pos-link]").forEach((el) => {
  const path = el.getAttribute("data-pos-link") || "";
  el.setAttribute("href", `${VETRON_APP_URL.replace(/\/$/, "")}${path}`);
});

// Mobile menu toggle
const menuToggle = document.getElementById("menuToggle");
const mobileMenu = document.getElementById("mobileMenu");
if (menuToggle && mobileMenu) {
  menuToggle.addEventListener("click", () => {
    const open = mobileMenu.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", String(open));
  });
  mobileMenu.querySelectorAll("a").forEach((a) => {
    a.addEventListener("click", () => {
      mobileMenu.classList.remove("open");
      menuToggle.setAttribute("aria-expanded", "false");
    });
  });
}

// Interactive Hero POS Mockup
const modeLabel = document.getElementById("mockupModeLabel");
const cartList = document.getElementById("mockupCartList");
const cartTotalEl = document.getElementById("mockupTotal");
const cart = new Map([
  ["Hyderabadi Biryani", { qty: 1, price: 280 }],
  ["Butter Garlic Naan", { qty: 2, price: 75 }],
]);

function renderMockupCart() {
  if (!cartList || !cartTotalEl) return;
  let total = 0;
  cartList.innerHTML = "";
  cart.forEach((item, name) => {
    const line = item.qty * item.price;
    total += line;
    const li = document.createElement("li");
    li.innerHTML = `<span>${item.qty}&times; ${name}</span><span>&#8377;${line.toFixed(2)}</span>`;
    cartList.appendChild(li);
  });
  cartTotalEl.textContent = `₹${total.toFixed(2)}`;
}

document.querySelectorAll("#posModeTabs .tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#posModeTabs .tab-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    if (modeLabel) modeLabel.textContent = btn.getAttribute("data-mode") || "";
  });
});

document.querySelectorAll(".menu-tile").forEach((tile) => {
  tile.addEventListener("click", () => {
    const name = tile.getAttribute("data-add");
    const price = Number(tile.getAttribute("data-price") || 0);
    if (!name) return;
    const existing = cart.get(name);
    if (existing) {
      existing.qty += 1;
    } else {
      cart.set(name, { qty: 1, price });
    }
    renderMockupCart();
  });
});

// Product Showcase Tabs
const SHOWCASE_DATA = {
  pos: {
    title: "Fast Counter & Table Billing",
    desc: "Take Dine-in, Takeaway, and Delivery orders in seconds. Supports Cash, dynamic UPI QR, Card, Split payments, GST tax invoices, and 80mm thermal KOT/receipt printing.",
    bullets: [
      "Split bills & Cash + UPI split payments",
      "Custom 80mm / 58mm thermal & PDF tax invoices",
      "Customer loyalty points, coupons & gift cards",
    ],
    metrics: [
      ["Checkout Speed", "< 3 sec"],
      ["Payment Modes", "Cash / UPI / Card / COD"],
      ["Offline Mode", "100% LAN Ready"],
      ["Multi-Branch", "Per-Branch Rules"],
    ],
  },
  kds: {
    title: "Kitchen Display & Prep-Time Escalation",
    desc: "Auto-route KOTs to kitchen stations, track item prep-time targets, highlight overdue tickets with audio/visual alerts, and summon floor waiters in one tap.",
    bullets: [
      "Per-station routing & priority star pinning",
      "Overdue prep-time alerts with sound escalation",
      "1-tap Call Waiter & Order Ready push notifications",
    ],
    metrics: [
      ["Station Routing", "Unlimited Stations"],
      ["Overdue Alerts", "Audio + Visual"],
      ["Floor Push", "Waiter & Counter"],
      ["TV Order Board", "Live Token Screen"],
    ],
  },
  delivery: {
    title: "Delivery Rider Mobile View & COD/UPI",
    desc: "Mobile-first rider view with assigned orders, 1-tap Call Customer, Google Maps driving directions, UPI QR / Cash collection, and End-of-Duty printable/WhatsApp/Email report.",
    bullets: [
      "1-tap Google Maps directions from current location",
      "Collect Cash or Google Pay / UPI QR with webhook",
      "Admin Driver Collections & end-of-day cash handover",
    ],
    metrics: [
      ["Navigation", "Google Maps Direct"],
      ["COD & UPI", "Webhook Verified"],
      ["Driver Report", "Print / WA / Email"],
      ["Customer Track", "Live Order Link"],
    ],
  },
  zreport: {
    title: "Unified End-of-Day Z-Report & Accounting",
    desc: "Combine cash drawer closing, driver COD reconciliation, Cash/UPI/Card payment breakdown, and GST tax summary into a single printable & emailable Day Close Z-Report.",
    bullets: [
      "Cash drawer float, expenses & variance check",
      "Driver-by-driver COD settlement verification",
      "Scheduled daily/weekly/monthly CSV, XLSX & PDF emails",
    ],
    metrics: [
      ["Print Ready", "80mm Thermal & A4"],
      ["Email Dispatch", "Branch SMTP"],
      ["GST Slabs", "Automatic Summary"],
      ["Inventory Alerts", "Low-Stock & Expiry"],
    ],
  },
};

document.querySelectorAll("#showcaseTabs .showcase-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    const key = tab.getAttribute("data-panel");
    const data = key ? SHOWCASE_DATA[key] : null;
    if (!data) return;

    document.querySelectorAll("#showcaseTabs .showcase-tab").forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");

    document.getElementById("showcaseTitle").textContent = data.title;
    document.getElementById("showcaseDesc").textContent = data.desc;
    document.getElementById("showcaseBullets").innerHTML = data.bullets
      .map((b) => `<li>${b}</li>`)
      .join("");
    document.getElementById("showcaseMetrics").innerHTML = data.metrics
      .map(([k, v]) => `<div class="metric-box"><span>${k}</span><strong>${v}</strong></div>`)
      .join("");
  });
});

// Blog Article Modal
const ARTICLES = {
  offline: {
    tag: "Operations",
    title: "Why Offline-First POS Matters During Peak Dinner Rush",
    body: "When your internet connection drops during a busy Friday night, cloud-only POS terminals freeze. Vetron POS runs locally on your LAN so billing, table management, KOT routing, and thermal printing continue without interruption.",
  },
  delivery: {
    tag: "Delivery & COD",
    title: "Closing Rider Cash & UPI Without End-of-Day Spreadsheets",
    body: "Vetron POS gives delivery riders a dedicated mobile screen with 1-tap Google Maps directions, Cash or UPI QR collection, and an End-of-Duty report. At shift end, owners reconcile every rupee in seconds.",
  },
  inventory: {
    tag: "Kitchen & Inventory",
    title: "Cutting Food Waste with Batch Expiry & Prep-Time Alerts",
    body: "Every dish sold deducts recipe ingredients automatically. Combined with batch expiry tracking and daily WhatsApp/Email low-stock alerts, your kitchen stays stocked and waste stays low.",
  },
};

const articleModal = document.getElementById("articleModal");
const articleClose = document.getElementById("articleClose");
document.querySelectorAll("[data-article]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const a = ARTICLES[btn.getAttribute("data-article")];
    if (!a || !articleModal) return;
    document.getElementById("articleTag").textContent = a.tag;
    document.getElementById("articleTitle").textContent = a.title;
    document.getElementById("articleBody").textContent = a.body;
    articleModal.hidden = false;
  });
});
if (articleClose && articleModal) {
  articleClose.addEventListener("click", () => (articleModal.hidden = true));
  articleModal.addEventListener("click", (e) => {
    if (e.target === articleModal) articleModal.hidden = true;
  });
}

// Contact Form
const contactForm = document.getElementById("contactForm");
const contactStatus = document.getElementById("contactStatus");
if (contactForm && contactStatus) {
  contactForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("c-name").value.trim();
    contactStatus.textContent = `Thanks${name ? `, ${name}` : ""}! Your inquiry has been received. Our team will contact you shortly.`;
    contactForm.reset();
  });
}
