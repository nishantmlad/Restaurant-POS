# Vetron POS — User Manual & Operations Guide

Welcome to **Vetron POS** (Restaurant Point of Sale & Management System). This guide covers daily operations for **Owners/Managers**, **Cashiers**, **Waiters**, **Kitchen Staff**, **Delivery Drivers**, and **Table QR Customers**.

---

## 1. Signing In

Open the application in your browser (desktop, tablet, or mobile) and sign in with your staff email and password.

![Login Screen](./screenshots/01-login.png)

- If Two-Factor Authentication (2FA) is enabled on your account, enter your 6-digit authenticator code or a recovery code.
- Your restaurant's custom logo and name (configured under **Settings → Restaurant**) appear automatically on the login screen.

---

## 2. Dashboard (Owner / Manager Overview)

The **Dashboard** gives a real-time snapshot of Today's Revenue, Today's Orders, Occupied Tables, Kitchen Queue, 14-day Revenue & Food Waste trends, and Recent Transactions.

![Dashboard](./screenshots/02-dashboard.png)

- **Branch Switcher (top-left):** Owners and admins can switch between branches or view branch-specific metrics.
- **Quick Actions:** Jump directly to **New order**, **Tables**, **New reservation**, or **Kitchen display**.

---

## 3. Point of Sale (POS)

The **Point of Sale** screen is optimized for desktop and tablet touchscreens.

![Point of Sale](./screenshots/03-pos.png)

### Taking an Order
1. Choose the order type at the top of the cart: **Dine-in**, **Takeaway**, or **Delivery**.
2. For **Dine-in**, select a table from the dropdown or table picker grid.
3. Search by item name or filter by category tabs, then tap any menu item to add it to the cart (select **Half/Full** or **Modifiers** if prompted).
4. Tap **Send to kitchen** (or **Add to #ORD-... & send** when adding to an existing table bill).
5. Tap **Full Screen** (or press `F11`) for distraction-free counter/tablet billing.

### Settling & Printing Bills
- Select a payment method (**Cash**, **UPI**, **Card**, **Other** — configured in **Settings → Payment Method**).
- Apply discounts or loyalty points if authorized, complete payment, and print the thermal receipt or Tax Invoice.
- **Tablet Bluetooth Printing:** Install **RawBT Print Service** on Android tablets, set paper width to **80mm** in RawBT, and enable auto-cut.

---

## 4. Tables, Waitlist & QR Ordering

Manage floor plans, live table status (**Available**, **Occupied**, **Reserved**, **Cleaning**), and the guest **Waitlist**.

![Tables & Waitlist](./screenshots/04-tables.png)

### Waitlist
- Click **Add to waitlist** to record guest name, party size, and estimated wait time.
- Entries are listed in **ascending (ASC)** arrival order with **Sr. no.** and **entry date/time**.
- Click **Seat** to assign a waiting party to an available table.

### Table QR Ordering
- Click a table → **QR code** → **Print** to print a clean table tent with only the table name and QR code.
- Customers scan the QR code to browse the menu, preview their order before placing it, view **My Order** (with total amount), remove unstarted (`NEW`) items, and use the sticky **Call waiter** / **Request bill** buttons.
- **GPS Radius Check (Geofence):** Can be enabled per branch in **Settings → Branch** (requires HTTPS) to prevent remote/home fake orders.

---

## 5. Orders Management

View **Needs Action** (pending online/QR orders), **Active Orders**, **Order History**, and **All Orders**.

![Orders Management](./screenshots/05-orders.png)

- Filter by channel (**Online Orders**, **Counter POS**, **Dine-in**, **Takeaway**, **Delivery**, **Refunded**, **Cancelled**) or search by order number, customer, item, or table.
- Open any order to **Pay**, **Process Refund**, **Cancel Order**, **Print Receipt**, or **Download Tax Invoice PDF**.

---

## 6. Kitchen Display System (KDS)

Kitchen staff view live tickets organized by station (**All stations**, **Main Kitchen**, **Fry Station**, etc.) and status columns (**New**, **Accepted**, **Preparing**, **Ready**).

![Kitchen Display](./screenshots/06-kds.png)

- Tap **Accept** on new orders, **Start preparing**, and **Mark ready** when finished.
- Overdue tickets highlight automatically, and **Sound on** alerts staff to incoming orders.

---

## 7. Menu Management

Add, edit, or mark menu items **Out of Stock** (which immediately disables them on both POS and Customer QR menus).

![Menu Management](./screenshots/07-menu.png)

- Upload product photos, configure **Half/Full** pricing, **Veg/Non-Veg** indicators, tax rates, and **Modifier Groups**.

---

## 8. Delivery & Driver Settlement

Track **Ready to Assign**, **Out for Delivery**, and **Delivered** orders, and manage driver cash/UPI settlements.

![Delivery Management](./screenshots/08-delivery.png)

- Drivers have a dedicated mobile/tablet view with **1-tap Call Customer**, **Open Google Maps**, **Collect Cash / UPI**, and a printable **End of Duty Report**.

---

## 9. Reports & Z-Report

Generate **Sales**, **GST**, **Item-wise**, and **End-of-Day (Z-Report)** summaries, and configure scheduled email reports.

![Reports](./screenshots/09-reports.png)

---

## 10. Settings

Configure restaurant-wide and branch-specific settings:

![Settings](./screenshots/10-settings.png)

- **General (Common):** Restaurant **Name**, **Logo**, **Favicon**, **Currency**, **Timezone**, and **Loyalty** rules.
- **Branch-wise Settings:** **Branches**, **Order Types** (Dine-in / Takeaway / Delivery), **Payment Methods** (Cash / UPI / Card / Other / COD + UPI VPA), **Printing**, **Kiosk**, **QR GPS Radius (Geofence)**, **Messaging (SMTP/WhatsApp)**, **Staff**, **Roles**, **Webhooks**, **API Keys**, **Security**, and **Backup**.
