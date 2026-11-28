# STRON Admin Console — Pre-Implementation Audit

**Date:** 28 November 2026  
**Frontend Repo:** `C:/Users/Sam/Desktop/STRON/Admin_Console` (branch `main`, HEAD `0207e4cdc5a225b3a0fa9123782a1b9cc4b353f5`, untracked `package-lock.json`)  
**Backend Repo:** `C:/Users/Sam/Desktop/STRON/Stron-Backend` (branch `feature/sam-admin`, HEAD `e770b734b007130614cd8ad073f1e61d0238aab4`)  
**Scope:** Read-only pre-implementation audit of both repositories.

---

## 1. Current Implementation Status

- **Frontend Stack:** React 19, TypeScript 5.7, Vite 8, Tailwind CSS v4 (`package.json`, `tsconfig.json`). No test runner (`vitest`) or ESLint is currently configured in `Admin_Console/package.json`.
- **Baseline TypeScript Check:** `npx tsc --noEmit` in `Admin_Console` currently **fails** (exit code 1) with 3 `TS2550` errors in `src/App.tsx` (lines 2237, 3508, 6761) because `Object.hasOwn` is used while `tsconfig.json` specifies `"lib": ["ES2020", "DOM", "DOM.Iterable"]`.
- **API Client (`src/lib/adminApi.ts`):** 113 exported functions/helpers covering all 153 backend endpoints across `/api/v1/admin/*` and `/api/v1/admin/entitlements/*`.
- **UI Coverage (`src/App.tsx`, `src/lib/adminMappers.ts`, `src/features/governance/*`):** 7 navigation domains (`Home`, `Users`, `Product`, `Revenue`, `Operations`, `Insights`, `Administration`) and 9 governance/modal panels. All state arrays initialize empty (`[]`); no static/mock datasets are used in production flows.

---

## 2. Confirmed Defects & Exact Source Locations

### P0 — Critical Security & Auth/MFA Blockers
1. **Missing Step-Up MFA on Financial Mutations**
   - **Frontend:** `src/lib/adminApi.ts:583-618` (`refundPayment`, `releasePayout`, `runBatchPayouts`, `verifyBankAccount`), `src/features/governance/ActionPromptModal.tsx:170-199`.
   - **Backend:** `src/features/admin/routes/adminRevenue.route.ts:56-86` enforces `requireAdminStepUp` (`FINANCE_REFUND`, `FINANCE_PAYOUT_BATCH`, `FINANCE_PAYOUT_RELEASE`, `FINANCE_BANK_VERIFY`).
   - **Impact:** Financial mutations omit `X-Admin-Step-Up-Token` and never open `StepUpMfaModal`, failing on MFA-enabled accounts.
2. **Missing Step-Up MFA on Impersonation Start & Revoke**
   - **Frontend:** `src/lib/adminApi.ts:965-978` (`startImpersonation`, `revokeImpersonation`), `src/features/governance/ActionPromptModal.tsx:150-155`.
   - **Backend:** `src/features/admin/routes/adminImpersonation.route.ts:17-30` enforces `requireAdminStepUp` (`IMPERSONATION_START`, `IMPERSONATION_REVOKE`).
   - **Impact:** Impersonation mutations omit `X-Admin-Step-Up-Token` and never trigger `useStepUpAction`.
3. **Access Token Persisted in `sessionStorage` + CSRF Lost on Cross-Origin Reload**
   - **Frontend:** `src/lib/adminApi.ts:7-86`.
   - **Impact:** `stron_admin_access_token_v1` is stored in `sessionStorage` (XSS-accessible), while `inMemoryCsrfToken` is memory-only. On `F5` reload, cross-origin setups lose `X-CSRF-Token` because `document.cookie` cannot read the backend's `stron_admin_csrf` cookie.

### P1 — Broken Contracts & Error Swallowing
4. **MFA Enrollment Response Field Mismatch**
   - **Frontend:** `src/lib/adminApi.ts:1096-1112`, `src/features/governance/AdminSecurityCenterPanel.tsx:32,198-206` expect `{ otpauthUrl, secret, qrDataUrl }`.
   - **Backend:** `src/features/admin/services/adminMfa.service.ts:186-190` returns `{ otpauthUri, manualEntryKey, expiresAt }`.
   - **Impact:** Secret displays `"See OTPAuth URL"` and `otpauthUri` is not rendered; no QR code is rendered.
5. **Entitlement Grant Payload Mismatch**
   - **Frontend:** `src/lib/adminApi.ts:997-1008`, `ActionPromptModal.tsx:156-163` send `{ userId, planCode, durationDays, reason }`.
   - **Backend:** `src/features/gym-business/validators/adminEntitlement.validator.ts:3-15` expects `{ userId | uid, businessId?, source?, days?, reason? }`.
   - **Impact:** `durationDays` and `planCode` are ignored/unsupported; `source` and `businessId` are not exposed in UI.
6. **Swallowed Errors & Optimistic State Mutation in Promotions and `DataPage`**
   - **Frontend:** `src/App.tsx:2242-2258` (`DataPage.applyEntityAction` fire-and-forget `void ...` without `.catch()`), `src/App.tsx:5999-6055` (`createPromoCampaign`/`createPromoOffer`/`handleToggleStatus` use `.catch(() => {})` and show success toast regardless of backend failure, plus hardcoded `revenueCatOfferingId: "off_stron_pro"`).
7. **Per-Call `Idempotency-Key` Regeneration**
   - **Frontend:** `src/lib/adminApi.ts:580-618,997-1019` generates a fresh random key inside each API function call, defeating idempotency if the user retries the same modal submission after a timeout.

### P2/P3 — Pagination, Export, RBAC & Typecheck
8. **`ModuleScreen` Pagination Hardcoded Disabled:** `src/App.tsx:3561` renders disabled `Previous`/`Next` buttons; `adminMappers.ts` hardcodes page 1.
9. **`downloadReportCsv` Bypasses `adminFetch`:** `src/lib/adminApi.ts:753-771` uses raw `fetch` without 401 refresh-and-retry.
10. **No Frontend RBAC UI Gating:** Backend `/auth/me` (`adminAuth.service.ts`) returns `{ email, name, role }` without `permissions[]`; `App.tsx` renders all 7 nav domains and privileged actions to every role.
11. **Baseline `tsc --noEmit` Failure:** `Object.hasOwn` in `src/App.tsx:2237,3508,6761` fails under `ES2020` lib in `tsconfig.json`.

---

## 3. Potential Risks & Unverified Assumptions

- **BFF Gateway Secret Injection:** `X-Stron-Admin-Secret` is correctly absent from frontend code; actual staging/production BFF proxy injection and same-origin cookie forwarding cannot be verified from these two repos alone.
- **Runtime `RECONCILE_REQUIRED` UX:** Backend `adminRevenue.service.ts` returns `RECONCILE_REQUIRED` states for ambiguous Razorpay outcomes; runtime testing against Razorpay test-mode is required after UI integration.
- **Test Folder Name Mismatch:** `Stron-Backend/src/features/admin/__test__/adminConsoleIntegration.test.ts` references `../stron-admin-console` while the local folder is `../Admin_Console`.
