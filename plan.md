STRON Admin Console — MFA Integration, Backend Connectivity & Missing UI Implementation Plan
Objective: Admin Console ko backend ke saath fully integrate karna, existing backend security policies ke according MFA/Step-Up MFA implement karna, missing admin UI create karna, aur end-to-end workflows verify karna.

Implementation ka approach Audit → Design → Implementation → Independent Review → Testing → Final Verification rahega. Existing working functionality, backend contracts aur security controls break nahi hone chahiye.

Implementation plan
 Audit required before coding

1. Current baseline
Previous integration analysis ke basis par:
Area	Current status	Required work
Admin authentication	Partially connected	Session lifecycle, refresh and CSRF hardening
MFA / Step-Up MFA	Backend protected, frontend incomplete	Connect existing MFA UI to privileged actions
Financial operations	Contract mismatch	Refund, payout, bank verification integration
Impersonation	Contract mismatch	MFA-protected start/revoke integration
Entitlements	Payload mismatch	Correct frontend/backend contract
Dashboard	Connected	Verify all data and actions
Users / Segments	Partially connected	Error handling, pagination and actions
Events	Partially connected	Verify CRUD and validation
Verifications	Partially connected	Complete action feedback and pagination
Promotions	Partially connected	Complete form fields and backend contract
Reports	Partially connected	Authenticated CSV downloads
RBAC UI	Missing/incomplete	Permission-aware navigation and action controls
Missing screens	Requires audit	Identify and create based on backend capabilities

This is a baseline from the previous report, not a fresh verification. Implementation se pehle actual source code and backend contracts dobara inspect honge.

2. Phase-wise implementation roadmap
1. Phase 0 — Pre-Implementation Audit
   Mandatory
   Coding se pehle frontend aur backend dono ka current state verify karna.

   Frontend audit
   - Admin_Console complete route/navigation structure.
   - adminApi.ts ke all exported API functions.
   - Existing components, modals, forms and reusable UI.
   - Dashboard se individual modules tak data flow.
   - All buttons, forms, filters, tables, pagination and actions.
   - Loading, empty, success and error states.
   - Existing MFA components and their actual usage.
   - Unused, disconnected or duplicate components.
   Backend audit
   - Admin routes, validators, controllers and services.
   - Exact API request/response schemas.
   - Admin permissions and role matrix.
   - MFA enrollment, challenge, verification and step-up lifecycle.
   - Session refresh, logout, CSRF and cookie configuration.
   - Financial idempotency and audit requirements.
   - Impersonation permission and step-up requirements.
   - Backend endpoints without corresponding frontend screens.
   Deliverables:
   - ADMIN_CONSOLE_PRE_IMPLEMENTATION_AUDIT.md
   - ADMIN_CONSOLE_API_INTEGRATION_MATRIX.md
   - ADMIN_CONSOLE_UI_GAP_ANALYSIS.md
   - Updated implementation plan if the audit finds mismatches.
   No application source changes during this phase.
2. Phase 1 — Authentication & MFA Foundation
   P0 · Security critical
   Backend already has dedicated Admin authentication and MFA security controls. Frontend ko unke according integrate karna hai.

   1. Login and session
   - Admin login.
   - MFA-required login response handling.
   - MFA challenge and verification.
   - Session restoration after page reload.
   - Refresh-token cookie handling.
   - Single-flight refresh and retry.
   - Logout and session expiry handling.
   - Multiple-tab/session behavior.
   - CSRF token lifecycle.
   2. MFA UI
   - MFA enrollment screen.
   - QR code display.
   - TOTP authenticator verification.
   - Recovery codes display and secure handling.
   - MFA status and management screen.
   - MFA disable/change flow, if supported by backend.
   - Recovery-code usage and regeneration, if supported.
   3. Step-Up MFA
   Existing StepUpMfaModal.tsx ko actual privileged actions ke saath connect karna.

   Required flows:
   - User enters a sensitive action.
   - Frontend requests or initiates the supported step-up challenge.
   - Admin verifies TOTP/recovery method as supported.
   - Backend-issued step-up token is received.
   - Token is sent using X-Admin-Step-Up-Token.
   - Original action executes only after successful verification.
   - Expired/invalid token triggers re-verification.
   - Cancellation never executes the original action.
   Important: Step-up token ko normal access token se mix nahi karna. Token ko localStorage ya sessionStorage mein persist nahi karna.

   Acceptance: Backend-required Step-Up MFA ke bina sensitive operations execute nahi hone chahiye.
3. Phase 2 — Financial & Impersonation Integration
   P0 · Highest priority
   Financial operations
   - Refund payment.
   - Release payout.
   - Batch payout.
   - Bank account verification.
   - Financial operation status.
   - Idempotency-Key lifecycle.
   - RECONCILE_REQUIRED and ambiguous-result handling.
   - Audit confirmation and failure feedback.
   Har sensitive financial action:
   1. Validate user permission.
   2. Display confirmation with operation details.
   3. Require Step-Up MFA.
   4. Send the correct API payload and idempotency key.
   5. Handle success, failure, timeout and reconciliation states.
   6. Prevent accidental duplicate submissions.
   Razorpay actions ko frontend se directly call nahi karna. All financial actions backend API ke through hi honge.

   Impersonation
   - Start impersonation.
   - Revoke impersonation.
   - Display active impersonation session.
   - Display target admin/user context.
   - Require impersonate:write permission.
   - Require Step-Up MFA for start and revoke.
   - Show clear active-session warning.
   - Ensure normal admin session remains recoverable.
   - Display audit-relevant action results.
   Existing backend permission model authoritative rahega.
4. Phase 3 — Entitlement & Core Admin Modules

   Entitlements
   - Correct grantEntitlement payload.
   - Support userId and businessId where backend permits.
   - Use supported days, source and reason fields.
   - Grant/revoke forms.
   - Current entitlement details.
   - Validation and operation history.
   Users
   - Search, filters and pagination.
   - Ban/unban.
   - Delete/restore.
   - User detail screen.
   - User status and history.
   - Confirmation and audit feedback.
   Segments
   - Segment list and detail.
   - Create/update/delete if backend supports them.
   - Query validation and filters.
   - Pagination and error states.
   Events
   - Event listing and details.
   - Create/update/delete where supported.
   - Lifecycle controls.
   - Participant and event status information.
   Verifications
   - Pending/approved/rejected lists.
   - Verification detail.
   - Approve/reject with reason.
   - Safe PII rendering.
   - Pagination and operation feedback.
   All screens must use real API responses, not static placeholder records.
5. Phase 4 — Missing UI & Complete Module Coverage
   UI completion
   Is phase mein backend API inventory ko frontend screen inventory ke saath map karke missing UI create karenge.

   Expected UI areas to audit and complete:
   - Admin Security Center.
   - MFA enrollment and management.
   - Admin team and invitations.
   - Roles and permissions matrix.
   - Audit log explorer with filters and detail view.
   - Financial operation detail and reconciliation.
   - Impersonation management.
   - Entitlement management.
   - User detail and moderation history.
   - Verification detail.
   - Platform controls.
   - Company settings and rollback history.
   - Web catalog and partner management.
   - Notifications management.
   - Reports and exports.
   These are audit targets, not an assumption that every screen is missing. Existing functional screens will be reused and improved rather than duplicated.

   UI quality requirements
   - Consistent layout and design system.
   - Responsive desktop/tablet layouts.
   - Accessible form controls.
   - Loading skeletons.
   - Empty states.
   - Error and retry states.
   - Success feedback.
   - Confirmation dialogs for destructive actions.
   - Permission-based disabled/hidden controls.
   - Pagination, sorting and filters where APIs support them.
   - No fake data or nonfunctional buttons.
6. Phase 5 — Backend Connectivity & Contract Completion

   Har frontend module ko backend contract ke against verify karna.
   - API URL and HTTP method.
   - Request payload and response schema.
   - Authentication and credentials.
   - CSRF handling.
   - Step-Up MFA headers.
   - RBAC permissions.
   - Validation errors.
   - Idempotency behavior.
   - Pagination and sorting.
   - Timeout and retry behavior.
   - Audit logging.
   Special checks:
   - VITE_API_BASE_URL and production deployment origin.
   - Server-side BFF injects X-Stron-Admin-Secret.
   - Gateway secret frontend bundle mein kabhi expose na ho.
   - Cookie SameSite, Secure, domain and path.
   - CORS and credentials.
   - Cross-origin CSRF behavior.
   - CSV download authentication.
   - /api/v1/admin/* versus legacy routes.
   Frontend ko backend security bypass karne ke liye modify nahi karna.
7. Phase 6 — RBAC, UX & Error Handling
   - /auth/me response mein permissions availability verify karna.
   - Agar backend response incomplete hai, contract change separately assess karna.
   - Role-based sidebar/navigation.
   - Permission-based buttons and actions.
   - Direct URL access behavior.
   - Unauthorized state handling.
   - Global 401/403 handling.
   - Consistent API error messages.
   - Remove swallowed .catch(() => {}).
   - Avoid unhandled fire-and-forget mutations.
   - Prevent duplicate form submissions.
   - Preserve form state when recoverable.
   - Add appropriate retry controls.
   Frontend RBAC sirf UI-level control hai. Backend permission checks final authority rahenge.
8. Phase 7 — Testing & Independent Review
   Release gate
   Frontend tests
   - Authentication and session tests.
   - MFA and Step-Up MFA tests.
   - Financial action tests.
   - Impersonation tests.
   - API contract tests.
   - RBAC UI tests.
   - Form validation tests.
   - Pagination/filter tests.
   - Error handling tests.
   - Regression tests for existing modules.
   Backend integration tests
   - Valid admin session.
   - Invalid/expired session.
   - Missing permission: 403.
   - Missing Step-Up token: rejected.
   - Invalid/expired Step-Up token: rejected.
   - Valid Step-Up token: action proceeds.
   - Duplicate idempotency key behavior.
   - Audit record creation.
   - Invalid payload and validation response.
   - Financial reconciliation behavior.
   End-to-end scenarios
   - Login → MFA → Dashboard.
   - Reload → session restoration.
   - MFA enrollment → Step-Up verification.
   - Financial operation → audit verification.
   - Impersonation start → revoke.
   - Entitlement grant → verify backend state.
   - User ban → unban.
   - Verification approve/reject.
   - RBAC-restricted account → privileged action blocked.
   - Logout → protected routes inaccessible.
   Independent security review must inspect the final complete diff. Any Critical, High or Medium finding blocks release until fixed and re-reviewed.
9. Phase 8 — Production Readiness & Documentation
   - Build and typecheck.
   - Lint.
   - Frontend test suite.
   - Backend targeted integration tests.
   - Production BFF configuration.
   - Cookie/CSRF production verification.
   - MFA production verification.
   - Gateway secret verification.
   - API health and monitoring.
   - Deployment and rollback procedure.
   - Final security review.
   Final documentation:
   - ADMIN_CONSOLE_IMPLEMENTATION_REPORT.md
   - ADMIN_CONSOLE_SECURITY_REVIEW.md
   - ADMIN_CONSOLE_API_INTEGRATION_MATRIX.md
   - ADMIN_CONSOLE_TEST_REPORT.md
   - ADMIN_CONSOLE_DEPLOYMENT_CHECKLIST.md

3. Important architecture decisions
In decisions ko implementation se pehle verify karna mandatory hai.
Concern	Recommended approach
Access token	Memory-only storage, cookie-based session refresh
Refresh token	HttpOnly Secure cookie
CSRF	Backend-compatible CSRF token strategy
Gateway secret	BFF/server-side only
Step-Up token	Short-lived, memory-only
MFA	Backend remains source of truth
RBAC	Backend enforcement + frontend UI gating
Financial mutations	Step-Up + idempotency + audit
Impersonation	Permission + Step-Up + audit
API errors	Centralized typed handling
Data	Backend API only, no fabricated records

Important: Memory-only access-token migration ko tabhi implement karna hai jab refresh endpoint, CSRF bootstrap, cookie configuration aur reload behavior verify ho jaye. Existing session ko accidentally break nahi karna.
4. Implementation file structure
Existing project structure ko preserve karte hue, new files only where necessary:
Admin_Console/
├── docs/
│   ├── ADMIN_CONSOLE_PRE_IMPLEMENTATION_AUDIT.md
│   ├── ADMIN_CONSOLE_API_INTEGRATION_MATRIX.md
│   ├── ADMIN_CONSOLE_UI_GAP_ANALYSIS.md
│   ├── ADMIN_CONSOLE_IMPLEMENTATION_PLAN.md
│   ├── ADMIN_CONSOLE_SECURITY_REVIEW.md
│   ├── ADMIN_CONSOLE_TEST_REPORT.md
│   └── ADMIN_CONSOLE_DEPLOYMENT_CHECKLIST.md
│
└── src/
    ├── lib/
    │   ├── adminApi.ts
    │   └── adminMappers.ts
    │
    └── features/
        ├── auth/
        ├── governance/
        ├── finance/
        ├── users/
        ├── verifications/
        ├── entitlements/
        └── ...


This is a proposed organization. Existing feature folders and components will be reused wherever possible.
5. Strict implementation rules
1. Backend source code and validators are the contract authority.
2. Existing working features must not be removed or rewritten unnecessarily.
3. No mock/static data in production screens.
4. No frontend exposure of gateway secrets.
5. No bypassing MFA, RBAC, CSRF or backend validation to make UI work.
6. No any types.
7. No duplicate API services or duplicate components without justification.
8. No swallowed API errors.
9. No blind retries of financial operations.
10. No destructive Git commands or blanket reverts.
11. Existing unrelated modifications must remain untouched.
12. Every implementation phase requires tests and diff review before moving to the next dependent phase.
13. If backend changes are necessary, document them separately and verify mobile API compatibility before changing shared behavior.
14. Do not claim production readiness based only on local tests.
6. Phase completion gates
Phase	Completion condition
0	Audit and API/UI gap reports complete
1	Login, session, MFA and Step-Up work end-to-end
2	Financial and impersonation actions securely connected
3	Entitlement and core modules connected
4	All identified missing screens implemented
5	All required API contracts verified
6	RBAC and error handling complete
7	Tests pass and independent review clears findings
8	Deployment checklist and final reports complete

A phase is not complete just because the UI renders or the API returns HTTP 200. It must pass its functional, security and regression acceptance criteria.

7. Execution order
Recommended execution sequence
1. Audit both repositories

   No source changes. Produce three audit reports and update the plan if required.
2. MFA + authentication foundation

   Login, session restoration, enrollment and Step-Up.
3. Financial + impersonation

   Highest-risk privileged workflows.
4. Entitlements + existing module fixes

   Resolve contract mismatches and incomplete connections.
5. Missing UI creation

   Build only the screens confirmed missing by the audit.
6. Full integration and independent verification

   E2E, regression, security and production-readiness checks.

8. Final acceptance criteria
Implementation tabhi complete consider hogi jab:
- [ ] All required Admin screens have real backend connectivity.
- [ ] All privileged actions enforce backend permissions.
- [ ] Financial operations require valid Step-Up MFA.
- [ ] Impersonation requires permission and Step-Up MFA.
- [ ] MFA enrollment and verification work end-to-end.
- [ ] Session refresh and reload work without exposing refresh tokens.
- [ ] CSRF protection works in the actual deployment configuration.
- [ ] Entitlement request/response contracts match.
- [ ] All missing UI identified in the audit is implemented.
- [ ] No dead buttons, fake data or silent failures remain.
- [ ] Audit records are verified for sensitive mutations.
- [ ] No unresolved Critical, High or Medium security findings.
- [ ] Frontend and backend regression tests pass, or external/environmental blockers are explicitly documented.
- [ ] Production configuration is verified separately from local development.
Recommendation: Pehle Phase 0 ka complete audit execute karo. Uske baad implementation start karo. Isse existing backend security architecture ke against frontend ko correctly build karenge, instead of UI bana kar baad mein API contracts aur MFA fix karne ke.