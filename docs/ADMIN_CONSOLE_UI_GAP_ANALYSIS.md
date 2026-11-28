# STRON Admin Console — UI Gap Analysis

**Date:** 28 November 2026  
**Scope:** Existing vs missing/incomplete UI across `Admin_Console/src/`

---

## 1. Existing Screens Verified (Do Not Duplicate)

All of the following screens/panels already exist in `Admin_Console/src/`:
- **Auth & Onboarding:** `AuthScreen` in `App.tsx:6412-6519` (Login, MFA Challenge, Forgot/Reset Password, Accept Invite).
- **Overview & Analytics:** `App.tsx` Overview dashboard, Analytics domain tabs, Reports & Executive Summary.
- **Users, Cohorts, Segments:** `DataPage` (`Accounts`, `Users`, `Businesses`), `ModuleScreen` (`Individuals`, `Trainers`), `Customer Segments` view + `LiveEntityDetailTabs.tsx`.
- **Events, Verifications, Listings:** `DataPage` (`Events`), `ModuleScreen` (`Event Publishing`, `Event Check-ins`, `Approvals`, `Listings`, `Gym Plans`, `Trainer Plans`), dedicated `Verification` and `Listings & Plans` consoles in `App.tsx`.
- **Web Catalog:** `WebCatalogPanel.tsx`.
- **Admin Security Center:** `AdminSecurityCenterPanel.tsx` (MFA enroll/reenroll/disable/recovery codes, own sessions, password rotation, recent audits).
- **Admin Team & Roles Matrix:** `AdminTeamPanel.tsx`, `RolesMatrixPanel.tsx`.
- **Platform Controls & Company Settings:** `PlatformControlPanel.tsx`, `CompanySettingsPanel.tsx` (settings, rollback, privacy requests & export).

---

## 2. Genuine UI Gaps & Incomplete Controls

1. **MFA QR Code Display (`AdminSecurityCenterPanel.tsx:198-207`)**
   - Shows secret/URL text only (broken field names `secret`/`otpauthUrl` instead of `manualEntryKey`/`otpauthUri`) and lacks a scannable QR code rendering or copy-to-clipboard UX.
2. **Step-Up MFA Modal Missing for Financial & Impersonation Actions (`ActionPromptModal.tsx`, `App.tsx`)**
   - `StepUpMfaModal.tsx` exists and works in 3 governance panels, but is not integrated into `ActionPromptModal.tsx` for `refundPayment`, `releasePayout`, `runBatchPayouts`, `verifyBankAccount`, `startImpersonation`, or `revokeImpersonation`.
3. **Financial Operation Status, Idempotency & `RECONCILE_REQUIRED` UI (`ActionPromptModal.tsx`, `App.tsx`)**
   - Financial modals do not display returned operation status (`COMPLETED`, `FAILED`, `RECONCILE_REQUIRED`), provider reference/adminOperationId, or safe retry instructions.
   - `Idempotency-Key` is not stabilized per attempt in the modal state.
4. **Entitlement UI Missing `source` & `businessId` (`ActionPromptModal.tsx:382-396`)**
   - Shows `Plan Code` (unused by backend) and `Duration Days` (`durationDays` instead of `days`), and omits `source` (`complimentary` | `promo` | `support`) and optional `businessId`.
5. **Promotions Creation Missing Store Mapping & `storeConfigVerified` (`App.tsx:5999-6038`)**
   - `createPromoOffer` hardcodes `revenueCatOfferingId: "off_stron_pro"` and `packageIdentifier: "$rc_monthly"` without exposing `mapping` fields or `storeConfigVerified`, and silently swallows errors.
6. **Disabled Table Pagination (`App.tsx:3561`)**
   - `ModuleScreen` renders `<button disabled>Previous</button>` and `<button disabled>Next</button>`, preventing navigation beyond page 1.
7. **Unauthenticated Shell Default & Session Boot (`App.tsx:6562`)**
   - `authenticated` defaults to `true` even with no session; on boot with existing cookie, silent refresh is not attempted before rendering unauthenticated `"0"` placeholders.
8. **Permission-Aware Navigation & Action Visibility (`App.tsx`)**
   - Sidebar and row/header action buttons are shown identically to all roles without checking admin permissions.
