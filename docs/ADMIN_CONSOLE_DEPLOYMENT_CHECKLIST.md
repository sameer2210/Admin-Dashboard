# STRON Admin Console — Deployment Checklist

**Date:** 28 November 2026

---

## Pre-Deployment Verification

- [ ] **BFF Proxy Deployed:** Trusted server-side BFF serves/proxies `Admin_Console` on the same origin as `/api/v1/admin/*` and injects `X-Stron-Admin-Secret` server-side.
- [ ] **No Frontend Gateway Secret:** Confirm `VITE_*` environment variables on Vercel/hosting do NOT contain `ADMIN_GATEWAY_SECRET` or `X-Stron-Admin-Secret`.
- [ ] **`VITE_API_BASE_URL` Configured:** Points to the BFF/API origin (not `http://localhost:8000` in staging/production).
- [ ] **Cookie & CORS Settings:** `stron_admin_refresh` (`HttpOnly`, `Secure`, `SameSite`, `Path=/api`) and `stron_admin_csrf` (`httpOnly=false`, `Path=/`) are forwarded cleanly by the BFF so `bootstrapAdminSession()` works on `F5` reload.
- [ ] **Backend Production Gates:** MongoDB replica set, financial unique indexes, WhatsApp `providerMessageId` partial index migration, DB-level append-only `admin_audit_logs` permissions, shared Redis rate limiter, and encrypted backups verified per `Stron-Backend/docs/Admin_Dashboard.md` Section 14.
- [ ] **Runtime E2E Smoke Test:** Verify Login + MFA, `F5` reload session restore, Step-Up MFA for Refund/Payout/Impersonation, and Entitlement grant/revoke against staging.
