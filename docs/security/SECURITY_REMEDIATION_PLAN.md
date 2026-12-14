# Vetron POS — Security Remediation Plan

**Date:** 2026-12-14  
**Reference:** [`SECURITY_AUDIT_REPORT.md`](./SECURITY_AUDIT_REPORT.md)

---

## Priority 1: Critical Vulnerabilities (Immediate)

1. **SEC-01 — Enforce Signature Verification on `public/webhooks/delivery-upi`**
   - **File:** `apps/backend/src/modules/payments/payment-gateway.controller.ts`
   - **Action:** Remove the `if (signature && ...)` bypass so `x-razorpay-signature` (or a required HMAC secret) is **always** verified. Return `401 Unauthorized` when missing or invalid.
   - **Complexity:** Low (15–30 min)
   - **Dependencies:** Ensure `webhookSecret` is configured in Payment Gateway settings before enabling the webhook.

---

## Priority 2: High-Risk Vulnerabilities (Short-Term)

2. **SEC-02 — HTML-Escape Dynamic Values in `document.write()` Print Popups**
   - **Files:**
     - `apps/web/components/tables/table-qr-dialog.tsx`
     - `apps/web/components/accounting/z-report-tab.tsx`
     - `apps/web/components/delivery/driver-mobile-view.tsx`
   - **Action:** Add a shared `escapeHtml()` utility and wrap all dynamic strings (`tableLabel`, branch/restaurant names, customer names, order numbers) before `win.document.write(...)`.
   - **Complexity:** Low (30 min)
   - **Dependencies:** None.

3. **SEC-03 — Gate LAN Wildcard CORS Behind `ALLOW_LAN_CORS=true`**
   - **File:** `apps/backend/src/main.ts`
   - **Action:** Only allow private IP regex origins when `process.env.ALLOW_LAN_CORS === 'true'` or `NODE_ENV !== 'production'`.
   - **Complexity:** Low (15 min)
   - **Dependencies:** Set `ALLOW_LAN_CORS=true` in local LAN `.env` / Docker configs.

---

## Priority 3: Medium-Risk Vulnerabilities (Planned)

4. **SEC-04 — Production HTTPS & `COOKIE_SECURE=true` Startup Check**
   - **File:** `apps/backend/src/auth/auth.controller.ts` / `main.ts`
   - **Action:** Log a clear startup warning if `NODE_ENV === 'production'` and `COOKIE_SECURE !== 'true'`.
   - **Complexity:** Low (15 min)

5. **SEC-05 — Harden `SyncService` Raw SQL Queries**
   - **File:** `apps/backend/src/sync/sync.service.ts`
   - **Action:** Enforce strict allowlist validation of table/column names against schema metadata and parameterize all values.
   - **Complexity:** Medium (2–4 hours)

6. **SEC-06 — Tenant-Scope Public Branding for Multi-Tenant Hosting**
   - **File:** `apps/backend/src/modules/settings/settings.service.ts`
   - **Action:** Add optional host/tenant filtering if deployed as a multi-tenant SaaS.
   - **Complexity:** Medium (1–2 hours)

---

## Priority 4: Low-Risk Improvements

7. **SEC-08 — Routine `pnpm audit` & Dependency Updates**
   - **Action:** Schedule periodic `pnpm audit` checks and patch any high/critical transitive dependencies.
   - **Complexity:** Low (ongoing)
