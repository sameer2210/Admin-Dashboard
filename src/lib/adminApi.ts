const rawBase =
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env
    ?.VITE_API_BASE_URL || "http://localhost:8000";

export const ADMIN_API_BASE_URL = rawBase.replace(/\/+$/, "");

const TOKEN_STORAGE_KEY = "stron_admin_access_token_v1";
const USER_STORAGE_KEY = "stron_admin_user_v1";

export interface AdminUserProfile {
  email: string;
  name?: string;
  role: string;
  permissions?: string[];
}

// Access token is kept strictly in memory (never written to sessionStorage/localStorage);
// page reloads restore the session via HttpOnly refresh cookie (`bootstrapAdminSession`).
let inMemoryToken: string | null = null;

let inMemoryAdminUser: AdminUserProfile | null = (() => {
  try {
    const raw =
      typeof sessionStorage !== "undefined"
        ? sessionStorage.getItem(USER_STORAGE_KEY)
        : null;
    return raw ? (JSON.parse(raw) as AdminUserProfile) : null;
  } catch {
    return null;
  }
})();

let inMemoryCsrfToken: string | null = null;
let refreshInFlight: Promise<boolean> | null = null;
const sessionListeners = new Set<(authenticated: boolean, profile: AdminUserProfile | null) => void>();

export function subscribeAdminSessionChange(
  listener: (authenticated: boolean, profile: AdminUserProfile | null) => void,
): () => void {
  sessionListeners.add(listener);
  return () => {
    sessionListeners.delete(listener);
  };
}

function notifySessionListeners(authenticated: boolean, profile: AdminUserProfile | null) {
  for (const listener of sessionListeners) {
    try {
      listener(authenticated, profile);
    } catch {
      // Ignore listener errors
    }
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key === "stron_admin_logout_ping" && inMemoryToken) {
      inMemoryToken = null;
      inMemoryAdminUser = null;
      inMemoryCsrfToken = null;
      notifySessionListeners(false, null);
    }
  });
}

function readCsrfCookie(): string | null {
  try {
    if (typeof document === "undefined" || !document.cookie) return null;
    const match = document.cookie.match(/(?:^|;\s*)stron_admin_csrf=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : null;
  } catch {
    return null;
  }
}

export function getAdminCsrfToken(): string | null {
  return inMemoryCsrfToken || readCsrfCookie();
}

export function getAdminToken(): string | null {
  return inMemoryToken;
}

export function getAdminProfile(): AdminUserProfile | null {
  return inMemoryAdminUser;
}

export function hasAdminSession(): boolean {
  return Boolean(inMemoryToken);
}

export function hasAdminPermission(permission: string): boolean {
  const profile = inMemoryAdminUser;
  if (!profile) return false;
  if (String(profile.role || "").toUpperCase() === "SUPER_ADMIN") return true;
  if (!Array.isArray(profile.permissions)) return true;
  return profile.permissions.includes(permission);
}

export function hasAnyAdminPermission(permissions: string[]): boolean {
  if (permissions.length === 0) return true;
  return permissions.some((p) => hasAdminPermission(p));
}

export function setAdminSession(
  token: string | null,
  user: AdminUserProfile | null = null,
  csrfToken?: string | null,
) {
  inMemoryToken = token;
  inMemoryAdminUser = user;
  if (csrfToken !== undefined) inMemoryCsrfToken = csrfToken;
  else if (!token) inMemoryCsrfToken = null;
  try {
    if (typeof sessionStorage !== "undefined") {
      // Remove any legacy persisted access token from prior versions
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      if (user) sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
      else sessionStorage.removeItem(USER_STORAGE_KEY);
    }
    if (!token && typeof localStorage !== "undefined") {
      localStorage.setItem("stron_admin_logout_ping", String(Date.now()));
    }
  } catch {
    // Ignore restricted browser storage environments
  }
  notifySessionListeners(Boolean(token), user);
}

export async function bootstrapAdminSession(): Promise<boolean> {
  if (inMemoryToken) {
    try {
      await fetchCurrentAdmin();
      return true;
    } catch {
      return await tryRefreshAdminSession();
    }
  }
  return await tryRefreshAdminSession();
}

export class AdminApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code = "api_error") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function tryRefreshAdminSession(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    try {
      const headers = new Headers({ "Content-Type": "application/json" });
      const csrf = getAdminCsrfToken();
      if (csrf) headers.set("X-CSRF-Token", csrf);

      const res = await fetch(`${ADMIN_API_BASE_URL}/api/v1/admin/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers,
      });
      if (!res.ok) return false;
      const json = (await res.json()) as {
        success?: boolean;
        data?: {
          accessToken?: string;
          token?: string;
          csrfToken?: string;
          admin?: AdminUserProfile;
        };
      };
      const payload = json?.data;
      const nextToken = payload?.accessToken || payload?.token;
      if (!nextToken) return false;
      setAdminSession(nextToken, payload?.admin || inMemoryAdminUser, payload?.csrfToken || inMemoryCsrfToken);
      return true;
    } catch {
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

export async function adminFetch<T = unknown>(
  path: string,
  options: RequestInit = {},
  _retried = false,
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (inMemoryToken && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${inMemoryToken}`);
  }
  const method = String(options.method || "GET").toUpperCase();
  const csrf = getAdminCsrfToken();
  if (method !== "GET" && method !== "HEAD" && csrf && !headers.has("X-CSRF-Token")) {
    headers.set("X-CSRF-Token", csrf);
  }

  const normalizedPath = path.startsWith("/api/")
    ? path
    : `/api/v1/admin${path.startsWith("/") ? path : `/${path}`}`;

  const res = await fetch(`${ADMIN_API_BASE_URL}${normalizedPath}`, {
    ...options,
    credentials: "include",
    headers,
  });

  const isAuthEndpoint =
    normalizedPath.endsWith("/auth/login") ||
    normalizedPath.endsWith("/auth/refresh") ||
    normalizedPath.endsWith("/auth/mfa/verify") ||
    normalizedPath.endsWith("/auth/forgot-password") ||
    normalizedPath.endsWith("/auth/reset-password") ||
    normalizedPath.endsWith("/admins/accept-invite");

  if (res.status === 401 && !_retried && !isAuthEndpoint && inMemoryToken) {
    const refreshed = await tryRefreshAdminSession();
    if (refreshed) {
      return adminFetch<T>(path, options, true);
    }
  }

  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    // Non-JSON payload (e.g. CSV) handled cleanly below
  }

  if (!res.ok || json.success === false) {
    const code = String(json.code || "request_failed");
    if (res.status === 401 && !code.includes("MFA")) {
      setAdminSession(null, null, null);
    }
    throw new AdminApiError(
      String(json.message || `Request failed (${res.status})`),
      res.status,
      code,
    );
  }

  if ("data" in json && json.data !== undefined) {
    return json.data as T;
  }
  return json as T;
}

export async function loginAdmin(email: string, password: string) {
  const res = await adminFetch<{
    mfaRequired?: boolean;
    mfaChallengeToken?: string;
    expiresIn?: number;
    methods?: string[];
    accessToken?: string;
    token?: string;
    csrfToken?: string;
    admin?: AdminUserProfile;
    user?: AdminUserProfile;
  }>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });

  if (res.mfaRequired && res.mfaChallengeToken) {
    return {
      mfaRequired: true as const,
      mfaChallengeToken: res.mfaChallengeToken,
      expiresIn: res.expiresIn || 300,
      methods: res.methods || ["totp"],
    };
  }

  const token = res.accessToken || res.token;
  const user = res.admin || res.user || { email, role: "SUPER_ADMIN" };
  if (!token) {
    throw new AdminApiError("Missing access token in login response.", 500, "invalid_response");
  }
  setAdminSession(token, user, res.csrfToken || null);
  return { mfaRequired: false as const, token, user };
}

export async function verifyAdminMfaLogin(mfaChallengeToken: string, input: string) {
  const trimmed = input.trim();
  const payload = /^\d{6}$/.test(trimmed)
    ? { mfaChallengeToken, code: trimmed }
    : { mfaChallengeToken, recoveryCode: trimmed };
  const res = await adminFetch<{
    accessToken?: string;
    token?: string;
    csrfToken?: string;
    admin?: AdminUserProfile;
  }>("/auth/mfa/verify", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  const token = res.accessToken || res.token;
  if (!token) {
    throw new AdminApiError("Missing access token after MFA verification.", 500, "invalid_response");
  }
  const user = res.admin || { email: "admin@stron.app", role: "SUPER_ADMIN" };
  setAdminSession(token, user, res.csrfToken || null);
  return { token, user };
}

export async function logoutAdmin() {
  try {
    if (inMemoryToken) {
      await adminFetch("/auth/logout", { method: "POST" });
    }
  } finally {
    setAdminSession(null, null, null);
  }
}

// =========================================================================
// Dashboard, Search & Analytics (A-05, A-06)
// =========================================================================
export interface DashboardSummaryData {
  asOf: string;
  isToday: boolean;
  users: { total: number; active30d: number; blocked: number; newToday: number; new24h: number; new7d: number };
  businesses: { total: number; verified: number; pendingVerification: number; activated: number; newToday: number };
  trainers: { total: number };
  events: { total: number; pendingReview: number; published: number; live: number; cancelled: number };
  subscriptions: { activePro: number; storeSourced: number; adminGranted: number };
  revenue: { today?: number; gymPayments30d: number; ticketTransactions30d: number; gross30d: number; currency: string };
  growth?: {
    usersPct: number | null;
    activeRatePct: number;
    businessesPct: number | null;
    proPct: number | null;
    eventsPct: number | null;
    revenuePct: number | null;
  };
}

export const fetchDashboardSummary = (date?: string) =>
  adminFetch<DashboardSummaryData>(
    `/dashboard/summary${date ? `?date=${encodeURIComponent(date)}` : ""}`,
  );

export interface DashboardTelemetryData {
  period: string;
  since: string;
  until: string;
  series: {
    users: Array<{ date: string; newUsers: number }>;
    businesses: Array<{ date: string; newBusinesses: number; verifiedBusinesses: number }>;
    revenue: Array<{ date: string; gymPayments: number; ticketPayments: number; total: number }>;
  };
}

export interface DashboardActivityData {
  recentAuditLogs: Array<{
    _id?: string;
    adminEmail?: string;
    role?: string;
    action?: string;
    resource?: string;
    resourceId?: string;
    reason?: string;
    timestamp?: string;
  }>;
  pendingQueue: {
    events: Array<Record<string, unknown>>;
    businesses: Array<Record<string, unknown>>;
  };
}

export interface DashboardHealthData {
  overall: string;
  checkedAt: string;
  services: Record<string, { status: string; state?: string; configured?: boolean }>;
}

export interface DashboardAlertItem {
  id: string;
  severity: "critical" | "high" | "medium" | string;
  domain: string;
  title: string;
  count: number;
  targetRoute: string;
}

export interface DashboardAlertsData {
  totalAlerts: number;
  criticalCount: number;
  highCount: number;
  alerts: DashboardAlertItem[];
}

export const fetchDashboardTelemetry = (
  period: "7D" | "30D" | "90D" | "1Y" = "30D",
  date?: string,
) => {
  const qs = new URLSearchParams({ period });
  if (date) qs.set("date", date);
  return adminFetch<DashboardTelemetryData>(`/dashboard/telemetry?${qs.toString()}`);
};

export const fetchDashboardActivity = (
  limit = 20,
  params: { date?: string; filter?: string } = {},
) => {
  const qs = new URLSearchParams({ limit: String(limit) });
  if (params.date) qs.set("date", params.date);
  if (params.filter && params.filter !== "all") qs.set("filter", params.filter);
  return adminFetch<DashboardActivityData>(`/dashboard/activity?${qs.toString()}`);
};

export const fetchDashboardHealth = () =>
  adminFetch<DashboardHealthData>("/dashboard/health");

export const fetchDashboardAlerts = () =>
  adminFetch<DashboardAlertsData>("/dashboard/alerts");

export const fetchAnalyticsDomain = (domain: string, period = "30D") =>
  adminFetch<Record<string, unknown>>(
    `/dashboard/analytics/${encodeURIComponent(domain)}?period=${encodeURIComponent(period)}`,
  );

export const fetchGlobalSearch = (q: string) =>
  adminFetch<{
    query: string;
    groups: {
      accounts: Array<Record<string, unknown>>;
      businesses: Array<Record<string, unknown>>;
      trainers: Array<Record<string, unknown>>;
      events: Array<Record<string, unknown>>;
      payments: Array<Record<string, unknown>>;
    };
  }>(`/search?q=${encodeURIComponent(q)}&limit=5`);

// =========================================================================
// Users, Cohorts & Segments (A-01, A-02, A-06)
// =========================================================================
export const fetchUsers = (params: { q?: string; status?: string; page?: number; limit?: number } = {}) => {
  const qs = new URLSearchParams();
  if (params.q) qs.set("q", params.q);
  if (params.status) qs.set("status", params.status);
  qs.set("page", String(params.page || 1));
  qs.set("limit", String(params.limit || 25));
  return adminFetch<{ users: Array<Record<string, unknown>>; pagination: Record<string, number> }>(
    `/users?${qs.toString()}`,
  );
};

export const fetchUserCohort = (
  cohort: "individuals" | "businesses" | "trainers",
  params: { q?: string; page?: number; limit?: number } = {},
) => {
  const qs = new URLSearchParams();
  if (params.q) qs.set("q", params.q);
  qs.set("page", String(params.page || 1));
  qs.set("limit", String(params.limit || 25));
  return adminFetch<{
    kpis: Record<string, number | string>;
    items: Array<Record<string, unknown>>;
    pagination: Record<string, number>;
  }>(`/users/cohorts/${cohort}?${qs.toString()}`);
};

export const banUser = (uid: string, reason: string, durationHours?: number) =>
  adminFetch(`/users/${encodeURIComponent(uid)}/ban`, {
    method: "POST",
    body: JSON.stringify({ reason, ...(durationHours ? { durationHours } : {}) }),
  });

export const unbanUser = (uid: string) =>
  adminFetch(`/users/${encodeURIComponent(uid)}/unban`, { method: "POST" });

export const restoreUser = (uid: string, reason?: string) =>
  adminFetch(`/users/${encodeURIComponent(uid)}/restore`, {
    method: "POST",
    body: JSON.stringify({ reason: reason || "Restored from admin console" }),
  });

export const deleteUser = (uid: string) =>
  adminFetch(`/users/${encodeURIComponent(uid)}`, { method: "DELETE" });

export const fetchSegments = () =>
  adminFetch<{ segments: Array<Record<string, unknown>> }>("/segments");

export const createSegment = (body: Record<string, unknown>) =>
  adminFetch("/segments", { method: "POST", body: JSON.stringify(body) });

export const deleteSegment = (id: string) =>
  adminFetch(`/segments/${encodeURIComponent(id)}`, { method: "DELETE" });

// =========================================================================
// Verifications, Events & Listings/Plans (A-03, A-07, A-08)
// =========================================================================
export const fetchVerifications = (params: { type?: string; status?: string; q?: string } = {}) => {
  const qs = new URLSearchParams();
  if (params.type) qs.set("type", params.type);
  if (params.status) qs.set("status", params.status);
  if (params.q) qs.set("q", params.q);
  qs.set("limit", "50");
  return adminFetch<{ items: Array<Record<string, unknown>>; counts?: Record<string, number> }>(
    `/verifications?${qs.toString()}`,
  );
};

export const approveVerification = (type: string, id: string, note?: string) =>
  adminFetch(`/verifications/${encodeURIComponent(type)}/${encodeURIComponent(id)}/approve`, {
    method: "POST",
    body: JSON.stringify({ note: note || "Approved via console" }),
  });

export const rejectVerification = (type: string, id: string, reason: string, note?: string) =>
  adminFetch(`/verifications/${encodeURIComponent(type)}/${encodeURIComponent(id)}/reject`, {
    method: "POST",
    body: JSON.stringify({ reason, note: note || reason }),
  });

export const fetchEventsList = (params: { status?: string; q?: string; page?: number; limit?: number } = {}) => {
  const qs = new URLSearchParams();
  if (params.status) qs.set("status", params.status);
  if (params.q) qs.set("q", params.q);
  qs.set("page", String(params.page || 1));
  qs.set("limit", String(params.limit || 25));
  return adminFetch<{ events: Array<Record<string, unknown>>; pagination?: Record<string, number> }>(
    `/events?${qs.toString()}`,
  );
};

export const fetchEventCheckins = (q?: string) =>
  adminFetch<{
    checkins: Array<Record<string, unknown>>;
    metrics: Record<string, number>;
  }>(
    `/events/check-ins${q ? `?q=${encodeURIComponent(q)}` : ""}`,
  );

export const approveEvent = (key: string) =>
  adminFetch(`/events/${encodeURIComponent(key)}/approve`, { method: "POST" });

export const rejectEvent = (key: string, reason: string) =>
  adminFetch(`/events/${encodeURIComponent(key)}/reject`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });

export const fetchListingsAndPlans = (params: { type?: string; status?: string; q?: string } = {}) => {
  const qs = new URLSearchParams();
  if (params.type) qs.set("type", params.type);
  if (params.status) qs.set("status", params.status);
  if (params.q) qs.set("q", params.q);
  qs.set("limit", "100");
  return adminFetch<{ items: Array<Record<string, unknown>> }>(`/listings-and-plans?${qs.toString()}`);
};

export const pauseListingOrPlan = (type: string, id: string, reason?: string) =>
  adminFetch(`/listings-and-plans/${encodeURIComponent(type)}/${encodeURIComponent(id)}/pause`, {
    method: "POST",
    body: JSON.stringify({ reason: reason || "Paused by admin" }),
  });

export const resumeListingOrPlan = (type: string, id: string) =>
  adminFetch(`/listings-and-plans/${encodeURIComponent(type)}/${encodeURIComponent(id)}/resume`, {
    method: "POST",
    body: JSON.stringify({ reason: "Resumed by admin" }),
  });

export const deleteListingOrPlan = (type: string, id: string, reason?: string) =>
  adminFetch(`/listings-and-plans/${encodeURIComponent(type)}/${encodeURIComponent(id)}`, {
    method: "DELETE",
    body: JSON.stringify({ reason: reason || "Deleted by admin" }),
  });

export const notifyListingCreator = (type: string, id: string, title: string, message: string) =>
  adminFetch(`/listings-and-plans/${encodeURIComponent(type)}/${encodeURIComponent(id)}/notify`, {
    method: "POST",
    body: JSON.stringify({ title, message }),
  });

// =========================================================================
// Product Moderation (A-09)
// =========================================================================
export const fetchProductDomain = (
  domain: string,
  params: { q?: string; status?: string; page?: number; limit?: number } = {},
) => {
  const qs = new URLSearchParams();
  if (params.q) qs.set("q", params.q);
  if (params.status) qs.set("status", params.status);
  qs.set("page", String(params.page || 1));
  qs.set("limit", String(params.limit || 25));
  return adminFetch<{
    domain: string;
    items: Array<Record<string, unknown>>;
    pagination: Record<string, number>;
  }>(`/product/${encodeURIComponent(domain)}?${qs.toString()}`);
};

export const moderateProductEntity = (
  domain: string,
  id: string,
  action: string,
  reason: string,
) =>
  adminFetch(`/product/${encodeURIComponent(domain)}/${encodeURIComponent(id)}/action`, {
    method: "POST",
    body: JSON.stringify({ action, reason }),
  });

// =========================================================================
// Revenue, Payouts, Promotions & Entitlements (A-04, A-10)
// =========================================================================
export const fetchRevenueOverview = (days = 30) =>
  adminFetch<Record<string, unknown>>(`/revenue/overview?days=${days}`);

export const fetchRevenueList = (
  kind: "orders" | "payments" | "subscriptions" | "memberships" | "payouts" | "bank-accounts",
  params: { q?: string; status?: string; page?: number; limit?: number } = {},
) => {
  const qs = new URLSearchParams();
  if (params.q) qs.set("q", params.q);
  if (params.status) qs.set("status", params.status);
  qs.set("page", String(params.page || 1));
  qs.set("limit", String(params.limit || 25));
  return adminFetch<{ items: Array<Record<string, unknown>>; pagination?: Record<string, number> }>(
    `/revenue/${kind}?${qs.toString()}`,
  );
};

export const generateIdempotencyKey = (prefix: string): string => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
};

export interface FinancialActionOptions {
  stepUpToken?: string;
  idempotencyKey?: string;
}

export interface FinancialActionResult {
  operationId?: string;
  status?: string;
  reconcileRequired?: boolean;
  message?: string;
  [key: string]: unknown;
}

export const refundPayment = (
  id: string,
  source: "event" | "gym_payment",
  reason: string,
  amount?: number,
  options?: FinancialActionOptions,
) => {
  const headers: Record<string, string> = {
    "Idempotency-Key": options?.idempotencyKey || generateIdempotencyKey("refund"),
  };
  if (options?.stepUpToken) headers["X-Admin-Step-Up-Token"] = options.stepUpToken;
  return adminFetch<FinancialActionResult>(`/revenue/payments/${encodeURIComponent(id)}/refund`, {
    method: "POST",
    headers,
    body: JSON.stringify({ source, reason, ...(amount !== undefined ? { amount } : {}) }),
  });
};

export const releasePayout = (
  id: string,
  releaseReference: string,
  reason: string,
  options?: FinancialActionOptions,
) => {
  const headers: Record<string, string> = {
    "Idempotency-Key": options?.idempotencyKey || generateIdempotencyKey("payout"),
  };
  if (options?.stepUpToken) headers["X-Admin-Step-Up-Token"] = options.stepUpToken;
  return adminFetch<FinancialActionResult>(`/revenue/payouts/${encodeURIComponent(id)}/release`, {
    method: "POST",
    headers,
    body: JSON.stringify({ releaseReference, reason }),
  });
};

export const runBatchPayouts = (
  reason: string,
  releaseReferencePrefix = "BATCH-UTR",
  options?: FinancialActionOptions,
) => {
  const headers: Record<string, string> = {
    "Idempotency-Key": options?.idempotencyKey || generateIdempotencyKey("batch_payout"),
  };
  if (options?.stepUpToken) headers["X-Admin-Step-Up-Token"] = options.stepUpToken;
  return adminFetch<FinancialActionResult>("/revenue/payouts/run", {
    method: "POST",
    headers,
    body: JSON.stringify({ releaseReferencePrefix, reason }),
  });
};

export const verifyBankAccount = (
  id: string,
  ownerType: "business" | "trainer",
  status: "VERIFIED" | "FAILED",
  reason: string,
  options?: Pick<FinancialActionOptions, "stepUpToken">,
) =>
  adminFetch<Record<string, unknown>>(`/revenue/bank-accounts/${encodeURIComponent(id)}/verify`, {
    method: "POST",
    headers: options?.stepUpToken ? { "X-Admin-Step-Up-Token": options.stepUpToken } : undefined,
    body: JSON.stringify({ ownerType, status, reason }),
  });

export const fetchPromotions = (q?: string) =>
  adminFetch<{
    campaigns: Array<Record<string, unknown>>;
    offers: Array<Record<string, unknown>>;
    gymCoupons: Array<Record<string, unknown>>;
  }>(`/revenue/promotions${q ? `?q=${encodeURIComponent(q)}` : ""}`);

export const createPromoCampaign = (body: Record<string, unknown>) =>
  adminFetch<Record<string, unknown>>("/revenue/promotions/campaigns", {
    method: "POST",
    body: JSON.stringify(body),
  });

export const createPromoOffer = (body: Record<string, unknown>) =>
  adminFetch<Record<string, unknown>>("/revenue/promotions/offers", {
    method: "POST",
    body: JSON.stringify(body),
  });

export const pausePromoCampaign = (id: string, reason?: string) =>
  adminFetch(`/revenue/promotions/campaigns/${encodeURIComponent(id)}/pause`, {
    method: "POST",
    body: JSON.stringify({ reason: reason || "Paused from admin console" }),
  });

// =========================================================================
// Operations & Reports (A-11, A-12)
// =========================================================================
export const fetchOpsReports = (params: { status?: string; q?: string; limit?: number } = {}) => {
  const qs = new URLSearchParams();
  if (params.status) qs.set("status", params.status);
  if (params.q) qs.set("q", params.q);
  if (params.limit) qs.set("limit", String(params.limit));
  return adminFetch<{ items: Array<Record<string, unknown>>; pagination?: Record<string, number> }>(
    `/operations/reports?${qs.toString()}`,
  );
};

export const actionOpsReport = (
  id: string,
  action: "review" | "escalate" | "resolve" | "dismiss",
  reason: string,
  resolutionAction?: string,
) =>
  adminFetch(`/operations/reports/${encodeURIComponent(id)}/action`, {
    method: "POST",
    body: JSON.stringify({ action, reason, ...(resolutionAction ? { resolutionAction } : {}) }),
  });

export const fetchDisputes = () =>
  adminFetch<{ items: Array<Record<string, unknown>> }>("/operations/disputes");

export const fetchSupportTickets = () =>
  adminFetch<{ items: Array<Record<string, unknown>> }>("/operations/support");

export const fetchConsentRecords = () =>
  adminFetch<{ items: Array<Record<string, unknown>> }>("/operations/consent");

export const fetchWhatsappOps = (
  kind: "automations" | "templates" | "delivery-logs" | "credit-ledger",
) => adminFetch<{ items: Array<Record<string, unknown>> }>(`/operations/whatsapp/${kind}`);

export const fetchWebhooks = () =>
  adminFetch<{ items: Array<Record<string, unknown>> }>("/operations/webhooks");

export const retryWebhook = (id: string) =>
  adminFetch(`/operations/webhooks/${encodeURIComponent(id)}/retry`, { method: "POST" });

export const fetchJobsHealth = () => adminFetch<Record<string, unknown>>("/operations/jobs");

export interface NotificationOpsStats {
  totalSent: number;
  readCount: number;
  unreadCount: number;
  dismissedCount: number;
  openRatePct: number;
  audiences: {
    all: number;
    active_30d: number;
    paid: number;
    businesses: number;
    trainers: number;
  };
  recentBroadcasts: Array<Record<string, unknown>>;
}

export const fetchNotificationStats = () =>
  adminFetch<NotificationOpsStats>("/operations/notifications/stats");

export const sendAdminBroadcast = (body: {
  channel: "Push" | "Email" | "In-app";
  title: string;
  message: string;
  audience: "all" | "active_30d" | "paid" | "businesses" | "trainers";
  deepLink?: string;
}) =>
  adminFetch<{ recipientCount: number; deliveredCount: number; channel: string; audience: string }>(
    "/operations/notifications/broadcast",
    {
      method: "POST",
      body: JSON.stringify(body),
    },
  );

export const fetchAdminSettings = async (): Promise<Record<string, unknown>> => {
  const res = await adminFetch<Record<string, unknown>>("/settings");
  const nested = res?.settings;
  return nested && typeof nested === "object" ? (nested as Record<string, unknown>) : res;
};

export const updateAdminSettings = async (
  updates: Record<string, unknown>,
): Promise<Record<string, unknown>> => {
  const res = await adminFetch<Record<string, unknown>>("/settings", {
    method: "PUT",
    body: JSON.stringify(updates),
  });
  const nested = res?.settings;
  return nested && typeof nested === "object" ? (nested as Record<string, unknown>) : res;
};

/** Triggers a client-side file download for an in-memory Blob and releases its object URL. */
export function downloadBlobAsFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export async function downloadReportCsv(
  type: "users" | "events" | "subscriptions" | "businesses" | "executive_summary",
  from?: string,
  to?: string,
  _retried = false,
): Promise<void> {
  const qs = new URLSearchParams({ format: "csv" });
  if (from) qs.set("from", from);
  if (to) qs.set("to", to);

  const res = await fetch(`${ADMIN_API_BASE_URL}/api/v1/admin/reports/${type}?${qs.toString()}`, {
    credentials: "include",
    headers: inMemoryToken ? { Authorization: `Bearer ${inMemoryToken}` } : {},
  });
  if (res.status === 401 && !_retried && inMemoryToken) {
    const refreshed = await tryRefreshAdminSession();
    if (refreshed) {
      return downloadReportCsv(type, from, to, true);
    }
    setAdminSession(null, null, null);
  }
  if (!res.ok) {
    throw new AdminApiError(`Failed to export ${type} report (${res.status})`, res.status);
  }
  const blob = await res.blob();
  downloadBlobAsFile(blob, `stron_${type}_report.csv`);
}

// =========================================================================
// Auth Sessions, MFA Step-Up & Admin Team (Sam S-03..S-08)
// =========================================================================
export const fetchOwnAdminSessions = () =>
  adminFetch<{ sessions: Array<Record<string, unknown>> }>("/auth/sessions");

export const revokeOwnAdminSession = (sessionId: string) =>
  adminFetch(`/auth/sessions/${encodeURIComponent(sessionId)}`, { method: "DELETE" });

export const revokeOtherOwnAdminSessions = () =>
  adminFetch("/auth/sessions/revoke-others", { method: "POST" });

export const logoutAllAdminSessions = () =>
  adminFetch("/auth/logout-all", { method: "POST" });

export interface MfaStatusData {
  enabled: boolean;
  status: string;
  enrolledAt?: string | null;
  lastVerifiedAt?: string | null;
  remainingRecoveryCodesCount?: number;
}

export interface MfaEnrollInitData {
  otpauthUri?: string;
  manualEntryKey?: string;
  expiresAt?: string;
  otpauthUrl?: string;
  secret?: string;
}

export const fetchMfaStatus = () =>
  adminFetch<MfaStatusData>("/auth/mfa/status");

export const initiateStepUpChallenge = (action: string) =>
  adminFetch<{
    stepUpRequired?: boolean;
    required?: boolean;
    challengeToken?: string;
    expiresAt?: string;
    expiresIn?: number;
    action?: string;
  }>("/auth/mfa/step-up/initiate", {
    method: "POST",
    body: JSON.stringify({ action }),
  });

export const verifyStepUpChallenge = (challengeToken: string, input: string) => {
  const trimmed = input.trim();
  const payload = /^\d{6}$/.test(trimmed)
    ? { challengeToken, code: trimmed }
    : { challengeToken, recoveryCode: trimmed };
  return adminFetch<{ stepUpToken: string; expiresIn?: number; expiresAt?: string }>(
    "/auth/mfa/step-up/verify",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
};

export const fetchAdminTeam = (params: { q?: string; role?: string; page?: number; limit?: number } = {}) => {
  const qs = new URLSearchParams();
  if (params.q) qs.set("q", params.q);
  if (params.role) qs.set("role", params.role);
  qs.set("page", String(params.page || 1));
  qs.set("limit", String(params.limit || 25));
  return adminFetch<{ admins: Array<Record<string, unknown>>; pagination: Record<string, number> }>(
    `/admins?${qs.toString()}`,
  );
};

export const inviteAdminAccount = (body: { name: string; email: string; role: string }) =>
  adminFetch<Record<string, unknown>>("/admins/invite", {
    method: "POST",
    body: JSON.stringify(body),
  });

export const fetchAdminInvitations = () =>
  adminFetch<{ invitations: Array<Record<string, unknown>> }>("/admins/invitations");

export const revokeAdminInvitation = (id: string) =>
  adminFetch(`/admins/invitations/${encodeURIComponent(id)}`, { method: "DELETE" });

export const resendAdminInvitation = (id: string) =>
  adminFetch(`/admins/invitations/${encodeURIComponent(id)}/resend`, { method: "POST" });

export const updateAdminAccountRole = (
  id: string,
  role: string,
  reason: string,
  stepUpToken?: string,
) =>
  adminFetch(`/admins/${encodeURIComponent(id)}/role`, {
    method: "PATCH",
    headers: stepUpToken ? { "X-Admin-Step-Up-Token": stepUpToken } : undefined,
    body: JSON.stringify({ role, reason }),
  });

export const updateAdminAccountStatus = (
  id: string,
  isActive: boolean,
  reason: string,
  stepUpToken?: string,
) =>
  adminFetch(`/admins/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    headers: stepUpToken ? { "X-Admin-Step-Up-Token": stepUpToken } : undefined,
    body: JSON.stringify({ isActive, reason }),
  });

export const fetchAuditLogs = (params: {
  page?: number;
  limit?: number;
  action?: string;
  resource?: string;
  adminEmail?: string;
} = {}) => {
  const qs = new URLSearchParams();
  qs.set("page", String(params.page || 1));
  qs.set("limit", String(params.limit || 25));
  if (params.action) qs.set("action", params.action);
  if (params.resource) qs.set("resource", params.resource);
  if (params.adminEmail) qs.set("adminEmail", params.adminEmail);
  return adminFetch<{ items: Array<Record<string, unknown>>; pagination: Record<string, number> }>(
    `/audit-logs?${qs.toString()}`,
  );
};

// =========================================================================
// Governance, Roles, Platform Flags, Company Settings, Impersonation & Drilldown
// =========================================================================
export interface AdminRoleSummary {
  role: string;
  label: string;
  description: string;
  permissions: string[];
  permissionCount: number;
  isProtected: boolean;
  memberCount: number;
  activeMembers: number;
  updatedAt?: string | null;
  updatedBy?: string;
}

export const fetchAdminRoles = () =>
  adminFetch<{ roles: AdminRoleSummary[]; availablePermissions: string[] }>("/roles");

export const updateAdminRolePermissions = (
  role: string,
  permissions: string[],
  reason: string,
  stepUpToken?: string,
) =>
  adminFetch<AdminRoleSummary>(`/roles/${encodeURIComponent(role)}`, {
    method: "PATCH",
    headers: stepUpToken ? { "X-Admin-Step-Up-Token": stepUpToken } : undefined,
    body: JSON.stringify({ permissions, reason }),
  });

export const fetchFeatureFlags = () =>
  adminFetch<{ items: Array<Record<string, unknown>> }>("/platform/feature-flags");

export const createFeatureFlag = (body: {
  key: string;
  name: string;
  description?: string;
  environment?: "production" | "staging" | "internal";
  target?: string;
  rolloutPct?: number;
  enabled?: boolean;
}) =>
  adminFetch<Record<string, unknown>>("/platform/feature-flags", {
    method: "POST",
    body: JSON.stringify(body),
  });

export const updateFeatureFlag = (key: string, updates: Record<string, unknown>) =>
  adminFetch<Record<string, unknown>>(`/platform/feature-flags/${encodeURIComponent(key)}`, {
    method: "PATCH",
    body: JSON.stringify(updates),
  });

export const fetchRemoteConfig = () =>
  adminFetch<{ items: Array<Record<string, unknown>>; raw: Record<string, unknown> }>(
    "/platform/remote-config",
  );

export const updateRemoteConfig = (updates: Record<string, unknown>) =>
  adminFetch<{ items: Array<Record<string, unknown>>; raw: Record<string, unknown> }>(
    "/platform/remote-config",
    { method: "PATCH", body: JSON.stringify(updates) },
  );

export const fetchAppVersions = () =>
  adminFetch<{ overall: string; items: Array<Record<string, unknown>> }>("/platform/app-versions");

export const fetchCompanySettings = () =>
  adminFetch<{
    sections: Record<string, Record<string, string | number | boolean>>;
    updatedBy: string;
    updatedAt?: string;
  }>("/settings/company");

export const updateCompanySettingsSection = (
  section: string,
  fields: Record<string, string | number | boolean>,
  reason?: string,
) =>
  adminFetch<{
    sections: Record<string, Record<string, string | number | boolean>>;
    updatedBy: string;
    updatedAt?: string;
  }>(`/settings/company/${encodeURIComponent(section)}`, {
    method: "PUT",
    body: JSON.stringify({ fields, ...(reason ? { reason } : {}) }),
  });

export const fetchImpersonations = () =>
  adminFetch<{ items: Array<Record<string, unknown>>; pagination?: Record<string, number> }>(
    "/impersonations",
  );

export const startImpersonation = (
  targetUid: string,
  reason: string,
  durationMinutes = 15,
  stepUpToken?: string,
) =>
  adminFetch<{ session: Record<string, unknown>; targetProfile: Record<string, unknown> }>(
    "/impersonations",
    {
      method: "POST",
      headers: stepUpToken ? { "X-Admin-Step-Up-Token": stepUpToken } : undefined,
      body: JSON.stringify({ targetUid, reason, durationMinutes }),
    },
  );

export const revokeImpersonation = (
  id: string,
  reason = "Ended via console",
  stepUpToken?: string,
) =>
  adminFetch(`/impersonations/${encodeURIComponent(id)}/revoke`, {
    method: "POST",
    headers: stepUpToken ? { "X-Admin-Step-Up-Token": stepUpToken } : undefined,
    body: JSON.stringify({ reason }),
  });

export const fetchPlatformPlans = () =>
  adminFetch<{ items: Array<Record<string, unknown>> }>("/revenue/plans");

export const fetchEventDetails = (key: string) =>
  adminFetch<{
    event: Record<string, unknown>;
    participants: Array<Record<string, unknown>>;
    checkins: Array<Record<string, unknown>>;
    totalParticipants: number;
  }>(`/events/${encodeURIComponent(key)}`);

export const fetchUserDetails = (uid: string) =>
  adminFetch<{ user: Record<string, unknown> }>(`/users/${encodeURIComponent(uid)}`);

export const fetchUserWorkspaceTabs = (uid: string) =>
  adminFetch<Record<string, unknown>>(`/users/${encodeURIComponent(uid)}/workspace`);

export const grantEntitlement = (body: {
  userId?: string;
  businessId?: string;
  source?: "complimentary" | "promo" | "support";
  days?: number;
  reason?: string;
}, idempotencyKey?: string) =>
  adminFetch("/entitlements/grant", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey || generateIdempotencyKey("ent_grant") },
    body: JSON.stringify(body),
  });

export const revokeEntitlement = (body: {
  userId?: string;
  businessId?: string;
  reason?: string;
}, idempotencyKey?: string) =>
  adminFetch("/entitlements/revoke", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey || generateIdempotencyKey("ent_revoke") },
    body: JSON.stringify(body),
  });

export const fetchEntitlementTimeline = (userId: string) =>
  adminFetch<Record<string, unknown>>(
    `/entitlements/timeline?userId=${encodeURIComponent(userId)}`,
  );

export const createOpsDispute = (body: Record<string, unknown>) =>
  adminFetch("/operations/disputes", { method: "POST", body: JSON.stringify(body) });

export const updateOpsDispute = (id: string, status: string, resolutionNote?: string) =>
  adminFetch(`/operations/disputes/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ status, ...(resolutionNote ? { resolutionNote } : {}) }),
  });

export const createOpsSupportTicket = (body: Record<string, unknown>) =>
  adminFetch("/operations/support", { method: "POST", body: JSON.stringify(body) });

export const updateOpsSupportTicket = (
  id: string,
  updates: { status?: string; assignedAdmin?: string; resolutionNote?: string },
) =>
  adminFetch(`/operations/support/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(updates),
  });

export const adjustWhatsappCredits = (body: {
  businessId: string;
  type: "CREDIT" | "DEBIT";
  amount: number;
  reason: string;
}) =>
  adminFetch("/operations/whatsapp/credit-ledger/adjust", {
    method: "POST",
    body: JSON.stringify(body),
  });

export const sendAdminTestNotification = (body: {
  token: string;
  title: string;
  body: string;
  imageUrl?: string;
}) =>
  adminFetch<{ success?: boolean; message?: string }>("/notifications/send-test", {
    method: "POST",
    body: JSON.stringify(body),
  });

// =========================================================================
// Admin Lifecycle, Self-Security, Settings Rollback & Product/Ops Creation
// =========================================================================
export const changeAdminPassword = (currentPassword: string, newPassword: string) =>
  adminFetch<{ message?: string }>("/auth/change-password", {
    method: "POST",
    body: JSON.stringify({ currentPassword, newPassword }),
  });

export const forgotAdminPassword = (email: string) =>
  adminFetch<{ message?: string }>("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });

export const resetAdminPassword = (token: string, newPassword: string) =>
  adminFetch<{ message?: string }>("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ token, newPassword }),
  });

export const acceptAdminInvite = (body: { token: string; password: string; name?: string }) =>
  adminFetch<{ admin: Record<string, unknown> }>("/admins/accept-invite", {
    method: "POST",
    body: JSON.stringify(body),
  });

export const initiateMfaEnroll = (password: string) =>
  adminFetch<MfaEnrollInitData>("/auth/mfa/enroll/initiate", {
    method: "POST",
    body: JSON.stringify({ password }),
  });

export const verifyMfaEnroll = (code: string) =>
  adminFetch<{ recoveryCodes?: string[]; enabled?: boolean }>("/auth/mfa/enroll/verify", {
    method: "POST",
    body: JSON.stringify({ code }),
  });

export const reenrollMfa = (password: string, code: string) =>
  adminFetch<MfaEnrollInitData & { recoveryCodes?: string[] }>("/auth/mfa/reenroll", {
    method: "POST",
    body: JSON.stringify({ password, code }),
  });

export const regenerateMfaRecoveryCodes = (code: string) =>
  adminFetch<{ recoveryCodes?: string[] }>("/auth/mfa/recovery-codes/regenerate", {
    method: "POST",
    body: JSON.stringify({ code }),
  });

export const disableMfa = (body: { password: string; code?: string; recoveryCode?: string }) =>
  adminFetch<{ disabled?: boolean }>("/auth/mfa/disable", {
    method: "POST",
    body: JSON.stringify(body),
  });

export const deleteAdminAccount = (id: string, reason?: string, stepUpToken?: string) =>
  adminFetch(`/admins/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: stepUpToken ? { "X-Admin-Step-Up-Token": stepUpToken } : undefined,
    body: JSON.stringify(reason ? { reason } : {}),
  });

export const resetTargetAdminPassword = (id: string, stepUpToken?: string) =>
  adminFetch<{ resetToken?: string; expiresAt?: string; message?: string }>(
    `/admins/${encodeURIComponent(id)}/reset-password`,
    {
      method: "POST",
      headers: stepUpToken ? { "X-Admin-Step-Up-Token": stepUpToken } : undefined,
    },
  );

export const resetTargetAdminMfa = (id: string, reason: string, stepUpToken?: string) =>
  adminFetch<{ message?: string }>(`/admins/${encodeURIComponent(id)}/mfa/reset`, {
    method: "POST",
    headers: stepUpToken ? { "X-Admin-Step-Up-Token": stepUpToken } : undefined,
    body: JSON.stringify({ reason }),
  });

export const fetchTargetAdminSessions = (id: string) =>
  adminFetch<{ sessions: Array<Record<string, unknown>> }>(`/admins/${encodeURIComponent(id)}/sessions`);

export const revokeTargetAdminSession = (id: string, sessionId: string) =>
  adminFetch(`/admins/${encodeURIComponent(id)}/sessions/${encodeURIComponent(sessionId)}`, {
    method: "DELETE",
  });

export const fetchSettingsHistory = (page = 1, limit = 25) =>
  adminFetch<{ history: Array<Record<string, unknown>>; pagination?: Record<string, number> }>(
    `/settings/history?page=${page}&limit=${limit}`,
  );

export const rollbackAdminSettings = (
  targetVersion: number,
  version: number,
  reason: string,
  stepUpToken?: string,
) =>
  adminFetch<Record<string, unknown>>("/settings/rollback", {
    method: "POST",
    headers: stepUpToken ? { "X-Admin-Step-Up-Token": stepUpToken } : undefined,
    body: JSON.stringify({ targetVersion, version, reason }),
  });

export const createContentBanner = (body: {
  title: string;
  type: "Banner" | "Announcement" | "Education" | "Promotion";
  audience?: string;
  scheduleAt?: string | null;
  status?: "draft" | "scheduled" | "published";
  imageUrl?: string | null;
  linkUrl?: string | null;
}) =>
  adminFetch<Record<string, unknown>>("/product/content", {
    method: "POST",
    body: JSON.stringify(body),
  });

export const createExerciseItem = (body: {
  name: string;
  category: string;
  muscleGroup: string;
  equipment?: string;
  type?: "strength" | "speed";
  notes?: string | null;
}) =>
  adminFetch<Record<string, unknown>>("/product/exercises", {
    method: "POST",
    body: JSON.stringify(body),
  });

export const createChallengeMatch = (body: {
  challengeType: "face_off" | "king_of_hill";
  eventKey: string;
  participantUids: string[];
  includeBot?: boolean;
  botTargetSteps?: number;
}) =>
  adminFetch<Record<string, unknown>>("/product/challenges", {
    method: "POST",
    body: JSON.stringify(body),
  });

export const updateCouponStatus = (id: string, status: "ACTIVE" | "INACTIVE", reason: string) =>
  adminFetch<Record<string, unknown>>(`/revenue/promotions/coupons/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status, reason }),
  });

export const updateOfferStatus = (id: string, status: "ACTIVE" | "INACTIVE", reason: string) =>
  adminFetch<Record<string, unknown>>(`/revenue/promotions/offers/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status, reason }),
  });

export const createOpsReportCase = (body: {
  category: "Fraud" | "Event issue" | "Harassment" | "Review issue" | "Abuse" | "Other";
  reporterUid: string;
  targetType: "user" | "business" | "event" | "post" | "review";
  targetId: string;
  priority?: "Low" | "Medium" | "High" | "Critical";
  evidenceNotes?: string;
}) =>
  adminFetch<Record<string, unknown>>("/operations/reports", {
    method: "POST",
    body: JSON.stringify(body),
  });

export const fetchPrivacyRequests = (params: { status?: string; q?: string; page?: number; limit?: number } = {}) => {
  const qs = new URLSearchParams();
  if (params.status) qs.set("status", params.status);
  if (params.q) qs.set("q", params.q);
  qs.set("page", String(params.page || 1));
  qs.set("limit", String(params.limit || 25));
  return adminFetch<{
    items: Array<Record<string, unknown>>;
    summary?: { pendingCount?: number; total?: number };
    pagination?: Record<string, number>;
  }>(`/operations/privacy-requests?${qs.toString()}`);
};

export const createPrivacyRequest = (body: {
  type: "export" | "deletion";
  uid: string;
  email?: string;
  reason: string;
}) =>
  adminFetch<Record<string, unknown>>("/operations/privacy-requests", {
    method: "POST",
    body: JSON.stringify(body),
  });

export const updatePrivacyRequest = (
  id: string,
  status: "pending" | "in_progress" | "completed" | "rejected",
  resolutionNote: string,
) =>
  adminFetch<Record<string, unknown>>(`/operations/privacy-requests/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ status, resolutionNote }),
  });

export const fetchCurrentAdmin = async () => {
  const res = await adminFetch<{ admin?: AdminUserProfile }>("/auth/me");
  if (res?.admin && inMemoryToken) {
    setAdminSession(inMemoryToken, res.admin);
  }
  return res;
};

export const fetchPendingEvents = (page = 1, limit = 50) =>
  adminFetch<{ events: Array<Record<string, unknown>>; pagination?: Record<string, number> }>(
    `/events/pending?page=${page}&limit=${limit}`,
  );

export const fetchChallengeDetails = (id: string, page = 1, limit = 25) =>
  adminFetch<Record<string, unknown>>(
    `/product/challenges/${encodeURIComponent(id)}?page=${page}&limit=${limit}`,
  );

export const previewSegment = (
  rules: Array<{ field: string; operator?: string; value: unknown }>,
) =>
  adminFetch<{ matchedCount: number; sample?: Array<Record<string, unknown>> }>(
    "/segments/preview",
    {
      method: "POST",
      body: JSON.stringify({ rules }),
    },
  );

export const fetchSegmentMembers = (id: string, page = 1, limit = 25) =>
  adminFetch<{
    items: Array<Record<string, unknown>>;
    pagination?: Record<string, number>;
  }>(`/segments/${encodeURIComponent(id)}/members?page=${page}&limit=${limit}`);

export const deletePromoOffer = (id: string, reason = "Deleted from coupons console") =>
  adminFetch<{ mode: "deleted" | "deactivated"; id?: string }>(
    `/revenue/promotions/offers/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
      body: JSON.stringify({ reason }),
    },
  );

export const exportPrivacyRequestBundle = (id: string) =>
  adminFetch<{
    exportedAt: string;
    requestId: string;
    uid: string;
    bundle: Record<string, unknown>;
  }>(`/operations/privacy-requests/${encodeURIComponent(id)}/export`);

export const fetchAdminById = (id: string) =>
  adminFetch<{ admin: Record<string, unknown>; activeSessionCount?: number; sessions?: Array<Record<string, unknown>> }>(
    `/admins/${encodeURIComponent(id)}`,
  );

export const fetchVerificationHistory = (type: string, id: string) =>
  adminFetch<Array<Record<string, unknown>> | { history?: Array<Record<string, unknown>>; logs?: Array<Record<string, unknown>> }>(
    `/verifications/${encodeURIComponent(type)}/${encodeURIComponent(id)}/history`,
  );

export type WebCatalogEntityType = "event" | "partner" | "plan";

export interface WebCatalogOverview {
  exclusions: {
    eventCount: number;
    partnerCount: number;
    planCount: number;
    totalActive: number;
  };
  partners: {
    total: number;
    visible: number;
    hidden: number;
    gyms: number;
    clubs: number;
    pendingSanitize: number;
  };
  webSummary?: {
    eventsTotal: number;
    eventsVisible: number;
    dbEvents: number;
    workshops: number;
    curatedEvents: number;
    registeredGymsTotal: number;
    registeredGymsVisible: number;
    plansTotal: number;
    plansVisible: number;
  };
}

export interface WebCatalogExclusionItem {
  _id: string;
  entityType: WebCatalogEntityType;
  targetValue: string;
  normalizedKey: string;
  exact: boolean;
  action: "hide" | "delete";
  reason?: string;
  isActive: boolean;
  addedBy: string;
  restoredBy?: string;
  restoredAt?: string;
  updatedAt?: string;
}

export interface WebPartnerDirectoryItem {
  _id: string;
  id: string;
  slugId: string;
  name: string;
  category: string;
  kind: "gym" | "club";
  location: string;
  address: string;
  locality: string;
  city: string;
  cityName: string;
  status: "Open" | "Closed";
  rating: number | null;
  reviewCount: number | null;
  isHidden: boolean;
  openHours?: { today?: string; afternoon?: string; general?: string };
  contact?: { phone?: string; whatsapp?: string; mapUrl?: string; website?: string };
  updatedAt?: string;
}

export const fetchWebCatalogOverview = () =>
  adminFetch<WebCatalogOverview>("/web-catalog/overview");

export const fetchWebCatalogExclusions = (params?: {
  entityType?: "all" | WebCatalogEntityType;
  includeInactive?: boolean;
  q?: string;
}) => {
  const qs = new URLSearchParams();
  if (params?.entityType) qs.set("entityType", params.entityType);
  if (params?.includeInactive) qs.set("includeInactive", "true");
  if (params?.q) qs.set("q", params.q);
  const s = qs.toString();
  return adminFetch<{ items: WebCatalogExclusionItem[]; count: number }>(
    `/web-catalog/exclusions${s ? `?${s}` : ""}`,
  );
};

export const excludeWebCatalogItem = (payload: {
  entityType: WebCatalogEntityType;
  targetValue: string;
  exact?: boolean;
  action?: "hide" | "delete";
  reason?: string;
}) =>
  adminFetch<{
    exclusion: WebCatalogExclusionItem;
    matchedPartners: number;
    matchedNames: string[];
  }>("/web-catalog/exclusions", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const restoreWebCatalogItem = (id: string) =>
  adminFetch<{ exclusion: WebCatalogExclusionItem; restoredPartners: number }>(
    `/web-catalog/exclusions/${encodeURIComponent(id)}/restore`,
    { method: "POST" },
  );

export const fetchWebPartnerDirectory = (params?: {
  q?: string;
  city?: string;
  kind?: "all" | "gym" | "club";
  visibility?: "all" | "visible" | "hidden";
  page?: number;
  limit?: number;
}) => {
  const qs = new URLSearchParams();
  if (params?.q) qs.set("q", params.q);
  if (params?.city) qs.set("city", params.city);
  if (params?.kind) qs.set("kind", params.kind);
  if (params?.visibility) qs.set("visibility", params.visibility);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  const s = qs.toString();
  return adminFetch<{
    items: WebPartnerDirectoryItem[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }>(`/web-catalog/partners${s ? `?${s}` : ""}`);
};

function chunkCsvLines(csvText: string, headerPrefix: string, maxBytes = 60_000): string[] {
  const lines = csvText.split(/\r?\n/);
  const headerIdx = lines.findIndex((l) => l.trimStart().startsWith(headerPrefix));
  const header = headerIdx >= 0 ? lines[headerIdx] : lines[0] || "";
  const bodyLines = lines.slice(headerIdx >= 0 ? headerIdx + 1 : 1).filter((l) => l.trim().length > 0);
  if (bodyLines.length === 0) return [];
  const chunks: string[] = [];
  let buf = header;
  for (const line of bodyLines) {
    if (buf.length + line.length + 1 > maxBytes && buf !== header) {
      chunks.push(buf);
      buf = header;
    }
    buf += `\n${line}`;
  }
  if (buf !== header) chunks.push(buf);
  return chunks;
}

export async function importWebPartnerCatalog(payload: {
  gymsCsv?: string;
  clubsCsv?: string;
  partnersJson?: Array<Record<string, unknown>>;
  mode?: "upsert" | "replace";
}): Promise<{
  parsedCount: number;
  insertedCount: number;
  updatedCount: number;
  deletedBeforeImport: number;
}> {
  let isFirstBatch = true;
  const totals = { parsedCount: 0, insertedCount: 0, updatedCount: 0, deletedBeforeImport: 0 };

  const sendBatch = async (body: {
    gymsCsv?: string;
    clubsCsv?: string;
    partnersJson?: Array<Record<string, unknown>>;
  }) => {
    const mode = isFirstBatch ? payload.mode || "upsert" : "upsert";
    isFirstBatch = false;
    const res = await adminFetch<{
      parsedCount: number;
      insertedCount: number;
      updatedCount: number;
      deletedBeforeImport: number;
    }>("/web-catalog/partners/import", {
      method: "POST",
      body: JSON.stringify({ ...body, mode }),
    });
    totals.parsedCount += res.parsedCount || 0;
    totals.insertedCount += res.insertedCount || 0;
    totals.updatedCount += res.updatedCount || 0;
    totals.deletedBeforeImport += res.deletedBeforeImport || 0;
  };

  if (payload.gymsCsv?.trim()) {
    for (const chunk of chunkCsvLines(payload.gymsCsv, "Name,")) {
      await sendBatch({ gymsCsv: chunk });
    }
  }
  if (payload.clubsCsv?.trim()) {
    for (const chunk of chunkCsvLines(payload.clubsCsv, "S.No.,")) {
      await sendBatch({ clubsCsv: chunk });
    }
  }
  if (payload.partnersJson && payload.partnersJson.length > 0) {
    for (let i = 0; i < payload.partnersJson.length; i += 60) {
      await sendBatch({ partnersJson: payload.partnersJson.slice(i, i + 60) });
    }
  }
  if (isFirstBatch) {
    throw new AdminApiError("No valid CSV or JSON partner rows found to import.", 400);
  }
  return totals;
}

export const toggleWebPartnerVisibility = (id: string, isHidden: boolean, reason?: string) =>
  adminFetch<WebPartnerDirectoryItem>(`/web-catalog/partners/${encodeURIComponent(id)}/visibility`, {
    method: "POST",
    body: JSON.stringify({ isHidden, reason }),
  });

export const deleteWebPartnerEntry = (id: string) =>
  adminFetch<{ deleted: boolean; slugId: string; name: string }>(
    `/web-catalog/partners/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );

export const sanitizeWebPartnerCatalog = (dryRun = false) =>
  adminFetch<{
    dryRun: boolean;
    totalScanned: number;
    updatedCount: number;
    cityFixes: number;
    ratingsCleared: number;
    imagesCleaned: number;
    hoursNormalized: number;
    sampleChanges: Array<{ slugId: string; name: string; city: string }>;
  }>("/web-catalog/partners/sanitize", {
    method: "POST",
    body: JSON.stringify({ dryRun }),
  });

export interface WebLiveCatalogItem {
  id: string;
  entityType: WebCatalogEntityType;
  name: string;
  secondary: string;
  city: string;
  status: string;
  isHiddenOnWeb: boolean;
  exclusionId: string | null;
}

export const fetchLiveWebCatalogItems = (params?: {
  entityType?: "all" | WebCatalogEntityType;
  q?: string;
  page?: number;
  limit?: number;
}) => {
  const qs = new URLSearchParams();
  if (params?.entityType) qs.set("entityType", params.entityType);
  if (params?.q) qs.set("q", params.q);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  const s = qs.toString();
  return adminFetch<{
    items: WebLiveCatalogItem[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }>(`/web-catalog/live-items${s ? `?${s}` : ""}`);
};

export const syncDefaultWebPartners = () =>
  adminFetch<{
    parsedCount: number;
    insertedCount: number;
    updatedCount: number;
    deletedBeforeImport: number;
  }>("/web-catalog/partners/sync-default", { method: "POST" });
