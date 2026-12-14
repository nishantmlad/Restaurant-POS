# Vetron POS — Security Audit & Vulnerability Assessment Report

**Date:** 2026-12-14  
**Scope:** Read-only security audit of `apps/web` (Next.js 16), `apps/backend` (NestJS), `packages/types` (Zod), and PostgreSQL/Prisma schema.  
**Rules Followed:** No source code was modified; no production/customer data was altered; no secrets or credentials are included in this report.

---

## 1. Executive Summary

Vetron POS demonstrates strong foundational security engineering in several areas:
- **Authentication & Sessions:** `bcrypt` (cost 12) for passwords and PINs, `httpOnly` + `sameSite: 'lax'` session cookies (`nodedr_session`), TOTP 2FA with recovery codes, and `@Throttle` rate limiting on `register` (5/min), `login` (5/min), and `pin-login`.
- **JWT Secret Hardening:** `resolveJwtSecret()` in `apps/backend/src/main.ts` rejects known placeholder secrets and short secrets (`< 32` chars).
- **SSRF & Upload Protections:** `net-guard.ts` blocks private/loopback webhook targets, and `image-upload.config.ts` validates magic-byte signatures on disk (`assertValidImageSignature`).
- **Production Surface:** Swagger (`/api/docs`) is disabled when `NODE_ENV === 'production'` unless `ENABLE_SWAGGER=true`.

However, the audit identified **1 CRITICAL**, **2 HIGH**, **3 MEDIUM**, and **2 LOW/INFO** findings that should be addressed before commercial multi-tenant or public-internet deployment.

---

## 2. Application Architecture Overview

- **Frontend:** Next.js 16 (App Router, React 19, TanStack Query, Tailwind CSS) in `apps/web`.
- **Backend:** NestJS REST API (`/api/v1/*`) with Prisma ORM + PostgreSQL in `apps/backend`.
- **Shared Contracts:** Zod validation schemas in `packages/types`.
- **Auth & RBAC:** JWT cookie (`nodedr_session`) + `JwtAuthGuard`, `PermissionsGuard`, `BranchAccessService`, `SyncKeyGuard`, and `IntegrationApiKeyGuard`.

---

## 3. Vulnerability Summary

| ID | Severity | Title | Module / File |
|---|---|---|---|
| SEC-01 | **CRITICAL** | Unauthenticated Delivery UPI Webhook Bypass (Missing Signature Enforcement) | `apps/backend/src/modules/payments/payment-gateway.controller.ts` |
| SEC-02 | **HIGH** | Unescaped HTML Interpolation in `document.write()` Print Windows (Stored XSS) | `apps/web/components/tables/table-qr-dialog.tsx`, `z-report-tab.tsx`, `driver-mobile-view.tsx` |
| SEC-03 | **HIGH** | Permissive LAN Regex in CORS Origin Check | `apps/backend/src/main.ts` |
| SEC-04 | **MEDIUM** | Session Cookie `Secure` Flag Defaults to `false` Unless `COOKIE_SECURE=true` | `apps/backend/src/auth/auth.controller.ts` |
| SEC-05 | **MEDIUM** | Extensive `$queryRawUnsafe` / `$executeRawUnsafe` in Sync Engine | `apps/backend/src/sync/sync.service.ts` |
| SEC-06 | **MEDIUM** | Public Branding Endpoint Returns First/Latest Restaurant Globally | `apps/backend/src/modules/settings/settings.service.ts` |
| SEC-07 | **LOW** | `localStorage` Used for Non-Sensitive Session/Draft State | `apps/web/app/order/[qrToken]/page.tsx`, `pos/page.tsx` |
| SEC-08 | **INFO** | Dependency Audit (`pnpm audit`) Review | Root `package.json` / `pnpm-lock.yaml` |

---

## 4. Detailed Findings

### SEC-01 — Unauthenticated Delivery UPI Webhook Bypass
- **Severity:** CRITICAL
- **Affected Module:** Payments / Webhooks
- **Affected File & Line:** `apps/backend/src/modules/payments/payment-gateway.controller.ts:156-171`
- **Technical Explanation:** `handleDeliveryUpiWebhook` only validates `x-razorpay-signature` **if** the `signature` header is present (`if (signature && !this.gateway.verifyWebhookSignature(...))`). If the header is omitted, signature verification is bypassed completely.
- **Potential Attack Scenario:** Any unauthenticated external attacker can send `POST /api/v1/public/webhooks/delivery-upi` with `{"orderId": "<id>"}` and mark any delivery order as UPI-paid and delivered without payment.
- **Evidence:**
  ```ts
  if (
    signature &&
    !this.gateway.verifyWebhookSignature(JSON.stringify(payload), signature)
  ) {
    throw new UnauthorizedException('Invalid webhook signature');
  }
  ```
- **Recommended Solution:** Require a valid `x-razorpay-signature` (or a dedicated shared HMAC secret) unconditionally on `public/webhooks/delivery-upi`, and reject requests missing the header or failing verification with `401 Unauthorized`.
- **Verification Procedure:** Send `POST /api/v1/public/webhooks/delivery-upi` without `x-razorpay-signature` and confirm `401 Unauthorized` is returned.

### SEC-02 — Unescaped HTML Interpolation in `document.write()` Print Windows
- **Severity:** HIGH
- **Affected Module:** Frontend Print Views
- **Affected Files & Lines:**
  - `apps/web/components/tables/table-qr-dialog.tsx:78` (`tableLabel`)
  - `apps/web/components/accounting/z-report-tab.tsx:69`
  - `apps/web/components/delivery/driver-mobile-view.tsx:501`
- **Technical Explanation:** `win.document.write(...)` interpolates dynamic strings (such as table names, branch names, or order/customer fields) directly into HTML without escaping `<`, `>`, `&`, `"`, `'`.
- **Potential Attack Scenario:** A maliciously crafted table name or customer name containing `<script>...</script>` could execute JavaScript in the staff member's print popup window.
- **Recommended Solution:** Pass all interpolated strings through an `escapeHtml()` helper before writing to `win.document.write(...)`.
- **Verification Procedure:** Set a table name to `<img src=x onerror=alert(1)>`, click **Print**, and confirm no script executes.

### SEC-03 — Permissive LAN Regex in CORS Origin Check
- **Severity:** HIGH
- **Affected Module:** Backend HTTP / CORS
- **Affected File & Line:** `apps/backend/src/main.ts:130-137`
- **Technical Explanation:** `isAllowedOrigin` allows any `http://` or `https://` origin matching `localhost`, `127.0.0.1`, `192.168.x.x`, `10.x.x.x`, or `172.16-31.x.x` on any port when `credentials: true`.
- **Potential Attack Scenario:** Any untrusted device or local service on the same Wi-Fi/LAN can make credentialed cross-origin requests if a staff browser visits it.
- **Recommended Solution:** Restrict LAN wildcard origins behind an explicit `ALLOW_LAN_CORS=true` flag for local-only deployments, and enforce strict `CORS_ORIGIN` allowlisting in cloud/public deployments.
- **Verification Procedure:** Send a preflight `OPTIONS` request with `Origin: http://192.168.1.99:9999` in production mode and verify it is rejected when `ALLOW_LAN_CORS` is not enabled.

### SEC-04 — Session Cookie `Secure` Flag Defaults to `false`
- **Severity:** MEDIUM
- **Affected Module:** Authentication
- **Affected File & Line:** `apps/backend/src/auth/auth.controller.ts:40-42`
- **Technical Explanation:** `isCookieSecure()` returns `process.env.COOKIE_SECURE === 'true'`, which is `false` by default for HTTP LAN compatibility. If deployed behind HTTPS without setting `COOKIE_SECURE=true`, session cookies lack the `Secure` attribute.
- **Recommended Solution:** Document `COOKIE_SECURE=true` as mandatory in production HTTPS deployment checklists and warn at startup if `NODE_ENV === 'production'` and `COOKIE_SECURE !== 'true'`.

### SEC-05 — Extensive `$queryRawUnsafe` / `$executeRawUnsafe` in Sync Engine
- **Severity:** MEDIUM
- **Affected Module:** Offline/Peer Sync
- **Affected File & Lines:** `apps/backend/src/sync/sync.service.ts:58-503`
- **Technical Explanation:** `SyncService` uses `$queryRawUnsafe` and `$executeRawUnsafe` for dynamic table/column sync operations. While guarded by `SyncKeyGuard`, any unvalidated table or column identifier from a compromised peer could introduce SQL injection risk.
- **Recommended Solution:** Enforce strict allowlist validation against Prisma's known table/column metadata before interpolating any identifier, and prefer parameterized queries (`$queryRaw` / `$executeRaw`) wherever values are passed.

### SEC-06 — Public Branding Endpoint Returns Restaurant Globally
- **Severity:** MEDIUM
- **Affected Module:** Settings / Public Branding
- **Affected File & Line:** `apps/backend/src/modules/settings/settings.service.ts:33-52`
- **Technical Explanation:** `GET /v1/settings/restaurant/branding` returns `{ name, logoUrl, faviconUrl }` for the most recently updated restaurant with branding set. In a single-tenant self-hosted deployment this is expected, but in a multi-tenant SaaS deployment it would expose one tenant's branding on the shared `/login` page.
- **Recommended Solution:** Scope branding by hostname/subdomain or tenant query parameter if multi-tenant SaaS hosting is used.

### SEC-07 — `localStorage` Used for Non-Sensitive Session/Draft State
- **Severity:** LOW
- **Affected Files:** `apps/web/app/order/[qrToken]/page.tsx`, `apps/web/app/(dashboard)/pos/page.tsx`
- **Technical Explanation:** `localStorage` stores `guestName`, `orderId`, `pos_fullscreen_mode`, and POS drafts. No JWTs or passwords are stored in `localStorage` (sessions use `httpOnly` cookies).

### SEC-08 — Dependency Audit (`pnpm audit`)
- **Severity:** INFO
- **Technical Explanation:** `pnpm audit --json` was executed during the audit. Review and update any flagged transitive dependencies as part of routine maintenance.

---

## 5. Unverified Risks Requiring Manual Review

- **Production Reverse Proxy / TLS:** Verify HTTPS termination, HSTS, and `COOKIE_SECURE=true` in the target production environment.
- **Database Network & Backup Encryption:** Verify PostgreSQL (`5433`) is bound to `127.0.0.1` / private network only and automated backups are encrypted at rest.
- **POS Business Logic Edge Cases:** Manual penetration testing of concurrent split-bill / refund race conditions under load.
