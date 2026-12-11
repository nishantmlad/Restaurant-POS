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
    img: "screenshots/pos-light.png",
    label: "Vetron POS · Point of Sale",
  },
  dashboard: {
    title: "Live Owner Dashboard & EOD Z-Report",
    desc: "Monitor real-time revenue, orders, occupied tables, kitchen queue, and recent transactions across all branches in one glance.",
    bullets: [
      "14-day revenue & food waste trend charts",
      "Unified EOD Z-Report (Cash drawer, driver COD & GST)",
      "Scheduled daily/weekly/monthly CSV, XLSX & PDF emails",
    ],
    img: "screenshots/dashboard-light.png",
    label: "Vetron POS · Dashboard",
  },
  kds: {
    title: "Kitchen Display & Prep-Time Escalation",
    desc: "Auto-route KOTs to kitchen stations, track item prep-time targets, highlight overdue tickets with audio/visual alerts, and summon floor waiters in one tap.",
    bullets: [
      "Per-station routing & priority star pinning",
      "Overdue prep-time alerts with sound escalation",
      "1-tap Call Waiter & Order Ready push notifications",
    ],
    img: "screenshots/kds-light.png",
    label: "Vetron POS · Kitchen Display",
  },
  tables: {
    title: "Visual Floor Plans, QR Ordering & Delivery",
    desc: "Track occupied, reserved, and available tables in real time, accept table QR orders, and dispatch delivery riders with Google Maps & COD/UPI reconciliation.",
    bullets: [
      "Live floor plan with reservations & waitlist",
      "Table-side QR menu with Call Waiter & Bill requests",
      "Dedicated Delivery Rider mobile view & End-of-Duty report",
    ],
    img: "screenshots/tables-light.png",
    label: "Vetron POS · Tables & Floor",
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
    const imgEl = document.getElementById("showcaseImg");
    const labelEl = document.getElementById("showcasePreviewLabel");
    if (imgEl) {
      imgEl.src = data.img;
      imgEl.alt = data.label;
    }
    if (labelEl) labelEl.textContent = data.label;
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
