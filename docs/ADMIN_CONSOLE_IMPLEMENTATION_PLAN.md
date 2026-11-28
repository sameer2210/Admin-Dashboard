# STRON Admin Console — Phased Implementation Plan

**Date:** 28 November 2026  
**Baseline:** `Admin_Console` (`main` @ `0207e4cdc5a225b3a0fa9123782a1b9cc4b353f5`), `Stron-Backend` (`feature/sam-admin` @ `e770b734b007130614cd8ad073f1e61d0238aab4`).

---

## Execution Order & Phase Breakdown

### Phase 1 — Authentication, Session Lifecycle & MFA UI
- Fix `tsconfig.json` / `Object.hasOwn` baseline typecheck issue so `npx tsc --noEmit` is clean before phase work.
- Fix `adminApi.ts` MFA enroll/reenroll/status types (`otpauthUri`, `manualEntryKey`, `remainingRecoveryCodesCount`) to match `adminMfa.service.ts`.
- Update `AdminSecurityCenterPanel.tsx` to display `manualEntryKey`, `otpauthUri`, copy button, and clean scannable QR rendering (SVG/data URL or lightweight deterministic QR/URI display without adding heavy dependencies), plus recovery code download/copy and re-enrollment verification flow.
- Integrate `useStepUpAction` + `<StepUpMfaModal />` into `ActionPromptModal.tsx` (and any direct callers) so Step-Up MFA is enforced before any protected financial or impersonation call.
- Fix `downloadReportCsv` to share `adminFetch` refresh-and-retry behavior.
- Improve session bootstrap & `401`/`403`/CSRF lifecycle in `adminApi.ts` + `App.tsx` (boot refresh attempt via cookie, multi-tab storage/logout sync, clean `AuthScreen` transition on expired session).

### Phase 2 — Financial Operations & Impersonation
- Update `refundPayment`, `releasePayout`, `runBatchPayouts`, `verifyBankAccount` in `adminApi.ts` to accept `stepUpToken?: string` and `idempotencyKey?: string` (sending `X-Admin-Step-Up-Token` and stable `Idempotency-Key` per logical attempt).
- Update `ActionPromptModal.tsx` for financial actions:
  - Generate stable `idempotencyKey` once per modal attempt (preserved across retry of the same attempt, rotated only on new intent).
  - Prevent duplicate submissions while in flight.
  - Display deterministic backend result, including `RECONCILE_REQUIRED` status and safe operator guidance (never blindly retry).
- Update `startImpersonation` and `revokeImpersonation` in `adminApi.ts` + `ActionPromptModal.tsx` to require `useStepUpAction` (`IMPERSONATION_START`, `IMPERSONATION_REVOKE`) and send `X-Admin-Step-Up-Token`.

### Phase 3 — Entitlements & Core Modules
- Fix `grantEntitlement` and `revokeEntitlement` in `adminApi.ts` + `ActionPromptModal.tsx` to match `adminEntitlement.validator.ts` (`userId`, optional `businessId`, `days`, `source`, `reason`; remove unsupported `planCode` / `durationDays`).
- Fix swallowed `.catch(() => {})` and fire-and-forget mutations in `App.tsx` (`DataPage.applyEntityAction` and `Promotions` `createPromoCampaign`/`createPromoOffer`/`handleToggleStatus`).
- Expose real `mapping` and `storeConfigVerified` controls in Promotions modal.

### Phase 4 — Missing UI & Pagination / Detail Improvements
- Enable real `page` / `limit` pagination in `ModuleScreen` (`App.tsx`) and `adminMappers.ts` using backend `pagination` metadata.
- Complete any remaining UI gaps identified in `ADMIN_CONSOLE_UI_GAP_ANALYSIS.md` (e.g., financial operation result panel, entitlement `businessId` & `source` inputs, MFA QR/recovery UX).

### Phase 5 — Session, Security & Backend Connectivity Hardening
- Evaluate and implement memory-only access-token storage with cookie-based boot refresh in `adminApi.ts` (preserving `X-CSRF-Token` compatibility for both same-origin BFF and dev cross-origin setups).
- Verify `VITE_API_BASE_URL`, `credentials: "include"`, `/api/v1/admin/*` paths, and zero `ADMIN_GATEWAY_SECRET` exposure in bundle.

### Phase 6 — RBAC & UX Polish
- Add backward-compatible `permissions: string[]` to backend `/auth/login`, `/auth/mfa/verify`, `/auth/refresh`, `/auth/me` (`adminAuth.service.ts`) so frontend knows exact granted permissions.
- Implement permission-aware sidebar navigation, route guards, and action button visibility in `App.tsx` (keeping backend RBAC authoritative).

### Phase 7 — Testing & Independent Review
- Run `npx tsc --noEmit` and `npm run build` in `Admin_Console`; add and run Vitest unit/contract tests in `Admin_Console` (or verify against backend Vitest suites).
- Run backend targeted tests (`adminSessionLifecycle`, `adminPhase4Financial`, `adminGovernanceAndDrilldown`, `adminEntitlement.service`, `adminStrictBackendAudit`, `npm run typecheck`, `npm run lint:imports`, `npm run build`).
- Perform independent diff & security review across both repos.

### Phase 8 — Final Documentation
- Create/update:
  - `Admin_Console/docs/ADMIN_CONSOLE_IMPLEMENTATION_REPORT.md`
  - `Admin_Console/docs/ADMIN_CONSOLE_SECURITY_REVIEW.md`
  - `Admin_Console/docs/ADMIN_CONSOLE_TEST_REPORT.md`
  - `Admin_Console/docs/ADMIN_CONSOLE_DEPLOYMENT_CHECKLIST.md`
