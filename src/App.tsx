import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  hasAdminSession,
  hasAdminPermission,
  hasAnyAdminPermission,
  bootstrapAdminSession,
  subscribeAdminSessionChange,
  loginAdmin,
  verifyAdminMfaLogin,
  logoutAdmin,
  getAdminProfile,
  fetchDashboardSummary,
  fetchDashboardTelemetry,
  fetchDashboardActivity,
  fetchDashboardHealth,
  fetchDashboardAlerts,
  type DashboardSummaryData,
  type DashboardTelemetryData,
  type DashboardActivityData,
  type DashboardHealthData,
  type DashboardAlertsData,
  type DashboardAlertItem,
  fetchGlobalSearch,
  fetchUsers,
  fetchUserCohort,
  banUser,
  unbanUser,
  deleteUser,
  fetchVerifications,
  approveVerification,
  rejectVerification,
  approveEvent,
  rejectEvent,
  fetchListingsAndPlans,
  pauseListingOrPlan,
  resumeListingOrPlan,
  deleteListingOrPlan,
  notifyListingCreator,
  fetchPromotions,
  createPromoCampaign,
  createPromoOffer,
  pausePromoCampaign,
  fetchOpsReports,
  actionOpsReport,
  downloadReportCsv,
  fetchNotificationStats,
  sendAdminBroadcast,
  type NotificationOpsStats,
  fetchAdminSettings,
  updateAdminSettings,
  fetchJobsHealth,
  fetchWebhooks,
  fetchAnalyticsDomain,
  fetchRevenueOverview,
  fetchRevenueList,
  fetchSegments,
  createSegment,
  deleteSegment,
  moderateProductEntity,
  releasePayout,
  verifyBankAccount,
  fetchAdminTeam,
  retryWebhook,
  updateOpsDispute,
  updateOpsSupportTicket,
  updateCouponStatus,
  updateOfferStatus,
  forgotAdminPassword,
  resetAdminPassword,
  acceptAdminInvite,
  fetchCurrentAdmin,
  previewSegment,
  fetchSegmentMembers,
  deletePromoOffer,
  fetchPendingEvents,
  fetchVerificationHistory,
} from "./lib/adminApi";
import { loadLiveDataPageRows, loadLiveDataPageResult, loadLiveModuleRows, loadLiveModuleMetrics, loadAnalyticsMetrics } from "./lib/adminMappers";
import { AdminTeamPanel } from "./features/governance/AdminTeamPanel";
import { AdminSecurityCenterPanel } from "./features/governance/AdminSecurityCenterPanel";
import { RolesMatrixPanel } from "./features/governance/RolesMatrixPanel";
import { PlatformControlPanel } from "./features/governance/PlatformControlPanel";
import { CompanySettingsPanel } from "./features/governance/CompanySettingsPanel";
import { LiveEntityDetailTabs } from "./features/governance/LiveEntityDetailTabs";
import { WebCatalogPanel } from "./features/governance/WebCatalogPanel";
import { ActionPromptModal, type LiveConsoleActionMode } from "./features/governance/ActionPromptModal";

type IconName =
  | "grid" | "users" | "box" | "wallet" | "shield" | "chart" | "settings"
  | "search" | "bell" | "help" | "chevron" | "arrow" | "more" | "filter"
  | "download" | "plus" | "check" | "alert" | "clock" | "activity" | "x"
  | "building" | "calendar" | "lock" | "spark" | "eye" | "maximize" | "minimize" | "info";

function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
    box: <><path d="m21 16-9 5-9-5V8l9-5 9 5z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/></>,
    wallet: <><rect x="2" y="5" width="20" height="15" rx="3"/><path d="M16 13h6M5 5V3h13v2"/></>,
    shield: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>,
    chart: <><path d="M3 3v18h18"/><path d="m7 16 4-5 4 3 5-8"/></>,
    settings: <><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1 1.56V21h-4v-.09a1.7 1.7 0 0 0-1-1.56 1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1H3v-4h.09a1.7 1.7 0 0 0 1.56-1 1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.56V3h4v.09a1.7 1.7 0 0 0 1 1.56 1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.4 9a1.7 1.7 0 0 0 1.56 1H21v4h-.09a1.7 1.7 0 0 0-1.51 1z"/></>,
    search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></>,
    help: <><circle cx="12" cy="12" r="9"/><path d="M9.7 9a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.3 1-1.3 2M12 17h.01"/></>,
    chevron: <path d="m8 10 4 4 4-4"/>, arrow: <path d="M5 12h14m-5-5 5 5-5 5"/>,
    more: <><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
    filter: <path d="M4 5h16M7 12h10M10 19h4"/>,
    download: <><path d="M12 3v12m-4-4 4 4 4-4"/><path d="M4 20h16"/></>,
    plus: <path d="M12 5v14M5 12h14"/>, check: <path d="m5 12 4 4L19 6"/>,
    alert: <><path d="M12 3 2 21h20L12 3z"/><path d="M12 9v5M12 18h.01"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    activity: <path d="M3 12h4l2-7 4 14 2-7h6"/>, x: <path d="m6 6 12 12M18 6 6 18"/>,
    building: <><path d="M4 21V5l8-3 8 3v16M9 21v-4h6v4"/><path d="M8 7h.01M12 7h.01M16 7h.01M8 11h.01M12 11h.01M16 11h.01"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
    lock: <><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></>,
    spark: <path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3z"/>,
    eye: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></>,
    maximize: <><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></>,
    minimize: <><path d="M4 14h6v6m10-10h-6V4m0 6 7-7M9 15l-7 7"/></>,
    info: <><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{paths[name]}</svg>;
}

const NAV_ITEM_PERMISSIONS: Record<string, string[]> = {
  Overview: ["dashboard:read"],
  Individuals: ["users:read"],
  Businesses: ["users:read"],
  Trainers: ["users:read"],
  Accounts: ["users:read"],
  "Customer Segments": ["users:read"],
  "Listings & Plans": ["listings:read"],
  "Web Catalog": ["listings:read"],
  "Social & Challenges": ["moderation:read"],
  "Training & Wellness": ["moderation:read"],
  Events: ["events:read"],
  "Partnerships & Requests": ["moderation:read"],
  "Content Library": ["moderation:read"],
  "Revenue Overview": ["finance:read"],
  "Plans & Subscriptions": ["finance:read"],
  Transactions: ["finance:read"],
  "Payouts & Banking": ["finance:read"],
  Promotions: ["offers:read", "finance:read"],
  "Action Queue": ["verifications:read", "moderation:read", "disputes:read", "support:read"],
  "Support Center": ["support:read"],
  Communications: ["notifications:write", "support:read"],
  "Service Health": ["dashboard:read"],
  Analytics: ["dashboard:read"],
  Reports: ["reports:read"],
  "Team & Access": ["admins:read", "roles:read"],
  Platform: ["settings:read"],
  "Security & Audit": ["audit:read"],
  "Company Settings": ["settings:read"],
};

const nav = [
  { section: "Home", icon: "grid", items: ["Overview"] },
  { section: "Users", icon: "users", items: ["Individuals", "Businesses", "Trainers", "Accounts", "Customer Segments"] },
  { section: "Product", icon: "box", items: ["Listings & Plans", "Web Catalog", "Social & Challenges", "Training & Wellness", "Events", "Partnerships & Requests", "Content Library"] },
  { section: "Revenue", icon: "wallet", items: ["Revenue Overview", "Plans & Subscriptions", "Transactions", "Payouts & Banking", "Promotions"] },
  { section: "Operations", icon: "shield", items: ["Action Queue", "Support Center", "Communications", "Service Health"] },
  { section: "Insights", icon: "chart", items: ["Analytics", "Reports"] },
  { section: "Administration", icon: "settings", items: ["Team & Access", "Platform", "Security & Audit", "Company Settings"] },
] as const;

const consolidatedRoutes: Record<string, string[]> = {
  "Customer Segments": ["Segments"],
  "Social & Challenges": ["Social Feed", "Friendships", "Challenges", "Leaderboards", "Reviews"],
  "Training & Wellness": ["Activity", "Training Programs", "Workout Sessions", "Training Assignments", "Diet Plans", "Exercise Library", "Performance Records", "Progress Media", "Weight & Body Metrics"],
  Events: ["Events", "Event Publishing", "Event Check-ins"],
  "Partnerships & Requests": ["Partnerships", "Plan Requests"],
  "Content Library": ["Content", "Message Templates"],
  "Revenue Overview": ["Business Overview", "Revenue Analytics", "Commerce Funnel"],
  "Plans & Subscriptions": ["Subscriptions", "Business Memberships"],
  Transactions: ["Orders", "Payments", "Refunds", "Disputes"],
  "Payouts & Banking": ["Payouts", "Bank Accounts"],
  Promotions: ["Coupons"],
  "Action Queue": ["Approvals", "Business Verification", "Listing Verification", "Plan Verification", "Verification", "Moderation", "Report Cases", "Disputes", "Consent & Permissions"],
  "Support Center": ["Support", "Impersonation"],
  Communications: ["Notifications", "WhatsApp Automations", "Business Broadcasts", "Message Templates", "Delivery Logs", "Credit Ledger"],
  "Service Health": ["System Health", "Integrations", "Webhooks", "Background Jobs"],
  Analytics: ["Product Analytics", "User Analytics", "Business Analytics", "Trainer Analytics", "Event Analytics", "Revenue Analytics", "Retention", "Funnels", "Cohorts"],
  Reports: ["Executive Summary", "Live Activity", "Alerts"],
  "Team & Access": ["Admin Team", "Roles & Permissions", "Sessions"],
  Platform: ["Feature Flags", "Remote Config", "App Versions", "Integrations", "Webhooks", "Background Jobs"],
  "Security & Audit": ["Security Center", "Audit Logs", "Sessions", "Impersonation"],
  "Company Settings": ["Company", "Branding", "Billing", "Communication", "Policies", "Data", "System"],
};

const consolidatedCopy: Record<string, string> = {
  "Customer Segments": "Build reusable customer audiences for analysis, communication, and controlled rollouts.",
  Individuals: "Track individual member acquisition growth, retention cohorts, and daily fitness activity usage patterns.",
  Businesses: "Track merchant business acquisition growth, plan activations, and daily member check-in usage patterns.",
  Trainers: "Track fitness trainer creator growth, certification rates, trainee coaching volume, and earnings.",
  "Listings & Plans": "Operate all active and in-active listings and plans with registrations, earnings, and creator notifications.",
  "Social & Challenges": "Oversee conversations, relationships, the four STRON challenge modes, rankings, and reviews.",
  "Training & Wellness": "Monitor fitness activity, coaching programs, assignments, nutrition, and member outcomes.",
  Events: "Operate the complete event lifecycle from publishing through completion.",
  "Partnerships & Requests": "Govern trainer-business proposals, revenue share splits, and private client plan requests.",
  "Content Library": "Control reusable product content and approved communication templates.",
  "Revenue Overview": "Understand recurring and transactional revenue, conversion, and company performance.",
  "Plans & Subscriptions": "Manage STRON subscriptions and customer memberships without duplicating creator offers.",
  Transactions: "Trace orders, payments, refunds, and disputes in one financial workspace.",
  "Payouts & Banking": "Review settlement readiness, bank verification, holds, and creator payouts.",
  Promotions: "Create and govern discount coupons given by STRON for its subscriptions, tracking redemptions and revenue lift.",
  "Action Queue": "One prioritized inbox for approvals, trust, moderation, consent, and disputes.",
  "Business Verification": "Review business registration, ownership identities, physical gym locations, and payout bank accounts.",
  "Listing Verification": "Verify creator-submitted workshops, athletic events, and fitness camps before public enrollment.",
  "Plan Verification": "Approve subscription plans, gym memberships, and trainer coaching tiers with transparent pricing and fair terms.",
  Verification: "One unified trust and verification console for businesses, event listings, and coach plans.",
  Approvals: "One high-trust operational and commercial approval queue across STRON.",
  "Support Center": "Resolve customer cases with consent-safe, fully audited support access.",
  Communications: "Create campaigns and automations, then monitor delivery and message credits.",
  "Service Health": "Monitor customer-impacting services, providers, webhooks, and background work.",
  Analytics: "Explore acquisition, engagement, retention, revenue, and ecosystem performance.",
  Reports: "Review owner briefings, live company activity, and exceptions requiring attention.",
  "Team & Access": "Manage administrators, roles, permissions, and privileged sessions.",
  Platform: "Safely control releases, configuration, integrations, and production jobs.",
  "Security & Audit": "Review security posture, privileged activity, sessions, and immutable audit history.",
  "Company Settings": "Manage company identity, policies, billing, data, and operating defaults.",
};

const datasets: Record<string, { columns: string[]; rows: string[][]; eyebrow?: string }> = {
  Accounts: { columns: ["Account", "Account ID", "Profiles", "Primary Profile", "Risk", "Status", "Created"], rows: [] },
  Individuals: { columns: ["Individual", "User UID", "Email / City", "Steps Today", "Best Steps", "Status", "Created"], rows: [] },
  Businesses: { columns: ["Business", "Business ID", "City", "Owner UID", "Members", "Verification", "Created"], rows: [] },
  Trainers: { columns: ["Trainer", "Trainer ID", "Location", "Experience", "Services", "Verification", "Created"], rows: [] },
  Users: { columns: ["User", "ID", "Profiles", "Primary Profile", "Risk", "Status", "Created"], rows: [] },
  Events: { columns: ["Event", "Key", "Organizer", "Format", "Participants", "Status", "Date"], rows: [] },
  "Report Cases": { columns: ["Case ID", "Category", "Reporter", "Target", "Priority", "Status", "Created"], rows: [] },
  "Admin Team": { columns: ["Admin", "Role", "Status", "Last Active", "MFA"], rows: [] },
  "Audit Logs": { columns: ["Time", "Admin", "Action", "Entity", "Target", "Result"], rows: [] },
};

function Button({ children, icon, tone = "default", onClick }: { children: ReactNode; icon?: IconName; tone?: "default" | "primary" | "danger" | "quiet"; onClick?: () => void }) {
  return <button className={`button ${tone}`} onClick={onClick}>{icon && <Icon name={icon} size={16}/>}<span>{children}</span></button>;
}

function Status({ children }: { children: ReactNode }) {
  const value = String(children).toLowerCase();
  const tone = /active|paid|approved|verified|healthy|success|enabled|published|live|completed|processed|delivered|redeemed|posted|matched|current/.test(value) ? "good" : /fail|critical|blocked|suspended|rejected|abandoned|mismatch|disputed/.test(value) ? "bad" : "warn";
  return <span className={`status ${tone}`}><i/>{children}</span>;
}

function Metric({ label, value, change, meta, icon, onClick }: { label: string; value: string; change?: string; meta?: string; icon?: IconName; onClick?: () => void }) {
  const numericChange = change ? parseFloat(change.replace(/[^0-9.-]/g, "")) : NaN;
  const isNegative = !Number.isNaN(numericChange) && numericChange < 0;
  return <div
    className="metric-card"
    onClick={onClick}
    style={onClick ? { cursor: "pointer" } : undefined}
    title={onClick ? `Open ${label}` : undefined}
  >
    <div className="metric-top"><span>{label}</span>{icon && <Icon name={icon} size={17}/>}</div>
    <div className="metric-value">{value}</div>
    {(change || meta) && (
      <div className="metric-change">
        {change && (
          <span style={isNegative ? { color: "#f87171" } : undefined}>
            {isNegative ? "↘" : "↗"} {change}
          </span>
        )}
        {change && !meta ? " vs last month" : null}
        {meta ? <span style={{ color: "var(--muted)", marginLeft: change ? 6 : 0 }}>{meta}</span> : null}
      </div>
    )}
  </div>;
}

function LineChart({
  compact = false,
  series,
  formatValue,
}: {
  compact?: boolean;
  series?: Array<{ label: string; v1: number; v2?: number }>;
  formatValue?: (v: number) => string;
  rangeLabel?: string;
}) {
  const points = series || [];
  if (points.length < 2) {
    return (
      <div className={`line-chart ${compact ? "compact" : ""}`} style={{ display: "flex", alignItems: "center", justifyContent: "center", color: "var(--muted)", fontSize: 12 }}>
        No telemetry data available for this range.
      </div>
    );
  }
  const vals1 = points.map((p) => Number(p.v1 || 0));
  const vals2 = points.map((p) => Number(p.v2 ?? 0));
  const hasSecondary = points.some((p) => p.v2 !== undefined);
  const rawMax = Math.max(1, ...vals1, ...(hasSecondary ? vals2 : [0]));
  const rawMin = Math.min(0, ...vals1, ...(hasSecondary ? vals2 : [0]));
  const range = rawMax - rawMin || 1;
  const W = 720;
  const H = 210;
  const topY = 20;
  const bottomY = 200;

  const toCoords = (vals: number[]) =>
    vals.map((v, i) => ({
      x: vals.length <= 1 ? W / 2 : (i / (vals.length - 1)) * W,
      y: bottomY - ((v - rawMin) / range) * (bottomY - topY),
    }));

  const p1 = toCoords(vals1);
  const p2 = hasSecondary ? toCoords(vals2) : [];
  const path1 = getBezierPath(p1, { minY: topY, maxY: bottomY });
  const area1 = p1.length > 0 ? `${path1} L ${p1[p1.length - 1].x.toFixed(1)} 210 L ${p1[0].x.toFixed(1)} 210 Z` : "";
  const path2 = hasSecondary ? getBezierPath(p2, { minY: topY, maxY: bottomY }) : "";

  const fmtAxis = formatValue || ((n: number) => (n >= 100000 ? `${(n / 1000).toFixed(0)}K` : n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(Math.round(n))));
  const yTicks = [rawMax, rawMin + range * 0.75, rawMin + range * 0.5, rawMin + range * 0.25, rawMin];
  const xStep = Math.max(1, Math.floor((points.length - 1) / 6));
  const xTicks = points.filter((_, idx) => idx === 0 || idx === points.length - 1 || idx % xStep === 0).slice(0, 7);

  return <div className={`line-chart ${compact ? "compact" : ""}`}>
    {!compact && <div className="chart-y">{yTicks.map((t, i) => <span key={i}>{fmtAxis(t)}</span>)}</div>}
    <svg viewBox="0 0 720 210" preserveAspectRatio="none">
      <defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#0788ff" stopOpacity=".35"/><stop offset="100%" stopColor="#0788ff" stopOpacity="0"/></linearGradient></defs>
      <path className="gridline" d="M0 20H720M0 65H720M0 110H720M0 155H720M0 200H720"/>
      {area1 && <path className="area" d={area1}/>}
      {path1 && <path className="primary-line" d={path1}/>}
      {!compact && path2 && <path className="secondary-line" d={path2}/>}
    </svg>
    {!compact && <div className="chart-x">{xTicks.map((p, i) => <span key={`${p.label}-${i}`}>{p.label}</span>)}</div>}
  </div>;
}

type TelemetryPoint = {
  date: string;
  shortDate: string;
  v1: number;
  v2: number;
};

type TelemetryGraphConfig = {
  id: "users" | "revenue" | "businesses";
  title: string;
  kicker: string;
  subtitle: string;
  line1Label: string;
  line2Label: string;
  line1Color: string;
  line2Color: string;
  line1ValueFormatted: string;
  line2ValueFormatted: string;
  line1Change: string;
  line2Change: string;
  scaleMode: "dual" | "shared";
  formatValue1: (v: number) => string;
  formatValue2: (v: number) => string;
  definition?: string;
  kpiStats: { label: string; value: string; sub?: string }[];
  data: TelemetryPoint[];
};

function getBezierPath(
  pts: { x: number; y: number }[],
  yBounds?: { minY: number; maxY: number },
): string {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  const clampY = (y: number) =>
    yBounds ? Math.min(yBounds.maxY, Math.max(yBounds.minY, y)) : y;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i === 0 ? 0 : i - 1];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = clampY(p1.y + (p2.y - p0.y) / 6);
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = clampY(p2.y - (p3.y - p1.y) / 6);
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function TelemetryDualChart({ config, expanded = false }: { config: TelemetryGraphConfig; expanded?: boolean }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const W = 600;
  const H = expanded ? 320 : 165;
  const padX = 14;
  const padY = 16;
  const bottomY = H - 20;

  const data = config.data;
  if (data.length === 0) {
    return (
      <div className={`chart-svg-wrap ${expanded ? "expanded" : ""}`} style={{ display: "flex", alignItems: "center", justifyContent: "center", color: "var(--muted)", fontSize: 12 }}>
        No telemetry points recorded for this period yet.
      </div>
    );
  }

  let min1 = 0, max1 = 1, min2 = 0, max2 = 1;

  if (config.scaleMode === "shared") {
    const allVals = data.flatMap((d) => [d.v1, d.v2]);
    const minAll = Math.min(...allVals);
    const maxAll = Math.max(...allVals) * 1.06;
    min1 = minAll > 0 ? minAll * 0.85 : 0; max1 = maxAll;
    min2 = min1; max2 = maxAll;
  } else {
    const rawMin1 = Math.min(...data.map((d) => d.v1));
    const rawMin2 = Math.min(...data.map((d) => d.v2));
    min1 = rawMin1 > 0 ? rawMin1 * 0.92 : 0;
    max1 = Math.max(...data.map((d) => d.v1)) * 1.05;
    min2 = rawMin2 > 0 ? rawMin2 * 0.90 : 0;
    max2 = Math.max(...data.map((d) => d.v2)) * 1.08;
  }

  const range1 = max1 - min1 || 1;
  const range2 = max2 - min2 || 1;

  const getPointX = (idx: number) =>
    data.length <= 1 ? W / 2 : padX + (idx / (data.length - 1)) * (W - 2 * padX);

  const pts1 = data.map((d, i) => ({
    x: getPointX(i),
    y: bottomY - ((d.v1 - min1) / range1) * (bottomY - padY),
  }));

  const pts2 = data.map((d, i) => ({
    x: getPointX(i),
    y: bottomY - ((d.v2 - min2) / range2) * (bottomY - padY),
  }));

  const path1 = getBezierPath(pts1, { minY: padY, maxY: bottomY });
  const path2 = getBezierPath(pts2, { minY: padY, maxY: bottomY });
  const area1 = pts1.length > 0 ? `${path1} L ${pts1[pts1.length - 1].x.toFixed(1)} ${bottomY} L ${pts1[0].x.toFixed(1)} ${bottomY} Z` : "";

  const gradId = `grad-${config.id}-${expanded ? "exp" : "compact"}`;

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (data.length <= 1) {
      setHoverIdx(0);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const idx = Math.min(data.length - 1, Math.max(0, Math.round(relX * (data.length - 1))));
    setHoverIdx(idx);
  };

  return (
    <div className={`chart-svg-wrap ${expanded ? "expanded" : ""}`}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={config.line1Color} stopOpacity={0.28} />
            <stop offset="100%" stopColor={config.line1Color} stopOpacity={0.0} />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines */}
        {[0.15, 0.42, 0.7, 0.98].map((ratio, i) => {
          const gy = padY + ratio * (bottomY - padY);
          return (
            <line
              key={i}
              x1={padX}
              y1={gy}
              x2={W - padX}
              y2={gy}
              stroke="#2c3038"
              strokeWidth="1"
              strokeDasharray="2 3"
            />
          );
        })}

        {/* Filled gradient area under line 1 */}
        {area1 && <path d={area1} fill={`url(#${gradId})`} />}

        {/* Line 2 (Secondary series) */}
        <path
          d={path2}
          fill="none"
          stroke={config.line2Color}
          strokeWidth={expanded ? 2.8 : 2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Line 1 (Primary series) */}
        <path
          d={path1}
          fill="none"
          stroke={config.line1Color}
          strokeWidth={expanded ? 3 : 2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Active hover crosshair & highlight dots */}
        {hoverIdx !== null && (
          <>
            <line
              x1={pts1[hoverIdx].x}
              y1={padY}
              x2={pts1[hoverIdx].x}
              y2={bottomY}
              className="chart-cursor-line"
            />
            <circle
              cx={pts1[hoverIdx].x}
              cy={pts1[hoverIdx].y}
              r={expanded ? 6 : 4.5}
              fill={config.line1Color}
              stroke="#131518"
              strokeWidth="2.5"
            />
            <circle
              cx={pts2[hoverIdx].x}
              cy={pts2[hoverIdx].y}
              r={expanded ? 6 : 4.5}
              fill={config.line2Color}
              stroke="#131518"
              strokeWidth="2.5"
            />
          </>
        )}
      </svg>

      {/* Floating tooltip */}
      {hoverIdx !== null && (
        <div
          className="chart-tooltip-bubble"
          style={{
            left: `${Math.min(84, Math.max(16, (pts1[hoverIdx].x / W) * 100))}%`,
          }}
        >
          <div className="chart-tooltip-date">{data[hoverIdx].date}</div>
          <div className="chart-tooltip-row">
            <span style={{ color: config.line1Color }}>● {config.line1Label}:</span>
            <b>{config.formatValue1(data[hoverIdx].v1)}</b>
          </div>
          <div className="chart-tooltip-row">
            <span style={{ color: config.line2Color }}>● {config.line2Label}:</span>
            <b>{config.formatValue2(data[hoverIdx].v2)}</b>
          </div>
        </div>
      )}

      {/* X-axis date anchors */}
      <div className="chart-dates-row">
        <span>{data[0].shortDate}</span>
        <span>{data[Math.floor(data.length / 2)].shortDate}</span>
        <span>{data[data.length - 1].shortDate}</span>
      </div>
    </div>
  );
}

function TelemetryCard({
  config,
  onExpand,
}: {
  config: TelemetryGraphConfig;
  onExpand: (id: "users" | "revenue" | "businesses") => void;
}) {
  return (
    <div className="telemetry-card">
      <div className="telemetry-head">
        <div className="telemetry-title-box">
          <div className="telemetry-kicker">{config.kicker}</div>
          <div className="telemetry-title">{config.title}</div>
          <div className="telemetry-sub">{config.subtitle}</div>
        </div>
        <button
          className="fullscreen-btn"
          onClick={() => onExpand(config.id)}
          title={`Expand ${config.title} graph full screen`}
          aria-label={`Expand ${config.title} graph full screen`}
        >
          <Icon name="maximize" size={14} />
        </button>
      </div>

      <div className="telemetry-metrics-bar">
        <div className="telemetry-metric-pill">
          <div className="legend-tag">
            <span className="dot" style={{ background: config.line1Color }} />
            {config.line1Label}
          </div>
          <div className="val">
            {config.line1ValueFormatted}
            <span className="change">{config.line1Change}</span>
          </div>
        </div>
        <div className="telemetry-metric-pill" style={{ alignItems: "flex-end", textAlign: "right" }}>
          <div className="legend-tag">
            <span className="dot" style={{ background: config.line2Color }} />
            {config.line2Label}
          </div>
          <div className="val">
            {config.line2ValueFormatted}
            <span className="change">{config.line2Change}</span>
          </div>
        </div>
      </div>

      {config.definition && (
        <div className="telemetry-definition-tag" title={config.definition}>
          <Icon name="info" size={13} />
          <span><b>Definition:</b> {config.definition}</span>
        </div>
      )}

      <TelemetryDualChart config={config} />
    </div>
  );
}

function TelemetryFullscreenModal({
  graphId,
  configs,
  activePeriod,
  onPeriodChange,
  onClose,
  onSelectGraph,
}: {
  graphId: "users" | "revenue" | "businesses";
  configs?: TelemetryGraphConfig[];
  activePeriod?: string;
  onPeriodChange?: (p: string) => void;
  onClose: () => void;
  onSelectGraph: (id: "users" | "revenue" | "businesses") => void;
}) {
  const [localPeriod, setLocalPeriod] = useState(activePeriod || "30D");
  const period = activePeriod || localPeriod;
  const sourceConfigs = configs || [];
  const config = sourceConfigs.find((c) => c.id === graphId) || sourceConfigs[0];
  if (!config) return null;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const handleSelectPeriod = (next: string) => {
    setLocalPeriod(next);
    onPeriodChange?.(next);
  };

  return (
    <div className="fs-chart-overlay" onMouseDown={onClose}>
      <div className="fs-chart-dialog" onMouseDown={(e) => e.stopPropagation()}>
        <div className="fs-chart-head">
          <div className="title-box">
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: "0.1em", fontWeight: 700, color: config.line1Color }}>
                Full-Screen Telemetry Deep Dive
              </span>
              <span className="telemetry-kicker">{config.kicker}</span>
            </div>
            <div style={{ font: "700 18px 'Helvetica Neue',Helvetica,Arial,sans-serif", color: "#fff", marginTop: 2 }}>
              {config.title} Overview
            </div>
            <div style={{ fontSize: 12, color: "#9da0aa" }}>{config.subtitle}</div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <div className="fs-chart-tabs">
              {sourceConfigs.map((c) => (
                <button
                  key={c.id}
                  className={c.id === graphId ? "active" : ""}
                  onClick={() => onSelectGraph(c.id)}
                >
                  {c.title}
                </button>
              ))}
            </div>

            <div className="segmented">
              {["7D", "30D", "90D", "1Y"].map((x) => (
                <button key={x} className={period === x ? "active" : ""} onClick={() => handleSelectPeriod(x)}>
                  {x}
                </button>
              ))}
            </div>

            <button
              className="btn btn-quiet"
              onClick={onClose}
              style={{ display: "flex", alignItems: "center", gap: 6, padding: "7px 12px", fontSize: 11 }}
            >
              <Icon name="minimize" size={14} /> Exit Full Screen
            </button>
            <button
              onClick={onClose}
              style={{ background: "transparent", border: 0, color: "#9da0aa", cursor: "pointer", padding: 6 }}
              aria-label="Close modal"
            >
              <Icon name="x" size={18} />
            </button>
          </div>
        </div>

        <div className="fs-chart-body">
          {config.definition && (
            <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", background: "rgba(16,185,129,0.08)", border: "1px dashed rgba(16,185,129,0.35)", borderRadius: 8, fontSize: 12, color: "#6ee7b7" }}>
              <Icon name="info" size={16} />
              <span><b>Activated Business Rule:</b> {config.definition}</span>
            </div>
          )}

          <div className="fs-kpi-grid">
            {config.kpiStats.map((kpi, idx) => (
              <div className="fs-kpi-card" key={idx}>
                <span>{kpi.label}</span>
                <b>{kpi.value}</b>
                {kpi.sub && <small>{kpi.sub}</small>}
              </div>
            ))}
          </div>

          <div style={{ background: "#181a1f", border: "1px solid #30333b", borderRadius: 12, padding: "16px 20px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12, flexWrap: "wrap", gap: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "#fff", fontWeight: 600 }}>
                  <span style={{ width: 10, height: 10, borderRadius: "50%", background: config.line1Color }} />
                  {config.line1Label}: <b style={{ color: config.line1Color }}>{config.line1ValueFormatted}</b>
                </span>
                <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "#fff", fontWeight: 600 }}>
                  <span style={{ width: 10, height: 10, borderRadius: "50%", background: config.line2Color }} />
                  {config.line2Label}: <b style={{ color: config.line2Color }}>{config.line2ValueFormatted}</b>
                </span>
              </div>
              <span style={{ fontSize: 11, color: "#777a84" }}>
                Hover anywhere on curve to inspect pinpoint daily records
              </span>
            </div>

            <TelemetryDualChart config={config} expanded={true} />
          </div>

          <div>
            <div style={{ font: "700 13px 'Helvetica Neue',Helvetica,Arial,sans-serif", color: "#fff", marginBottom: 8 }}>
              Historical Data Records ({period})
            </div>
            <div className="fs-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>{config.line1Label}</th>
                    <th>{config.line2Label}</th>
                    <th>Spread / Correlation</th>
                    <th>Telemetry Health</th>
                  </tr>
                </thead>
                <tbody>
                  {config.data.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ textAlign: "center", color: "var(--muted)", padding: 20 }}>
                        No telemetry records captured for this period yet.
                      </td>
                    </tr>
                  ) : [...config.data].reverse().map((row, i) => {
                    const pct = row.v1 > 0 ? ((row.v2 / row.v1) * 100).toFixed(1) : "0.0";
                    const ratioText =
                      config.id === "businesses"
                        ? `${pct}% Verified Share`
                        : config.id === "revenue"
                        ? `${pct}% Ticket / Gym Ratio`
                        : `${pct}% Daily / Cumulative`;
                    return (
                      <tr key={i}>
                        <td style={{ fontWeight: 600, color: "#fff" }}>{row.date}</td>
                        <td style={{ color: config.line1Color, fontWeight: 700 }}>
                          {config.formatValue1(row.v1)}
                        </td>
                        <td style={{ color: config.line2Color, fontWeight: 700 }}>
                          {config.formatValue2(row.v2)}
                        </td>
                        <td>{ratioText}</td>
                        <td><Status>{row.v1 === 0 && row.v2 === 0 ? "Idle" : "Active"}</Status></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function formatCalendarButtonDate(d: Date): string {
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function formatHeroEyebrow(d: Date): string {
  return d.toLocaleDateString("en-US", { weekday: "long", day: "numeric", month: "long" });
}

function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function DashboardCalendar({
  selectedDate,
  onSelect,
  onClose,
}: {
  selectedDate: Date;
  onSelect: (date: Date) => void;
  onClose: () => void;
}) {
  const [viewMonth, setViewMonth] = useState(
    () => new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1),
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const today = useMemo(() => new Date(), []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [onClose]);

  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();
  const firstDayOffset = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();

  const cells: { date: Date; inMonth: boolean }[] = [];
  for (let i = firstDayOffset - 1; i >= 0; i--) {
    cells.push({ date: new Date(year, month - 1, daysInPrevMonth - i), inMonth: false });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ date: new Date(year, month, d), inMonth: true });
  }
  const trailing = (7 - (cells.length % 7)) % 7;
  for (let d = 1; d <= trailing; d++) {
    cells.push({ date: new Date(year, month + 1, d), inMonth: false });
  }

  const monthLabel = viewMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  const applyPreset = (daysAgo: number) => {
    const target = new Date();
    target.setDate(target.getDate() - daysAgo);
    onSelect(target);
    onClose();
  };

  return (
    <div className="popover calendar-pop" ref={containerRef} role="dialog" aria-label="Select dashboard date">
      <div className="calendar-head">
        <button
          type="button"
          className="calendar-nav-btn"
          aria-label="Previous month"
          onClick={() => setViewMonth(new Date(year, month - 1, 1))}
        >
          ‹
        </button>
        <b>{monthLabel}</b>
        <button
          type="button"
          className="calendar-nav-btn"
          aria-label="Next month"
          onClick={() => setViewMonth(new Date(year, month + 1, 1))}
        >
          ›
        </button>
      </div>

      <div className="calendar-weekdays">
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>

      <div className="calendar-grid">
        {cells.map(({ date, inMonth }) => {
          const isSelected = isSameDay(date, selectedDate);
          const isTodayCell = isSameDay(date, today);
          return (
            <button
              type="button"
              key={date.toISOString()}
              className={`calendar-day${inMonth ? "" : " muted"}${isTodayCell ? " today" : ""}${isSelected ? " selected" : ""}`}
              onClick={() => {
                onSelect(date);
                onClose();
              }}
            >
              {date.getDate()}
            </button>
          );
        })}
      </div>

      <div className="calendar-presets">
        <button type="button" onClick={() => applyPreset(0)}>Today</button>
        <button type="button" onClick={() => applyPreset(1)}>Yesterday</button>
        <button type="button" onClick={() => applyPreset(7)}>7d ago</button>
        <button type="button" onClick={() => applyPreset(30)}>30d ago</button>
      </div>
    </div>
  );
}

function formatDashboardInr(amount: number): string {
  if (!Number.isFinite(amount) || amount === 0) return "₹0";
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(2)}L`;
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

function formatTelemetryDateLabels(isoDate: string): { date: string; shortDate: string } {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return { date: isoDate, shortDate: isoDate.slice(5) || isoDate };
  }
  return {
    date: parsed.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
    shortDate: parsed.toLocaleDateString("en-US", { month: "short", day: "2-digit" }),
  };
}

function formatRelativeTimestamp(raw?: string): string {
  if (!raw) return "just now";
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return "recent";
  const diffMin = Math.max(0, Math.floor((Date.now() - dt.getTime()) / 60000));
  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin} min`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hour${diffHr === 1 ? "" : "s"}`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay} day${diffDay === 1 ? "" : "s"}`;
}

function mapAlertTargetRoute(targetRoute: string, domain: string): string {
  const route = String(targetRoute || "").toLowerCase();
  if (route.includes("payment")) return "Payments";
  if (route.includes("webhook")) return "Webhooks";
  if (route.includes("verification") || domain === "verifications") return "Verification";
  if (route.includes("event") || domain === "events") return "Events";
  if (route.includes("payout")) return "Payouts";
  if (route.includes("report")) return "Report Cases";
  if (route.includes("support")) return "Support";
  return "Alerts";
}

function buildLiveTelemetryConfigs(
  telemetry: DashboardTelemetryData | null,
  summary: DashboardSummaryData | null,
  period: string,
): TelemetryGraphConfig[] {
  const userRows = telemetry?.series?.users || [];
  let runningUsers = 0;
  const userPoints: TelemetryPoint[] = userRows.map((row) => {
    runningUsers += Number(row.newUsers || 0);
    const labels = formatTelemetryDateLabels(row.date);
    return { ...labels, v1: runningUsers, v2: Number(row.newUsers || 0) };
  });
  const totalWindowNewUsers = runningUsers;
  const latestNewUsers = userRows.length > 0 ? Number(userRows[userRows.length - 1].newUsers || 0) : Number(summary?.users?.newToday || 0);
  const totalUsers = Number(summary?.users?.total || 0);
  const activeUsers = Number(summary?.users?.active30d || 0);
  const dauRatio = totalUsers > 0 ? `${((activeUsers / totalUsers) * 100).toFixed(1)}%` : "0.0%";

  const revRows = telemetry?.series?.revenue || [];
  let sumGym = 0;
  let sumTickets = 0;
  const revPoints: TelemetryPoint[] = revRows.map((row) => {
    const gym = Number(row.gymPayments || 0);
    const tickets = Number(row.ticketPayments || 0);
    sumGym += gym;
    sumTickets += tickets;
    const labels = formatTelemetryDateLabels(row.date);
    return { ...labels, v1: gym, v2: tickets };
  });
  const totalWindowRevenue = sumGym + sumTickets;
  const gross30d = Number(summary?.revenue?.gross30d || 0);
  const avgDailyRev = revRows.length > 0 ? totalWindowRevenue / revRows.length : 0;

  const bizRows = telemetry?.series?.businesses || [];
  let runningBiz = 0;
  let runningVerified = 0;
  const bizPoints: TelemetryPoint[] = bizRows.map((row) => {
    runningBiz += Number(row.newBusinesses || 0);
    runningVerified += Number(row.verifiedBusinesses || 0);
    const labels = formatTelemetryDateLabels(row.date);
    return {
      ...labels,
      v1: runningBiz,
      v2: Number(row.newBusinesses || 0),
    };
  });
  const totalBiz = Number(summary?.businesses?.total || 0);
  const verifiedBiz = Number(summary?.businesses?.verified || 0);
  const activatedBiz = Number(summary?.businesses?.activated || 0);
  const pendingBiz = Number(summary?.businesses?.pendingVerification || 0);
  const activationRate = totalBiz > 0 ? `${((activatedBiz / totalBiz) * 100).toFixed(1)}%` : "0.0%";

  return [
    {
      id: "users",
      title: "Users",
      kicker: "Live Engagement & Onboarding",
      subtitle: `Cumulative vs. daily new signups (${period})`,
      line1Label: "Cumulative signups",
      line2Label: "Daily new users",
      line1Color: "#2f80ff",
      line2Color: "#22c55e",
      line1ValueFormatted: totalWindowNewUsers.toLocaleString("en-IN"),
      line2ValueFormatted: latestNewUsers.toLocaleString("en-IN"),
      line1Change: `${totalUsers.toLocaleString("en-IN")} total`,
      line2Change: `${activeUsers.toLocaleString("en-IN")} 30D active`,
      scaleMode: "dual",
      formatValue1: (v) => v.toLocaleString("en-IN"),
      formatValue2: (v) => v.toLocaleString("en-IN"),
      kpiStats: [
        { label: "Total Users", value: totalUsers.toLocaleString("en-IN"), sub: `${Number(summary?.users?.blocked || 0)} blocked` },
        { label: "30D Active Users", value: activeUsers.toLocaleString("en-IN"), sub: "Active within 30 days" },
        { label: "30D Active Rate", value: dauRatio, sub: "Active / total users" },
        { label: `${period} New Signups`, value: totalWindowNewUsers.toLocaleString("en-IN"), sub: `${Number(summary?.users?.newToday || 0)} joined today` },
      ],
      data: userPoints,
    },
    {
      id: "revenue",
      title: "Revenue",
      kicker: "Live Monetization Streams",
      subtitle: `Gym membership payments vs. event tickets (${period})`,
      line1Label: "Gym & membership payments",
      line2Label: "Event ticket revenue",
      line1Color: "#a855f7",
      line2Color: "#f59e0b",
      line1ValueFormatted: formatDashboardInr(sumGym),
      line2ValueFormatted: formatDashboardInr(sumTickets),
      line1Change: `${Number(summary?.revenue?.gymPayments30d || 0).toLocaleString("en-IN")} / 30D`,
      line2Change: `${Number(summary?.revenue?.ticketTransactions30d || 0).toLocaleString("en-IN")} / 30D`,
      scaleMode: "shared",
      formatValue1: formatDashboardInr,
      formatValue2: formatDashboardInr,
      kpiStats: [
        { label: `Gym Payments (${period})`, value: formatDashboardInr(sumGym), sub: `${period} captured total` },
        { label: `Event Tickets (${period})`, value: formatDashboardInr(sumTickets), sub: `${period} captured total` },
        { label: "30D Gross Revenue", value: formatDashboardInr(gross30d), sub: "Combined platform gross" },
        { label: "Avg Daily Gross", value: formatDashboardInr(avgDailyRev), sub: `${revRows.length} active revenue days` },
      ],
      data: revPoints,
    },
    {
      id: "businesses",
      title: "Businesses",
      kicker: "Live Merchant Ecosystem",
      subtitle: `Cumulative vs. daily onboarded businesses (${period})`,
      line1Label: `Onboarded (${period})`,
      line2Label: "Daily onboarded",
      line1Color: "#06b6d4",
      line2Color: "#10b981",
      line1ValueFormatted: runningBiz.toLocaleString("en-IN"),
      line2ValueFormatted: (bizRows.length > 0 ? Number(bizRows[bizRows.length - 1].newBusinesses || 0) : Number(summary?.businesses?.newToday || 0)).toLocaleString("en-IN"),
      line1Change: `${totalBiz.toLocaleString("en-IN")} total · ${activatedBiz.toLocaleString("en-IN")} activated`,
      line2Change: `${verifiedBiz.toLocaleString("en-IN")} verified · ${pendingBiz.toLocaleString("en-IN")} pending`,
      scaleMode: "dual",
      definition: "Activated Business = Business with active listings or plans verified in backend",
      formatValue1: (v) => v.toLocaleString("en-IN"),
      formatValue2: (v) => v.toLocaleString("en-IN"),
      kpiStats: [
        { label: "Total Businesses", value: totalBiz.toLocaleString("en-IN"), sub: `${Number(summary?.businesses?.newToday || 0)} joined today` },
        { label: "Verified Businesses", value: verifiedBiz.toLocaleString("en-IN"), sub: `${runningVerified} verified in ${period}` },
        { label: "Activated Rate", value: activationRate, sub: `${activatedBiz.toLocaleString("en-IN")} activated` },
        { label: "Pending Verification", value: pendingBiz.toLocaleString("en-IN"), sub: "In verification queue" },
      ],
      data: bizPoints,
    },
  ];
}

function formatLocalYyyyMmDd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatGrowthBadge(pct?: number | null): string | undefined {
  if (typeof pct !== "number" || Number.isNaN(pct)) return undefined;
  return `${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%`;
}

const DEFAULT_OVERVIEW_WIDGETS = {
  metrics: true,
  telemetry: true,
  health: true,
  quick: true,
  verifications: true,
  alerts: true,
  activity: true,
  system: true,
};

type OverviewWidgetKey = keyof typeof DEFAULT_OVERVIEW_WIDGETS;

const OVERVIEW_WIDGET_LABELS: Array<{ key: OverviewWidgetKey; label: string; icon: IconName }> = [
  { key: "metrics", label: "KPI Metrics", icon: "chart" },
  { key: "telemetry", label: "Growth Telemetry Charts", icon: "activity" },
  { key: "health", label: "Business Health", icon: "shield" },
  { key: "quick", label: "Quick Actions", icon: "spark" },
  { key: "verifications", label: "Verification Requests", icon: "building" },
  { key: "alerts", label: "Attention Required", icon: "alert" },
  { key: "activity", label: "Live STRON Activity", icon: "clock" },
  { key: "system", label: "System Health", icon: "grid" },
];

function Dashboard({
  navigate,
  onConnectApi,
  onShellMetaChange,
}: {
  navigate: (s: string) => void;
  onConnectApi?: () => void;
  onShellMetaChange?: (meta: {
    alerts?: DashboardAlertItem[];
    alertCount?: number;
    pendingCount?: number;
    healthOverall?: string;
  }) => void;
}) {
  const [period, setPeriod] = useState<"7D" | "30D" | "90D" | "1Y">("30D");
  const [customize, setCustomize] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [fullscreenGraph, setFullscreenGraph] = useState<"users" | "revenue" | "businesses" | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  // Interactive Overview card filters
  const [verifFilter, setVerifFilter] = useState<"all" | "business" | "listing" | "plan">("all");
  const [alertFilter, setAlertFilter] = useState<"all" | "critical" | "high" | "medium">("all");
  const [activityFilter, setActivityFilter] = useState<"all" | "auth" | "users" | "events" | "finance">("all");

  // Persisted Customize widget visibility per admin
  const widgetStorageKey = `stron_overview_widgets_v1::${getAdminProfile()?.email || "preview"}`;
  const [visibleWidgets, setVisibleWidgets] = useState<Record<OverviewWidgetKey, boolean>>(() => {
    try {
      const saved = localStorage.getItem(widgetStorageKey);
      if (saved) return { ...DEFAULT_OVERVIEW_WIDGETS, ...JSON.parse(saved) };
    } catch {}
    return DEFAULT_OVERVIEW_WIDGETS;
  });
  const [draftWidgets, setDraftWidgets] = useState<Record<OverviewWidgetKey, boolean>>(visibleWidgets);

  const openCustomizeModal = () => {
    setDraftWidgets(visibleWidgets);
    setCustomize(true);
  };

  const saveCustomizeLayout = () => {
    setVisibleWidgets(draftWidgets);
    try {
      localStorage.setItem(widgetStorageKey, JSON.stringify(draftWidgets));
    } catch {}
    setCustomize(false);
  };

  const isLiveSession = hasAdminSession();
  const [loadingLive, setLoadingLive] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [liveSummary, setLiveSummary] = useState<DashboardSummaryData | null>(null);
  const [liveTelemetry, setLiveTelemetry] = useState<DashboardTelemetryData | null>(null);
  const [liveActivity, setLiveActivity] = useState<DashboardActivityData | null>(null);
  const [liveHealth, setLiveHealth] = useState<DashboardHealthData | null>(null);
  const [liveAlerts, setLiveAlerts] = useState<DashboardAlertsData | null>(null);
  const [liveVerifications, setLiveVerifications] = useState<Array<Record<string, unknown>>>([]);

  useEffect(() => {
    if (!hasAdminSession()) {
      setLiveSummary(null);
      setLiveTelemetry(null);
      setLiveActivity(null);
      setLiveHealth(null);
      setLiveAlerts(null);
      setLiveVerifications([]);
      setLiveError(null);
      return;
    }

    let cancelled = false;
    setLoadingLive(true);
    setLiveError(null);
    const localDateStr = formatLocalYyyyMmDd(selectedDate);

    Promise.all([
      fetchDashboardSummary(localDateStr),
      fetchDashboardTelemetry(period, localDateStr),
      fetchDashboardActivity(12, { date: localDateStr, filter: activityFilter }),
      fetchDashboardHealth(),
      fetchDashboardAlerts(),
      fetchVerifications({ status: "pending" }),
    ])
      .then(([summaryRes, telemetryRes, activityRes, healthRes, alertsRes, verifRes]) => {
        if (cancelled) return;
        setLiveSummary(summaryRes);
        setLiveTelemetry(telemetryRes);
        setLiveActivity(activityRes);
        setLiveHealth(healthRes);
        setLiveAlerts(alertsRes);
        const verifList = Array.isArray(verifRes?.items) ? verifRes.items : [];
        setLiveVerifications(verifList);
        setLastSyncedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
        onShellMetaChange?.({
          alerts: alertsRes?.alerts || [],
          alertCount: alertsRes?.totalAlerts ?? 0,
          pendingCount: verifList.length + (alertsRes?.totalAlerts ?? 0),
          healthOverall: healthRes?.overall,
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setLiveError(err instanceof Error ? err.message : "Failed to load live dashboard data");
      })
      .finally(() => {
        if (!cancelled) setLoadingLive(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedDate, period, activityFilter, refreshTick, isLiveSession]);

  const isLiveLoaded = isLiveSession && liveSummary !== null;

  const mergedSnapshot = useMemo(() => {
    if (!isLiveSession || !liveSummary) {
      return {
        isToday: isSameDay(selectedDate, new Date()),
        totalUsers: isLiveSession ? "..." : "0",
        activeUsers: isLiveSession ? "..." : "0",
        businesses: isLiveSession ? "..." : "0",
        mrr: isLiveSession ? "..." : "0",
        events: isLiveSession ? "..." : "0",
        revenue: isLiveSession ? "..." : "₹0",
        newUsers: "0",
        newBusinesses: "0",
        dailyRevenue: "₹0",
        liveEvents: "0",
      };
    }
    const fmt = (n?: number) => (typeof n === "number" ? n.toLocaleString("en-IN") : "0");
    return {
      isToday: liveSummary.isToday ?? isSameDay(selectedDate, new Date()),
      totalUsers: fmt(liveSummary.users?.total),
      activeUsers: fmt(liveSummary.users?.active30d),
      businesses: fmt(liveSummary.businesses?.total),
      mrr: fmt(liveSummary.subscriptions?.activePro),
      events: fmt(liveSummary.events?.total),
      revenue: formatDashboardInr(Number(liveSummary.revenue?.gross30d || 0)),
      newUsers: fmt(liveSummary.users?.newToday),
      newBusinesses: fmt(liveSummary.businesses?.newToday),
      dailyRevenue: formatDashboardInr(Number(liveSummary.revenue?.today ?? 0)),
      liveEvents: fmt(liveSummary.events?.live),
    };
  }, [isLiveSession, liveSummary, selectedDate]);

  const activeTelemetryConfigs = useMemo(() => {
    if (!isLiveSession || !liveTelemetry) return [];
    return buildLiveTelemetryConfigs(liveTelemetry, liveSummary, period);
  }, [isLiveSession, liveTelemetry, liveSummary, period]);

  const healthBreakdown = useMemo(() => {
    const usersTotal = Number(liveSummary?.users?.total || 0);
    const usersActive = Number(liveSummary?.users?.active30d || 0);
    const bizTotal = Number(liveSummary?.businesses?.total || 0);
    const bizActivated = Number(liveSummary?.businesses?.activated || 0);
    const servicesList = Object.values(liveHealth?.services || {});
    const healthyCount = servicesList.filter((s) => s.status === "healthy" || s.status === "configured").length;

    const growthScore = usersTotal > 0 ? Math.min(100, Math.round((usersActive / usersTotal) * 100)) : 0;
    const activationScore = bizTotal > 0 ? Math.min(100, Math.round((bizActivated / bizTotal) * 100)) : 0;
    const reliabilityScore = servicesList.length > 0 ? Math.round((healthyCount / servicesList.length) * 100) : 0;
    const overall = Math.round((growthScore + activationScore + reliabilityScore) / 3);

    return {
      overall,
      items: [
        ["Active Users Ratio", growthScore],
        ["Business Activation", activationScore],
        ["Service Readiness", reliabilityScore],
      ] as Array<[string, number]>,
    };
  }, [liveSummary, liveHealth]);

  const verificationRows = useMemo(() => {
    const base = liveVerifications.map((raw, idx) => {
      const entityType = String(raw.entityType || raw.type || "business").toLowerCase();
      const filterKind: "business" | "listing" | "plan" =
        entityType === "event"
          ? "listing"
          : entityType.includes("plan")
            ? "plan"
            : "business";
      const target =
        filterKind === "listing"
          ? "Listing Verification"
          : filterKind === "plan"
            ? "Plan Verification"
            : "Business Verification";
      const icon: IconName =
        filterKind === "listing" ? "box" : filterKind === "plan" ? "shield" : "building";
      const typeLabel =
        entityType === "business"
          ? "Business"
          : entityType === "trainer"
            ? "Trainer"
            : entityType === "event"
              ? "Listing"
              : entityType === "payout_account"
                ? "Payout"
                : entityType.includes("gym")
                  ? "Gym plan"
                  : "Trainer plan";
      const submittedTs = raw.submittedAt || raw.createdAt;
      return {
        id: String(raw.id || raw._id || idx),
        name: String(raw.title || raw.name || raw.businessName || "Pending Submission"),
        filterKind,
        typeLabel,
        check: String(raw.subtitle || raw.city || raw.category || raw.ownerId || "Awaiting verification"),
        age: formatRelativeTimestamp(submittedTs ? String(submittedTs) : undefined),
        target,
        icon,
      };
    });

    const filtered = verifFilter === "all" ? base : base.filter((row) => row.filterKind === verifFilter);
    return filtered.slice(0, 5);
  }, [liveVerifications, verifFilter]);

  const alertRows = useMemo(() => {
    const base = (liveAlerts?.alerts || []).map((a) => ({
      id: a.id,
      text: a.title,
      level: a.severity ? a.severity.charAt(0).toUpperCase() + a.severity.slice(1) : "High",
      target: mapAlertTargetRoute(a.targetRoute, a.domain),
    }));

    if (alertFilter === "all") return base;
    return base.filter((a) => a.level.toLowerCase() === alertFilter);
  }, [liveAlerts, alertFilter]);

  const activityRows = useMemo(() => {
    return (liveActivity?.recentAuditLogs || []).slice(0, 6).map((log, idx) => {
      const ts = log.timestamp ? new Date(log.timestamp) : null;
      const t = ts && !Number.isNaN(ts.getTime())
        ? ts.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false })
        : "—";
      const res = String(log.resource || "system").toLowerCase();
      const icon: IconName = res.includes("user")
        ? "users"
        : res.includes("business") || res.includes("verif")
          ? "building"
          : res.includes("event")
            ? "calendar"
            : res.includes("payment") || res.includes("sub") || res.includes("promo")
              ? "wallet"
              : "shield";
      const detailText = [log.resource, log.resourceId, log.adminEmail].filter(Boolean).join(" · ");
      return {
        id: String(log._id || idx),
        t,
        a: String(log.action || "Admin action"),
        d: detailText || String(log.reason || "Executed via backend"),
        i: icon,
      };
    });
  }, [liveActivity]);

  const systemServices = useMemo(() => {
    const labelMap: Record<string, string> = {
      api: "API",
      database: "Database",
      redis: "Redis Cache",
      storage: "Storage",
      payments: "Payments",
    };

    return Object.entries(liveHealth?.services || {}).map(([key, info]) => {
      const rawStatus = String(info?.status || "unknown");
      const label =
        rawStatus === "healthy"
          ? "Healthy"
          : rawStatus === "configured"
            ? "Configured"
            : rawStatus === "not_configured"
              ? "Not configured"
              : rawStatus === "unhealthy"
                ? "Unhealthy"
                : rawStatus;
      return {
        name: labelMap[key] || key,
        value: label,
        healthy: rawStatus === "healthy" || rawStatus === "configured",
      };
    });
  }, [liveHealth]);

  const buttonDateLabel = useMemo(() => formatCalendarButtonDate(selectedDate), [selectedDate]);
  const eyebrowLabel = useMemo(() => formatHeroEyebrow(selectedDate), [selectedDate]);
  const isTodaySelected = useMemo(() => isSameDay(selectedDate, new Date()), [selectedDate]);
  const greetingPhrase = useMemo(() => {
    const hr = new Date().getHours();
    return hr < 12 ? "Good morning" : hr < 17 ? "Good afternoon" : "Good evening";
  }, []);

  return (
    <div className="page dashboard">
      <div className="page-head hero-head">
        <div>
          <div className="eyebrow">{eyebrowLabel}</div>
          <div className="page-title">
            {greetingPhrase}, {getAdminProfile()?.name || "Admin"}.
          </div>
          <div className="page-subtitle">
            {isLiveSession
              ? isTodaySelected
                ? "Live telemetry connected to Stron-Backend."
                : `Showing live historical snapshot as of ${buttonDateLabel}.`
              : "Sign in to load live telemetry from Stron-Backend."}
          </div>
        </div>
        <div className="entity-actions">
          {!isTodaySelected && (
            <Button tone="quiet" onClick={() => setSelectedDate(new Date())}>
              Reset to Today
            </Button>
          )}
          {!isLiveSession ? (
            <Button tone="primary" icon="lock" onClick={() => onConnectApi?.()}>
              Connect Live API
            </Button>
          ) : (
            <Button icon="activity" onClick={() => setRefreshTick((t) => t + 1)}>
              {loadingLive ? "Syncing..." : "Refresh"}
            </Button>
          )}
          <Button icon="settings" onClick={openCustomizeModal}>Customize</Button>
          <div className="popover-wrap">
            <Button icon="calendar" onClick={() => setCalendarOpen((v) => !v)}>
              {buttonDateLabel}
            </Button>
            {calendarOpen && (
              <DashboardCalendar
                selectedDate={selectedDate}
                onSelect={setSelectedDate}
                onClose={() => setCalendarOpen(false)}
              />
            )}
          </div>
        </div>
      </div>

      {!isLiveSession && (
        <div className="action-toast info" style={{ marginBottom: 14, justifyContent: "space-between" }}>
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Icon name="info" size={16} />
            <b>Not connected:</b> Sign in with your admin account to load live data from Stron-Backend.
          </span>
          <Button tone="primary" icon="lock" onClick={() => onConnectApi?.()}>
            Sign In to Backend
          </Button>
        </div>
      )}

      {isLiveSession && liveError && (
        <div className="action-toast danger" style={{ marginBottom: 14, justifyContent: "space-between" }}>
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Icon name="alert" size={16} />
            <span><b>Live API error:</b> {liveError}</span>
          </span>
          <div style={{ display: "flex", gap: 8 }}>
            <Button onClick={() => setRefreshTick((t) => t + 1)}>Retry</Button>
            <Button tone="primary" onClick={() => onConnectApi?.()}>Reconnect</Button>
          </div>
        </div>
      )}

      <div className="morning-strip">
        <div>
          <Icon name="spark" />
          <span>
            <b>{isTodaySelected ? "STRON today" : `STRON · ${buttonDateLabel}`}</b>{" "}
            {isLiveSession
              ? lastSyncedAt
                ? `· Live data synced at ${lastSyncedAt}`
                : "· Syncing live backend telemetry..."
              : "· Awaiting API authentication"}
          </span>
        </div>
        <div className="today-stats">
          <span><b>{mergedSnapshot.newUsers}</b> new users</span>
          <span><b>{mergedSnapshot.newBusinesses}</b> new businesses</span>
          <span><b>{mergedSnapshot.dailyRevenue}</b> day revenue</span>
          <span><b>{mergedSnapshot.liveEvents}</b> live events</span>
        </div>
      </div>

      {visibleWidgets.metrics && (
        <div className="metrics six">
          <Metric
            label="Total users"
            value={mergedSnapshot.totalUsers}
            change={formatGrowthBadge(liveSummary?.growth?.usersPct)}
            meta={isLiveLoaded ? `${Number(liveSummary?.users?.new7d || 0).toLocaleString("en-IN")} new (7d)` : undefined}
            icon="users"
            onClick={() => navigate("Accounts")}
          />
          <Metric
            label="Active users"
            value={mergedSnapshot.activeUsers}
            meta={isLiveLoaded ? `${liveSummary?.growth?.activeRatePct ?? 0}% of users · ${Number(liveSummary?.users?.blocked || 0)} blocked` : undefined}
            icon="activity"
            onClick={() => navigate("Individuals")}
          />
          <Metric
            label="Businesses"
            value={mergedSnapshot.businesses}
            change={formatGrowthBadge(liveSummary?.growth?.businessesPct)}
            meta={isLiveLoaded ? `${Number(liveSummary?.businesses?.verified || 0).toLocaleString("en-IN")} verified` : undefined}
            icon="building"
            onClick={() => navigate("Businesses")}
          />
          <Metric
            label="Active Pro"
            value={mergedSnapshot.mrr}
            change={formatGrowthBadge(liveSummary?.growth?.proPct)}
            meta={isLiveLoaded ? `${Number(liveSummary?.subscriptions?.storeSourced || 0)} store · ${Number(liveSummary?.subscriptions?.adminGranted || 0)} admin` : undefined}
            icon="wallet"
            onClick={() => navigate("Subscriptions")}
          />
          <Metric
            label="Events"
            value={mergedSnapshot.events}
            change={formatGrowthBadge(liveSummary?.growth?.eventsPct)}
            meta={isLiveLoaded ? `${Number(liveSummary?.events?.published || 0)} published · ${Number(liveSummary?.events?.pendingReview || 0)} pending` : undefined}
            icon="calendar"
            onClick={() => navigate("Events")}
          />
          <Metric
            label="Revenue (30D)"
            value={mergedSnapshot.revenue}
            change={formatGrowthBadge(liveSummary?.growth?.revenuePct)}
            meta={isLiveLoaded ? `${Number(liveSummary?.revenue?.gymPayments30d || 0)} gym · ${Number(liveSummary?.revenue?.ticketTransactions30d || 0)} ticket txns` : undefined}
            icon="chart"
            onClick={() => navigate("Payments")}
          />
        </div>
      )}

      {visibleWidgets.telemetry && (
        <div className="dashboard-graphs-section">
          <div className="dashboard-graphs-top">
            <div className="title-wrap">
              <div className="title">Core Growth & Commercial Telemetry</div>
              <div className="subtitle">
                {isLiveSession
                  ? `Live Stron-Backend time-series across user signups, captured revenue, and merchant verifications (${period}${!isTodaySelected ? ` · as of ${buttonDateLabel}` : ""})`
                  : "Sign in to load live Stron-Backend telemetry charts"}
              </div>
            </div>
            <div className="segmented">
              {(["7D", "30D", "90D", "1Y"] as const).map((x) => (
                <button
                  key={x}
                  className={period === x ? "active" : ""}
                  onClick={() => setPeriod(x)}
                >
                  {x}
                </button>
              ))}
            </div>
          </div>

          <div className="dashboard-graphs-grid">
            {activeTelemetryConfigs.length === 0 ? (
              <div style={{ gridColumn: "1 / -1", padding: "24px", textAlign: "center", color: "var(--muted)", background: "#14161a", border: "1px solid #262932", borderRadius: 12 }}>
                {isLiveSession ? "Loading live telemetry..." : "Authenticate with Stron-Backend to display live charts."}
              </div>
            ) : activeTelemetryConfigs.map((cfg) => (
              <TelemetryCard
                key={cfg.id}
                config={cfg}
                onExpand={(id) => setFullscreenGraph(id)}
              />
            ))}
          </div>
        </div>
      )}

      <div className="content-grid">
        <div className="main-column">
          {(visibleWidgets.health || visibleWidgets.quick) && (
            <div className="split-panels">
              {visibleWidgets.health && (
                <section className="panel health">
                  <div className="panel-head">
                    <div>
                      <div className="panel-title">Business health</div>
                      <div className="panel-sub">
                        {isLiveSession ? "Computed from live user, merchant & system ratios" : "Connect backend to compute live health ratios"}
                      </div>
                    </div>
                    <div className="health-score">{healthBreakdown.overall} <span>/ 100</span></div>
                  </div>
                  {healthBreakdown.items.map(([name, val]) => (
                    <div className="health-row" key={name}>
                      <div><span>{name}</span><b>{val}%</b></div>
                      <div className="progress"><i style={{ width: `${val}%` }} /></div>
                    </div>
                  ))}
                </section>
              )}
              {visibleWidgets.quick && (
                <section className="panel quick">
                  <div className="panel-head"><div><div className="panel-title">Quick actions</div><div className="panel-sub">Common owner workflows</div></div></div>
                  <div className="quick-grid">{[["Add Admin","plus","Admin Team"],["Review Reports","shield","Report Cases"],["Search Account","search","Accounts"],["Payments","wallet","Payments"],["Send Notification","bell","Notifications"],["Feature Flag","settings","Feature Flags"]].map(([n,i,target])=><button key={n} onClick={()=>navigate(target)}><Icon name={i as IconName}/><span>{n}</span><Icon name="arrow" size={14}/></button>)}</div>
                </section>
              )}
            </div>
          )}
          {visibleWidgets.verifications && (
            <section className="panel verification-inbox">
              <div className="panel-head">
                <div>
                  <div className="panel-title">Verification requests</div>
                  <div className="panel-sub">New business, listing, and plan submissions awaiting a decision</div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <div className="segmented">
                    {(["all", "business", "listing", "plan"] as const).map((f) => (
                      <button
                        key={f}
                        className={verifFilter === f ? "active" : ""}
                        onClick={() => setVerifFilter(f)}
                      >
                        {f.charAt(0).toUpperCase() + f.slice(1)}
                      </button>
                    ))}
                  </div>
                  <Button tone="quiet" onClick={() => navigate("Verification")}>Open full queue</Button>
                </div>
              </div>
              {verificationRows.length === 0 ? (
                <div style={{ padding: "18px 4px", fontSize: 12, color: "var(--muted)" }}>
                  No pending {verifFilter === "all" ? "" : `${verifFilter} `}verification requests in the queue right now.
                </div>
              ) : verificationRows.map((item) => (
                <button className="verification-request" onClick={() => navigate(item.target)} key={item.id}>
                  <span className="verification-type"><Icon name={item.icon} size={15} /></span>
                  <span><b>{item.name}</b><small>{item.typeLabel} · {item.check}</small></span>
                  <time>{item.age}</time>
                  <Status>Pending</Status>
                  <Icon name="arrow" size={14} />
                </button>
              ))}
            </section>
          )}
        </div>
        <div className="side-column">
          {visibleWidgets.alerts && (
            <section className="panel attention">
              <div className="panel-head">
                <div>
                  <div className="panel-title">Attention required</div>
                  <div className="panel-sub">
                    {alertRows.length === 0
                      ? "No active items match filter"
                      : `${alertRows.length} item${alertRows.length === 1 ? "" : "s"} need your review`}
                  </div>
                </div>
                <span className="count">{isLiveSession ? (liveAlerts?.totalAlerts ?? alertRows.length) : alertRows.length}</span>
              </div>
              <div className="segmented" style={{ marginBottom: 10 }}>
                {(["all", "critical", "high", "medium"] as const).map((lvl) => (
                  <button
                    key={lvl}
                    className={alertFilter === lvl ? "active" : ""}
                    onClick={() => setAlertFilter(lvl)}
                  >
                    {lvl.charAt(0).toUpperCase() + lvl.slice(1)}
                  </button>
                ))}
              </div>
              {alertRows.length === 0 ? (
                <div style={{ padding: "14px 4px", fontSize: 12, color: "var(--muted)" }}>
                  All clear — no {alertFilter === "all" ? "critical or high-priority" : alertFilter} alerts reported.
                </div>
              ) : alertRows.map((alert) => (
                <button
                  className={`attention-row ${alert.level.toLowerCase()}`}
                  key={alert.id}
                  onClick={() => navigate(alert.target)}
                >
                  <i />
                  <div><b>{alert.text}</b><span>{alert.level} priority</span></div>
                  <Icon name="arrow" size={15} />
                </button>
              ))}
              <button className="view-all" onClick={() => navigate("Alerts")}>View all alerts <Icon name="arrow" size={14} /></button>
            </section>
          )}
          {visibleWidgets.activity && (
            <section className="panel live">
              <div className="panel-head">
                <div>
                  <div className="panel-title">Live STRON activity</div>
                  <div className="panel-sub"><i className="live-dot" />{isLiveSession ? "Latest backend audit events" : "Awaiting live backend connection"}</div>
                </div>
                <Button tone="quiet" onClick={() => navigate("Audit Logs")}>View all</Button>
              </div>
              <div className="segmented" style={{ marginBottom: 10 }}>
                {(["all", "auth", "users", "events", "finance"] as const).map((cat) => (
                  <button
                    key={cat}
                    className={activityFilter === cat ? "active" : ""}
                    onClick={() => setActivityFilter(cat)}
                  >
                    {cat.charAt(0).toUpperCase() + cat.slice(1)}
                  </button>
                ))}
              </div>
              {activityRows.length === 0 ? (
                <div style={{ padding: "14px 4px", fontSize: 12, color: "var(--muted)" }}>
                  No {activityFilter === "all" ? "" : `${activityFilter} `}administrative actions recorded yet.
                </div>
              ) : activityRows.map((row) => (
                <div className="activity-row" key={row.id}>
                  <div className="activity-icon"><Icon name={row.i} size={15} /></div>
                  <div><b>{row.a}</b><span>{row.d}</span></div>
                  <time>{row.t}</time>
                </div>
              ))}
            </section>
          )}
          {visibleWidgets.system && (
            <section className="panel system-mini">
              <div className="panel-head">
                <div>
                  <div className="panel-title">System health</div>
                  <div className="panel-sub">
                    {isLiveSession
                      ? liveHealth?.overall === "healthy"
                        ? "Backend services operational"
                        : "Some services need attention"
                      : "Connect backend for live service status"}
                  </div>
                </div>
                <Status>{isLiveSession && liveHealth?.overall !== "healthy" ? "Degraded" : "Healthy"}</Status>
              </div>
              <div className="system-list">
                {systemServices.length === 0 ? (
                  <div><span><i />Checking services...</span><b>—</b></div>
                ) : systemServices.map((svc) => (
                  <div key={svc.name}>
                    <span>
                      <i style={{ background: svc.healthy ? undefined : "#f59e0b" }} />
                      {svc.name}
                    </span>
                    <b>{svc.value}</b>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
      {customize && (
        <div className="overlay" onMouseDown={() => setCustomize(false)}>
          <div className="modal widget-modal" onMouseDown={(e) => e.stopPropagation()}>
            <div className="modal-title">Personalize Command Center</div>
            <p>Choose which Overview widgets are visible. Preferences save per admin account in this browser.</p>
            <div className="widget-list">
              {OVERVIEW_WIDGET_LABELS.map(({ key, label, icon }) => (
                <label key={key}>
                  <span>
                    <Icon name={icon} />
                    {label}
                  </span>
                  <input
                    type="checkbox"
                    checked={draftWidgets[key]}
                    onChange={(e) =>
                      setDraftWidgets((prev) => ({ ...prev, [key]: e.target.checked }))
                    }
                  />
                </label>
              ))}
            </div>
            <div className="modal-actions">
              <Button tone="quiet" onClick={() => setDraftWidgets(DEFAULT_OVERVIEW_WIDGETS)}>Reset defaults</Button>
              <Button onClick={() => setCustomize(false)}>Cancel</Button>
              <Button tone="primary" onClick={saveCustomizeLayout}>Save layout</Button>
            </div>
          </div>
        </div>
      )}

      {fullscreenGraph && (
        <TelemetryFullscreenModal
          graphId={fullscreenGraph}
          configs={activeTelemetryConfigs}
          activePeriod={period}
          onPeriodChange={(next) => {
            if (next === "7D" || next === "30D" || next === "90D" || next === "1Y") {
              setPeriod(next);
            }
          }}
          onClose={() => setFullscreenGraph(null)}
          onSelectGraph={(id) => setFullscreenGraph(id)}
        />
      )}
    </div>
  );
}

interface EntityInfo {
  type: string;
  id: string;
  title: string;
  status: string;
  subtitle?: string;
  priority?: string;
  assignedAdmin?: string;
  fields: [string, string][];
  details?: string;
  timeline?: [string, string, string][];
}

function resolveEntityInfo(contextTitle: string, row: string[], columns?: string[]): EntityInfo {
  const firstCell = row[0] || "";
  const cols = columns || [];
  const fields: [string, string][] = [];
  cols.forEach((col, idx) => {
    if (row[idx] !== undefined && row[idx] !== "") {
      fields.push([col, row[idx]]);
    }
  });
  const titleText =
    cols.length > 1 && /^(ID|Account ID|Profile ID|Business ID|Trainer ID|User ID|Report|Ticket|Transaction)$/i.test(cols[0])
      ? row[1] || firstCell || contextTitle
      : firstCell || row[1] || contextTitle;
  const statusText = row[row.length - 1] || "Active";
  return {
    type: contextTitle.replace(/s$/, ""),
    id: firstCell || row[1] || `${contextTitle}_ID`,
    title: titleText,
    status: statusText,
    subtitle: `${contextTitle} · Stron-Backend record`,
    details: fields.map(([k, v]) => `${k}: ${v}`).join(" · ") || `Backend entity under ${contextTitle}.`,
    fields: fields.length > 0 ? fields : [["Identifier", firstCell], ["Record", titleText], ["Status", statusText]],
    timeline: [
      ["Live", `Loaded ${contextTitle} record from Stron-Backend`, "Stron-Backend"],
    ],
  };
}

function EntityInfoDrawer({
  entity: initialEntity,
  close,
  navigate,
}: {
  entity: EntityInfo;
  close: () => void;
  navigate: (item: string) => void;
}) {
  const [entity, setEntity] = useState<EntityInfo>(initialEntity);
  const [copied, setCopied] = useState(false);
  const [noteText, setNoteText] = useState("");
  const defaultActor = getAdminProfile()?.name || getAdminProfile()?.email || "Admin";
  const [assignedAdmin, setAssignedAdmin] = useState(initialEntity.assignedAdmin || defaultActor);
  const [adminOptions, setAdminOptions] = useState<string[]>(() => [defaultActor]);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    setEntity(initialEntity);
    setAssignedAdmin(initialEntity.assignedAdmin || defaultActor);
  }, [initialEntity, defaultActor]);

  useEffect(() => {
    if (!hasAdminSession()) {
      setAdminOptions([defaultActor]);
      return;
    }
    fetchAdminTeam({ limit: 50 })
      .then((res) => {
        const list = (res.admins || [])
          .map((a) => String(a.email || a.name || "").trim())
          .filter(Boolean);
        const merged = Array.from(new Set([defaultActor, ...list]));
        if (merged.length > 0) setAdminOptions(merged);
      })
      .catch(() => setAdminOptions([defaultActor]));
  }, [defaultActor]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [close]);

  const handleCopyId = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(entity.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleStatusChange = (newStatus: string) => {
    const isTkt = entity.type.toLowerCase().includes("ticket") || entity.type === "Support";
    const isDsp = entity.type.toLowerCase().includes("dispute") || entity.type === "Disputes";
    if (hasAdminSession() && entity.id) {
      if (isTkt) {
        const mapped = /resolved/i.test(newStatus)
          ? "resolved"
          : /escalat/i.test(newStatus)
            ? "escalated"
            : "pending";
        void updateOpsSupportTicket(entity.id, {
          status: mapped,
          resolutionNote: `Updated to ${newStatus} via Entity Drawer`,
        }).catch(() => {});
      } else if (isDsp) {
        const mapped = /resolved|refund/i.test(newStatus)
          ? "resolved"
          : /escalat/i.test(newStatus)
            ? "escalated"
            : "in_review";
        void updateOpsDispute(entity.id, mapped, `Updated to ${newStatus} via Entity Drawer`).catch(() => {});
      }
    }
    setEntity((prev) => ({
      ...prev,
      status: newStatus,
      timeline: [
        ["Just now", `Status marked as "${newStatus}"`, defaultActor],
        ...(prev.timeline || []),
      ],
    }));
    setToast(`Status updated to "${newStatus}"`);
    setTimeout(() => setToast(null), 3000);
  };

  const handleReassign = (admin: string) => {
    setAssignedAdmin(admin);
    if (hasAdminSession() && entity.id && (entity.type.toLowerCase().includes("ticket") || entity.type === "Support")) {
      void updateOpsSupportTicket(entity.id, {
        status: "pending",
        assignedAdmin: admin,
        resolutionNote: `Reassigned to ${admin} via console`,
      }).catch(() => {});
    }
    setEntity((prev) => ({
      ...prev,
      assignedAdmin: admin,
      timeline: [
        ["Just now", `Ticket reassigned to ${admin}`, defaultActor],
        ...(prev.timeline || []),
      ],
    }));
    setToast(`Reassigned to ${admin}`);
    setTimeout(() => setToast(null), 3000);
  };

  const handleAddNote = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!noteText.trim()) return;
    const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    setEntity((prev) => ({
      ...prev,
      timeline: [
        [time, `Internal Note: "${noteText.trim()}"`, defaultActor],
        ...(prev.timeline || []),
      ],
    }));
    setNoteText("");
    setToast("Note recorded in entity audit log");
    setTimeout(() => setToast(null), 3000);
  };

  const isTicket = entity.type.toLowerCase().includes("ticket") || entity.id.startsWith("TKT");
  const isFinance = /order|payment|refund|payout|revenue|transaction/i.test(entity.type) || /ORD|PAY|REF|PO/i.test(entity.id);
  const isSafety = /report|dispute|moderation|fraud|alert/i.test(entity.type) || /RPT|DSP/i.test(entity.id);
  const pillClass = isTicket ? "ticket" : isFinance ? "finance" : isSafety ? "safety" : "";

  return (
    <div className="entity-info-overlay" onMouseDown={close}>
      <div className="entity-info-drawer" onMouseDown={(e) => e.stopPropagation()}>
        {/* Drawer Header */}
        <div className="entity-drawer-head">
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <span className={`entity-drawer-type-pill ${pillClass}`}>
              <Icon name={isTicket ? "help" : isFinance ? "wallet" : isSafety ? "shield" : "box"} size={13} />
              {entity.type}
            </span>
            <button className="entity-id-badge" onClick={handleCopyId} title="Click to copy ID">
              <Icon name="box" size={12} />
              {entity.id}
              <span style={{ fontSize: 9, color: copied ? "#34d399" : "#9ca3af", marginLeft: 4 }}>
                {copied ? "Copied!" : "Copy"}
              </span>
            </button>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Status>{entity.status}</Status>
            <button
              onClick={close}
              style={{ background: "transparent", border: 0, color: "#9ca3af", cursor: "pointer", padding: 6, display: "flex" }}
              title="Close drawer (ESC)"
            >
              <Icon name="x" size={18} />
            </button>
          </div>
        </div>

        {/* Hero title */}
        <div className="entity-drawer-hero">
          <h2 className="entity-drawer-title">{entity.title}</h2>
          <div className="entity-drawer-sub">
            {entity.subtitle && <span>{entity.subtitle}</span>}
            {entity.priority && (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  padding: "2px 7px",
                  borderRadius: 4,
                  fontSize: 10,
                  fontWeight: 700,
                  background: entity.priority === "Critical" ? "rgba(239, 68, 68, 0.2)" : "rgba(245, 158, 11, 0.2)",
                  color: entity.priority === "Critical" ? "#f87171" : "#fbbf24",
                }}
              >
                ● {entity.priority} Priority
              </span>
            )}
          </div>
        </div>

        {/* Toast notification */}
        {toast && (
          <div style={{ padding: "8px 20px", background: "rgba(16, 185, 129, 0.15)", borderBottom: "1px solid rgba(16, 185, 129, 0.3)", color: "#34d399", fontSize: 11, display: "flex", alignItems: "center", gap: 6 }}>
            <Icon name="check" size={14} />
            <span>{toast}</span>
          </div>
        )}

        {/* Drawer Body */}
        <div className="entity-drawer-body">
          {/* Detailed Narrative / Description */}
          {entity.details && (
            <div>
              <div className="entity-section-title">
                <Icon name="spark" size={13} /> Context & Narrative
              </div>
              <div className="entity-narrative-card">
                {entity.details}
              </div>
            </div>
          )}

          {/* Quick Actions Strip */}
          <div>
            <div className="entity-section-title">
              <Icon name="settings" size={13} /> Administrative Actions
            </div>
            <div className="entity-actions-strip">
              {isTicket ? (
                <>
                  <Button
                    tone={entity.status === "Resolved" ? "default" : "primary"}
                    onClick={() => handleStatusChange(entity.status === "Resolved" ? "Open" : "Resolved")}
                  >
                    {entity.status === "Resolved" ? "Reopen Ticket" : "✓ Resolve Ticket"}
                  </Button>
                  <Button
                    tone="default"
                    onClick={() => handleStatusChange("In Progress")}
                  >
                    Mark In Progress
                  </Button>
                  <Button
                    tone="danger"
                    onClick={() => handleStatusChange("Escalated")}
                  >
                    Escalate to Super Admin
                  </Button>
                </>
              ) : isFinance ? (
                <>
                  <Button tone="primary" onClick={() => handleStatusChange("Settled / Processed")}>
                    Confirm Settlement
                  </Button>
                  <Button tone="default" onClick={() => handleStatusChange("Under Review")}>
                    Put on Hold
                  </Button>
                  <Button tone="danger" onClick={() => handleStatusChange("Refunded")}>
                    Issue Refund
                  </Button>
                </>
              ) : isSafety ? (
                <>
                  <Button tone="primary" onClick={() => handleStatusChange("Resolved")}>
                    Resolve Case
                  </Button>
                  <Button tone="default" onClick={() => handleStatusChange("Dismissed")}>
                    Dismiss Report
                  </Button>
                  <Button tone="danger" onClick={() => handleStatusChange("Suspended")}>
                    Suspend Target Account
                  </Button>
                </>
              ) : (
                <>
                  <Button tone="primary" onClick={() => handleStatusChange("Active")}>
                    Verify & Activate
                  </Button>
                  <Button tone="default" onClick={() => handleStatusChange("Paused")}>
                    Pause Entity
                  </Button>
                  <Button tone="danger" onClick={() => handleStatusChange("Archived")}>
                    Archive
                  </Button>
                </>
              )}
            </div>
          </div>

          {/* Reassignment for Tickets */}
          {isTicket && (
            <div className="entity-field-box full" style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <div>
                <label>Assigned Support Specialist</label>
                <div style={{ color: "#fff", fontSize: 12, fontWeight: 700 }}>{assignedAdmin}</div>
              </div>
              <select
                value={assignedAdmin}
                onChange={(e) => handleReassign(e.target.value)}
                style={{ padding: "6px 10px", background: "#111216", border: "1px solid #33363f", borderRadius: 6, color: "#fff", fontSize: 11 }}
              >
                {adminOptions.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            </div>
          )}

          {/* Key-Value Properties Grid */}
          <div>
            <div className="entity-section-title">
              <Icon name="grid" size={13} /> Entity Properties & Telemetry
            </div>
            <div className="entity-field-grid">
              {entity.fields.map(([label, val], idx) => (
                <div className={`entity-field-box ${label.length > 20 || (val && val.length > 30) ? "full" : ""}`} key={idx}>
                  <label>{label}</label>
                  <b>{val || "—"}</b>
                </div>
              ))}
            </div>
          </div>

          {/* Timeline & Audit Trail */}
          {entity.timeline && entity.timeline.length > 0 && (
            <div>
              <div className="entity-section-title">
                <Icon name="clock" size={13} /> Activity & Audit Trail
              </div>
              <div className="entity-audit-list">
                {entity.timeline.map(([time, action, actor], idx) => (
                  <div className="entity-audit-item" key={idx}>
                    <time>{time}</time>
                    <b>{action}</b>
                    <span>{actor}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Note / Reply Composer */}
          <div>
            <div className="entity-section-title">
              <Icon name="more" size={13} /> Post Note or Customer Response
            </div>
            <form className="entity-note-composer" onSubmit={handleAddNote}>
              <textarea
                placeholder="Write an internal operational note or response for customer records..."
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                rows={2}
              />
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <Button tone="primary" onClick={handleAddNote}>
                  Post Note to Audit Trail
                </Button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

function DataPage({ title, onRow, onInspect }: { title: string; onRow: (name: string, row: string[]) => void; onInspect?: (entity: EntityInfo) => void }) {
  const data = datasets[title] || datasets.Users;
  const isLive = hasAdminSession();
  const [query,setQuery] = useState(()=>localStorage.getItem(`stron-filter-${title}`)||"");
  const [selected,setSelected] = useState<number[]>([]);
  const [managedRows,setManagedRows] = useState<string[][]>(()=>isLive ? [] : data.rows.map(row=>[...row]));
  const [liveTotal,setLiveTotal] = useState<number | null>(null);
  const [page,setPage] = useState(1);
  const [reloadTick,setReloadTick] = useState(0);
  const [promptMode,setPromptMode] = useState<LiveConsoleActionMode | null>(null);
  const [actionToast,setActionToast] = useState<string | null>(null);
  const [entityAction,setEntityAction] = useState<{action:"verify"|"remove"|"delete";index:number}|null>(null);
  useEffect(()=>localStorage.setItem(`stron-filter-${title}`,query),[query,title]);
  useEffect(()=>{setPage(1)},[title,query]);
  useEffect(() => {
    if (!hasAdminSession()) {
      setManagedRows(data.rows.map((r) => [...r]));
      setLiveTotal(null);
      return;
    }
    loadLiveDataPageResult(title, query, page)
      .then((live) => {
        if (live) {
          setManagedRows(live.rows);
          setLiveTotal(live.total ?? live.rows.length);
        }
      })
      .catch((err) => {
        setActionToast(err instanceof Error ? err.message : `Failed to load ${title}`);
      });
  }, [title, query, page, data, reloadTick]);
  const rows = managedRows.map((row,index)=>({row,index})).filter(({row})=>row.join(" ").toLowerCase().includes(query.toLowerCase()));
  const managedEntityTypes:Record<string,string>={Businesses:"business",Events:"event",Accounts:"user",Users:"user"};
  const manageEntities=Object.hasOwn(managedEntityTypes,title);
  const applyEntityAction=async ()=>{
    if(!entityAction)return;
    const row = managedRows[entityAction.index];
    const targetId = row?.[1];
    try {
      if (hasAdminSession() && targetId) {
        if (title === "Businesses") {
          if (entityAction.action === "verify") await approveVerification("business", targetId);
          else await rejectVerification("business", targetId, "Removed via Businesses directory");
        } else if (title === "Events") {
          if (entityAction.action === "verify") await approveEvent(targetId);
          else await rejectEvent(targetId, "Removed via Events directory");
        } else if (title === "Accounts" || title === "Users") {
          if (entityAction.action === "delete") await deleteUser(targetId);
          else if (entityAction.action === "remove") await banUser(targetId, "Suspended via admin directory");
          else await unbanUser(targetId);
        }
        setActionToast(`${title} action completed on Stron-Backend.`);
        setReloadTick((t) => t + 1);
      }
      setEntityAction(null);
    } catch (err) {
      setActionToast(err instanceof Error ? err.message : `Failed to ${entityAction.action} ${title}`);
      setEntityAction(null);
    }
  };
  const totalDisplay = (liveTotal ?? rows.length).toLocaleString("en-IN");
  return <div className="page">
    <div className="page-head"><div><div className="eyebrow">{title === "Users" ? "People" : "STRON Control Center"}</div><div className="page-title">{title}</div><div className="page-subtitle">{`${totalDisplay} ${title.toLowerCase()} records from Stron-Backend.`}</div></div><Button tone="primary" icon="plus" onClick={() => { if (title === "Admin Team" && isLive) setPromptMode({ kind: "inviteAdmin" }); else if (title === "Report Cases" && isLive) setPromptMode({ kind: "createReportCase" }); else setReloadTick((t) => t + 1); }}>{title==="Admin Team"?"Invite admin":title==="Report Cases"?"Log report case":`Refresh ${title}`}</Button></div>
    {actionToast && <div className="action-toast info" style={{ marginBottom: 12 }}><Icon name="check" size={16}/><span>{actionToast}</span></div>}
    <div className="table-panel">
      <div className="table-tools"><div className="search-field"><Icon name="search" size={16}/><input placeholder={`Search ${title.toLowerCase()}...`} value={query} onChange={e=>setQuery(e.target.value)}/><kbd>⌘ K</kbd></div><div className="tool-actions"><Button icon="filter">Filters</Button><Button icon="download" onClick={() => { if (isLive) void downloadReportCsv(title === "Businesses" ? "businesses" : title === "Events" ? "events" : "users"); }}>Export</Button></div></div>
      <div className="saved"><span>Saved views</span><button className="active">All {title.toLowerCase()}</button><button onClick={() => setQuery("High")}>High risk</button><button onClick={() => setQuery("")}>Recently active</button></div>
      {selected.length>0&&<div className="bulk-bar"><div><Icon name="check"/><span>You selected <b>{selected.length} {title.toLowerCase()}</b>. Bulk actions always require confirmation.</span></div><Button onClick={()=>setSelected([])}>Cancel</Button><Button tone="danger">Continue to action</Button></div>}
      {manageEntities&&<div className="management-note"><Icon name="shield" size={15}/><span><b>Creator-content controls</b> Every row can be verified, removed (unlisted), or permanently deleted with recorded audit justification.</span></div>}
      <div className="table-scroll"><table><thead><tr><th><input type="checkbox" checked={selected.length===rows.length&&rows.length>0} onChange={e=>setSelected(e.target.checked?rows.map((_,i)=>i):[])}/></th>{data.columns.map(c=><th key={c}>{c} <span>↕</span></th>)}<th style={{textAlign:"right"}}>Actions</th></tr></thead><tbody>{rows.map(({row,index},ri)=><tr key={index} onClick={()=>onRow(title,row)} style={{cursor:"pointer"}}><td><input type="checkbox" checked={selected.includes(ri)} onChange={e=>setSelected(e.target.checked?[...selected,ri]:selected.filter(x=>x!==ri))} onClick={e=>e.stopPropagation()}/></td>{row.map((cell,ci)=><td key={ci}>{ci===0?<div className="entity-cell"><span className="avatar small">{cell.split(" ").map(x=>x[0]).slice(0,2).join("")}</span><b>{cell}</b></div>:data.columns[ci]?.match(/Status|Verification|MFA|Result/)?<Status>{cell}</Status>:cell}</td>)}<td onClick={e=>e.stopPropagation()}><div style={{display:"flex",alignItems:"center",justifyContent:"flex-end",gap:6}}><button className="entity-info-btn" title="Inspect entity details & audit trail" onClick={()=>{onInspect?.(resolveEntityInfo(title,row,data.columns))}}><Icon name="info" size={13}/><span>Info</span></button>{manageEntities?<div className="row-actions"><Button tone="quiet" onClick={()=>setEntityAction({action:"verify",index})}>Verify</Button><Button tone="default" onClick={()=>setEntityAction({action:"remove",index})}>Remove</Button><Button tone="danger" onClick={()=>setEntityAction({action:"delete",index})}>Delete</Button></div>:<button className="icon-button" onClick={()=>onInspect?.(resolveEntityInfo(title,row,data.columns))}><Icon name="more"/></button>}</div></td></tr>)}</tbody></table>{rows.length===0&&<div className="empty-state"><span><Icon name="search"/></span><b>No {title.toLowerCase()} found</b><p>There are no records matching your current search and filters.</p><Button onClick={()=>setQuery("")}>Clear filters</Button></div>}</div>
      <div className="pagination"><span>Page {page} · Showing {rows.length} of {totalDisplay}</span><div><button disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</button><button className="active">{page}</button><button disabled={rows.length < 25 || (liveTotal !== null && page * 25 >= liveTotal)} onClick={() => setPage((p) => p + 1)}>Next</button></div></div>
    </div>
    {entityAction&&<EntityActionModal entityType={managedEntityTypes[title]||"entity"} entityName={managedRows[entityAction.index]?.[0]||title} action={entityAction.action} close={()=>setEntityAction(null)} confirm={applyEntityAction}/>}
    {promptMode&&<ActionPromptModal mode={promptMode} close={()=>setPromptMode(null)} onCompleted={(msg)=>{setActionToast(msg);setReloadTick(t=>t+1);}}/>}
  </div>;
}

function RuntimeState({type,retry,requestId}:{type:"loading"|"error"|"permission";retry?:()=>void;requestId?:string}){
  if(type==="loading")return <div className="skeleton-state" aria-label="Loading data">{[1,2,3,4,5].map(x=><i key={x}/>)}</div>;
  if(type==="permission")return <div className="empty-state permission-state"><span><Icon name="lock"/></span><b>You don’t have permission to access this section.</b><p>Contact a Super Admin to request the required role.</p></div>;
  return <div className="empty-state error-state"><span><Icon name="alert"/></span><b>Something went wrong.</b><p>We couldn’t load this data.{requestId ? ` Request ID: ${requestId}` : " Check backend connection and retry."}</p><Button onClick={retry}>Retry</Button></div>;
}

function DetailPage({ type, row, back, openModal }: { type: string; row: string[]; back:()=>void; openModal:()=>void }) {
  if(!["Users","Individuals","Accounts","Gyms","Businesses","Trainers","Events"].includes(type)) return <OperationalDetail type={type} row={row} back={back} openModal={openModal}/>;
  const isLive = hasAdminSession();
  const name = row[0] || "Entity";
  const isUser = ["Users","Individuals","Accounts"].includes(type);
  const isIndividual = type === "Individuals";
  const isGym = ["Gyms","Businesses"].includes(type);
  const isTrainer = type === "Trainers";
  const isEvent = type === "Events";
  const entityId = row[1] || "";
  const cols = (datasets[type]?.columns) || [];
  const liveValues = cols
    .map((c, idx) => [c, row[idx] || "—"] as [string, string])
    .filter(([c]) => !/^(Account|Individual|Business|Trainer|Event|User)$/i.test(c))
    .slice(0, 6);
  const tabs = type === "Accounts" ? [
    ["Summary","Overview"],["Profiles","Public Profile"],["Workouts","Workouts"],["Subscriptions","Subscription"],["Events","Events"],["Payments","Payments"]
  ] : isTrainer ? [
    ["Summary","Overview"],["Public Profile","Public Profile"],["Workouts","Workouts"],["Diet Plans","Diet Plans"],["Plans","Plans"],["Events","Events"],
    ["Earnings","Earnings"],["Payouts","Payouts"],["Bank Account","Bank Account"]
  ] : isIndividual ? [
    ["Summary","Overview"],["Public Profile","Public Profile"],["Activity","Activity"],["Workouts","Workouts"],["Diet","Diet"],["Weight","Weight"],
    ["Friends","Friends"],["Feed & Posts","Feed & Posts"],["STRON Plus","STRON Plus"],["Memberships","Business Memberships"],
    ["Event Registrations","Event Registrations"],["Check-ins","Check-ins"],["Payments","Payments"]
  ] : isUser ? [
    ["Summary","Overview"],["Activity & Events","Activity"],["Memberships","Business Memberships"],["Billing","Payments"],["Subscription","Subscription"]
  ] : isGym ? [
    ["Summary","Overview"],["Public Profile","Public Profile"],["Members","Members"],["Staff","Staff"],["Gym Plans","Plans"],
    ["Events & Listings","Business Events"],["Orders","Orders"],["Payouts","Payouts"],["Bank Account","Bank Account"],["Coupons","Coupons"]
  ] : isEvent ? [
    ["Summary","Overview"],["Event Details","Event Details"],["Tickets","Tickets"],["Participants","Participants"],["Check-ins","Check-ins"]
  ] : [["Summary","Overview"]];
  const [tab,setTab]=useState(tabs[0][0]);
  const panelTab = tabs.find(([label])=>label===tab)?.[1] || "Overview";
  const values: [string, string][] = liveValues.length > 0 ? liveValues : [["Entity", name], ["ID", entityId || "—"]];

  const [bizVerificationStatus, setBizVerificationStatus] = useState(
    row.find((x) => /Verified|Pending/i.test(x)) || "Pending",
  );
  const [toast, setToast] = useState<{ message: string; type: "success" | "danger" | "info" } | null>(null);
  const showToast = (message: string, toastType: "success" | "danger" | "info" = "success") => {
    setToast({ message, type: toastType });
    setTimeout(() => setToast(cur => cur?.message === message ? null : cur), 4000);
  };

  const liveSideFields = cols.map((c, idx) => [c, row[idx] || "—"] as [string, string]);
  const liveJoinedLabel = row[row.length - 1] || "Live record";

  return <div className="page detail">
    <button className="back" onClick={back}>← Back to {type.toLowerCase()}</button>
    <div className="entity-head">
      <div className="entity-main">
        <span className="avatar large">{name.split(" ").map(x=>x[0]).slice(0,2).join("")}</span>
        <div>
          <div className="entity-title">{name}</div>
          <div className="entity-meta">
            <span>{entityId || "—"}</span>
            <Status>{row.find(x=>/Active|Published|Open|Verified|Suspended|Pending/i.test(x)) || (isGym ? bizVerificationStatus : "Active")}</Status>
            <span>{liveJoinedLabel}</span>
          </div>
        </div>
      </div>
      <div className="entity-actions">
        {isGym && (
          <Button
            tone={bizVerificationStatus === "Verified" ? "quiet" : "primary"}
            onClick={() => {
              if (!isLive || !entityId) return;
              if (bizVerificationStatus === "Verified") {
                void rejectVerification("business", entityId, "Revoked from business detail")
                  .then(() => { setBizVerificationStatus("Pending"); showToast(`Verification revoked for ${name}.`, "info"); })
                  .catch((e) => showToast(e instanceof Error ? e.message : "Failed", "danger"));
              } else {
                void approveVerification("business", entityId)
                  .then(() => { setBizVerificationStatus("Verified"); showToast(`${name} verified.`, "success"); })
                  .catch((e) => showToast(e instanceof Error ? e.message : "Failed", "danger"));
              }
            }}
          >
            {bizVerificationStatus === "Verified" ? "Verified ✓" : "Verify business"}
          </Button>
        )}
        <Button onClick={openModal}>{isEvent ? "Pause" : "Suspend"}</Button>
        <Button tone="danger" onClick={openModal}>{isEvent ? "Unpublish" : "Block"}</Button>
        {(isIndividual || isGym || isTrainer || isUser) && <Button tone="danger" onClick={openModal}>Delete profile</Button>}
      </div>
    </div>
    {toast && <div className={`action-toast ${toast.type}`}><Icon name={toast.type === "danger" ? "alert" : "check"} size={16}/><span>{toast.message}</span><button onClick={() => setToast(null)} title="Dismiss">✕</button></div>}
    <div className="tabs">{tabs.map(([label]) => <button className={tab === label ? "active" : ""} onClick={() => setTab(label)} key={label}>{label}</button>)}</div>
    <div className="detail-grid">
      <div className="detail-main">
        <LiveEntityDetailTabs type={type} tab={panelTab} entityId={entityId} summaryValues={values} />
        <section className="panel relationships"><div className="panel-head"><div><div className="panel-title">Related entities</div><div className="panel-sub">Navigate the connected STRON ecosystem</div></div></div><div className="relationship-flow">{[name, entityId || "—", type, row[2] || "Stron-Backend"].map((x,i)=><div key={`${x}-${i}`}><span className="relation-icon"><Icon name={["users","building","wallet","check"][i] as IconName}/></span><b>{x}</b>{i<3&&<Icon name="arrow"/>}</div>)}</div></section>
      </div>
      <div className="detail-side">
        <section className="panel info-panel"><div className="panel-title">{isEvent ? "Event ownership" : "Profile details"}</div>{(liveSideFields.length > 0 ? liveSideFields : [["Record", name], ["ID", entityId || "—"]]).map(([a,b])=><div className="info-row" key={a}><span>{a}</span><b>{b}</b></div>)}</section>
        <section className="panel timeline"><div className="panel-head"><div><div className="panel-title">Timeline</div><div className="panel-sub">Global entity activity</div></div></div>{[[liveJoinedLabel, "Record synced", "Stron-Backend"], ["Live", `Entity ${entityId || name} inspected`, getAdminProfile()?.name || "Admin"]].map(([d,a,by])=><div className="timeline-row" key={a}><i/><div><b>{a}</b><span>{d} · {by}</span></div></div>)}</section>
      </div>
    </div>
  </div>;
}

function OperationalDetail({type,row,back,openModal}:{type:string;row:string[];back:()=>void;openModal:()=>void}){
  const cols = datasets[type]?.columns || [];
  const fields: [string, string][] = cols.length > 0
    ? cols.map((c, idx) => [c, row[idx] || "—"])
    : row.map((v, idx) => [`Field ${idx + 1}`, v || "—"]);
  const title = row[0] || type;
  const id = row[1] || row[0] || "—";
  const status = row[row.length - 1] || "Active";
  const actions = type === "Admin Team"
    ? ["Suspend admin"]
    : type === "Payments"
      ? ["Issue refund"]
      : type === "Reports"
        ? ["Dismiss", "Escalate"]
        : ["Inspect"];

  return <div className="page record-detail">
    <button className="back" onClick={back}>← Back to {type.toLowerCase()}</button>
    <div className="record-hero">
      <div>
        <div className="eyebrow">{type} detail</div>
        <div className="page-title">{title}</div>
        <div className="entity-meta"><span>{id}</span><Status>{status}</Status></div>
      </div>
      <div className="entity-actions">
        {actions.map((a, i) => (
          <Button
            tone={/refund|cancel|suspend|escalate/i.test(a) ? "danger" : i === 0 ? "primary" : "default"}
            onClick={openModal}
            key={a}
          >
            {a}
          </Button>
        ))}
      </div>
    </div>
    <div className="record-layout">
      <section className="panel record-summary">
        <div className="panel-head">
          <div>
            <div className="panel-title">{type === "Audit Logs" ? "Immutable action record" : "Record information"}</div>
            <div className="panel-sub">Synced from Stron-Backend</div>
          </div>
        </div>
        <div className="record-fields">{fields.map(([a, b]) => <div key={a}><span>{a}</span><b>{b}</b></div>)}</div>
      </section>
      <section className="panel record-timeline">
        <div className="panel-title">Audit trace</div>
        <div className="record-event"><i className="current"/><div><b>Inspected in Admin Console</b><span>Live · {getAdminProfile()?.name || "Admin"}</span></div></div>
      </section>
    </div>
  </div>;
}

type DateRangeOption = {
  label: string;
  selectedDate: Date | null;
};

const RANGE_PRESETS: { label: string }[] = [
  { label: "Today" },
  { label: "Last 7 days" },
  { label: "Last 30 days" },
  { label: "Last 90 days" },
  { label: "This year" },
  { label: "All time" },
];

function DateRangeFilterButton({
  value,
  onChange,
}: {
  value: DateRangeOption;
  onChange: (next: DateRangeOption) => void;
}) {
  const [open, setOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState(() => {
    const base = value.selectedDate || new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });
  const ref = useRef<HTMLDivElement>(null);
  const today = useMemo(() => new Date(), []);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onEsc);
    };
  }, [open]);

  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();
  const firstOffset = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevDays = new Date(year, month, 0).getDate();
  const cells: { date: Date; inMonth: boolean }[] = [];
  for (let i = firstOffset - 1; i >= 0; i--) {
    cells.push({ date: new Date(year, month - 1, prevDays - i), inMonth: false });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ date: new Date(year, month, d), inMonth: true });
  }
  const trailing = (7 - (cells.length % 7)) % 7;
  for (let d = 1; d <= trailing; d++) {
    cells.push({ date: new Date(year, month + 1, d), inMonth: false });
  }
  const monthLabel = viewMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  return (
    <div className="popover-wrap" ref={ref}>
      <Button icon="calendar" onClick={() => setOpen((v) => !v)}>
        {value.label}
      </Button>
      {open && (
        <div className="popover range-pop" role="dialog" aria-label="Filter by date range">
          <div className="range-pills">
            {RANGE_PRESETS.map((p) => (
              <button
                type="button"
                key={p.label}
                className={value.label === p.label ? "active" : ""}
                onClick={() => {
                  onChange({ label: p.label, selectedDate: null });
                  setOpen(false);
                }}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="calendar-head">
            <button
              type="button"
              className="calendar-nav-btn"
              aria-label="Previous month"
              onClick={() => setViewMonth(new Date(year, month - 1, 1))}
            >
              ‹
            </button>
            <b>{monthLabel}</b>
            <button
              type="button"
              className="calendar-nav-btn"
              aria-label="Next month"
              onClick={() => setViewMonth(new Date(year, month + 1, 1))}
            >
              ›
            </button>
          </div>
          <div className="calendar-weekdays">
            {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>
          <div className="calendar-grid">
            {cells.map(({ date, inMonth }) => {
              const isSelected = Boolean(value.selectedDate && isSameDay(date, value.selectedDate));
              const isTodayCell = isSameDay(date, today);
              return (
                <button
                  type="button"
                  key={date.toISOString()}
                  className={`calendar-day${inMonth ? "" : " muted"}${isTodayCell ? " today" : ""}${isSelected ? " selected" : ""}`}
                  onClick={() => {
                    onChange({
                      label: formatCalendarButtonDate(date),
                      selectedDate: date,
                    });
                    setOpen(false);
                  }}
                >
                  {date.getDate()}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function OverviewPage({ title }: { title:string }) {
  const isLive = hasAdminSession();
  const [dateRange, setDateRange] = useState<DateRangeOption>({
    label: "Last 30 days",
    selectedDate: null,
  });
  const [chartTab, setChartTab] = useState<"7D" | "30D" | "90D">("30D");
  const [summary,setSummary]=useState<DashboardSummaryData|null>(null);
  const [health,setHealth]=useState<DashboardHealthData|null>(null);
  const [alerts,setAlerts]=useState<DashboardAlertsData|null>(null);
  const [activity,setActivity]=useState<DashboardActivityData|null>(null);
  const [revOverview,setRevOverview]=useState<Record<string,unknown>|null>(null);
  const [telemetry,setTelemetry]=useState<DashboardTelemetryData|null>(null);

  useEffect(() => {
    if (!hasAdminSession()) return;
    let cancelled = false;
    const dateStr = dateRange.selectedDate ? formatLocalYyyyMmDd(dateRange.selectedDate) : undefined;
    Promise.all([
      fetchDashboardSummary(dateStr),
      fetchDashboardHealth(),
      fetchDashboardAlerts(),
      fetchDashboardActivity(20, { date: dateStr }),
      fetchRevenueOverview(chartTab === "7D" ? 7 : chartTab === "90D" ? 90 : 30),
      fetchDashboardTelemetry(chartTab, dateStr),
    ])
      .then(([s, h, al, act, rev, tel]) => {
        if (cancelled) return;
        setSummary(s);
        setHealth(h);
        setAlerts(al);
        setActivity(act);
        setRevOverview(rev);
        setTelemetry(tel);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [title, chartTab, dateRange.selectedDate]);

  const chartSeries = useMemo(() => {
    if (!isLive || !telemetry) return undefined;
    if (title === "Business Overview") {
      return (telemetry.series?.revenue || []).map((r) => ({
        label: r.date.slice(5),
        v1: Number(r.total || 0),
        v2: Number(r.gymPayments || 0),
      }));
    }
    return (telemetry.series?.users || []).map((r) => ({
      label: r.date.slice(5),
      v1: Number(r.newUsers || 0),
    }));
  }, [isLive, telemetry, title]);

  const liveMetrics: string[][] = useMemo(() => {
    if (!isLive) return [];
    if (title === "Business Overview") {
      return [
        ["30D Gross Revenue", formatDashboardInr(Number(summary?.revenue?.gross30d ?? (revOverview as any)?.grossRevenue ?? 0))],
        ["Gym Payments (30D)", formatDashboardInr(Number(summary?.revenue?.gymPayments30d ?? (revOverview as any)?.gymRevenue ?? 0))],
        ["Ticket Sales (30D)", formatDashboardInr(Number(summary?.revenue?.ticketTransactions30d ?? (revOverview as any)?.ticketRevenue ?? 0))],
        ["Total Users", String(summary?.users?.total ?? 0)],
        ["Verified Businesses", String(summary?.businesses?.verified ?? 0)],
        ["Activated Businesses", String(summary?.businesses?.activated ?? 0)],
        ["Active Pro", String(summary?.subscriptions?.activePro ?? 0)],
        ["Published Events", String(summary?.events?.published ?? 0)],
      ];
    }
    if (title === "System Health") {
      const svcs = Object.entries(health?.services || {}).map(([k, v]) => [
        k.toUpperCase(),
        String(v?.status || "unknown"),
      ]);
      return [["Overall Status", String(health?.overall || "checking")], ...svcs];
    }
    const logs = activity?.recentAuditLogs || [];
    const authFailures = logs.filter((l) => /fail|lock|deny|ban/i.test(String(l.action || ""))).length;
    return [
      ["Audit Logs (Recent)", String(logs.length)],
      ["Blocked Users", String(summary?.users?.blocked ?? 0)],
      ["Security / Ban Actions", String(authFailures)],
      ["Active Alerts", String(alerts?.totalAlerts ?? 0)],
      ["Critical Alerts", String(alerts?.criticalCount ?? 0)],
      ["Pending Businesses", String(summary?.businesses?.pendingVerification ?? 0)],
    ];
  }, [isLive, title, summary, health, alerts, activity, revOverview]);

  const subtitle = title === "System Health"
    ? "Live backend service status"
    : title === "Security Center"
      ? "Privileged audit operations & safety posture"
      : "Recurring and transactional revenue";
  return <div className="page">
    <div className="page-head"><div><div className="eyebrow">{title.includes("Health")?"Platform":title.includes("Security")?"Security":"Analytics"}</div><div className="page-title">{title}</div><div className="page-subtitle">{isLive ? `Live metrics from Stron-Backend (${dateRange.label}).` : "Sign in to load live backend metrics."}</div></div><DateRangeFilterButton value={dateRange} onChange={setDateRange}/></div>
    <div className="metrics four">{liveMetrics.length === 0 ? <Metric label="Status" value={isLive ? "Loading..." : "Not signed in"}/> : liveMetrics.map(([l,v])=><Metric label={l} value={v} key={l}/>)}</div>
    <div className="analytics-grid"><section className="panel chart-panel"><div className="panel-head"><div><div className="panel-title">{title}</div><div className="panel-sub">{subtitle} · {chartTab}</div></div><div className="segmented">{(["7D","30D","90D"] as const).map(t=><button key={t} className={chartTab===t?"active":""} onClick={()=>setChartTab(t)}>{t}</button>)}</div></div><LineChart series={chartSeries} rangeLabel={chartTab} formatValue={title === "Business Overview" ? formatDashboardInr : undefined}/></section><section className="panel insight"><span className="insight-icon"><Icon name="spark"/></span><div className="panel-title">STRON insight</div><p>{isLive ? `Connected to live MongoDB telemetry: ${summary?.users?.active30d ?? 0} active users (30D), ${summary?.businesses?.activated ?? 0} activated businesses, and ${alerts?.totalAlerts ?? 0} open operational alerts.` : "Sign in with an admin account to view live MongoDB telemetry."}</p><Button tone="primary" onClick={() => { if (isLive) void downloadReportCsv("executive_summary"); }}>Export snapshot</Button></section></div>
  </div>;
}

function CommandScreen({ title, navigate }: { title:string; navigate:(s:string)=>void }) {
  const [filter,setFilter]=useState("All");
  const [searchQ,setSearchQ]=useState("");
  const isLive = hasAdminSession();
  const [liveSummary,setLiveSummary]=useState<DashboardSummaryData|null>(null);
  const [liveActivity,setLiveActivity]=useState<DashboardActivityData|null>(null);
  const [liveAlerts,setLiveAlerts]=useState<DashboardAlertsData|null>(null);
  const [liveHealth,setLiveHealth]=useState<DashboardHealthData|null>(null);

  useEffect(() => {
    if (!hasAdminSession()) return;
    let cancelled = false;
    Promise.all([
      fetchDashboardSummary(),
      fetchDashboardActivity(50),
      fetchDashboardAlerts(),
      fetchDashboardHealth(),
    ])
      .then(([s, act, al, hl]) => {
        if (cancelled) return;
        setLiveSummary(s);
        setLiveActivity(act);
        setLiveAlerts(al);
        setLiveHealth(hl);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [title]);

  if(title==="Live Activity") {
    const streamRows = (liveActivity?.recentAuditLogs || []).map((log, idx) => {
      const ts = log.timestamp ? new Date(log.timestamp) : null;
      const timeStr = ts && !Number.isNaN(ts.getTime())
        ? ts.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false })
        : "—";
      const dateStr = ts && !Number.isNaN(ts.getTime())
        ? ts.toLocaleDateString("en-GB", { day: "2-digit", month: "short" })
        : "Live";
      const res = String(log.resource || "Security");
      const domainLabel = /user|account/i.test(res)
        ? "Users"
        : /business/i.test(res)
          ? "Businesses"
          : /event|listing/i.test(res)
            ? "Events"
            : /payment|payout|promo|sub|refund/i.test(res)
              ? "Revenue"
              : "Security";
      return {
        key: String(log._id || idx),
        time: timeStr,
        date: dateStr,
        domain: domainLabel,
        action: String(log.action || "Admin action"),
        details: [log.resource, log.resourceId, log.adminEmail, log.reason].filter(Boolean).join(" · "),
        status: "Recorded",
      };
    });

    const filteredRows = streamRows.filter((row) => {
      const domainMatch =
        filter === "All" ||
        row.domain.toLowerCase().startsWith(filter.toLowerCase().replace(/s$/, ""));
      const textMatch =
        !searchQ.trim() ||
        `${row.action} ${row.details} ${row.domain}`.toLowerCase().includes(searchQ.toLowerCase());
      return domainMatch && textMatch;
    });

    return <div className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Command Center</div>
          <div className="page-title">Live Activity</div>
          <div className="page-subtitle">{isLive ? "Real-time audit stream from Stron-Backend." : "Sign in to inspect the live audit stream."}</div>
        </div>
        <div className="live-control"><i/>Live updates on <Button icon="download" onClick={() => { if (isLive) void downloadReportCsv("executive_summary"); }}>Export summary</Button></div>
      </div>
      <div className="metrics four">
        <Metric label="Events tracked" value={String(liveSummary?.events?.total ?? 0)} />
        <Metric label="30D active users" value={String(liveSummary?.users?.active30d ?? 0)} />
        <Metric label="Audit actions loaded" value={String(streamRows.length)} />
        <Metric label="Pending queue" value={String((liveActivity?.pendingQueue?.events?.length || 0) + (liveActivity?.pendingQueue?.businesses?.length || 0))} />
      </div>
      <section className="panel activity-console">
        <div className="activity-filters">
          {["All","Users","Businesses","Events","Revenue","Security"].map(x=><button className={filter===x?"active":""} onClick={()=>setFilter(x)} key={x}>{x}</button>)}
          <div className="search-field"><Icon name="search" size={15}/><input placeholder="Filter activity..." value={searchQ} onChange={(e)=>setSearchQ(e.target.value)}/></div>
        </div>
        <div className="stream-head"><span>Time</span><span>Domain</span><span>Activity</span><span>Details</span><span>Classification</span></div>
        {filteredRows.length === 0 ? (
          <div style={{ padding: "18px 12px", fontSize: 12, color: "var(--muted)" }}>
            No matching activity events found.
          </div>
        ) : filteredRows.map((x,i)=><button className="stream-row" key={x.key} onClick={()=>navigate(x.domain==="Revenue"?"Payments":x.domain==="Events"?"Events":x.domain==="Businesses"?"Businesses":"Accounts")}><time>{x.time}<small>{x.date}</small></time><span className={`domain-icon d${i%4}`}><Icon name={x.domain.startsWith("Business")?"building":x.domain==="Revenue"?"wallet":x.domain.startsWith("Event")?"calendar":x.domain==="Security"?"lock":"users"}/>{x.domain}</span><b>{x.action}</b><span>{x.details}</span><Status>{x.status}</Status><Icon name="arrow" size={14}/></button>)}
      </section>
    </div>;
  }

  if(title==="Alerts") {
    const rawAlerts = (liveAlerts?.alerts || []).map((a) => ({
      id: a.id,
      severity: a.severity ? a.severity.charAt(0).toUpperCase() + a.severity.slice(1) : "High",
      title: a.title,
      meta: `${a.domain} · ${a.count} item${a.count === 1 ? "" : "s"}`,
      owner: getAdminProfile()?.name || "Operations",
      target: mapAlertTargetRoute(a.targetRoute, a.domain),
    }));
    const alertsFiltered = filter === "All"
      ? rawAlerts
      : rawAlerts.filter((a) => a.severity.toLowerCase() === filter.toLowerCase());
    const critCount = Number(liveAlerts?.criticalCount || 0);
    const highCount = Number(liveAlerts?.highCount || 0);
    const medCount = rawAlerts.filter((a) => a.severity === "Medium").length;
    const topCritical = rawAlerts.find((a) => a.severity === "Critical") || rawAlerts[0];

    return <div className="page">
      <div className="page-head"><div><div className="eyebrow">Command Center</div><div className="page-title">Alerts</div><div className="page-subtitle">{isLive ? "Live prioritized operational queues from Stron-Backend." : "Sign in to load live operational alerts."}</div></div><Button onClick={() => navigate("System Health")}>Service health</Button></div>
      <div className="alert-summary">
        <div className="critical-block">
          <Icon name="alert"/>
          <div>
            <b>{critCount} critical alert{critCount === 1 ? "" : "s"}</b>
            <span>{topCritical ? topCritical.title : "All critical monitors are currently nominal."}</span>
          </div>
          <Button tone="danger" onClick={()=>navigate(topCritical ? topCritical.target : "System Health")}>Investigate now</Button>
        </div>
        {[["Total alerts", String(rawAlerts.length)],["Critical", String(critCount)],["High priority", String(highCount)],["Medium / Queue", String(medCount)]].map(([x,v])=><div key={x}><span>{x}</span><b>{v}</b></div>)}
      </div>
      <div className="alert-layout">
        <section className="panel alert-queue">
          <div className="panel-head">
            <div><div className="panel-title">Active alert queue</div><div className="panel-sub">Ordered by severity and business impact</div></div>
            <div className="segmented">
              {["All","Critical","High","Medium"].map((lvl) => (
                <button key={lvl} className={filter===lvl?"active":""} onClick={()=>setFilter(lvl)}>{lvl}</button>
              ))}
            </div>
          </div>
          {alertsFiltered.length === 0 ? (
            <div style={{ padding: "18px 8px", fontSize: 12, color: "var(--muted)" }}>No alerts match this severity filter.</div>
          ) : alertsFiltered.map((a)=><div className="alert-case" key={a.id}><span className={`alert-severity ${a.severity.toLowerCase()}`}>{a.severity}</span><div><b>{a.title}</b><span>{a.meta}</span></div><span className="owner">{a.owner}</span><Button onClick={()=>navigate(a.target)}>Open workflow</Button></div>)}
        </section>
        <section className="panel alert-rules">
          <div className="panel-title">Backend system posture</div>
          <div className="donut"><div><b>{liveHealth?.overall === "healthy" ? "100%" : isLive ? "Check" : "—"}</b><span>API status</span></div></div>
          {[
            ["Overall health", String(liveHealth?.overall || "unknown")],
            ["Database", String(liveHealth?.services?.database?.status || "unknown")],
            ["Pending audit actions", String(liveActivity?.recentAuditLogs?.length || 0)],
            ["Escalated queue items", String(rawAlerts.length)],
          ].map(([a,b])=><div className="info-row" key={a}><span>{a}</span><b>{b}</b></div>)}
        </section>
      </div>
    </div>;
  }

  const usersTotal = Number(liveSummary?.users?.total || 0);
  const activeRate = Number(liveSummary?.growth?.activeRatePct || 0);
  const bizTotal = Number(liveSummary?.businesses?.total || 0);
  const bizActivated = Number(liveSummary?.businesses?.activated || 0);
  const execScore = isLive
    ? Math.round(
        (Math.min(100, activeRate) +
          (bizTotal > 0 ? Math.min(100, (bizActivated / bizTotal) * 100) : 0) +
          (liveHealth?.overall === "healthy" ? 100 : 60)) /
          3,
      )
    : 0;

  return <div className="page executive">
    <div className="page-head">
      <div>
        <div className="eyebrow">{new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" })}</div>
        <div className="page-title">Executive Summary</div>
        <div className="page-subtitle">{isLive ? "Live STRON platform health & performance briefing from Stron-Backend." : "Sign in to load live Executive Summary metrics."}</div>
      </div>
      <div className="entity-actions">
        <Button icon="download" onClick={() => { if (isLive) void downloadReportCsv("executive_summary"); }}>Export report</Button>
      </div>
    </div>
    <div className="executive-hero">
      <div><span>Overall STRON health</span><b>{execScore}<small>/100</small></b><em>{isLive ? "Live platform index" : "Not connected"}</em></div>
      <div>
        <div className="panel-title">Executive narrative</div>
        <p>
          {isLive
            ? `STRON currently serves ${usersTotal.toLocaleString("en-IN")} total users (${activeRate}% active in 30D) across ${bizTotal.toLocaleString("en-IN")} businesses (${liveSummary?.businesses?.verified || 0} verified) and ${Number(liveSummary?.events?.total || 0)} events, generating ${formatDashboardInr(Number(liveSummary?.revenue?.gross30d || 0))} in 30-day gross volume.`
            : "Authenticate with Stron-Backend to populate live KPIs and platform narrative."}
        </p>
      </div>
    </div>
    <div className="metrics four">
      <Metric label="Active rate (30D)" value={`${activeRate}%`} meta={isLive ? `${liveSummary?.users?.active30d || 0} active users` : undefined}/>
      <Metric label="Revenue (30D)" value={formatDashboardInr(Number(liveSummary?.revenue?.gross30d || 0))} change={formatGrowthBadge(liveSummary?.growth?.revenuePct)}/>
      <Metric label="Verified businesses" value={String(liveSummary?.businesses?.verified || 0)} meta={isLive ? `of ${bizTotal} total` : undefined}/>
      <Metric label="Active alerts" value={String(liveAlerts?.totalAlerts ?? 0)}/>
    </div>
    <div className="exec-grid">
      <section className="panel">
        <div className="panel-title">Platform highlights</div>
        {[
          `${usersTotal.toLocaleString("en-IN")} total users onboarded`,
          `${bizActivated} businesses activated with live offerings`,
          `${Number(liveSummary?.subscriptions?.activePro || 0)} active STRON Pro subscriptions`,
          `${Number(liveSummary?.events?.published || 0)} published events · ${Number(liveSummary?.events?.live || 0)} live`,
        ].map(x=><div className="exec-item positive" key={x}><Icon name="arrow" size={15}/>{x}</div>)}
      </section>
      <section className="panel">
        <div className="panel-title">Attention & blockers</div>
        {((liveAlerts?.alerts || []).length > 0
          ? (liveAlerts?.alerts || []).slice(0, 4).map((a) => a.title)
          : ["No open operational blockers reported"]
        ).map(x=><div className="exec-item negative" key={x}><Icon name="arrow" size={15}/>{x}</div>)}
      </section>
      <section className="panel">
        <div className="panel-title">Operational queues</div>
        {[
          `${Number(liveSummary?.businesses?.pendingVerification || 0)} businesses awaiting verification`,
          `${Number(liveSummary?.events?.pendingReview || 0)} events pending editorial review`,
          `${Number(liveAlerts?.criticalCount || 0)} critical alerts requiring action`,
          `${Number(liveAlerts?.highCount || 0)} high-priority operational items`,
        ].map((x,i)=><div className="priority-item" key={x}><b>0{i+1}</b><span>{x}</span></div>)}
      </section>
    </div>
  </div>;
}

const analyticsConfig: Record<string,{chart:string; subtitle:string}> = {
  "Product Analytics":{chart:"Active users",subtitle:"Daily, weekly and monthly engagement"},
  "User Analytics":{chart:"User acquisition",subtitle:"Acquisition and activation by channel"},
  "Business Analytics":{chart:"Business growth",subtitle:"Acquisition, commerce conversion and product adoption"},
  "Trainer Analytics":{chart:"Trainer ecosystem growth",subtitle:"Programming, trainee outcomes, creator commerce and Business partnerships"},
  "Event Analytics":{chart:"Event discovery and conversion",subtitle:"Performance across all published events"},
  "Revenue Analytics":{chart:"Recurring revenue",subtitle:"MRR, expansion and contraction"},
};

function AnalyticsScreen({ title }: { title:string }) {
  const isLive = hasAdminSession();
  const [range,setRange]=useState(()=>localStorage.getItem(`stron-range-${title}`)||"30 Days");
  const periodParam: "7D" | "30D" | "90D" | "1Y" =
    range === "Today" || range === "7 Days"
      ? "7D"
      : range === "90 Days"
        ? "90D"
        : range === "12 Months"
          ? "1Y"
          : "30D";

  const [liveMetrics, setLiveMetrics] = useState<string[][] | null>(null);
  const [liveFunnelSteps, setLiveFunnelSteps] = useState<Array<{ stage: string; count: number }> | null>(null);
  const [liveRetention, setLiveRetention] = useState<Record<string, number> | null>(null);
  const [liveSegments, setLiveSegments] = useState<Array<Record<string, unknown>>>([]);
  const [liveTelemetrySeries, setLiveTelemetrySeries] = useState<DashboardTelemetryData | null>(null);
  const [newSegName, setNewSegName] = useState("");
  const [newSegRule, setNewSegRule] = useState("active_30d");
  const [segMsg, setSegMsg] = useState<string | null>(null);

  useEffect(()=>localStorage.setItem(`stron-range-${title}`,range),[range,title]);
  useEffect(() => {
    setLiveMetrics(null);
    setLiveFunnelSteps(null);
    setLiveRetention(null);
    setLiveTelemetrySeries(null);
    if (!hasAdminSession()) return;
    let cancelled = false;
    loadAnalyticsMetrics(title, periodParam)
      .then((m) => {
        if (!cancelled && m) setLiveMetrics(m);
      })
      .catch(() => {});
    fetchDashboardTelemetry(periodParam)
      .then((tel) => {
        if (!cancelled) setLiveTelemetrySeries(tel);
      })
      .catch(() => {});
    if (title === "Funnels") {
      fetchAnalyticsDomain("funnels", periodParam)
        .then((d) => {
          if (!cancelled && Array.isArray(d.steps)) {
            setLiveFunnelSteps(d.steps as Array<{ stage: string; count: number }>);
          }
        })
        .catch(() => {});
    }
    if (title === "Cohorts" || title === "Retention") {
      fetchAnalyticsDomain("retention", periodParam)
        .then((d) => {
          if (!cancelled && d.metrics && typeof d.metrics === "object") {
            setLiveRetention(d.metrics as Record<string, number>);
          }
        })
        .catch(() => {});
    }
    if (title === "Segments") {
      fetchSegments()
        .then((res) => {
          if (!cancelled) setLiveSegments(res.segments || []);
        })
        .catch(() => {});
    }
    return () => { cancelled = true; };
  }, [title, periodParam]);

  if(title==="Funnels") {
    const stepsList = liveFunnelSteps || [];
    const baseCount = stepsList[0]?.count || 1;
    const endCount = stepsList[stepsList.length - 1]?.count || 0;
    const convPct = ((endCount / baseCount) * 100).toFixed(1);
    return <div className="page">
      <AnalyticsHeader title="Funnels" subtitle={isLive ? `Live user activation conversion (${periodParam})` : "Sign in to load user activation funnel metrics"} range={range} setRange={setRange}/>
      <div className="funnel-layout">
        <section className="panel">
          <div className="panel-head"><div><div className="panel-title">User activation funnel</div><div className="panel-sub">Unique users · window: {periodParam}</div></div><Status>{`${convPct}% converted`}</Status></div>
          <div className="funnel">
            {stepsList.length === 0 ? <div style={{ padding: 16, fontSize: 12, color: "var(--muted)" }}>{isLive ? "Loading funnel steps..." : "Sign in to load live funnel data."}</div> : stepsList.map((s, i) => {
              const share = baseCount > 0 ? Math.round((Number(s.count || 0) / baseCount) * 100) : 0;
              return (
                <div className="funnel-row" key={s.stage}>
                  <div style={{ width: `${Math.max(18, share)}%` }}><span>{s.stage}</span><b>{Number(s.count || 0).toLocaleString("en-IN")}</b><em>{share}%</em></div>
                  {i < stepsList.length - 1 && <small>→ next stage</small>}
                </div>
              );
            })}
          </div>
        </section>
        <section className="panel funnel-detail">
          <div className="panel-title">Conversion summary</div>
          <b>{stepsList[0]?.stage || "Account Created"} → {stepsList[stepsList.length - 1]?.stage || "Paid"}</b>
          <p>{isLive ? `${endCount.toLocaleString("en-IN")} users reached final paid conversion out of ${baseCount.toLocaleString("en-IN")} tracked accounts (${convPct}%).` : "Authenticate with Stron-Backend to inspect live funnel conversion."}</p>
        </section>
      </div>
    </div>;
  }

  if(title==="Cohorts"||title==="Retention") {
    const d1 = `${liveRetention?.d1Rate ?? 0}%`;
    const d7 = `${liveRetention?.d7Rate ?? 0}%`;
    const d30 = `${liveRetention?.d30Rate ?? 0}%`;
    const d90 = `${liveRetention?.d90Rate ?? 0}%`;
    return <div className="page">
      <AnalyticsHeader title={title} subtitle={isLive ? `Live return rates across ${Number(liveRetention?.totalUsers || 0).toLocaleString("en-IN")} users (${periodParam})` : "Sign in to load live retention cohorts"} range={range} setRange={setRange}/>
      <div className="metrics four">
        <Metric label="D1 retention" value={d1}/>
        <Metric label="D7 retention" value={d7}/>
        <Metric label="D30 retention" value={d30}/>
        <Metric label="D90 retention" value={d90}/>
      </div>
      <div className="retention-bottom">
        <section className="panel"><div className="panel-title">Retention curve</div><LineChart compact series={isLive ? (liveTelemetrySeries?.series?.users || []).map((r) => ({ label: r.date.slice(5), v1: Number(r.newUsers || 0) })) : undefined} rangeLabel={periodParam}/></section>
        <section className="panel"><div className="panel-title">Window comparison</div>
          {[["D1 active rate", Number(liveRetention?.d1Rate ?? 0)],["D7 active rate", Number(liveRetention?.d7Rate ?? 0)],["D30 active rate", Number(liveRetention?.d30Rate ?? 0)],["D90 active rate", Number(liveRetention?.d90Rate ?? 0)]].map(([x,v])=><div className="segment-bar" key={x}><span>{x}</span><div><i style={{width:`${v}%`}}/></div><b>{v}%</b></div>)}
        </section>
      </div>
    </div>;
  }

  if(title==="Segments") {
    const buildSegmentRules = () =>
      newSegRule === "paid"
        ? [{ field: "has_pro", operator: "eq", value: true }]
        : newSegRule === "blocked"
          ? [{ field: "status", operator: "eq", value: "banned" }]
          : [{ field: "active_within_days", operator: "lte", value: 30 }];

    const handlePreviewSegment = async () => {
      if (!isLive) return;
      try {
        const res = await previewSegment(buildSegmentRules());
        setSegMsg(`Live preview: ${Number(res.matchedCount ?? 0).toLocaleString("en-IN")} matching users.`);
      } catch (err) {
        setSegMsg(err instanceof Error ? err.message : "Preview failed");
      }
    };

    const handleInspectMembers = async (id: string, segName: string) => {
      if (!isLive || !id) return;
      try {
        const res = await fetchSegmentMembers(id, 1, 10);
        const count = res.items?.length || 0;
        const sampleNames = (res.items || []).slice(0, 3).map((u) => String(u.username || u.email || u.uid || "")).filter(Boolean).join(", ");
        setSegMsg(`Segment "${segName}": showing ${count} members${sampleNames ? ` (${sampleNames})` : ""}.`);
      } catch (err) {
        setSegMsg(err instanceof Error ? err.message : "Failed to load members");
      }
    };

    const handleCreateSegment = async () => {
      if (!newSegName.trim() || !isLive) return;
      try {
        await createSegment({
          name: newSegName.trim(),
          description: "Created from Admin Console",
          rules: buildSegmentRules(),
        });
        setNewSegName("");
        setSegMsg("Saved live customer segment.");
        const res = await fetchSegments();
        setLiveSegments(res.segments || []);
      } catch (err) {
        setSegMsg(err instanceof Error ? err.message : "Failed to save segment");
      }
    };
    const handleDeleteSegment = async (id: string) => {
      if (!isLive || !id) return;
      try {
        await deleteSegment(id);
        setLiveSegments((prev) => prev.filter((s) => String(s._id) !== id));
      } catch {}
    };
    return <div className="page">
      <AnalyticsHeader title="Segments" subtitle={isLive ? "Build and save live audience segments in Stron-Backend" : "Sign in to manage customer segments"} range={range} setRange={setRange}/>
      {segMsg && <div className="action-toast info" style={{ marginBottom: 12 }}><Icon name="check" size={16}/><span>{segMsg}</span></div>}
      <div className="segment-layout">
        <section className="panel segment-builder">
          <div className="panel-head"><div><div className="panel-title">Segment builder</div><div className="panel-sub">Users matching rule below</div></div><div style={{ display: "flex", gap: 8 }}><Button onClick={() => void handlePreviewSegment()}>Preview</Button><Button tone="primary" onClick={() => void handleCreateSegment()}>Save segment</Button></div></div>
          <label style={{ display: "block", marginBottom: 10 }}>Segment name<input value={newSegName} onChange={(e) => setNewSegName(e.target.value)} placeholder="e.g. Active Pro Users (30D)" style={{ width: "100%", marginTop: 4 }}/></label>
          <label style={{ display: "block", marginBottom: 10 }}>Rule preset<select value={newSegRule} onChange={(e) => setNewSegRule(e.target.value)} style={{ width: "100%", marginTop: 4 }}>
            <option value="active_30d">Active in last 30 days</option>
            <option value="paid">Has active STRON Pro subscription</option>
            <option value="blocked">Suspended / blocked accounts</option>
          </select></label>
        </section>
        <section className="panel saved-segments">
          <div className="panel-title">Saved segments ({liveSegments.length})</div>
          {liveSegments.length === 0 ? <div style={{ padding: 14, fontSize: 12, color: "var(--muted)" }}>{isLive ? "No segments saved yet. Create one using the builder." : "Sign in to view saved segments."}</div> : liveSegments.map((s) => (
            <div key={String(s._id || s.name)} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "8px 0", borderBottom: "1px solid #222630" }}>
              <button style={{ flex: 1, textAlign: "left", background: "transparent", border: 0, color: "inherit", cursor: "pointer" }} onClick={() => void handleInspectMembers(String(s._id || ""), String(s.name || "Segment"))}>
                <span><b>{String(s.name || "Segment")}</b><small style={{ display: "block", color: "var(--muted)" }}>{String(s.description || "Dynamic MongoDB rule")} · {String(s.memberCount ?? "Live")} members</small></span>
              </button>
              <Button tone="quiet" onClick={() => void handleDeleteSegment(String(s._id || ""))}>Delete</Button>
            </div>
          ))}
        </section>
      </div>
    </div>;
  }

  const cfg=analyticsConfig[title]||analyticsConfig["Product Analytics"];
  const displayMetrics = liveMetrics || [];
  const domainChartSeries = useMemo(() => {
    if (!isLive || !liveTelemetrySeries) return undefined;
    if (title === "Revenue Analytics") {
      return (liveTelemetrySeries.series?.revenue || []).map((r) => ({
        label: r.date.slice(5),
        v1: Number(r.total || 0),
        v2: Number(r.gymPayments || 0),
      }));
    }
    if (title === "Business Analytics") {
      return (liveTelemetrySeries.series?.businesses || []).map((r) => ({
        label: r.date.slice(5),
        v1: Number(r.newBusinesses || 0),
        v2: Number(r.verifiedBusinesses || 0),
      }));
    }
    return (liveTelemetrySeries.series?.users || []).map((r) => ({
      label: r.date.slice(5),
      v1: Number(r.newUsers || 0),
    }));
  }, [isLive, liveTelemetrySeries, title]);
  return <div className="page">
    <AnalyticsHeader title={title} subtitle={isLive ? `${cfg.subtitle} (${periodParam} live)` : cfg.subtitle} range={range} setRange={setRange}/>
    <div className="metrics four">{displayMetrics.length === 0 ? <Metric label="Status" value={isLive ? "Loading..." : "Not signed in"}/> : displayMetrics.map(([l,v])=><Metric label={l} value={v} key={l}/>)}</div>
    <div className="analytics-main"><section className="panel chart-panel"><div className="panel-head"><div><div className="panel-title">{cfg.chart}</div><div className="panel-sub">Period: {periodParam}</div></div></div><LineChart series={domainChartSeries} rangeLabel={periodParam} formatValue={title === "Revenue Analytics" ? formatDashboardInr : undefined}/></section><section className="panel breakdown"><div className="panel-title">{title==="Revenue Analytics"?"Live metrics ratio":"Metric comparison"}</div>{displayMetrics.slice(0,5).map(([x,v])=><div className="segment-bar" key={x}><span>{x}</span><div><i style={{width:`${Math.min(100, Math.max(12, parseFloat(v.replace(/[^0-9.]/g, "")) || 25))}%`}}/></div><b>{v}</b></div>)}</section></div>
  </div>;
}

function CommerceFunnelScreen(){
  const isLive = hasAdminSession();
  const [stage,setStage]=useState("Brand page visits");
  const [liveStages,setLiveStages]=useState<Array<[string,string,string]>|null>(null);
  const [liveOrders,setLiveOrders]=useState<string[][]>([]);
  const [livePayments,setLivePayments]=useState<string[][]>([]);
  const [liveRevSeries,setLiveRevSeries]=useState<Array<{label:string;v1:number;v2?:number}>>([]);

  useEffect(() => {
    if (!hasAdminSession()) {
      setLiveStages(null);
      setLiveRevSeries([]);
      return;
    }
    let cancelled = false;
    Promise.all([
      fetchAnalyticsDomain("commerce_funnel", "30D"),
      fetchRevenueList("orders", { limit: 25 }),
      fetchRevenueList("payments", { limit: 25 }),
      fetchDashboardTelemetry("30D"),
    ])
      .then(([cf, ords, pays, tel]) => {
        if (cancelled) return;
        const arr = Array.isArray(cf.stages) ? (cf.stages as Array<{ stage: string; count: number }>) : [];
        if (arr.length > 0) {
          setLiveStages(arr.map((s) => [String(s.stage), String(s.count ?? 0), "30D live"]));
          setStage(String(arr[0].stage));
        }
        setLiveRevSeries(
          (tel.series?.revenue || []).map((r) => ({
            label: r.date.slice(5),
            v1: Number(r.total || 0),
            v2: Number(r.gymPayments || 0),
          })),
        );
        setLiveOrders((ords.items || []).map((o) => [
          String(o.customerUid || o.userId || "Customer"),
          String(o.planName || o.eventKey || o.orderId || "Order"),
          o.createdAt ? new Date(String(o.createdAt)).toLocaleDateString("en-IN") : "—",
          `₹${Number(o.amount || 0).toLocaleString("en-IN")}`,
          String(o.status || "Pending"),
        ]));
        setLivePayments((pays.items || []).map((p) => [
          String(p.customerUid || p.organizerUid || "Customer"),
          String(p.planName || p.eventKey || "Payment"),
          p.createdAt ? new Date(String(p.createdAt)).toLocaleDateString("en-IN") : "—",
          `₹${Number(p.amount || 0).toLocaleString("en-IN")}`,
          String(p.status || "SUCCESS"),
        ]));
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const stages = liveStages || [["Brand page visits","0","30D"],["Coupon leads redeemed","0","30D"],["Payment attempts","0","30D"],["Successful purchases","0","30D"]];
  const stageRows =
    stage.toLowerCase().includes("success")
      ? livePayments.filter((r) => /success|captured|paid/i.test(r[4]))
      : stage.toLowerCase().includes("payment")
        ? livePayments
        : liveOrders;

  const visitsVal = Number(stages[0]?.[1] || 0) || 1;
  const paidVal = Number(stages[stages.length - 1]?.[1] || 0);
  const convPct = ((paidVal / visitsVal) * 100).toFixed(1);

  return <div className="page">
    <div className="page-head"><div><div className="eyebrow">Analytics · Commerce</div><div className="page-title">Commerce Funnel</div><div className="page-subtitle">{isLive ? "Live brand-page visits, coupon redemptions, payment attempts, and captured purchases." : "Sign in to load live conversion funnel data."}</div></div><div className="entity-actions"><Button icon="download" onClick={() => { if (isLive) void downloadReportCsv("executive_summary"); }}>Export funnel report</Button></div></div>
    <div className="funnel-stage-grid">{stages.map(([label,value,change],i)=><button className={stage===label?"active":""} onClick={()=>setStage(label)} key={label}><span>{label}</span><b>{value}</b><em>{change}</em>{i<stages.length-1&&<i><Icon name="arrow" size={15}/></i>}</button>)}</div>
    <div className="funnel-summary"><section className="panel"><div className="panel-head"><div><div className="panel-title">Visit-to-purchase performance</div><div className="panel-sub">{isLive ? "Live 30D aggregation" : "Awaiting backend session"}</div></div><Status>{convPct}% converted</Status></div><LineChart compact series={isLive ? liveRevSeries : undefined}/></section><section className="panel journey-health"><div className="panel-title">Journey conversion</div>{stages.map(([k,v])=><div className="info-row" key={k}><span>{k}</span><b>{v}</b></div>)}</section></div>
    <section className="panel tab-table funnel-records"><div className="panel-head"><div><div className="panel-title">{stage}</div><div className="panel-sub">{isLive ? `${stageRows.length} live backend records` : "Connect backend to inspect records"}</div></div></div><div className="table-scroll"><table><thead><tr>{["Customer","Offer / item","Date","Amount","Status"].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{stageRows.length === 0 ? <tr><td colSpan={5} style={{ textAlign: "center", color: "var(--muted)", padding: 18 }}>No records found for this stage.</td></tr> : stageRows.map((r,i)=><tr key={i}>{r.map((x,j)=><td key={j}>{j===0?<b>{x}</b>:j===r.length-1?<Status>{x}</Status>:x}</td>)}</tr>)}</tbody></table></div></section>
  </div>;
}

function AnalyticsHeader({ title, subtitle, range, setRange }: { title:string; subtitle:string; range:string; setRange:(x:string)=>void }) {
  const isLive = hasAdminSession();
  return <div className="page-head"><div><div className="eyebrow">Analytics</div><div className="page-title">{title}</div><div className="page-subtitle">{subtitle}</div></div><div className="analytics-controls"><select value={range} onChange={e=>setRange(e.target.value)}><option>Today</option><option>7 Days</option><option>30 Days</option><option>90 Days</option><option>12 Months</option></select><Button icon="download" onClick={() => { if (isLive) void downloadReportCsv(title === "Business Analytics" ? "businesses" : title === "Event Analytics" ? "events" : "executive_summary"); }}>Export</Button></div></div>;
}

type ModuleSpec={subtitle:string;columns:string[];primary:string};
const completeModules:Record<string,ModuleSpec>={
  Activity:{subtitle:"Platform-level fitness activity, sessions and synchronization health.",columns:["Race / Activity","ID","Owner UID","Type","Updated","Status"],primary:"Export activity"},
  "Social Feed":{subtitle:"Moderate Individual posts, workout shares, race results, polls, comments and audience privacy.",columns:["Post","ID","Author UID","Type","Updated","Status"],primary:"Review reports"},
  Friendships:{subtitle:"Investigate friend requests, invite links, blocks, spam patterns and relationship safety.",columns:["Relationship","ID","Requester UID","Category","Updated","Status"],primary:"Review alerts"},
  Leaderboards:{subtitle:"Monitor distance, strength and speed rankings with source quality and integrity checks.",columns:["Leaderboard","ID","User UID","Board Type","Completed","Status"],primary:"Review rankings"},
  "Event Check-ins":{subtitle:"Trace QR, shared-code and manual event or Business check-ins across successful and failed attempts.",columns:["Check-in Target","User UID","Type","Checked In","Status"],primary:"Investigate failures"},
  "Weight & Body Metrics":{subtitle:"Review Individual-entered weight history, units, connected sources, anomalies and privacy access.",columns:["Entry","ID","Individual UID","Type","Logged","Status"],primary:"Review anomalies"},
  Challenges:{subtitle:"Create and operate STRON’s four supported challenge modes: Face Off, King of the Hill, Step Race, and Marathon.",columns:["Challenge","ID","Participant","Mode","Updated","Status"],primary:"Create challenge"},
  Content:{subtitle:"Publish announcements, banners, promotions and educational content.",columns:["Content","ID","Owner","Type","Updated","Status"],primary:"Create content"},
  Reviews:{subtitle:"Central moderation for Business, trainer and event reviews.",columns:["Review","ID","Reviewer UID","Type","Updated","Status"],primary:"Export reviews"},
  Refunds:{subtitle:"Review and control customer refunds with production safeguards.",columns:["Payment","ID","Customer UID","Amount","Date","Status"],primary:"Create refund"},
  Revenue:{subtitle:"Company-wide recurring and transactional revenue operations.",columns:["Payment","ID","Customer UID","Amount","Date","Status"],primary:"Export report"},
  Payouts:{subtitle:"Reconcile and release payouts to the verified bank account of the Business or Trainer creator profile.",columns:["Settlement","ID","Creator UID","Net Payable","Date","Status"],primary:"Run payouts"},
  Approvals:{subtitle:"One queue for high-trust operational and financial approvals.",columns:["ID","Type","Submitted","Tier","Submitted At","Status"],primary:"Review next"},
  Support:{subtitle:"Resolve customer issues while protecting account and payment data.",columns:["Ticket ID","Issue","Customer UID","Priority","Created","Status"],primary:"Create ticket"},
  Webhooks:{subtitle:"Inspect webhook delivery, failures and retry activity.",columns:["Webhook ID","Provider","Event","Created","Failure / Retries","Status"],primary:"Refresh webhooks"},
  "Background Jobs":{subtitle:"Monitor asynchronous production work, retries and failures.",columns:["Queue Mode","Store","Connection","Checked","Status"],primary:"Refresh queues"},
  Sessions:{subtitle:"Review and revoke privileged administrator sessions.",columns:["Session","User Agent","Source","IP","Created","Last Active","Status"],primary:"Revoke all"},
  Impersonation:{subtitle:"Time-limited, read-only support access with complete logging.",columns:["Admin","User","Reason","Started","Expires","Status"],primary:"View as user"},
  "Event Publishing":{subtitle:"Review events created by Business or Trainer profiles, including descriptive organizer name, schedule, registration, tickets and publication readiness.",columns:["Event","Key","Organizer","Format","Date","Status"],primary:"Review event"},
  "Training Programs":{subtitle:"Moderate Trainer-created strength workouts, speed sessions and mapped running routes.",columns:["Program","ID","Trainer UID","Type","Updated","Status"],primary:"Review program"},
  "Workout Sessions":{subtitle:"Inspect active, completed, cancelled and abandoned strength or running sessions with personal records and evidence.",columns:["Session","ID","User UID","Type","Updated","Status"],primary:"Export sessions"},
  "Performance Records":{subtitle:"Review exercise history, personal records, fitness age, muscle recovery and anomalous performance changes.",columns:["Record","ID","User UID","Category","Updated","Status"],primary:"Review anomalies"},
  "Diet Plans":{subtitle:"Inspect Trainer-created meal plans, nutrition structure, member assignment and safety reports.",columns:["Diet plan","ID","Creator UID","Type","Updated","Status"],primary:"Review diet plan"},
  "Exercise Library":{subtitle:"Manage searchable STRON exercises and custom records submitted by Trainers or Individuals.",columns:["Exercise","ID","Owner","Muscle / Type","Updated","Status"],primary:"Add exercise"},
  "Training Assignments":{subtitle:"Trace workouts and diet plans assigned by Trainers to selected trainees and Business cohorts.",columns:["Assignment","ID","Trainer UID","Category","Updated","Status"],primary:"Refresh assignments"},
  "Progress Media":{subtitle:"Moderate optional workout and run photos with trainee consent, privacy controls and retention policy.",columns:["Media","ID","User UID","Category","Uploaded","Status"],primary:"Review media"},
  "Trainer Plans":{subtitle:"Control paid plans created by Trainer profiles, including pricing, visibility, included coaching and member access.",columns:["Plan","Trainer","Category","Price","Members","Status"],primary:"Review plan"},
  "Plan Requests":{subtitle:"Track Individual requests for private-plan access, custom pricing, renewals and provider responses.",columns:["Request","ID","Requester UID","Type","Updated","Status"],primary:"Review request"},
  "Business Memberships":{subtitle:"Manage the relationship between individuals, businesses, plans, validity and payment state.",columns:["Plan / Order","ID","User UID","Amount","Date","Status"],primary:"Refresh memberships"},
  "Gym Plans":{subtitle:"Review membership plans listed by verified gym profiles and their owner accounts.",columns:["Gym plan","Gym profile","Category","Price","Members","Status"],primary:"Review gym plan"},
  Listings:{subtitle:"Operate gym- and trainer-created workshops and event listings; paid membership plans stay in Gym Plans or Trainer Plans.",columns:["Listing","Creator Profile","Category","Price","Registrations","Status"],primary:"Refresh listings"},
  Orders:{subtitle:"Inspect purchases across Business and Trainer plans, listings, events, discounts and settlement allocation.",columns:["Order","ID","Customer UID","Amount","Date","Status"],primary:"Export orders"},
  "Bank Accounts":{subtitle:"Verify Business and Trainer settlement accounts and protect high-risk bank-detail changes.",columns:["Account Holder","ID","Owner Type","Account / IFSC","Updated","Status"],primary:"Review verification"},
  Partnerships:{subtitle:"Govern trainer-business proposals, revenue splits, negotiation history and disputes.",columns:["Partnership / Staff","ID","Owner / User","Category","Updated","Status"],primary:"Review proposal"},
  "WhatsApp Automations":{subtitle:"Control transactional receipts, failed-payment reminders and manual renewal sequences.",columns:["Automation","Business ID","Audience","Updated","Status"],primary:"Refresh automations"},
  "Business Broadcasts":{subtitle:"Review one-time business messages, audience snapshots, consent and delivery health.",columns:["Message Type","Recipient / Business","Direction","Sent","Status"],primary:"Review broadcast"},
  "Message Templates":{subtitle:"Approve and version transactional, utility and marketing message templates.",columns:["Template","Category","Kind","Language","Status"],primary:"Refresh templates"},
  "Credit Ledger":{subtitle:"Maintain an immutable ledger for purchased, granted, reserved, consumed and returned message credits.",columns:["Business ID","Balance","Entries","Updated","Status"],primary:"Add adjustment"},
  "Delivery Logs":{subtitle:"Trace recipient-level provider delivery while enforcing consent and privacy controls.",columns:["Type","Recipient","Direction","Sent","Status"],primary:"Export logs"},
  Verification:{subtitle:"One trust queue for businesses, listings, plans, identities, qualifications, locations, and bank accounts.",columns:["ID","Type","Title","Tier","Submitted","Status"],primary:"Review next"},
  "Consent & Permissions":{subtitle:"Audit Individual consent for GPS, location, contacts, health fields, progress media, profile visibility and communications.",columns:["User UID","Account","Phone","Analytics","Updated","Status"],primary:"Review consent"},
  Disputes:{subtitle:"Resolve membership, partnership, communication, payment and service disputes with complete evidence.",columns:["Dispute","Type","Raised by","Against","Value","Date","Status"],primary:"Create case"},
  Plans:{subtitle:"Live STRON subscription tiers and merchant plan catalog from MongoDB.",columns:["Plan","Plan ID","Category","Pricing","Active Subscribers","Status"],primary:"Grant entitlement"},
  Payments:{subtitle:"Inspect captured, pending and refunded transactions across STRON.",columns:["Transaction","ID","Customer","Amount","Date","Status"],primary:"Export transactions"},
  Subscriptions:{subtitle:"Manage active STRON Pro & Plus subscriber entitlements and billing status.",columns:["Plan / Offer","ID","User UID","Amount","Updated","Status"],primary:"Grant entitlement"},
};

function ModerationScreen(){
  const [selected,setSelected]=useState(0);
  const [cases, setCases] = useState<string[][]>([]);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const loadReports = useCallback(() => {
    if (!hasAdminSession()) {
      setCases([]);
      return;
    }
    fetchOpsReports()
      .then((res) => {
        setCases(
          (res.items || []).map((r) => [
            String(r._id || ""),
            String(r.category || "Other"),
            String(r.targetId || ""),
            String(r.priority || "Medium"),
            String(r.reporterUid || "reporter"),
            String(r.evidenceNotes || "Reported for admin triage."),
            r.createdAt ? new Date(String(r.createdAt)).toLocaleDateString("en-IN") : "Today",
            String(r.status || "open"),
          ]),
        );
        setSelected(0);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const current = cases[selected] || cases[0] || ["—", "No open report", "—", "Low", "—", "No report cases found in Stron-Backend.", "—", "Clear"];

  const handleModerationDecision = (label: string) => {
    const actionMap: Record<string, "dismiss" | "review" | "escalate" | "resolve"> = {
      "Dismiss report": "dismiss",
      "Warn account": "resolve",
      "Remove content": "resolve",
      "Suspend account": "resolve",
      "Block account": "resolve",
      "Escalate case": "escalate",
    };
    const apiAction = actionMap[label] || "review";
    if (hasAdminSession() && current[0] && current[0] !== "—" && !current[0].startsWith("RPT_")) {
      void actionOpsReport(current[0], apiAction, `Console moderation decision: ${label}`, label)
        .then(() => {
          setStatusNotice(`Updated report (${label}) and recorded audit entry.`);
          loadReports();
        })
        .catch((err) => setStatusNotice(err instanceof Error ? err.message : "Action failed"));
    } else {
      setStatusNotice(`Connect live backend session to record decision: ${label}`);
    }
  };

  return <div className="page"><div className="page-head"><div><div className="eyebrow">Operations</div><div className="page-title">Moderation</div><div className="page-subtitle">Investigate evidence, understand history, and take proportionate action.</div></div><Button icon="activity" onClick={loadReports}>Refresh queue</Button></div>{statusNotice&&<div className="action-toast info"><Icon name="check" size={16}/><span>{statusNotice}</span><button onClick={()=>setStatusNotice(null)}>✕</button></div>}<div className="moderation-board"><section className="panel mod-queue"><div className="panel-title">Queue <span>{cases.length} cases</span></div>{cases.length === 0 ? <div style={{padding:14,fontSize:12,color:"var(--muted)"}}>No report cases found in Stron-Backend.</div> : cases.map((c,i)=><button className={selected===i?"active":""} onClick={()=>setSelected(i)} key={c[0]}><Status>{c[3]}</Status><b>{c[1]}</b><span>{c[2]} · {c[6]}</span></button>)}</section><section className="panel mod-case"><div className="panel-head"><div><div className="eyebrow">{current[0]}</div><div className="panel-title">{current[1]} report</div></div><Status>{current[3]}</Status></div><div className="evidence-card"><span>Reported target</span><b>{current[2]}</b><p>{current[5]}</p></div>{[["Reporter",current[4]],["Current status",current[7]],["Target identifier",current[2]],["Submitted",current[6]]].map(([a,b])=><div className="info-row" key={a}><span>{a}</span><b>{b}</b></div>)}</section><section className="panel mod-action"><div className="panel-title">Take action</div><p>Every decision is permanently recorded in the audit log.</p>{["Dismiss report","Warn account","Remove content","Suspend account","Block account","Escalate case"].map((x,i)=><button className={i===4?"danger":""} key={x} onClick={()=>handleModerationDecision(x)}>{x}<Icon name="arrow" size={14}/></button>)}</section></div></div>;
}

function NotificationScreen(){
  const isLive = hasAdminSession();
  const [channel,setChannel]=useState<"Push"|"Email"|"In-app">("In-app");
  const [audience,setAudience]=useState<"all"|"active_30d"|"paid"|"businesses"|"trainers">("active_30d");
  const [title,setTitle]=useState("");
  const [message,setMessage]=useState("");
  const [deepLink,setDeepLink]=useState("");
  const [sending,setSending]=useState(false);
  const [statusMsg,setStatusMsg]=useState<{ type: "success" | "danger"; text: string } | null>(null);
  const [stats,setStats]=useState<NotificationOpsStats|null>(null);
  const [testPushOpen,setTestPushOpen]=useState(false);

  useEffect(() => {
    if (!hasAdminSession()) return;
    fetchNotificationStats().then(setStats).catch(() => {});
  }, []);

  const audienceCount = stats?.audiences?.[audience] ?? 0;
  const totalUsersBase = stats?.audiences?.all || 1;
  const audienceShare = Math.round((audienceCount / totalUsersBase) * 1000) / 10;

  const handleDispatch = async () => {
    if (!title.trim() || !message.trim()) {
      setStatusMsg({ type: "danger", text: "Enter both notification title and message before sending." });
      return;
    }
    if (!isLive) {
      setStatusMsg({ type: "danger", text: "Connect to the live backend API to send notifications." });
      return;
    }
    setSending(true);
    setStatusMsg(null);
    try {
      const res = await sendAdminBroadcast({
        channel,
        title: title.trim(),
        message: message.trim(),
        audience,
        ...(deepLink.trim() ? { deepLink: deepLink.trim() } : {}),
      });
      setStatusMsg({
        type: "success",
        text: `Delivered to ${res.deliveredCount} of ${res.recipientCount} ${audience} recipients (${res.channel}).`,
      });
      setTitle("");
      setMessage("");
      setDeepLink("");
      fetchNotificationStats().then(setStats).catch(() => {});
    } catch (err) {
      setStatusMsg({ type: "danger", text: err instanceof Error ? err.message : "Failed to broadcast" });
    } finally {
      setSending(false);
    }
  };

  return <div className="page">
    <div className="page-head">
      <div>
        <div className="eyebrow">Communications</div>
        <div className="page-title">Notifications</div>
        <div className="page-subtitle">{isLive ? "Send real inbox broadcasts and inspect live UserNotification telemetry." : "Sign in to send targeted notifications and measure delivery performance."}</div>
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        {isLive && <Button onClick={() => setTestPushOpen(true)}>Send Test Push</Button>}
        <Button onClick={() => { if (isLive) fetchNotificationStats().then(setStats).catch(() => {}); }}>Refresh stats</Button>
      </div>
    </div>
    {statusMsg && (
      <div className={`action-toast ${statusMsg.type}`} style={{ marginBottom: 14 }}>
        <Icon name={statusMsg.type === "success" ? "check" : "alert"} size={16} />
        <span>{statusMsg.text}</span>
      </div>
    )}
    <div className="metrics six">
      <Metric label="Total sent" value={String(stats?.totalSent ?? 0)}/>
      <Metric label="Opened / Read" value={String(stats?.readCount ?? 0)}/>
      <Metric label="Unread" value={String(stats?.unreadCount ?? 0)}/>
      <Metric label="Open rate" value={`${stats?.openRatePct ?? 0}%`}/>
      <Metric label="Dismissed" value={String(stats?.dismissedCount ?? 0)}/>
      <Metric label="Recent broadcasts" value={String(stats?.recentBroadcasts?.length ?? 0)}/>
    </div>
    <div className="notification-builder">
      <section className="panel compose">
        <div className="panel-title">Create notification</div>
        <label>Channel<div className="choice-row">{(["Push","Email","In-app"] as const).map(x=><button className={channel===x?"active":""} onClick={()=>setChannel(x)} key={x}>{x}</button>)}</div></label>
        <label>Title<input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Enter notification title"/></label>
        <label>Message<textarea value={message} onChange={e=>setMessage(e.target.value)} placeholder="Write a clear, useful message for your audience"/></label>
        <div className="form-row"><label>Deep link<input value={deepLink} onChange={e=>setDeepLink(e.target.value)} placeholder="stron://events/..."/></label></div>
      </section>
      <section className="panel audience">
        <div className="panel-title">Audience & delivery</div>
        <label>Target segment<select value={audience} onChange={e=>setAudience(e.target.value as typeof audience)}>
          <option value="active_30d">Active users · Last 30 days</option>
          <option value="all">All non-deleted users</option>
          <option value="paid">STRON Pro subscribers</option>
          <option value="businesses">Business owners</option>
          <option value="trainers">Verified trainers</option>
        </select></label>
        <div className="audience-estimate"><span>Estimated recipients</span><b>{audienceCount.toLocaleString("en-IN")}</b><small>{`${audienceShare}% of platform users`}</small></div>
        <Button tone="primary" onClick={handleDispatch}>{sending ? "Dispatching..." : "Send broadcast now"}</Button>
      </section>
      <section className="phone-preview"><div><small>STRON · {channel}</small><b>{title.trim() || "Notification preview"}</b><p>{message.trim() || "Your message will appear here exactly as recipients see it."}</p></div></section>
    </div>
    {testPushOpen && (
      <ActionPromptModal
        mode={{ kind: "sendTestPush" }}
        close={() => setTestPushOpen(false)}
        onCompleted={(msg) => setStatusMsg({ type: "success", text: msg })}
      />
    )}
  </div>;
}

function ModuleScreen({title, onInspect}:{title:string; onInspect?:(entity:EntityInfo)=>void}){
  const cfg=completeModules[title];
  const isLive = hasAdminSession();
  const [q,setQ]=useState("");
  const [page,setPage]=useState(1);
  const [view,setView]=useState("All");
  const [managedRows,setManagedRows]=useState<string[][]>([]);
  const [liveMetrics,setLiveMetrics]=useState<Array<[string,string]>|null>(null);
  const [actionToast,setActionToast]=useState<string|null>(null);
  const [entityAction,setEntityAction]=useState<{action:"verify"|"remove"|"delete";index:number}|null>(null);
  const [promptMode,setPromptMode]=useState<LiveConsoleActionMode | null>(null);

  useEffect(() => {
    setPage(1);
  }, [title, q]);

  const loadModule = useCallback(async () => {
    if (!hasAdminSession()) {
      setManagedRows([]);
      setLiveMetrics(null);
      return;
    }
    try {
      const live = await loadLiveModuleRows(title, q, page);
      const rowsToSet = live ?? [];
      setManagedRows(rowsToSet);
      const m = await loadLiveModuleMetrics(title, rowsToSet);
      setLiveMetrics(m);
    } catch (err) {
      setManagedRows([]);
      setActionToast(err instanceof Error ? err.message : `Failed to load ${title}`);
    }
  }, [title, q, page, cfg]);

  useEffect(() => {
    void loadModule();
  }, [loadModule]);

  const managedEntityTypes:Record<string,string>={
    Listings:"listing",
    "Gym Plans":"gym plan",
    "Trainer Plans":"trainer plan",
    "Diet Plans":"diet plan",
    "Training Programs":"training program",
    "Event Publishing":"event",
    Challenges:"challenge",
    "Social Feed":"post",
    Reviews:"review",
    "Progress Media":"media",
  };
  const productDomainMap:Record<string,string>={
    Activity:"races",
    "Social Feed":"posts",
    Friendships:"friends",
    Challenges:"challenges",
    Leaderboards:"leaderboards",
    Reviews:"reviews",
    "Training Programs":"workouts",
    "Workout Sessions":"workouts",
    "Training Assignments":"workouts",
    "Performance Records":"workouts",
    "Diet Plans":"diet_plans",
    "Exercise Library":"exercises",
    "Progress Media":"progress",
    "Weight & Body Metrics":"weights",
    Partnerships:"partnerships",
    "Plan Requests":"partnerships",
    Content:"content",
  };
  const canManage=Object.hasOwn(managedEntityTypes,title);
  const visibleRows=managedRows.map((row,index)=>({row,index})).filter(({row})=>{
    const textOk = row.join(" ").toLowerCase().includes(q.toLowerCase());
    if (!textOk) return false;
    if (view === "PRO purchases") return row.includes("STRON PRO");
    if (view === "Requires attention") return /pending|review|open|fail|disputed|escalated/i.test(row.join(" "));
    return true;
  });
  const entityType=managedEntityTypes[title]||"content";
  const applyEntityAction=()=>{
    if(!entityAction)return;
    const row = managedRows[entityAction.index];
    const targetId = row?.[1];
    if (hasAdminSession() && targetId) {
      const pDomain = productDomainMap[title];
      if (pDomain) {
        const mappedAct = entityAction.action === "delete" ? "delete" : entityAction.action === "remove" ? "remove" : "restore";
        void moderateProductEntity(pDomain, targetId, mappedAct, `Console ${entityAction.action}`)
          .then(() => { setActionToast(`${title} record updated in backend.`); void loadModule(); })
          .catch((e) => setActionToast(e instanceof Error ? e.message : "Action failed"));
      } else if (title === "Event Publishing") {
        const promise = entityAction.action === "verify" ? approveEvent(targetId) : rejectEvent(targetId, "Updated via console");
        void promise
          .then(() => { setActionToast("Event status updated."); void loadModule(); })
          .catch((e) => setActionToast(e instanceof Error ? e.message : "Action failed"));
      }
    }
    if(entityAction.action==="delete")setManagedRows(current=>current.filter((_,index)=>index!==entityAction.index));
    else if(entityAction.action==="remove")setManagedRows(current=>current.map((row,index)=>index===entityAction.index?row.map((cell,column)=>column===row.length-1?"Removed":cell):row));
    else setManagedRows(current=>current.map((row,index)=>index===entityAction.index?row.map((cell,column)=>column===row.length-1?"Verified":cell):row));
    setEntityAction(null);
  };
  const handlePrimaryClick = () => {
    if (!isLive) return;
    if (title === "Subscriptions" || title === "Plans") setPromptMode({ kind: "grantEntitlement" });
    else if (title === "Refunds") setPromptMode({ kind: "refundPayment" });
    else if (title === "Challenges") setPromptMode({ kind: "createChallenge" });
    else if (title === "Content") setPromptMode({ kind: "createContentBanner" });
    else if (title === "Exercise Library") setPromptMode({ kind: "createExercise" });
    else if (title === "Sessions") setPromptMode({ kind: "revokeAllSessions" });
    else if (title === "Impersonation") setPromptMode({ kind: "startImpersonation" });
    else if (title === "Payouts") setPromptMode({ kind: "runBatchPayouts" });
    else if (title === "Credit Ledger") setPromptMode({ kind: "adjustCredits" });
    else if (title === "Disputes") setPromptMode({ kind: "createDispute" });
    else if (title === "Support") setPromptMode({ kind: "createTicket" });
    else if (cfg.primary.includes("Export")) void downloadReportCsv("executive_summary");
    else void loadModule();
  };
  const metricsList = liveMetrics || [["Loaded records", String(managedRows.length)]];
  return <div className="page">
    <div className="page-head"><div><div className="eyebrow">STRON Control Center</div><div className="page-title">{title}</div><div className="page-subtitle">{cfg.subtitle}</div></div><Button tone="primary" icon={cfg.primary.includes("Export")?"download":"activity"} onClick={handlePrimaryClick}>{cfg.primary}</Button></div>
    {actionToast && <div className="action-toast info" style={{ marginBottom: 12 }}><Icon name="check" size={16}/><span>{actionToast}</span></div>}
    <div className="metrics six">{metricsList.map(([a,b])=><Metric label={a} value={b} key={a}/>)}</div>
    <div className="table-panel"><div className="table-tools"><div className="search-field"><Icon name="search" size={15}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder={`Search ${title.toLowerCase()}...`}/></div><div className="tool-actions"><Button icon="download" onClick={() => { if (isLive) void downloadReportCsv("executive_summary"); }}>Export</Button></div></div><div className="saved"><span>Saved views</span><button className={view==="All"?"active":""} onClick={()=>setView("All")}>All</button>{title==="Coupons"&&<button className={view==="PRO purchases"?"active":""} onClick={()=>setView("PRO purchases")}>PRO purchases</button>}<button className={view==="Requires attention"?"active":""} onClick={()=>setView("Requires attention")}>Requires attention</button></div>{canManage&&<div className="management-note"><Icon name="shield" size={15}/><span><b>Verification controls enabled</b> Verify publishes trust status; Remove unlists content; Delete permanently purges the record.</span></div>}<div className="table-scroll"><table><thead><tr><th><input type="checkbox"/></th>{cfg.columns.map(x=><th key={x}>{x} <span>↕</span></th>)}<th style={{textAlign:"right"}}>Actions</th></tr></thead><tbody>{visibleRows.length === 0 ? <tr><td colSpan={cfg.columns.length + 2} style={{ textAlign: "center", color: "var(--muted)", padding: 20 }}>No {title.toLowerCase()} records found in Stron-Backend.</td></tr> : visibleRows.map(({row,index})=><tr key={index} style={{cursor:"pointer"}} onClick={()=>onInspect?.(resolveEntityInfo(title,row,cfg.columns))}><td onClick={e=>e.stopPropagation()}><input type="checkbox"/></td>{row.map((x,j)=><td key={j}>{j===0?<b>{x}</b>:j===row.length-1?<Status>{x}</Status>:x}</td>)}<td onClick={e=>e.stopPropagation()}><div style={{display:"flex",alignItems:"center",justifyContent:"flex-end",gap:6}}><button className="entity-info-btn" title="Inspect entity details & audit trail" onClick={()=>{onInspect?.(resolveEntityInfo(title,row,cfg.columns))}}><Icon name="info" size={13}/><span>Info</span></button>{canManage?<div className="row-actions"><Button tone="quiet" onClick={()=>setEntityAction({action:"verify",index})}>Verify</Button><Button tone="default" onClick={()=>setEntityAction({action:"remove",index})}>Remove</Button><Button tone="danger" onClick={()=>setEntityAction({action:"delete",index})}>Delete</Button>{title==="Challenges"&&isLive?<Button tone="quiet" onClick={()=>setPromptMode({kind:"challengeDetails",challengeId:row[1]||row[0],title:row[0]})}>Leaderboard</Button>:null}</div>:isLive&&(title==="Payments"||title==="Refunds")&&hasAdminPermission("finance:write")?<Button tone="danger" onClick={()=>setPromptMode({kind:"refundPayment",paymentId:row[1]||row[0],label:row[0]})}>Refund</Button>:isLive&&title==="Subscriptions"?<div className="row-actions"><Button tone="quiet" onClick={()=>setPromptMode({kind:"entitlementTimeline",userId:row[2]||row[0]})}>Timeline</Button>{hasAdminPermission("entitlements:write")&&<Button tone="danger" onClick={()=>setPromptMode({kind:"revokeEntitlement",initialUid:row[2]||row[0]})}>Revoke</Button>}</div>:isLive&&title==="Payouts"&&hasAdminPermission("finance:write")?<Button tone="primary" onClick={()=>setPromptMode({kind:"releasePayout",payoutId:row[1]||row[0],label:row[0]})}>Release</Button>:isLive&&title==="Bank Accounts"&&hasAdminPermission("finance:write")?<Button tone="primary" onClick={()=>setPromptMode({kind:"verifyBankAccount",bankId:row[1]||row[0],label:row[0]})}>Verify</Button>:isLive&&title==="Webhooks"?<Button tone="primary" onClick={()=>{void retryWebhook(row[0]).then(()=>{setActionToast(`Webhook ${row[0]} queued for retry.`);void loadModule()}).catch((e)=>setActionToast(e instanceof Error?e.message:"Retry failed"))}}>Retry</Button>:isLive&&title==="Disputes"?<Button tone="default" onClick={()=>setPromptMode({kind:"updateDispute",disputeId:row[0],label:row[1]})}>Update</Button>:isLive&&title==="Support"?<Button tone="default" onClick={()=>setPromptMode({kind:"updateTicket",ticketId:row[0],label:row[1]})}>Update</Button>:isLive&&title==="Sessions"?<Button tone="danger" onClick={()=>setPromptMode({kind:"revokeSession",sessionId:row[0]})}>Revoke</Button>:isLive&&title==="Impersonation"&&hasAdminPermission("impersonate:write")?<Button tone="danger" onClick={()=>setPromptMode({kind:"revokeImpersonation",id:row[1]||row[0]})}>Revoke</Button>:<button className="icon-button" onClick={()=>onInspect?.(resolveEntityInfo(title,row,cfg.columns))}><Icon name="more"/></button>}</div></td></tr>)}</tbody></table></div><div className="pagination"><span>Page {page} · Showing {visibleRows.length} live results</span><div><button disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</button><button className="active">{page}</button><button disabled={visibleRows.length < 25} onClick={() => setPage((p) => p + 1)}>Next</button></div></div></div>{entityAction&&<EntityActionModal entityType={entityType} entityName={managedRows[entityAction.index]?.[0]||title} action={entityAction.action} close={()=>setEntityAction(null)} confirm={applyEntityAction}/>}{promptMode&&<ActionPromptModal mode={promptMode} close={()=>setPromptMode(null)} onCompleted={(msg)=>{setActionToast(msg);void loadModule();}}/>}
  </div>;
}

function ConsolidatedPage({ title, navigate }: { title:string; navigate:(item:string)=>void }) {
  const isLive = hasAdminSession();
  const [dateRange, setDateRange] = useState<DateRangeOption>({
    label: "Last 30 days",
    selectedDate: null,
  });
  const [summary,setSummary]=useState<DashboardSummaryData|null>(null);
  const [alerts,setAlerts]=useState<DashboardAlertsData|null>(null);
  const [health,setHealth]=useState<DashboardHealthData|null>(null);
  const [rev,setRev]=useState<Record<string,unknown>|null>(null);

  useEffect(() => {
    if (!hasAdminSession()) return;
    let cancelled = false;
    Promise.all([
      fetchDashboardSummary(dateRange.selectedDate ? formatLocalYyyyMmDd(dateRange.selectedDate) : undefined),
      fetchDashboardAlerts(),
      fetchDashboardHealth(),
      fetchRevenueOverview(30),
    ])
      .then(([s, al, h, r]) => {
        if (cancelled) return;
        setSummary(s);
        setAlerts(al);
        setHealth(h);
        setRev(r);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [title, dateRange.selectedDate]);

  const destinations=consolidatedRoutes[title]||[];
  const metrics = title==="Action Queue" ? [
        ["Open decisions", String((summary?.businesses?.pendingVerification ?? 0) + (summary?.events?.pendingReview ?? 0) + (alerts?.totalAlerts ?? 0))],
        ["Critical alerts", String(alerts?.criticalCount ?? 0)],
        ["High priority", String(alerts?.highCount ?? 0)],
        ["Pending businesses", String(summary?.businesses?.pendingVerification ?? 0)],
      ]
      : title==="Revenue Overview" ? [
        ["30D Gross", formatDashboardInr(Number(summary?.revenue?.gross30d ?? (rev as any)?.grossRevenue ?? 0))],
        ["Gym payments", formatDashboardInr(Number(summary?.revenue?.gymPayments30d ?? (rev as any)?.gymRevenue ?? 0))],
        ["Ticket sales", formatDashboardInr(Number(summary?.revenue?.ticketTransactions30d ?? (rev as any)?.ticketRevenue ?? 0))],
        ["Active Pro", String(summary?.subscriptions?.activePro ?? 0)],
      ]
      : title==="Customer Directory" ? [
        ["Total users", String(summary?.users?.total ?? 0)],
        ["Businesses", String(summary?.businesses?.total ?? 0)],
        ["Trainers", String(summary?.trainers?.total ?? 0)],
        ["Blocked users", String(summary?.users?.blocked ?? 0)],
      ]
      : title==="Service Health" ? [
        ["Overall", String(health?.overall || "unknown")],
        ["Healthy services", String(Object.values(health?.services || {}).filter((s) => s.status === "healthy" || s.status === "configured").length)],
        ["Active alerts", String(alerts?.totalAlerts ?? 0)],
        ["Database", String(health?.services?.database?.status || "unknown")],
      ]
      : [
        ["Total users", String(summary?.users?.total ?? 0)],
        ["30D Active users", String(summary?.users?.active30d ?? 0)],
        ["Published events", String(summary?.events?.published ?? 0)],
        ["30D Revenue", formatDashboardInr(Number(summary?.revenue?.gross30d ?? 0))],
      ];
  const iconFor=(item:string):IconName=>/payment|revenue|payout|bank|subscription|transaction/i.test(item)?"wallet":/event|race/i.test(item)?"calendar":/security|audit|verification|moderation|consent|role/i.test(item)?"shield":/account|individual|business|trainer|team|segment/i.test(item)?"users":/analytics|retention|cohort|report/i.test(item)?"chart":"box";
  return <div className="page consolidated-page">
    <div className="page-head"><div><div className="eyebrow">Owner workspace</div><div className="page-title">{title}</div><div className="page-subtitle">{consolidatedCopy[title]}</div></div><DateRangeFilterButton value={dateRange} onChange={setDateRange}/></div>
    <div className="metrics four">{metrics.map(([label,value])=><Metric label={label} value={isLive ? value : "0"} key={label}/>)}</div>
    <section className="panel workflow-panel">
      <div className="panel-head"><div><div className="panel-title">Workspaces</div><div className="panel-sub">Open a focused workflow without adding another item to the main navigation.</div></div><Status>{destinations.length} tools</Status></div>
      <div className="workflow-grid">{destinations.map((item,i)=><button onClick={()=>navigate(item)} key={item}><span className="workflow-icon"><Icon name={iconFor(item)}/></span><span><b>{item}</b><small>{i===0?"Primary owner view":i===1?"Frequently used workflow":"Specialist workflow"}</small></span><Icon name="arrow" size={15}/></button>)}</div>
    </section>
  </div>;
}

function SearchOverlay({ close, navigate }: { close:()=>void; navigate:(s:string)=>void }) {
  const [q,setQ]=useState("");
  const isLive = hasAdminSession();
  const [loading,setLoading]=useState(false);
  const [liveGroups, setLiveGroups] = useState<Array<[string, string[][]]> | null>(null);
  useEffect(() => {
    if (!hasAdminSession() || q.trim().length < 2) {
      setLiveGroups(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const timer = setTimeout(() => {
      fetchGlobalSearch(q.trim())
        .then((res) => {
          const g = res.groups || { accounts: [], businesses: [], trainers: [], events: [], payments: [] };
          const mapped: Array<[string, string[][]]> = [
            ["Accounts", (g.accounts || []).map((x) => [String(x.username || x.email || x.uid || "Account"), String(x.uid || "")])],
            ["Businesses", (g.businesses || []).map((x) => [String(x.businessName || "Business"), String(x.city || x.ownerId || x._id || "")])],
            ["Trainers", (g.trainers || []).map((x) => [String(x.displayName || "Trainer"), String(x.location || x.userId || "")])],
            ["Events", (g.events || []).map((x) => [String(x.title || "Event"), String(x.key || x.format || "")])],
            ["Payments", (g.payments || []).map((x) => [String(x.razorpayOrderId || x.eventKey || "Payment"), `₹${Number(x.amount || 0).toLocaleString("en-IN")} · ${String(x.status || "")}`])],
          ];
          setLiveGroups(mapped.filter(([, rows]) => rows.length > 0));
        })
        .catch(() => setLiveGroups([]))
        .finally(() => setLoading(false));
    }, 220);
    return () => clearTimeout(timer);
  }, [q]);
  const groups = liveGroups || [];
  return <div className="overlay" onMouseDown={close}><div className="command" onMouseDown={e=>e.stopPropagation()}><div className="command-search"><Icon name="search"/><input autoFocus placeholder="Search accounts, businesses, trainers, events, payments..." value={q} onChange={e=>setQ(e.target.value)}/><kbd>ESC</kbd></div><div className="command-body">{!isLive ? <div style={{padding:"24px 16px",textAlign:"center",fontSize:12,color:"var(--muted)"}}>Sign in to search live accounts, businesses, trainers, events, and payments in Stron-Backend.</div> : q.trim().length < 2 ? <div style={{padding:"24px 16px",textAlign:"center",fontSize:12,color:"var(--muted)"}}>Type at least 2 characters to search live Stron-Backend entities.</div> : loading ? <div style={{padding:"24px 16px",textAlign:"center",fontSize:12,color:"var(--muted)"}}>Searching Stron-Backend...</div> : groups.length === 0 ? <div style={{padding:"24px 16px",textAlign:"center",fontSize:12,color:"var(--muted)"}}>No live matches found for "{q.trim()}".</div> : groups.map(([name,items])=><div className="result-group" key={name as string}><span>{name as string}</span>{(items as string[][]).map(([a,b])=><button key={a+b} onClick={()=>{navigate(name as string);close()}}><span className="result-icon"><Icon name={name==="Accounts"||name==="Trainers"?"users":name==="Businesses"?"building":name==="Events"?"calendar":"wallet"}/></span><span><b>{a}</b><small>{b}</small></span><span className="open-hint">Open ↗</span></button>)}</div>)}</div><div className="command-foot"><span><kbd>↑↓</kbd> Navigate</span><span><kbd>↵</kbd> Open</span><span><kbd>esc</kbd> Close</span><b>{isLive ? "Live search · Stron-Backend" : "Not signed in"}</b></div></div></div>;
}

function EntityActionModal({entityType,entityName,action,close,confirm}:{entityType:string;entityName:string;action:"verify"|"remove"|"delete";close:()=>void;confirm:()=>void}) {
  const isDelete=action==="delete";
  const isRemove=action==="remove";
  const isVerify=action==="verify";
  return <div className="overlay" onMouseDown={close}><div className="modal" onMouseDown={e=>e.stopPropagation()}><div className="modal-icon"><Icon name={isVerify?"shield":"alert"}/></div><div className="modal-title">{isDelete?"Permanently delete":isRemove?"Remove": "Verify"} {entityType}</div><p>{isDelete?`Are you sure you want to permanently delete "${entityName}"? This record will be permanently purged from the STRON database and cannot be recovered.` : isRemove?`"${entityName}" will be removed from customer-facing discovery and marked as unlisted immediately.` : `Confirm that "${entityName}" has passed all required identity, safety, policy, and content checks.`}</p><label>Decision reason<select>{isDelete?<><option>Accidental or duplicate listing</option><option>Fraudulent or scam activity</option><option>Requested permanent purge by owner</option><option>Severe platform policy violation</option></>:isRemove?<><option>Policy violation</option><option>Misleading or unsafe content</option><option>Creator request / unpublish</option><option>Inactive or outdated offering</option></>:<><option>Evidence reviewed and approved</option><option>Ownership and identity confirmed</option><option>Content and pricing confirmed</option><option>Safety and compliance approved</option></>}</select></label><label>Audit note<textarea placeholder="Add evidence, internal ticket reference, or administrative justification"/></label><div className="safe-note"><Icon name="lock" size={16}/>{isDelete?"Permanent deletion requires administrative privileges and is permanently logged in the audit trail.":isRemove?"Removal unlists this entity immediately. Past transaction and member history is preserved.":"Verification publishes official trust status and activates customer discovery and purchase eligibility."}</div><div className="modal-actions"><Button onClick={close}>Cancel</Button><Button tone={isDelete||isRemove?"danger":"primary"} onClick={confirm}>{isDelete?"Confirm permanent deletion":isRemove?"Confirm removal":"Confirm verification"}</Button></div></div></div>;
}

type VerificationRequestType = "Business verification" | "Listing verification" | "Plan verification";

interface VerificationRequestItem {
  id: string;
  type: VerificationRequestType;
  entityName: string;
  category: string;
  submittedBy: string;
  submittedRole: string;
  submittedDate: string;
  age: string;
  risk: "Low" | "Medium" | "High";
  status: "Pending" | "Review" | "Approved" | "Rejected";
  location?: string;
  pricing?: string;
  capacity?: string;
  billingCycle?: string;
  details: {
    description: string;
    phone?: string;
    email?: string;
    registrationNumber?: string;
    venueOrRoute?: string;
    schedule?: string;
    inclusions?: string[];
    checks: { label: string; detail: string; status: "Passed" | "Pending" | "Flagged" }[];
    documents: { name: string; type: string; status: "Verified" | "Attached" }[];
    notes?: string;
  };
  decisionReason?: string;
  decisionNote?: string;
  decidedBy?: string;
  decidedAt?: string;
}

function VerificationDetailModal({
  item,
  onClose,
  onApprove,
  onReject,
}: {
  item: VerificationRequestItem;
  onClose: () => void;
  onApprove: (item: VerificationRequestItem) => void;
  onReject: (item: VerificationRequestItem) => void;
}) {
  const isBusiness = item.type === "Business verification";
  const isListing = item.type === "Listing verification";
  const isPlan = item.type === "Plan verification";
  const [historyEntries, setHistoryEntries] = useState<Array<Record<string, unknown>>>([]);

  useEffect(() => {
    if (!hasAdminSession() || !item.id.includes("::")) {
      setHistoryEntries([]);
      return;
    }
    const [backendType, backendId] = item.id.split("::");
    if (!backendType || !backendId) return;
    fetchVerificationHistory(backendType, backendId)
      .then((res) => {
        if (Array.isArray(res)) setHistoryEntries(res);
        else setHistoryEntries(res?.history || res?.logs || []);
      })
      .catch(() => setHistoryEntries([]));
  }, [item.id]);

  return (
    <div className="req-detail-overlay" onMouseDown={onClose}>
      <div className="req-detail-dialog" onMouseDown={(e) => e.stopPropagation()}>
        <div className="req-detail-head">
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span
              className={`req-type-pill ${
                isBusiness ? "business" : isListing ? "listing" : "plan"
              }`}
            >
              <Icon name={isBusiness ? "building" : isListing ? "box" : "shield"} size={13} />
              {item.type}
            </span>
            <div>
              <div style={{ font: "700 17px 'Helvetica Neue',Helvetica,Arial,sans-serif", color: "#fff" }}>
                {item.entityName}
              </div>
              <div style={{ fontSize: 11, color: "var(--muted)" }}>
                {item.category} · Request ID: <b style={{ color: "#d1d5db" }}>{item.id}</b> · Submitted {item.age} ago
              </div>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Status>{item.status}</Status>
            <span
              style={{
                fontSize: 10,
                padding: "3px 8px",
                borderRadius: 6,
                fontWeight: 700,
                background: item.risk === "High" ? "#451a23" : item.risk === "Medium" ? "#3e321e" : "#173426",
                color: item.risk === "High" ? "#f87171" : item.risk === "Medium" ? "#fbbf24" : "#4ade80",
                border: `1px solid ${item.risk === "High" ? "#7f1d1d" : item.risk === "Medium" ? "#78350f" : "#166534"}`,
              }}
            >
              {item.risk} Risk
            </span>
            <button
              onClick={onClose}
              style={{ background: "transparent", border: 0, color: "#9ca0aa", cursor: "pointer", padding: 6 }}
              aria-label="Close"
            >
              <Icon name="x" size={18} />
            </button>
          </div>
        </div>

        <div className="req-detail-body">
          {/* Submitter strip */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", background: "#15171b", border: "1px solid #2b2e36", borderRadius: 10, flexWrap: "wrap", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span className="avatar small">{item.submittedBy.split(" ").map((x) => x[0]).join("")}</span>
              <div>
                <b style={{ color: "#fff", fontSize: 13 }}>{item.submittedBy}</b>
                <div style={{ fontSize: 11, color: "var(--muted)" }}>{item.submittedRole} · Submitted on {item.submittedDate}</div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 14, fontSize: 11, color: "#d1d5db" }}>
              {item.details.phone && <span>📞 {item.details.phone}</span>}
              {item.details.email && <span>✉️ {item.details.email}</span>}
            </div>
          </div>

          {/* Description */}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 700, color: "var(--muted)" }}>
              Entity Description & Scope
            </span>
            <p style={{ margin: 0, fontSize: 12, lineHeight: 1.6, color: "#d6d8df", background: "#17191d", padding: "12px 14px", borderRadius: 8, border: "1px solid #282a32" }}>
              {item.details.description}
            </p>
          </div>

          {/* Entity Specifications Grid */}
          <div className="req-info-grid">
            {isBusiness && (
              <>
                <div className="req-info-box">
                  <span>Physical Facility Address</span>
                  <b>{item.location || "—"}</b>
                </div>
                <div className="req-info-box">
                  <span>Government Tax / Registration ID</span>
                  <b>{item.details.registrationNumber || "—"}</b>
                </div>
              </>
            )}

            {isListing && (
              <>
                <div className="req-info-box">
                  <span>Event Venue / GPS Route</span>
                  <b>{item.details.venueOrRoute || item.location || "—"}</b>
                </div>
                <div className="req-info-box">
                  <span>Date & Schedule Time</span>
                  <b>{item.details.schedule || "—"}</b>
                </div>
                <div className="req-info-box">
                  <span>Ticket Pricing</span>
                  <b style={{ color: "#4ade80" }}>{item.pricing || "—"}</b>
                </div>
                <div className="req-info-box">
                  <span>Participant Capacity</span>
                  <b>{item.capacity || "—"}</b>
                </div>
              </>
            )}

            {isPlan && (
              <>
                <div className="req-info-box">
                  <span>Pricing & Duration</span>
                  <b style={{ color: "#4ade80" }}>{item.pricing || "—"}</b>
                </div>
                <div className="req-info-box">
                  <span>Billing Frequency</span>
                  <b>{item.billingCycle || "—"}</b>
                </div>
              </>
            )}
          </div>

          {/* Plan Inclusions if applicable */}
          {item.details.inclusions && item.details.inclusions.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 700, color: "var(--muted)" }}>
                Included Services & Plan Features
              </span>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 8 }}>
                {item.details.inclusions.map((inc, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", background: "#17191d", border: "1px solid #2a2c34", borderRadius: 6, fontSize: 11, color: "#d1d5db" }}>
                    <Icon name="check" size={13} />
                    <span>{inc}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Verification Checklist */}
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 700, color: "var(--muted)" }}>
                Compliance & Trust Checklist
              </span>
              <span style={{ fontSize: 10, color: "var(--muted)" }}>
                {item.details.checks.filter((c) => c.status === "Passed").length} of {item.details.checks.length} criteria passed
              </span>
            </div>
            <div className="req-check-list">
              {item.details.checks.map((chk, idx) => (
                <div className="req-check-item" key={idx}>
                  <div>
                    <b>{chk.label}</b>
                    <span>{chk.detail}</span>
                  </div>
                  <span
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      padding: "3px 8px",
                      borderRadius: 6,
                      background: chk.status === "Passed" ? "#163a29" : chk.status === "Pending" ? "#3c311c" : "#431c25",
                      color: chk.status === "Passed" ? "#4ade80" : chk.status === "Pending" ? "#fbbf24" : "#f87171",
                      border: `1px solid ${chk.status === "Passed" ? "#15803d" : chk.status === "Pending" ? "#b45309" : "#b91c1c"}`,
                    }}
                  >
                    {chk.status === "Passed" ? "Passed ✓" : chk.status === "Pending" ? "Pending ⏳" : "Flagged ⚠️"}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Uploaded Documents */}
          {item.details.documents && item.details.documents.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <span style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 700, color: "var(--muted)" }}>
                Attached Verification Proofs & Documents
              </span>
              <div className="req-doc-grid">
                {item.details.documents.map((doc, idx) => (
                  <div className="req-doc-card" key={idx}>
                    <div style={{ width: 28, height: 28, borderRadius: 6, background: "rgba(47,128,255,0.12)", color: "#60a5fa", display: "grid", placeItems: "center", flexShrink: 0 }}>
                      <Icon name="download" size={14} />
                    </div>
                    <div>
                      <b>{doc.name}</b>
                      <span>{doc.type}</span>
                    </div>
                    <span style={{ marginLeft: "auto", fontSize: 9, color: doc.status === "Verified" ? "#4ade80" : "#fbbf24", fontWeight: 700 }}>
                      {doc.status === "Verified" ? "Verified ✓" : "Attached"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Decision Record if already decided */}
          {item.decidedBy && (
            <div style={{ padding: "12px 14px", background: item.status === "Approved" ? "rgba(34,197,94,0.08)" : "rgba(239,68,68,0.08)", border: `1px solid ${item.status === "Approved" ? "rgba(34,197,94,0.3)" : "rgba(239,68,68,0.3)"}`, borderRadius: 8, fontSize: 11 }}>
              <b style={{ color: item.status === "Approved" ? "#4ade80" : "#f87171" }}>
                Decision Logged: {item.status}
              </b>
              <div style={{ color: "var(--muted)", marginTop: 4 }}>
                Decided by {item.decidedBy} on {item.decidedAt}.
                {item.decisionReason && <> Reason: <b>{item.decisionReason}</b>.</>}
                {item.decisionNote && <> Note: "{item.decisionNote}"</>}
              </div>
            </div>
          )}

          {/* Live Verification Audit History */}
          {historyEntries.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 700, color: "var(--muted)" }}>
                Verification Audit Timeline ({historyEntries.length})
              </span>
              <div className="req-check-list">
                {historyEntries.map((h, i) => (
                  <div className="req-check-item" key={String(h._id || i)}>
                    <div>
                      <b>{String(h.action || "VERIFICATION_EVENT")}</b>
                      <span>{String(h.adminEmail || "Admin")}{h.reason ? ` · ${String(h.reason)}` : ""}</span>
                    </div>
                    <span style={{ fontSize: 10, color: "var(--muted)" }}>
                      {h.timestamp || h.createdAt ? new Date(String(h.timestamp || h.createdAt)).toLocaleString("en-IN") : "—"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer with CLEAR CTAs */}
        <div className="req-detail-footer">
          <Button tone="default" onClick={onClose}>
            Close
          </Button>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {item.status !== "Rejected" && (
              <button
                className="req-btn-reject"
                style={{ padding: "8px 16px", fontSize: 12 }}
                onClick={() => {
                  onClose();
                  onReject(item);
                }}
              >
                <Icon name="x" size={15} /> Reject Request
              </button>
            )}
            {item.status !== "Approved" && (
              <button
                className="req-btn-approve"
                style={{ padding: "8px 18px", fontSize: 12 }}
                onClick={() => {
                  onClose();
                  onApprove(item);
                }}
              >
                <Icon name="check" size={15} /> Approve Request
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function RejectReasonModal({
  item,
  onClose,
  onConfirm,
}: {
  item: VerificationRequestItem;
  onClose: () => void;
  onConfirm: (reason: string, note: string) => void;
}) {
  const [reason, setReason] = useState("Incomplete or unverifiable documentation");
  const [note, setNote] = useState("");

  return (
    <div className="req-detail-overlay" onMouseDown={onClose}>
      <div className="req-reject-dialog" onMouseDown={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, color: "#f87171" }}>
          <Icon name="alert" size={20} />
          <b style={{ fontSize: 15, color: "#fff" }}>Reject {item.type}</b>
        </div>
        <p style={{ margin: 0, fontSize: 11, color: "var(--muted)", lineHeight: 1.5 }}>
          Rejecting <b style={{ color: "#fff" }}>"{item.entityName}"</b> will withhold publication, retain discovery restrictions, and dispatch an official rejection notification to {item.submittedBy}.
        </p>

        <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 11, color: "#ddd" }}>
          Rejection Reason
          <select value={reason} onChange={(e) => setReason(e.target.value)} style={{ padding: 8, borderRadius: 6, border: "1px solid #3c3f47", background: "#17191d", color: "#fff" }}>
            <option>Incomplete or unverifiable documentation</option>
            <option>Safety, medical, or liability non-compliance</option>
            <option>Identity, ownership, or location mismatch</option>
            <option>Deceptive pricing or misleading description</option>
            <option>Flagged for policy violation or duplicate account</option>
            <option>Other operational reason</option>
          </select>
        </label>

        <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 11, color: "#ddd" }}>
          Audit Justification Note
          <textarea
            placeholder="Add specific context, missing items, or ticket reference..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            style={{ padding: 8, borderRadius: 6, border: "1px solid #3c3f47", background: "#17191d", color: "#fff", resize: "vertical" }}
          />
        </label>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 10, marginTop: 6 }}>
          <Button onClick={onClose}>Cancel</Button>
          <button
            className="req-btn-reject"
            style={{ padding: "8px 18px", fontSize: 12 }}
            onClick={() => onConfirm(reason, note)}
          >
            Confirm Rejection
          </button>
        </div>
      </div>
    </div>
  );
}

function VerificationHubScreen({
  initialSection = "all",
  navigate,
  onInspect,
}: {
  initialSection?: string;
  navigate: (route: string) => void;
  onInspect?: (entity: EntityInfo) => void;
}) {
  const getInitialTab = (sec: string): "all" | "business" | "listing" | "plan" => {
    if (sec.toLowerCase().includes("business")) return "business";
    if (sec.toLowerCase().includes("listing")) return "listing";
    if (sec.toLowerCase().includes("plan")) return "plan";
    return "all";
  };

  const [activeTab, setActiveTab] = useState<"all" | "business" | "listing" | "plan">(() =>
    getInitialTab(initialSection)
  );
  useEffect(() => {
    setActiveTab(getInitialTab(initialSection));
  }, [initialSection]);
  const isLive = hasAdminSession();
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "review" | "approved" | "rejected">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [requests, setRequests] = useState<VerificationRequestItem[]>([]);
  const [pendingEventsCount, setPendingEventsCount] = useState<number>(0);

  const [detailModalItem, setDetailModalItem] = useState<VerificationRequestItem | null>(null);
  const [rejectModalItem, setRejectModalItem] = useState<VerificationRequestItem | null>(null);
  const [toast, setToast] = useState<{ message: string; type: "success" | "danger" | "info" } | null>(null);

  useEffect(() => {
    if (!hasAdminSession()) {
      setRequests([]);
      setPendingEventsCount(0);
      return;
    }
    fetchPendingEvents(1, 25)
      .then((evRes) => setPendingEventsCount(evRes.events?.length || 0))
      .catch(() => {});
    fetchVerifications({
      type: activeTab === "all" ? "all" : activeTab,
      status: statusFilter === "all" ? undefined : statusFilter,
      q: searchQuery || undefined,
    })
      .then((res) => {
        if (!Array.isArray(res.items)) return;
        setRequests(
          res.items.map((item) => {
            const rawType = String(item.type || "business");
            const mappedType: VerificationRequestType = rawType.includes("plan")
              ? "Plan verification"
              : rawType === "event" || rawType === "listing"
                ? "Listing verification"
                : "Business verification";
            const rawStatus = String(item.status || "PENDING").toUpperCase();
            const mappedStatus: VerificationRequestItem["status"] =
              rawStatus === "VERIFIED" || rawStatus === "PUBLISHED" || rawStatus === "APPROVED"
                ? "Approved"
                : rawStatus === "REJECTED" || rawStatus === "FAILED"
                  ? "Rejected"
                  : "Pending";
            const tsRaw = item.submittedAt || item.createdAt;
            return {
              id: `${rawType}::${String(item.id || "")}`,
              type: mappedType,
              entityName: String(item.title || item.entityName || "Entity"),
              category: String(item.subtitle || rawType),
              submittedBy: String(item.owner || (item.raw as any)?.organizerName || (item.raw as any)?.ownerId || "Creator"),
              submittedRole: rawType.includes("trainer") ? "Trainer" : "Business Owner",
              submittedDate: tsRaw
                ? new Date(String(tsRaw)).toLocaleDateString("en-IN")
                : "Recent",
              age: formatRelativeTimestamp(tsRaw ? String(tsRaw) : undefined),
              risk: "Low",
              status: mappedStatus,
              details: {
                description: String(item.summary || `${rawType} verification request`),
                checks: [
                  {
                    label: "Backend verification status",
                    detail: String(item.status || "PENDING"),
                    status: mappedStatus === "Approved" ? "Passed" : "Pending",
                  },
                ],
                documents: [],
              },
            };
          }),
        );
      })
      .catch(() => {});
  }, [activeTab, statusFilter, searchQuery]);

  // Counts
  const counts = useMemo(() => {
    const biz = requests.filter((r) => r.type === "Business verification");
    const lst = requests.filter((r) => r.type === "Listing verification");
    const pln = requests.filter((r) => r.type === "Plan verification");
    const pending = requests.filter((r) => r.status === "Pending" || r.status === "Review");
    const approved = requests.filter((r) => r.status === "Approved");
    return {
      all: requests.length,
      biz: biz.length,
      lst: lst.length || pendingEventsCount,
      pln: pln.length,
      pending: pending.length,
      approved: approved.length,
    };
  }, [requests, pendingEventsCount]);

  // Filtered requests
  const filteredRequests = useMemo(() => {
    return requests.filter((r) => {
      // Tab filter
      if (activeTab === "business" && r.type !== "Business verification") return false;
      if (activeTab === "listing" && r.type !== "Listing verification") return false;
      if (activeTab === "plan" && r.type !== "Plan verification") return false;

      // Status filter
      if (statusFilter !== "all" && r.status.toLowerCase() !== statusFilter) return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          r.id.toLowerCase().includes(q) ||
          r.entityName.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q) ||
          r.submittedBy.toLowerCase().includes(q) ||
          (r.location && r.location.toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });
  }, [requests, activeTab, statusFilter, searchQuery]);

  const handleApprove = (item: VerificationRequestItem) => {
    if (hasAdminSession() && item.id.includes("::")) {
      const [backendType, backendId] = item.id.split("::");
      void approveVerification(backendType, backendId);
    }
    setRequests((prev) =>
      prev.map((r) =>
        r.id === item.id
          ? {
              ...r,
              status: "Approved",
              decidedBy: getAdminProfile()?.name || "Admin",
              decidedAt: "Just now",
            }
          : r
      )
    );
    setToast({
      message: `"${item.entityName}" (${item.type}) has been officially APPROVED. Trust badge published.`,
      type: "success",
    });
  };

  const handleRejectConfirm = (reason: string, note: string) => {
    if (!rejectModalItem) return;
    const target = rejectModalItem;
    if (hasAdminSession() && target.id.includes("::")) {
      const [backendType, backendId] = target.id.split("::");
      void rejectVerification(backendType, backendId, reason, note);
    }
    setRequests((prev) =>
      prev.map((r) =>
        r.id === target.id
          ? {
              ...r,
              status: "Rejected",
              decisionReason: reason,
              decisionNote: note,
              decidedBy: getAdminProfile()?.name || "Admin",
              decidedAt: "Just now",
            }
          : r
      )
    );
    setRejectModalItem(null);
    setToast({
      message: `"${target.entityName}" rejected. Reason: ${reason}. Submitter notified.`,
      type: "danger",
    });
  };

  return (
    <div className="page verification-hub">
      <div className="page-head">
        <div>
          <div className="eyebrow">STRON Control Center · Operations</div>
          <div className="page-title">Verification & Approvals</div>
          <div className="page-subtitle">
            Dedicated trust queue for reviewing, inspecting, and deciding on business verifications, event listings, and coach plans.
          </div>
        </div>
        <div className="entity-actions">
          <Button icon="download" onClick={() => { if (isLive) void downloadReportCsv("businesses"); }}>Export queue</Button>
          <Button tone="primary" icon="check" onClick={() => {
            const firstPending = requests.find((r) => r.status === "Pending");
            if (firstPending) setDetailModalItem(firstPending);
          }}>
            Review next
          </Button>
        </div>
      </div>

      {toast && (
        <div className={`action-toast ${toast.type}`}>
          <Icon name={toast.type === "danger" ? "alert" : "check"} size={16} />
          <span>{toast.message}</span>
          <button onClick={() => setToast(null)} title="Dismiss">✕</button>
        </div>
      )}

      {/* Top 6 KPI summary metrics */}
      <div className="metrics six">
        <Metric label="Pending requests" value={String(counts.pending)} icon="clock" />
        <Metric label="Business verification" value={String(counts.biz)} icon="building" />
        <Metric label="Listing verification" value={String(counts.lst)} icon="box" />
        <Metric label="Plan verification" value={String(counts.pln)} icon="wallet" />
        <Metric label="Approved" value={String(counts.approved)} icon="check" />
        <Metric label="Rejected" value={String(requests.filter((r) => r.status === "Rejected").length)} icon="activity" />
      </div>

      {/* SEPARATE SECTIONS FOR DIFFERENT KINDS OF REQUESTS */}
      <div className="verification-subnav">
        <button
          className={activeTab === "all" ? "active" : ""}
          onClick={() => setActiveTab("all")}
        >
          <span>All Requests</span>
          <span className="count-badge">{counts.all}</span>
        </button>
        <button
          className={activeTab === "business" ? "active" : ""}
          onClick={() => setActiveTab("business")}
        >
          <Icon name="building" size={14} />
          <span>Business verification</span>
          <span className="count-badge">{counts.biz}</span>
        </button>
        <button
          className={activeTab === "listing" ? "active" : ""}
          onClick={() => setActiveTab("listing")}
        >
          <Icon name="box" size={14} />
          <span>Listing verification</span>
          <span className="count-badge">{counts.lst}</span>
        </button>
        <button
          className={activeTab === "plan" ? "active" : ""}
          onClick={() => setActiveTab("plan")}
        >
          <Icon name="shield" size={14} />
          <span>Plan verification</span>
          <span className="count-badge">{counts.pln}</span>
        </button>
      </div>

      <div className="table-panel">
        <div className="table-tools">
          <div className="search-field">
            <Icon name="search" size={16} />
            <input
              placeholder={`Search in ${activeTab === "all" ? "all requests" : activeTab + " requests"}...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <kbd>⌘ K</kbd>
          </div>
          <div className="tool-actions">
            <Button icon="filter" onClick={() => { setActiveTab("all"); setStatusFilter("all"); setSearchQuery(""); }}>Reset Filters</Button>
            <Button icon="download" onClick={() => { if (isLive) void downloadReportCsv(activeTab === "listing" ? "events" : "businesses"); }}>Export</Button>
          </div>
        </div>

        {/* Status sub-tabs */}
        <div className="saved">
          <span>Filter Status:</span>
          <button className={statusFilter === "all" ? "active" : ""} onClick={() => setStatusFilter("all")}>
            All
          </button>
          <button className={statusFilter === "pending" ? "active" : ""} onClick={() => setStatusFilter("pending")}>
            Pending
          </button>
          <button className={statusFilter === "review" ? "active" : ""} onClick={() => setStatusFilter("review")}>
            Requires Review
          </button>
          <button className={statusFilter === "approved" ? "active" : ""} onClick={() => setStatusFilter("approved")}>
            Approved
          </button>
          <button className={statusFilter === "rejected" ? "active" : ""} onClick={() => setStatusFilter("rejected")}>
            Rejected
          </button>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th style={{ width: 36 }}><input type="checkbox" /></th>
                <th>REQUEST</th>
                <th>TYPE</th>
                <th>REQUESTED ENTITY</th>
                <th>SUBMITTED BY</th>
                <th>RISK</th>
                <th>AGE</th>
                <th>STATUS</th>
                <th style={{ textAlign: "right" }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {filteredRequests.map((req) => {
                const isBiz = req.type === "Business verification";
                const isLst = req.type === "Listing verification";
                return (
                  <tr key={req.id} onClick={() => setDetailModalItem(req)} style={{ cursor: "pointer" }}>
                    <td onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" />
                    </td>
                    <td>
                      <b style={{ color: "#fff", fontSize: 11 }}>{req.id}</b>
                    </td>
                    <td>
                      <span className={`req-type-pill ${isBiz ? "business" : isLst ? "listing" : "plan"}`}>
                        <Icon name={isBiz ? "building" : isLst ? "box" : "shield"} size={12} />
                        {req.type}
                      </span>
                    </td>
                    <td>
                      <div className="entity-cell">
                        <span className="avatar small">{req.entityName.split(" ").map((x) => x[0]).slice(0, 2).join("")}</span>
                        <div>
                          <b style={{ color: "#fff" }}>{req.entityName}</b>
                          <small style={{ color: "var(--muted)", display: "block" }}>
                            {req.category} {req.location ? `· ${req.location.split(",")[0]}` : ""}
                          </small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div>
                        <b style={{ color: "#fff", fontSize: 11 }}>{req.submittedBy}</b>
                        <small style={{ color: "var(--muted)", display: "block" }}>{req.submittedRole}</small>
                      </div>
                    </td>
                    <td>
                      <Status>{req.risk === "High" ? "Critical" : req.risk === "Medium" ? "Review" : "Low"}</Status>
                    </td>
                    <td>
                      <time style={{ fontSize: 11, color: "var(--muted)" }}>{req.age}</time>
                    </td>
                    <td>
                      <Status>{req.status}</Status>
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="req-actions-cell">
                        <button
                          className="entity-info-btn"
                          title="Inspect verification entity & audit trail"
                          onClick={() => {
                            onInspect?.({
                              type: req.type,
                              id: req.id,
                              title: req.entityName,
                              status: req.status,
                              priority: req.risk === "High" ? "High" : "Medium",
                              subtitle: `${req.category} · Submitted by ${req.submittedBy} (${req.submittedRole})`,
                              fields: [
                                ["Request ID", req.id],
                                ["Verification Type", req.type],
                                ["Entity Name", req.entityName],
                                ["Submitted By", `${req.submittedBy} (${req.submittedRole})`],
                                ["Submitted Date", req.submittedDate],
                                ["Risk Level", req.risk],
                                ["Location", req.location || "Online / Platform"],
                                ["Pricing", req.pricing || "N/A"],
                                ["Registration No", req.details?.registrationNumber || "N/A"],
                              ],
                              details: req.details?.description || "Verification dossier submitted for compliance and safety audit.",
                              timeline: [
                                [req.submittedDate, `Verification request submitted by ${req.submittedBy}`, req.submittedBy],
                                ["Review", `${req.details?.checks?.filter((c) => c.status === "Passed").length || 0} automated compliance checks passed`, "System Verification Engine"],
                                ["Current", `Current status: ${req.status} · Priority: ${req.risk}`, getAdminProfile()?.name || "Admin"],
                              ],
                            });
                          }}
                        >
                          <Icon name="info" size={13} />
                          <span>Info</span>
                        </button>
                        <button
                          className="req-btn-details"
                          onClick={() => setDetailModalItem(req)}
                          title="View complete entity details"
                        >
                          <Icon name="eye" size={13} /> View details
                        </button>
                        {req.status !== "Approved" && (
                          <button
                            className="req-btn-approve"
                            onClick={() => handleApprove(req)}
                            title="Approve verification request"
                          >
                            <Icon name="check" size={13} /> Approve
                          </button>
                        )}
                        {req.status !== "Rejected" && (
                          <button
                            className="req-btn-reject"
                            onClick={() => setRejectModalItem(req)}
                            title="Reject verification request"
                          >
                            <Icon name="x" size={13} /> Reject
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {filteredRequests.length === 0 && (
            <div className="empty-state">
              <span><Icon name="search" /></span>
              <b>No verification requests found</b>
              <p>There are no requests matching your current section or filter criteria.</p>
              <Button onClick={() => { setActiveTab("all"); setStatusFilter("all"); setSearchQuery(""); }}>
                Reset filters
              </Button>
            </div>
          )}
        </div>

        <div className="pagination">
          <span>Showing 1–{filteredRequests.length} of {requests.length} total verification cases</span>
          <div>
            <button disabled>Previous</button>
            <button className="active">1</button>
            <button disabled>Next</button>
          </div>
        </div>
      </div>

      {/* VIEW DETAILS MODAL */}
      {detailModalItem && (
        <VerificationDetailModal
          item={detailModalItem}
          onClose={() => setDetailModalItem(null)}
          onApprove={(item) => handleApprove(item)}
          onReject={(item) => setRejectModalItem(item)}
        />
      )}

      {/* REJECT CONFIRMATION MODAL */}
      {rejectModalItem && (
        <RejectReasonModal
          item={rejectModalItem}
          onClose={() => setRejectModalItem(null)}
          onConfirm={handleRejectConfirm}
        />
      )}
    </div>
  );
}

// ==========================================
// 1. ANALYTICS: 3 KEY PARAMETER GRAPHS SUITE
// ==========================================
function AnalyticsKeyGraphs({
  liveSummary,
  liveRetention,
  liveRevenue,
  liveBusiness,
  liveTelemetry,
}: {
  liveSummary?: DashboardSummaryData | null;
  liveRetention?: Record<string, number> | null;
  liveRevenue?: Record<string, number> | null;
  liveBusiness?: Record<string, number> | null;
  liveTelemetry?: DashboardTelemetryData | null;
}) {
  const isLive = hasAdminSession();
  const [retentionPeriod, setRetentionPeriod] = useState<"D7" | "D14" | "D30">("D30");
  const [conversionTarget, setConversionTarget] = useState<"Users" | "Businesses">("Users");
  const [engagementTarget, setEngagementTarget] = useState<"Users" | "Businesses">("Users");
  const [hoverIndex, setHoverIndex] = useState<{ graph: string; index: number } | null>(null);

  const retentionSeriesLive = [
    Number(liveRetention?.d90Rate ?? 0),
    Number(liveRetention?.d30Rate ?? 0),
    Number(liveRetention?.d7Rate ?? 0),
    Number(liveRetention?.d1Rate ?? 0),
  ];
  const convUsersPct =
    liveSummary && liveSummary.users.total > 0
      ? Number(((liveSummary.subscriptions.activePro / liveSummary.users.total) * 100).toFixed(1))
      : 0;
  const convBizPct =
    liveSummary && liveSummary.businesses.total > 0
      ? Number(((liveSummary.businesses.activated / liveSummary.businesses.total) * 100).toFixed(1))
      : 0;

  const userSignupsSlice = (liveTelemetry?.series?.users || []).slice(-7).map((r) => Number(r.newUsers || 0));
  const bizSignupsSlice = (liveTelemetry?.series?.businesses || []).slice(-7).map((r) => Number(r.newBusinesses || 0));

  // Parameter 1: User Retention
  const retentionData = {
    D7: { current: `${liveRetention?.d7Rate ?? 0}%`, change: `${liveRetention?.totalUsers ?? 0} total`, sub: "7-day active user ratio", benchmark: "Live MongoDB", series: retentionSeriesLive, color: "#3b82f6" },
    D14: { current: `${liveRetention?.d1Rate ?? 0}%`, change: `${liveRetention?.totalUsers ?? 0} total`, sub: "24-hour active user ratio", benchmark: "Live MongoDB", series: retentionSeriesLive, color: "#3b82f6" },
    D30: { current: `${liveRetention?.d30Rate ?? 0}%`, change: `${liveRetention?.totalUsers ?? 0} total`, sub: "30-day active user ratio", benchmark: "Live MongoDB", series: retentionSeriesLive, color: "#3b82f6" },
  }[retentionPeriod];

  // Parameter 2: Paid Conversion
  const conversionData = {
    Users: {
      current: `${convUsersPct}%`,
      change: `${liveSummary?.subscriptions?.activePro ?? 0} Pro`,
      sub: "Active Pro / total users",
      extra: `${formatDashboardInr(Number(liveRevenue?.grossRevenue ?? 0))} 30D gross`,
      series: userSignupsSlice.length > 1 ? userSignupsSlice : [0, convUsersPct],
      color: "#a855f7",
    },
    Businesses: {
      current: `${convBizPct}%`,
      change: `${liveSummary?.businesses?.activated ?? 0} active`,
      sub: "Activated gyms & studios",
      extra: `${liveBusiness?.activeMembers ?? 0} gym memberships`,
      series: bizSignupsSlice.length > 1 ? bizSignupsSlice : [0, convBizPct],
      color: "#a855f7",
    },
  }[conversionTarget];

  // Parameter 3: Activity / Revenue velocity
  const engagementData = {
    Users: {
      current: `${liveSummary?.users?.active30d ?? 0}`,
      change: `${liveSummary?.users?.new7d ?? 0} new (7d)`,
      sub: "30-day active platform accounts",
      extra: `${liveSummary?.events?.published ?? 0} published events`,
      series: userSignupsSlice.length > 1 ? userSignupsSlice : [0, liveSummary?.users?.active30d ?? 0],
      color: "#10b981",
      unit: "",
    },
    Businesses: {
      current: `${liveSummary?.businesses?.total ?? 0}`,
      change: `${liveSummary?.businesses?.verified ?? 0} verified`,
      sub: "Registered gyms & businesses",
      extra: `${liveBusiness?.activePlans ?? 0} active membership plans`,
      series: bizSignupsSlice.length > 1 ? bizSignupsSlice : [0, liveSummary?.businesses?.total ?? 0],
      color: "#10b981",
      unit: "",
    },
  }[engagementTarget];

  const dates = (liveTelemetry?.series?.users || []).slice(-engagementData.series.length).map((r) => r.date.slice(5));

  const renderMiniChart = (id: string, series: number[], color: string, unit = "%") => {
    const W = 320;
    const H = 95;
    const padX = 12;
    const padY = 12;
    const min = Math.min(...series) * 0.92;
    const max = Math.max(...series) * 1.05;
    const pts = series.map((v, i) => ({
      x: padX + (i / (series.length - 1)) * (W - 2 * padX),
      y: H - padY - ((v - min) / (max - min || 1)) * (H - 2 * padY),
    }));
    const path = getBezierPath(pts);
    const area = `${path} L ${pts[pts.length - 1].x.toFixed(1)} ${H - padY} L ${pts[0].x.toFixed(1)} ${H - padY} Z`;
    const activeHover = hoverIndex?.graph === id ? hoverIndex.index : null;

    return (
      <div style={{ position: "relative", width: "100%", height: 105, marginTop: "auto" }}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          style={{ width: "100%", height: "100%" }}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = (e.clientX - rect.left) / rect.width;
            const idx = Math.min(series.length - 1, Math.max(0, Math.round(relX * (series.length - 1))));
            setHoverIndex({ graph: id, index: idx });
          }}
          onMouseLeave={() => setHoverIndex(null)}
        >
          <defs>
            <linearGradient id={`grad-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.28} />
              <stop offset="100%" stopColor={color} stopOpacity={0.0} />
            </linearGradient>
          </defs>
          {[0.2, 0.55, 0.9].map((ratio, i) => (
            <line
              key={i}
              x1={padX}
              y1={padY + ratio * (H - 2 * padY)}
              x2={W - padX}
              y2={padY + ratio * (H - 2 * padY)}
              stroke="#2c3038"
              strokeWidth="1"
              strokeDasharray="2 3"
            />
          ))}
          <path d={area} fill={`url(#grad-${id})`} />
          <path d={path} fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
          {activeHover !== null && (
            <>
              <line x1={pts[activeHover].x} y1={padY} x2={pts[activeHover].x} y2={H - padY} stroke="#555964" strokeWidth="1" strokeDasharray="2 2" />
              <circle cx={pts[activeHover].x} cy={pts[activeHover].y} r="4.5" fill={color} stroke="#181a1f" strokeWidth="2" />
            </>
          )}
        </svg>

        {activeHover !== null && (
          <div
            className="chart-tooltip-bubble"
            style={{
              top: -6,
              left: `${Math.min(84, Math.max(16, (pts[activeHover].x / W) * 100))}%`,
              padding: "4px 8px",
              minWidth: 100,
            }}
          >
            <div style={{ fontSize: 9, color: "var(--muted)" }}>{dates[activeHover]}</div>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#fff" }}>
              {series[activeHover]}{unit}
            </div>
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 8, color: "#777a84", marginTop: 3 }}>
          <span>{dates[0]}</span>
          <span>{dates[3]}</span>
          <span>{dates[6]}</span>
        </div>
      </div>
    );
  };

  return (
    <div className="analytics-key-graphs-section">
      <div className="analytics-key-graphs-grid">
        {/* Graph 1: User Retention with Toggle between D7, D14 and D30 */}
        <div className="key-graph-card">
          <div className="key-graph-head">
            <div className="key-graph-title-box">
              <span className="key-graph-kicker">Parameter 1 · Retention</span>
              <div className="key-graph-title">User Retention</div>
              <div className="key-graph-sub">{retentionData.sub}</div>
            </div>
            <div className="key-graph-toggles">
              {(["D7", "D14", "D30"] as const).map((p) => (
                <button
                  key={p}
                  className={retentionPeriod === p ? "active" : ""}
                  onClick={() => setRetentionPeriod(p)}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="key-graph-metric-row">
            <div className="val">
              {retentionData.current}
              <span className="change">↗ {retentionData.change}</span>
            </div>
            <span className="label">Benchmark: {retentionData.benchmark}</span>
          </div>

          {renderMiniChart("retention", retentionData.series, retentionData.color, "%")}
        </div>

        {/* Graph 2: Paid Conversion with Toggle between Users and Businesses */}
        <div className="key-graph-card">
          <div className="key-graph-head">
            <div className="key-graph-title-box">
              <span className="key-graph-kicker" style={{ color: "#c084fc" }}>Parameter 2 · Monetization</span>
              <div className="key-graph-title">Paid Conversion</div>
              <div className="key-graph-sub">{conversionData.sub}</div>
            </div>
            <div className="key-graph-toggles">
              {(["Users", "Businesses"] as const).map((t) => (
                <button
                  key={t}
                  className={conversionTarget === t ? "active" : ""}
                  onClick={() => setConversionTarget(t)}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="key-graph-metric-row">
            <div className="val">
              {conversionData.current}
              <span className="change">↗ {conversionData.change}</span>
            </div>
            <span className="label">{conversionData.extra}</span>
          </div>

          {renderMiniChart("conversion", conversionData.series, conversionData.color, "%")}
        </div>

        {/* Graph 3: Avg Daily Engagement with Toggle between Users and Businesses */}
        <div className="key-graph-card">
          <div className="key-graph-head">
            <div className="key-graph-title-box">
              <span className="key-graph-kicker" style={{ color: "#34d399" }}>Parameter 3 · Stickiness</span>
              <div className="key-graph-title">Avg Daily Engagement</div>
              <div className="key-graph-sub">{engagementData.sub}</div>
            </div>
            <div className="key-graph-toggles">
              {(["Users", "Businesses"] as const).map((t) => (
                <button
                  key={t}
                  className={engagementTarget === t ? "active" : ""}
                  onClick={() => setEngagementTarget(t)}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="key-graph-metric-row">
            <div className="val">
              {engagementData.current}
              <span className="change">↗ {engagementData.change}</span>
            </div>
            <span className="label">{engagementData.extra}</span>
          </div>

          {renderMiniChart("engagement", engagementData.series, engagementData.color, engagementData.unit)}
        </div>
      </div>
    </div>
  );
}

function AnalyticsOverviewPage({ navigate }: { navigate: (item: string) => void }) {
  const isLive = hasAdminSession();
  const [dateRange, setDateRange] = useState<DateRangeOption>({
    label: "Last 30 days",
    selectedDate: null,
  });
  const [liveSummary, setLiveSummary] = useState<DashboardSummaryData | null>(null);
  const [liveRetention, setLiveRetention] = useState<Record<string, number> | null>(null);
  const [liveRevenue, setLiveRevenue] = useState<Record<string, number> | null>(null);
  const [liveBusiness, setLiveBusiness] = useState<Record<string, number> | null>(null);
  const [liveTelemetry, setLiveTelemetry] = useState<DashboardTelemetryData | null>(null);

  useEffect(() => {
    if (!hasAdminSession()) return;
    let cancelled = false;
    const dateStr = dateRange.selectedDate ? formatLocalYyyyMmDd(dateRange.selectedDate) : undefined;
    Promise.all([
      fetchDashboardSummary(dateStr),
      fetchAnalyticsDomain("retention", "30D"),
      fetchAnalyticsDomain("revenue", "30D"),
      fetchAnalyticsDomain("business", "30D"),
      fetchDashboardTelemetry("30D", dateStr),
    ])
      .then(([s, ret, rev, biz, tel]) => {
        if (cancelled) return;
        setLiveSummary(s);
        setLiveRetention((ret.metrics as Record<string, number>) || null);
        setLiveRevenue((rev.metrics as Record<string, number>) || null);
        setLiveBusiness((biz.metrics as Record<string, number>) || null);
        setLiveTelemetry(tel);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [dateRange.selectedDate]);

  const paidConversionPct =
    liveSummary && liveSummary.users.total > 0
      ? `${((liveSummary.subscriptions.activePro / liveSummary.users.total) * 100).toFixed(1)}%`
      : "0.0%";

  const destinations = consolidatedRoutes["Analytics"] || [];
  return (
    <div className="page consolidated-page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Owner workspace · Intelligence</div>
          <div className="page-title">Analytics</div>
          <div className="page-subtitle">Explore acquisition, engagement, retention, revenue, and ecosystem performance ({dateRange.label}).</div>
        </div>
        <DateRangeFilterButton value={dateRange} onChange={setDateRange} />
      </div>

      <div className="metrics four">
        <Metric
          label="Active users (30D)"
          value={String(liveSummary?.users?.active30d ?? 0)}
          change={formatGrowthBadge(liveSummary?.growth?.usersPct)}
          icon="users"
        />
        <Metric
          label="D30 retention"
          value={`${liveRetention?.d30Rate ?? 0}%`}
          icon="activity"
        />
        <Metric
          label="Paid conversion"
          value={paidConversionPct}
          change={formatGrowthBadge(liveSummary?.growth?.proPct)}
          icon="wallet"
        />
        <Metric
          label="30D Gross revenue"
          value={formatDashboardInr(Number(liveSummary?.revenue?.gross30d ?? 0))}
          change={formatGrowthBadge(liveSummary?.growth?.revenuePct)}
          icon="chart"
        />
      </div>

      {/* 3 Key Parameter Graphs */}
      <AnalyticsKeyGraphs
        liveSummary={liveSummary}
        liveRetention={liveRetention}
        liveRevenue={liveRevenue}
        liveBusiness={liveBusiness}
        liveTelemetry={liveTelemetry}
      />

      <section className="panel workflow-panel">
        <div className="panel-head">
          <div>
            <div className="panel-title">Workspaces</div>
            <div className="panel-sub">Open a focused workflow without adding another item to the main navigation.</div>
          </div>
          <Status>{destinations.length} tools</Status>
        </div>
        <div className="workflow-grid">
          {destinations.map((item, i) => (
            <button onClick={() => navigate(item)} key={item}>
              <span className="workflow-icon"><Icon name="chart" /></span>
              <span>
                <b>{item}</b>
                <small>{i === 0 ? "Primary owner view" : i === 1 ? "Frequently used workflow" : "Specialist workflow"}</small>
              </span>
              <Icon name="arrow" size={15} />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

// ========================================================
// 2. PRODUCT: ACTIVE & IN-ACTIVE LISTINGS AND PLANS SUITE
// ========================================================
interface ListingPlanItem {
  id: string;
  name: string;
  type: "Listing" | "Gym Plan" | "Trainer Plan";
  category: string;
  creatorName: string;
  creatorType: "Business" | "Trainer";
  creatorContact: string;
  createdDate: string;
  price: string;
  registrations: number;
  earnings: string;
  status: "Active" | "In-active / Paused";
  description: string;
}

function ListingsAndPlansScreen({
  navigate,
  onSelectRow,
  onInspect,
}: {
  navigate: (route: string) => void;
  onSelectRow: (type: string, row: string[]) => void;
  onInspect?: (entity: EntityInfo) => void;
}) {
  const [items, setItems] = useState<ListingPlanItem[]>([]);

  const [liveListingsTotalEarnings, setLiveListingsTotalEarnings] = useState(0);
  const [activeFilter, setActiveFilter] = useState<"all" | "active" | "paused" | "listings" | "plans">("all");
  const [search, setSearch] = useState("");
  const [detailItem, setDetailItem] = useState<ListingPlanItem | null>(null);
  const [pauseModalItem, setPauseModalItem] = useState<ListingPlanItem | null>(null);
  const [pauseReason, setPauseReason] = useState("Administrative policy review");
  const [pauseNote, setPauseNote] = useState("");
  const [deleteModalItem, setDeleteModalItem] = useState<ListingPlanItem | null>(null);
  const [deleteReason, setDeleteReason] = useState("Policy violation or duplicate offering");
  const [deleteNote, setDeleteNote] = useState("");
  const [toast, setToast] = useState<{ message: string; type: "success" | "danger" | "info" } | null>(null);

  useEffect(() => {
    if (!hasAdminSession()) {
      setItems([]);
      return;
    }
    const typeFilter =
      activeFilter === "listings" ? "listing" : activeFilter === "plans" ? "gym_plan" : "all";
    const statusFilter =
      activeFilter === "active" || activeFilter === "paused" ? activeFilter : "all";
    fetchListingsAndPlans({ type: typeFilter, status: statusFilter, q: search || undefined })
      .then((res) => {
        const list = res.items || [];
        const totalEarn = list.reduce((acc, raw) => acc + Number(raw.earnings || 0), 0);
        setLiveListingsTotalEarnings(totalEarn);
        setItems(
          list.map((raw) => {
            const rawType = String(raw.type || "listing");
            return {
              id: `${rawType}::${String(raw.id || "")}`,
              name: String(raw.name || "Offering"),
              type:
                rawType === "gym_plan"
                  ? "Gym Plan"
                  : rawType === "trainer_plan"
                    ? "Trainer Plan"
                    : "Listing",
              category: String(raw.category || "Fitness"),
              creatorName: String(raw.creatorName || "Creator"),
              creatorType: raw.creatorType === "Trainer" ? "Trainer" : "Business",
              creatorContact: String(raw.creatorUid || "—"),
              createdDate: raw.createdAt
                ? new Date(String(raw.createdAt)).toLocaleDateString("en-IN")
                : "Today",
              price: raw.price !== undefined ? `₹${Number(raw.price).toLocaleString("en-IN")}` : "Free",
              registrations: Number(raw.registrations || 0),
              earnings: raw.earnings !== undefined ? `₹${Number(raw.earnings).toLocaleString("en-IN")}` : "₹0",
              status: raw.status === "Active" ? "Active" : "In-active / Paused",
              description: `${String(raw.type || "listing")} managed via Stron-Backend`,
            };
          }),
        );
      })
      .catch(() => {});
  }, [activeFilter, search]);

  const counts = useMemo(() => {
    return {
      all: items.length,
      active: items.filter((x) => x.status === "Active").length,
      paused: items.filter((x) => x.status === "In-active / Paused").length,
      listings: items.filter((x) => x.type === "Listing").length,
      plans: items.filter((x) => x.type !== "Listing").length,
      totalRegistrations: items.reduce((acc, x) => acc + x.registrations, 0),
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (activeFilter === "active" && item.status !== "Active") return false;
      if (activeFilter === "paused" && item.status !== "In-active / Paused") return false;
      if (activeFilter === "listings" && item.type !== "Listing") return false;
      if (activeFilter === "plans" && item.type === "Listing") return false;

      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          item.name.toLowerCase().includes(q) ||
          item.creatorName.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [items, activeFilter, search]);

  const handleTogglePause = () => {
    if (!pauseModalItem) return;
    const item = pauseModalItem;
    const newStatus = item.status === "Active" ? "In-active / Paused" : "Active";
    if (hasAdminSession() && item.id.includes("::")) {
      const [backendType, backendId] = item.id.split("::");
      if (newStatus === "Active") {
        void resumeListingOrPlan(backendType, backendId);
      } else {
        void pauseListingOrPlan(backendType, backendId, `${pauseReason}${pauseNote ? `: ${pauseNote}` : ""}`);
      }
      void notifyListingCreator(
        backendType,
        backendId,
        `Offering status updated: ${newStatus}`,
        `"${item.name}" is now ${newStatus}.`,
      ).catch(() => {});
    }
    setItems((prev) =>
      prev.map((x) => (x.id === item.id ? { ...x, status: newStatus } : x))
    );
    setToast({
      message: `"${item.name}" is now ${newStatus}. Notification sent to creator (${item.creatorName}) via Push & Email.`,
      type: newStatus === "Active" ? "success" : "info",
    });
    setPauseModalItem(null);
    setPauseNote("");
  };

  const handleDelete = () => {
    if (!deleteModalItem) return;
    const item = deleteModalItem;
    if (hasAdminSession() && item.id.includes("::")) {
      const [backendType, backendId] = item.id.split("::");
      void deleteListingOrPlan(backendType, backendId, `${deleteReason}${deleteNote ? `: ${deleteNote}` : ""}`);
    }
    setItems((prev) => prev.filter((x) => x.id !== item.id));
    setToast({
      message: `"${item.name}" permanently deleted. Deletion notification dispatched to creator (${item.creatorName}).`,
      type: "danger",
    });
    setDeleteModalItem(null);
    setDeleteNote("");
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Product · Offerings Governance</div>
          <div className="page-title">Listings & Plans</div>
          <div className="page-subtitle">
            Comprehensive oversight across all active and in-active creator listings and plans with registrations, earnings, created date, and creator notification controls.
          </div>
        </div>
        <div className="entity-actions">
          <Button icon="download" onClick={() => { if (hasAdminSession()) void downloadReportCsv("events"); }}>Export catalogue</Button>
          <Button tone="primary" icon="plus" onClick={() => navigate("Events")}>+ Publish event</Button>
        </div>
      </div>

      {toast && (
        <div className={`action-toast ${toast.type}`}>
          <Icon name={toast.type === "danger" ? "alert" : "check"} size={16} />
          <span>{toast.message}</span>
          <button onClick={() => setToast(null)} title="Dismiss">✕</button>
        </div>
      )}

      <div className="metrics five">
        <Metric label="Total listings & plans" value={String(counts.all)} icon="box" />
        <Metric label="Active offerings" value={String(counts.active)} icon="check" />
        <Metric label="In-active / Paused" value={String(counts.paused)} icon="clock" />
        <Metric label="Total registrations" value={counts.totalRegistrations.toLocaleString("en-IN")} icon="users" />
        <Metric label="Gross GMV generated" value={hasAdminSession() ? formatDashboardInr(liveListingsTotalEarnings) : "₹0"} icon="wallet" />
      </div>

      <div className="table-panel">
        <div className="table-tools">
          <div className="search-field">
            <Icon name="search" size={16} />
            <input
              placeholder="Search listings, plans, creators, categories..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <kbd>⌘ K</kbd>
          </div>
          <div className="tool-actions">
            <Button icon="filter" onClick={() => setActiveFilter("all")}>All Filters</Button>
            <Button icon="download" onClick={() => { if (hasAdminSession()) void downloadReportCsv("events"); }}>Export</Button>
          </div>
        </div>

        {/* Filter subtabs */}
        <div className="saved">
          <span>Filter Status:</span>
          <button className={activeFilter === "all" ? "active" : ""} onClick={() => setActiveFilter("all")}>
            All ({counts.all})
          </button>
          <button className={activeFilter === "active" ? "active" : ""} onClick={() => setActiveFilter("active")}>
            Active ({counts.active})
          </button>
          <button className={activeFilter === "paused" ? "active" : ""} onClick={() => setActiveFilter("paused")}>
            In-active / Paused ({counts.paused})
          </button>
          <button className={activeFilter === "listings" ? "active" : ""} onClick={() => setActiveFilter("listings")}>
            Listings Only ({counts.listings})
          </button>
          <button className={activeFilter === "plans" ? "active" : ""} onClick={() => setActiveFilter("plans")}>
            Plans Only ({counts.plans})
          </button>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th style={{ width: 36 }}><input type="checkbox" /></th>
                <th>OFFER & TYPE</th>
                <th>CREATOR</th>
                <th>CREATED DATE</th>
                <th>PRICE / BILLING</th>
                <th>REGISTRATIONS</th>
                <th>EARNINGS</th>
                <th>STATUS</th>
                <th style={{ textAlign: "right" }}>ADMIN ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item) => {
                const isListing = item.type === "Listing";
                const isGym = item.type === "Gym Plan";
                return (
                  <tr key={item.id} onClick={() => setDetailItem(item)} style={{ cursor: "pointer" }}>
                    <td onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" />
                    </td>
                    <td>
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <span
                            className={`req-type-pill ${
                              isListing ? "listing" : isGym ? "business" : "plan"
                            }`}
                          >
                            {item.type}
                          </span>
                          <b style={{ color: "#fff", fontSize: 12 }}>{item.name}</b>
                        </div>
                        <small style={{ color: "var(--muted)", display: "block", marginTop: 2 }}>
                          {item.category}
                        </small>
                      </div>
                    </td>
                    <td>
                      <div className="entity-cell">
                        <span className="avatar small">{item.creatorName.split(" ").map((x) => x[0]).join("")}</span>
                        <div>
                          <b style={{ color: "#fff" }}>{item.creatorName}</b>
                          <small style={{ color: "var(--muted)" }}>{item.creatorType} creator</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <time style={{ fontSize: 11, color: "#d1d5db", fontWeight: 600 }}>{item.createdDate}</time>
                    </td>
                    <td>
                      <span style={{ fontSize: 11, color: "#4ade80", fontWeight: 700 }}>{item.price}</span>
                    </td>
                    <td>
                      <b style={{ color: "#fff", fontSize: 12 }}>{item.registrations.toLocaleString("en-IN")}</b>
                      <small style={{ color: "var(--muted)", display: "block" }}>participants/members</small>
                    </td>
                    <td>
                      <b style={{ color: "#fff", fontSize: 12 }}>{item.earnings}</b>
                      <small style={{ color: "var(--muted)", display: "block" }}>gross sales</small>
                    </td>
                    <td>
                      <Status>{item.status === "Active" ? "Active" : "Suspended"}</Status>
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="row-actions" style={{ justifyContent: "flex-end", alignItems: "center", gap: 6 }}>
                        <button
                          className="entity-info-btn"
                          title="Inspect listing/plan telemetry & audit"
                          onClick={() => {
                            onInspect?.({
                              type: item.type,
                              id: item.id,
                              title: item.name,
                              status: item.status,
                              subtitle: `${item.category} · Created by ${item.creatorName} (${item.creatorType})`,
                              fields: [
                                ["Offer ID", item.id],
                                ["Offer Type", item.type],
                                ["Creator", `${item.creatorName} (${item.creatorType})`],
                                ["Created Date", item.createdDate],
                                ["Price / Billing", item.price],
                                ["Registrations", `${item.registrations} participants`],
                                ["Gross Earnings", item.earnings],
                                ["Category", item.category],
                              ],
                              details: item.description,
                              timeline: [
                                [item.createdDate, `Published ${item.type} on STRON marketplace`, item.creatorName],
                                ["Live", `${item.registrations} registrations logged`, "STRON Growth Engine"],
                                ["Status", `${item.status} · ${item.earnings} gross sales`, "System Audit"],
                              ],
                            });
                          }}
                        >
                          <Icon name="info" size={13} />
                          <span>Info</span>
                        </button>
                        <Button tone="quiet" onClick={() => setDetailItem(item)}>
                          View
                        </Button>
                        <Button
                          tone={item.status === "Active" ? "default" : "primary"}
                          onClick={() => setPauseModalItem(item)}
                        >
                          {item.status === "Active" ? "Pause" : "Resume"}
                        </Button>
                        <Button tone="danger" onClick={() => setDeleteModalItem(item)}>
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {filteredItems.length === 0 && (
            <div className="empty-state">
              <span><Icon name="search" /></span>
              <b>No matching listings or plans found</b>
              <p>Try resetting your search query or selecting a different status filter.</p>
              <Button onClick={() => { setActiveFilter("all"); setSearch(""); }}>Clear filters</Button>
            </div>
          )}
        </div>

        <div className="pagination">
          <span>Showing {filteredItems.length} of {items.length} total listings & plans</span>
          <div>
            <button disabled>Previous</button>
            <button className="active">1</button>
            <button disabled>Next</button>
          </div>
        </div>
      </div>

      {/* DETAIL MODAL */}
      {detailItem && (
        <div className="req-detail-overlay" onMouseDown={() => setDetailItem(null)}>
          <div className="req-detail-dialog" onMouseDown={(e) => e.stopPropagation()}>
            <div className="req-detail-head">
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span className={`req-type-pill ${detailItem.type === "Listing" ? "listing" : detailItem.type === "Gym Plan" ? "business" : "plan"}`}>
                    {detailItem.type}
                  </span>
                  <Status>{detailItem.status}</Status>
                </div>
                <div style={{ font: "700 18px 'Helvetica Neue',Helvetica,Arial,sans-serif", color: "#fff", marginTop: 4 }}>
                  {detailItem.name}
                </div>
                <div style={{ fontSize: 11, color: "var(--muted)" }}>
                  {detailItem.category} · Created on <b style={{ color: "#fff" }}>{detailItem.createdDate}</b>
                </div>
              </div>
              <button onClick={() => setDetailItem(null)} style={{ background: "transparent", border: 0, color: "#9ca0aa", cursor: "pointer", padding: 6 }}>
                <Icon name="x" size={18} />
              </button>
            </div>

            <div className="req-detail-body">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", background: "#15171b", border: "1px solid #2b2e36", borderRadius: 10, flexWrap: "wrap", gap: 10 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span className="avatar small">{detailItem.creatorName.split(" ").map((x) => x[0]).join("")}</span>
                  <div>
                    <b style={{ color: "#fff" }}>{detailItem.creatorName}</b>
                    <div style={{ fontSize: 11, color: "var(--muted)" }}>{detailItem.creatorType} Creator · {detailItem.creatorContact}</div>
                  </div>
                </div>
                <Button tone="quiet" onClick={() => { setDetailItem(null); onSelectRow(detailItem.creatorType === "Business" ? "Businesses" : "Trainers", [detailItem.creatorName]); }}>
                  View creator profile ↗
                </Button>
              </div>

              <div className="req-info-grid">
                <div className="req-info-box">
                  <span>Price / Fee</span>
                  <b style={{ color: "#4ade80", fontSize: 16 }}>{detailItem.price}</b>
                </div>
                <div className="req-info-box">
                  <span>Total Registrations / Members</span>
                  <b style={{ fontSize: 16 }}>{detailItem.registrations.toLocaleString("en-IN")} enrolled</b>
                </div>
                <div className="req-info-box">
                  <span>Total Gross Earnings</span>
                  <b style={{ color: "#60a5fa", fontSize: 16 }}>{detailItem.earnings}</b>
                </div>
                <div className="req-info-box">
                  <span>Offering Lifecycle Status</span>
                  <b>{detailItem.status}</b>
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <span style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 700, color: "var(--muted)" }}>
                  Offering Overview
                </span>
                <p style={{ margin: 0, fontSize: 12, lineHeight: 1.6, color: "#d6d8df", background: "#17191d", padding: "12px 14px", borderRadius: 8, border: "1px solid #282a32" }}>
                  {detailItem.description}
                </p>
              </div>

              <div className="creator-notify-banner">
                <Icon name="bell" size={16} />
                <div>
                  <b>Admin Lifecycle Policy:</b> Any pause or deletion action immediately dispatches an authenticated system notification and email to <b>{detailItem.creatorName}</b> detailing the operational rationale.
                </div>
              </div>
            </div>

            <div className="req-detail-footer">
              <Button onClick={() => setDetailItem(null)}>Close</Button>
              <div style={{ display: "flex", gap: 8 }}>
                <Button
                  tone={detailItem.status === "Active" ? "default" : "primary"}
                  onClick={() => {
                    const item = detailItem;
                    setDetailItem(null);
                    setPauseModalItem(item);
                  }}
                >
                  {detailItem.status === "Active" ? "Pause offering" : "Resume offering"}
                </Button>
                <Button
                  tone="danger"
                  onClick={() => {
                    const item = detailItem;
                    setDetailItem(null);
                    setDeleteModalItem(item);
                  }}
                >
                  Delete offering
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PAUSE / RESUME MODAL WITH CREATOR NOTIFICATION */}
      {pauseModalItem && (
        <div className="req-detail-overlay" onMouseDown={() => setPauseModalItem(null)}>
          <div className="req-reject-dialog" onMouseDown={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, color: pauseModalItem.status === "Active" ? "#facc15" : "#4ade80" }}>
              <Icon name="bell" size={20} />
              <b style={{ fontSize: 15, color: "#fff" }}>
                {pauseModalItem.status === "Active" ? "Pause Offering" : "Resume Offering"}: "{pauseModalItem.name}"
              </b>
            </div>

            <p style={{ margin: 0, fontSize: 11, color: "var(--muted)", lineHeight: 1.5 }}>
              {pauseModalItem.status === "Active"
                ? `Pausing this offering hides it from public exploration and pauses new checkouts. Existing enrolled members retain access.`
                : `Resuming this offering restores public marketplace discovery and enables new registrations.`}
            </p>

            <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 11, color: "#ddd" }}>
              Administrative Reason
              <select value={pauseReason} onChange={(e) => setPauseReason(e.target.value)}>
                <option>Administrative policy review</option>
                <option>Capacity limit reached</option>
                <option>Creator requested pause</option>
                <option>Safety or compliance investigation</option>
                <option>Outdated schedule or price revision</option>
              </select>
            </label>

            <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 11, color: "#ddd" }}>
              Message for Creator ({pauseModalItem.creatorName})
              <textarea
                placeholder="Write specific context or instructions that the creator will receive..."
                value={pauseNote}
                onChange={(e) => setPauseNote(e.target.value)}
                rows={2}
              />
            </label>

            <div className="creator-notify-preview">
              <span style={{ fontSize: 10, color: "var(--accent)", fontWeight: 700, textTransform: "uppercase" }}>
                🔔 Notification Preview to Creator
              </span>
              <div>
                <b>Your {pauseModalItem.type} "{pauseModalItem.name}" has been {pauseModalItem.status === "Active" ? "paused" : "resumed"} by STRON Admin.</b>
                <div style={{ color: "var(--muted)", marginTop: 2 }}>Reason: {pauseReason}. {pauseNote ? `Note: "${pauseNote}"` : ""}</div>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 4 }}>
              <Button onClick={() => setPauseModalItem(null)}>Cancel</Button>
              <Button tone={pauseModalItem.status === "Active" ? "primary" : "primary"} onClick={handleTogglePause}>
                Confirm & Send Notification
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE MODAL WITH CREATOR NOTIFICATION */}
      {deleteModalItem && (
        <div className="req-detail-overlay" onMouseDown={() => setDeleteModalItem(null)}>
          <div className="req-reject-dialog" onMouseDown={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, color: "#f87171" }}>
              <Icon name="alert" size={20} />
              <b style={{ fontSize: 15, color: "#fff" }}>
                Permanently Delete "{deleteModalItem.name}"
              </b>
            </div>

            <p style={{ margin: 0, fontSize: 11, color: "var(--muted)", lineHeight: 1.5 }}>
              This will permanently remove this offering from STRON. Historical member records and earnings ledger will be archived. An immediate cancellation alert will be dispatched to <b style={{ color: "#fff" }}>{deleteModalItem.creatorName}</b>.
            </p>

            <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 11, color: "#ddd" }}>
              Deletion Justification
              <select value={deleteReason} onChange={(e) => setDeleteReason(e.target.value)}>
                <option>Policy violation or duplicate offering</option>
                <option>Fraudulent or deceptive listing</option>
                <option>Creator requested permanent removal</option>
                <option>Expired or discontinued offering</option>
              </select>
            </label>

            <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 11, color: "#ddd" }}>
              Message for Creator
              <textarea
                placeholder="Explain the deletion rationale to the creator..."
                value={deleteNote}
                onChange={(e) => setDeleteNote(e.target.value)}
                rows={2}
              />
            </label>

            <div className="creator-notify-preview">
              <span style={{ fontSize: 10, color: "#f87171", fontWeight: 700, textTransform: "uppercase" }}>
                🔔 Notification Preview to Creator
              </span>
              <div>
                <b>Your {deleteModalItem.type} "{deleteModalItem.name}" has been permanently deleted from STRON.</b>
                <div style={{ color: "var(--muted)", marginTop: 2 }}>Justification: {deleteReason}. {deleteNote ? `Note: "${deleteNote}"` : ""}</div>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 4 }}>
              <Button onClick={() => setDeleteModalItem(null)}>Cancel</Button>
              <Button tone="danger" onClick={handleDelete}>
                Confirm Deletion & Notify Creator
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ==============================================================
// 3. USERS: COHORT GROWTH & USAGE TRACKING (INDIVIDUALS, BUSINESSES, TRAINERS)
// ==============================================================
function CohortTrackingScreen({
  cohort,
  navigate,
  onSelectRow,
  onInspect,
}: {
  cohort: "Individuals" | "Businesses" | "Trainers";
  navigate: (route: string) => void;
  onSelectRow: (type: string, row: string[]) => void;
  onInspect?: (entity: EntityInfo) => void;
}) {
  const isInd = cohort === "Individuals";
  const isBiz = cohort === "Businesses";
  const isTrn = cohort === "Trainers";

  const isLive = hasAdminSession();
  const data = datasets[cohort] || datasets.Users;
  const [query, setQuery] = useState("");
  const [liveCohortRows, setLiveCohortRows] = useState<string[][] | null>(() => (isLive ? [] : null));
  const [liveCohortTotal, setLiveCohortTotal] = useState<number | null>(null);
  const [liveKpis, setLiveKpis] = useState<Record<string, number>>({});
  const [liveTelemetry, setLiveTelemetry] = useState<DashboardTelemetryData | null>(null);
  const [liveSummary, setLiveSummary] = useState<DashboardSummaryData | null>(null);
  const [cohortError, setCohortError] = useState<string | null>(null);

  useEffect(() => {
    if (!hasAdminSession()) {
      setLiveCohortRows(null);
      setLiveCohortTotal(null);
      setLiveKpis({});
      setCohortError(null);
      return;
    }
    let cancelled = false;
    setCohortError(null);
    Promise.allSettled([
      fetchUserCohort(cohort.toLowerCase() as "individuals" | "businesses" | "trainers", {
        q: query || undefined,
        limit: 25,
      }),
      fetchDashboardSummary(),
      fetchDashboardTelemetry("30D"),
    ]).then(([cohortRes, summaryRes, telRes]) => {
      if (cancelled) return;
      if (cohortRes.status === "fulfilled") {
        const res = cohortRes.value;
        const k = (res.kpis || {}) as Record<string, number>;
        setLiveKpis(k);
        const total = k.totalIndividuals ?? k.totalBusinesses ?? k.totalTrainers ?? res.pagination?.total;
        setLiveCohortTotal(typeof total === "number" ? total : (res.items || []).length);
        setLiveCohortRows(
          (res.items || []).map((item) => {
            if (isInd) {
              return [
                String(item.name || item.email || item.uid || "User"),
                String(item.uid || ""),
                String(item.email || item.city || "India"),
                String(item.stepsToday ?? 0),
                String(item.bestStepCount ?? 0),
                String(item.status || "active"),
                item.createdAt ? new Date(String(item.createdAt)).toLocaleDateString("en-IN") : "Today",
              ];
            }
            if (isBiz) {
              return [
                String(item.businessName || item.id || "Business"),
                String(item.id || item._id || ""),
                String(item.city || "India"),
                String(item.ownerId || "—"),
                String(item.activeMembers ?? 0),
                item.isVerified ? "Verified" : "Pending",
                item.createdAt ? new Date(String(item.createdAt)).toLocaleDateString("en-IN") : "Today",
              ];
            }
            return [
              String(item.displayName || item.userId || item.id || "Trainer"),
              String(item.id || item.userId || ""),
              String(item.location || "India"),
              String(item.experience || "Coach"),
              Array.isArray(item.services) ? item.services.slice(0, 2).join(", ") || "Coaching" : "Coaching",
              item.isVerified ? "Verified" : String(item.verificationStatus || "Pending"),
              item.createdAt ? new Date(String(item.createdAt)).toLocaleDateString("en-IN") : "Today",
            ];
          }),
        );
      } else {
        setLiveCohortRows([]);
        setCohortError(cohortRes.reason instanceof Error ? cohortRes.reason.message : "Failed to load cohort records");
      }
      if (summaryRes.status === "fulfilled") setLiveSummary(summaryRes.value);
      if (telRes.status === "fulfilled") setLiveTelemetry(telRes.value);
    });
    return () => { cancelled = true; };
  }, [cohort, query, isInd, isBiz]);

  const growthKpis = isInd
    ? [
        { label: "Total Individuals", value: String(liveKpis.totalIndividuals ?? liveSummary?.users?.total ?? 0), change: `${liveSummary?.users?.new7d ?? 0} new (7d)`, sub: "Live MongoDB" },
        { label: "Active (30D)", value: String(liveKpis.active30d ?? liveSummary?.users?.active30d ?? 0), change: `${liveSummary?.growth?.activeRatePct ?? 0}% active`, sub: "Within 30 days" },
        { label: "New Signups (30D)", value: String(liveKpis.new30d ?? liveSummary?.users?.new7d ?? 0), change: "Account growth", sub: "Last 30 days" },
        { label: "Blocked Accounts", value: String(liveKpis.blocked ?? liveSummary?.users?.blocked ?? 0), change: "Trust & safety", sub: "Suspended" },
      ]
    : isBiz
    ? [
        { label: "Total Businesses", value: String(liveKpis.totalBusinesses ?? liveSummary?.businesses?.total ?? 0), change: `${liveSummary?.businesses?.newToday ?? 0} today`, sub: "Gyms & Studios" },
        { label: "Verified Businesses", value: String(liveKpis.verifiedBusinesses ?? liveSummary?.businesses?.verified ?? 0), change: "KYB approved", sub: "Verified profiles" },
        { label: "Activated Businesses", value: String(liveKpis.activatedBusinesses ?? liveSummary?.businesses?.activated ?? 0), change: "≥1 active plan", sub: "Live offerings" },
        { label: "Pending Verification", value: String(liveSummary?.businesses?.pendingVerification ?? Math.max(0, Number(liveKpis.totalBusinesses ?? 0) - Number(liveKpis.verifiedBusinesses ?? 0))), change: "Queue", sub: "Awaiting decision" },
      ]
    : [
        { label: "Total Trainers", value: String(liveKpis.totalTrainers ?? liveSummary?.trainers?.total ?? 0), change: "Live profiles", sub: "Registered coaches" },
        { label: "Verified Trainers", value: String(liveKpis.verifiedTrainers ?? 0), change: "Credentialed", sub: "Approved" },
        { label: "Active Partnerships", value: String(liveKpis.activePartnerships ?? 0), change: `${liveKpis.trainerPlansCount ?? 0} plans`, sub: "Gym collaborations" },
        { label: "30D Gross Revenue", value: formatDashboardInr(Number(liveSummary?.revenue?.gross30d ?? 0)), change: "INR 30D", sub: "Combined" },
      ];

  const usageKpis = isInd
    ? [
        ["Active 30D Rate", `${liveSummary?.growth?.activeRatePct ?? 0}%`, "Active / total users"],
        ["New Signups (7D)", String(liveSummary?.users?.new7d ?? 0), "Last 7 days"],
        ["Active STRON Pro", String(liveSummary?.subscriptions?.activePro ?? 0), "Paid individual tier"],
        ["Published Events", String(liveSummary?.events?.published ?? 0), "Available to join"],
      ]
    : isBiz
    ? [
        ["Verified Gyms", String(liveSummary?.businesses?.verified ?? 0), `of ${liveSummary?.businesses?.total ?? 0} total`],
        ["Activated Offerings", String(liveSummary?.businesses?.activated ?? 0), "Businesses with live plans"],
        ["Pending KYC Review", String(liveSummary?.businesses?.pendingVerification ?? 0), "Awaiting approval"],
        ["Gym Payments (30D)", formatDashboardInr(Number(liveSummary?.revenue?.gymPayments30d ?? 0)), "Captured revenue"],
      ]
    : [
        ["Registered Trainers", String(liveSummary?.trainers?.total ?? 0), "Creator profiles"],
        ["Verified Trainers", String(liveKpis.verifiedTrainers ?? 0), "Approved credentials"],
        ["Ticket Sales (30D)", formatDashboardInr(Number(liveSummary?.revenue?.ticketTransactions30d ?? 0)), "Event checkout"],
        ["Live Events", String(liveSummary?.events?.live ?? 0), "Running now"],
      ];

  const liveCurve = isBiz
    ? (liveTelemetry?.series?.businesses || []).slice(-7).map((r) => Number(r.newBusinesses || 0))
    : (liveTelemetry?.series?.users || []).slice(-7).map((r) => Number(r.newUsers || 0));
  const growthCurvePoints = liveCurve.length >= 2 ? liveCurve : [0, Number(liveCohortTotal ?? 0)];

  const weeks = (liveTelemetry?.series?.users || []).length >= 2
    ? (isBiz ? (liveTelemetry?.series?.businesses || []) : (liveTelemetry?.series?.users || [])).slice(-7).map((r) => r.date.slice(5))
    : ["—", "—"];

  const filteredRows = (liveCohortRows || []).filter((r) =>
    r.join(" ").toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Users · Cohort Intelligence</div>
          <div className="page-title">{cohort} Ecosystem</div>
          <div className="page-subtitle">
            Track user acquisition growth trajectory, retention curves, and daily platform usage patterns for {cohort.toLowerCase()}
            {liveCohortTotal !== null ? ` (${liveCohortTotal.toLocaleString("en-IN")} live records)` : ""}.
          </div>
        </div>
        <div className="entity-actions">
          <Button icon="download" onClick={() => { if (hasAdminSession()) void downloadReportCsv(isBiz ? "businesses" : "users"); }}>Export {cohort} report</Button>
          <Button tone="primary" icon="plus" onClick={() => navigate("Admin Team")}>
            Invite {isInd ? "user" : isBiz ? "business" : "trainer"}
          </Button>
        </div>
      </div>

      {/* Cohort Growth KPIs */}
      {cohortError && (
        <div className="action-toast danger" style={{ marginBottom: 14 }}>
          <Icon name="alert" size={16} />
          <span>{cohortError}</span>
        </div>
      )}
      <div className="cohort-kpi-grid">
        {growthKpis.map((kpi, i) => (
          <div className="cohort-growth-card" key={i}>
            <span>{kpi.label}</span>
            <b>{kpi.value}</b>
            <small>↗ {kpi.change} · {kpi.sub}</small>
          </div>
        ))}
      </div>

      {/* Growth Trajectory and Usage Pattern split */}
      <div className="funnel-summary" style={{ marginBottom: 20 }}>
        {/* Growth Curve */}
        <section className="panel">
          <div className="panel-head">
            <div>
              <div className="panel-title">{cohort} Growth Trajectory</div>
              <div className="panel-sub">Cumulative verified accounts over the last 7 weeks</div>
            </div>
            <Status>Trending above forecast</Status>
          </div>
          <div style={{ height: 160, position: "relative" }}>
            {(() => {
              const W = 520;
              const H = 140;
              const padX = 14;
              const padY = 16;
              const min = Math.min(...growthCurvePoints) * 0.95;
              const max = Math.max(...growthCurvePoints) * 1.04;
              const pts = growthCurvePoints.map((v, i) => ({
                x: padX + (i / (growthCurvePoints.length - 1)) * (W - 2 * padX),
                y: H - padY - ((v - min) / (max - min || 1)) * (H - 2 * padY),
              }));
              const path = getBezierPath(pts);
              const area = `${path} L ${pts[pts.length - 1].x.toFixed(1)} ${H - padY} L ${pts[0].x.toFixed(1)} ${H - padY} Z`;

              return (
                <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ width: "100%", height: "100%" }}>
                  <defs>
                    <linearGradient id={`growth-grad-${cohort}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2f80ff" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#2f80ff" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  {[0.25, 0.6, 0.95].map((r, idx) => (
                    <line key={idx} x1={padX} y1={padY + r * (H - 2 * padY)} x2={W - padX} y2={padY + r * (H - 2 * padY)} stroke="#2c3038" strokeWidth="1" strokeDasharray="2 3" />
                  ))}
                  <path d={area} fill={`url(#growth-grad-${cohort})`} />
                  <path d={path} fill="none" stroke="#2f80ff" strokeWidth={2.6} strokeLinecap="round" />
                  {pts.map((pt, idx) => (
                    <circle key={idx} cx={pt.x} cy={pt.y} r={idx === pts.length - 1 ? 5 : 3} fill="#2f80ff" stroke="#181a1f" strokeWidth={2} />
                  ))}
                </svg>
              );
            })()}
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 9, color: "var(--muted)", paddingInline: 8, marginTop: 4 }}>
              {weeks.map((w) => <span key={w}>{w}</span>)}
            </div>
          </div>
        </section>

        {/* Usage Pattern Breakdown */}
        <section className="panel">
          <div className="panel-head">
            <div>
              <div className="panel-title">{cohort} Usage Patterns</div>
              <div className="panel-sub">Daily operational metrics and feature adoption</div>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {usageKpis.map(([label, val, note], idx) => (
              <div key={idx} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 12px", background: "#17191d", border: "1px solid #282b33", borderRadius: 8 }}>
                <div>
                  <b style={{ color: "#fff", fontSize: 12 }}>{label}</b>
                  <div style={{ fontSize: 10, color: "var(--muted)" }}>{note}</div>
                </div>
                <span style={{ fontSize: 13, fontWeight: 700, color: "#60a5fa" }}>{val}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Directory Table */}
      <div className="table-panel">
        <div className="table-tools">
          <div className="search-field">
            <Icon name="search" size={16} />
            <input
              placeholder={`Search in ${cohort.toLowerCase()} directory...`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <kbd>⌘ K</kbd>
          </div>
          <div className="tool-actions">
            <Button icon="filter" onClick={() => setQuery("")}>Reset Filter</Button>
            <Button icon="download" onClick={() => { if (isLive) void downloadReportCsv(isBiz ? "businesses" : "users"); }}>Export</Button>
          </div>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th style={{ width: 36 }}><input type="checkbox" /></th>
                {data.columns.map((c) => (
                  <th key={c}>{c}</th>
                ))}
                <th style={{ textAlign: "right" }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((row, ri) => (
                <tr key={ri} onClick={() => onSelectRow(cohort, row)} style={{ cursor: "pointer" }}>
                  <td onClick={(e) => e.stopPropagation()}>
                    <input type="checkbox" />
                  </td>
                  {row.map((cell, ci) => (
                    <td key={ci}>
                      {ci === 0 ? (
                        <div className="entity-cell">
                          <span className="avatar small">{cell.split(" ").map((x) => x[0]).slice(0, 2).join("")}</span>
                          <b>{cell}</b>
                        </div>
                      ) : data.columns[ci]?.match(/Status|Verification|Risk/) ? (
                        <Status>{cell}</Status>
                      ) : (
                        cell
                      )}
                    </td>
                  ))}
                  <td onClick={(e) => e.stopPropagation()} style={{ textAlign: "right" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 6 }}>
                      <button
                        className="entity-info-btn"
                        title={`Inspect ${cohort.slice(0, -1)} telemetry & details`}
                        onClick={() => onInspect?.(resolveEntityInfo(cohort, row, data.columns))}
                      >
                        <Icon name="info" size={13} />
                        <span>Info</span>
                      </button>
                      <Button tone="quiet" onClick={() => onSelectRow(cohort, row)}>
                        View Profile
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// =====================================================================
// 4. REVENUE: STRON SUBSCRIPTION DISCOUNT COUPONS STUDIO
// =====================================================================
interface SubscriptionCoupon {
  id: string;
  code: string;
  tier: "STRON Pro" | "STRON Plus" | "All Subscriptions" | "Annual Pass";
  discountType: "%" | "₹";
  discountValue: number | null;
  billingDuration: string;
  redemptions: number;
  maxRedemptions: number;
  revenueGenerated: string;
  startDate: string;
  expiryDate: string;
  status: "Active" | "Paused";
  campaignTag: string;
}

function SubscriptionCouponsScreen({ navigate, onInspect }: { navigate: (route: string) => void; onInspect?: (entity: EntityInfo) => void }) {
  const isLive = hasAdminSession();
  const [coupons, setCoupons] = useState<SubscriptionCoupon[]>([]);

  const [createModal, setCreateModal] = useState(false);
  const [code, setCode] = useState("");
  const [tier, setTier] = useState<"STRON Pro" | "STRON Plus" | "All Subscriptions" | "Annual Pass">("STRON Pro");
  const [discountType, setDiscountType] = useState<"%" | "₹">("%");
  const [discountValue, setDiscountValue] = useState<number>(30);
  const [billingDuration, setBillingDuration] = useState<"First Cycle Only" | "Every Cycle (Lifetime)" | "Annual Only">("First Cycle Only");
  const [maxRedemptions, setMaxRedemptions] = useState<number>(500);
  const [expiryDays, setExpiryDays] = useState<number>(30);
  const [campaignTag, setCampaignTag] = useState("Platform Growth");
  const [couponSearch, setCouponSearch] = useState("");
  const [liveGymCouponsCount, setLiveGymCouponsCount] = useState(0);
  const [liveProRevenue, setLiveProRevenue] = useState(0);
  const [toast, setToast] = useState<{ message: string; type: "success" | "danger" | "info" } | null>(null);

  useEffect(() => {
    if (!hasAdminSession()) {
      setCoupons([]);
      return;
    }
    Promise.all([fetchPromotions(), fetchRevenueOverview(30)])
      .then(([res, rev]) => {
        const campMap = new Map(
          (res.campaigns || []).map((c) => [String(c._id || ""), c]),
        );
        setLiveGymCouponsCount(Array.isArray(res.gymCoupons) ? res.gymCoupons.length : 0);
        setLiveProRevenue(Number((rev as any)?.grossRevenue ?? (rev as any)?.gross30d ?? 0));
        setCoupons(
          (res.offers || []).map((offer) => {
            const camp = campMap.get(String(offer.campaignId || ""));
            const bt = (offer.billingTerms || {}) as Record<string, unknown>;
            const durMap: Record<string, string> = {
              ONE_PERIOD: "First Cycle Only",
              PERMANENT: "Every Cycle (Lifetime)",
              N_PERIODS: `${bt.periodCount || 1} Cycles`,
              FREE_TRIAL: "Free Trial",
              NONE: "Store Managed",
            };
            const rawVal = bt.discountValue;
            return {
              id: `${String(offer.campaignId || "")}::${String(offer._id || "")}`,
              code: String(offer.code || "PROMO"),
              tier: "STRON Pro",
              discountType: bt.discountType === "FIXED_AMOUNT" ? "₹" : "%",
              discountValue: typeof rawVal === "number" ? rawVal : null,
              billingDuration: durMap[String(bt.durationKind || "NONE")] || "Store Managed",
              redemptions: Number((offer as any).redemptionsCount || 0),
              maxRedemptions: Number(camp?.maxRedemptions || 500),
              revenueGenerated: formatDashboardInr(Number((offer as any).attributedRevenue || 0)),
              startDate: offer.createdAt ? new Date(String(offer.createdAt)).toLocaleDateString("en-IN") : "Today",
              expiryDate: offer.expiresAt ? new Date(String(offer.expiresAt)).toLocaleDateString("en-IN") : "30 days",
              status: offer.status === "ACTIVE" && camp?.status !== "PAUSED" ? "Active" : "Paused",
              campaignTag: String(camp?.name || "Platform Promo"),
            };
          }),
        );
      })
      .catch(() => {});
  }, []);

  const stats = useMemo(() => {
    const activeCount = coupons.filter((c) => c.status === "Active").length;
    const totalRedeemed = coupons.reduce((acc, c) => acc + c.redemptions, 0);
    return {
      active: activeCount,
      redeemed: totalRedeemed,
      revenueAttributed: formatDashboardInr(liveProRevenue),
      discountSubsidized: String(liveGymCouponsCount),
    };
  }, [coupons, liveProRevenue, liveGymCouponsCount]);

  const handleGenerateCode = () => {
    const prefixes = ["STRON", "PRO", "FIT", "BOOST", "PLUS"];
    const num = Math.floor(10 + Math.random() * 90);
    const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
    setCode(`${prefix}${num}`);
  };

  const handlePublishCoupon = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!code.trim()) {
      setToast({ message: "Please enter or generate a coupon code.", type: "danger" });
      return;
    }
    const cleanCode = code.trim().toUpperCase();
    if (coupons.some((c) => c.code === cleanCode)) {
      setToast({ message: `Coupon code "${cleanCode}" already exists.`, type: "danger" });
      return;
    }

    const newCoupon: SubscriptionCoupon = {
      id: `CPN_${Date.now()}`,
      code: cleanCode,
      tier,
      discountType,
      discountValue: Number(discountValue) || 10,
      billingDuration,
      redemptions: 0,
      maxRedemptions: Number(maxRedemptions) || 100,
      revenueGenerated: "₹0",
      startDate: "Today",
      expiryDate: `${expiryDays} days from now`,
      status: "Active",
      campaignTag: campaignTag || "Admin Created",
    };

    try {
      if (hasAdminSession()) {
        const startsAt = new Date().toISOString();
        const endsAt = new Date(Date.now() + expiryDays * 86400_000).toISOString();
        const camp = await createPromoCampaign({
          name: campaignTag || `Promo ${cleanCode}`,
          status: "ACTIVE",
          startsAt,
          endsAt,
          maxRedemptions: Number(maxRedemptions) || 100,
          platforms: ["ios", "android"],
        });
        await createPromoOffer({
          code: cleanCode,
          campaignId: String(camp._id || ""),
          mapping: {
            revenueCatOfferingId: "off_stron_pro",
            packageIdentifier: "$rc_monthly",
          },
          copy: { headline: `${discountValue}${discountType} off ${tier}` },
          billingTerms: {
            durationKind:
              billingDuration === "Every Cycle (Lifetime)"
                ? "PERMANENT"
                : billingDuration === "Annual Only"
                  ? "N_PERIODS"
                  : "ONE_PERIOD",
            ...(billingDuration === "Annual Only" ? { periodCount: 1, periodUnit: "YEAR" } : {}),
            discountType: discountType === "₹" ? "FIXED_AMOUNT" : "PERCENTAGE",
            discountValue: Number(discountValue) || 10,
          },
          expiresAt: endsAt,
        });
      }
      setCoupons([newCoupon, ...coupons]);
      setCreateModal(false);
      setCode("");
      setToast({
        message: `STRON Subscription Coupon "${cleanCode}" successfully published and activated.`,
        type: "success",
      });
    } catch (err) {
      setToast({
        message: err instanceof Error ? err.message : `Failed to publish coupon "${cleanCode}".`,
        type: "danger",
      });
    }
  };

  const handleToggleStatus = async (id: string) => {
    const targetCoupon = coupons.find((c) => c.id === id);
    const nextActive = targetCoupon ? targetCoupon.status !== "Active" : false;
    const nextApiStatus = nextActive ? "ACTIVE" : "INACTIVE";
    try {
      if (hasAdminSession() && id.includes("::")) {
        const [campId, offerId] = id.split("::");
        if (offerId) {
          try {
            await updateOfferStatus(offerId, nextApiStatus, `Toggled to ${nextApiStatus} from admin console`);
          } catch (offerErr) {
            if (campId && !nextActive) {
              await pausePromoCampaign(campId, "Paused from admin console");
            } else {
              throw offerErr;
            }
          }
        } else if (campId) {
          if (!nextActive) await pausePromoCampaign(campId, "Toggled from admin console");
          else await updateCouponStatus(campId, nextApiStatus, "Resumed from admin console");
        }
      }
      setCoupons((prev) =>
        prev.map((c) => {
          if (c.id === id) {
            const newStatus = c.status === "Active" ? "Paused" : "Active";
            setToast({
              message: `Coupon "${c.code}" is now ${newStatus}.`,
              type: newStatus === "Active" ? "success" : "info",
            });
            return { ...c, status: newStatus };
          }
          return c;
        })
      );
    } catch (err) {
      setToast({
        message: err instanceof Error ? err.message : "Failed to update promotion status.",
        type: "danger",
      });
    }
  };

  const handleDeleteCoupon = async (id: string, code: string) => {
    if (!confirm(`Are you sure you want to delete coupon "${code}"?`)) return;
    if (hasAdminSession() && id.includes("::")) {
      const [, offerId] = id.split("::");
      if (offerId) {
        try {
          const res = await deletePromoOffer(offerId, `Deleted coupon ${code} from console`);
          if (res.mode === "deactivated") {
            setCoupons((prev) => prev.map((c) => (c.id === id ? { ...c, status: "Paused" } : c)));
            setToast({ message: `Coupon "${code}" has prior redemptions so it was archived (INACTIVE).`, type: "info" });
            return;
          }
        } catch (err) {
          setToast({ message: err instanceof Error ? err.message : "Failed to delete coupon", type: "danger" });
          return;
        }
      }
    }
    setCoupons((prev) => prev.filter((c) => c.id !== id));
    setToast({
      message: `Coupon "${code}" has been removed.`,
      type: "danger",
    });
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Revenue · Promotions & Discounts</div>
          <div className="page-title">STRON Subscription Coupons</div>
          <div className="page-subtitle">
            Create, configure, and monitor official discount coupons subsidized by STRON for STRON Pro and STRON Plus platform subscriptions.
          </div>
        </div>
        <div className="entity-actions">
          <Button icon="calendar">This month</Button>
          <Button tone="primary" icon="plus" onClick={() => setCreateModal(true)}>
            + Create Subscription Coupon
          </Button>
        </div>
      </div>

      {toast && (
        <div className={`action-toast ${toast.type}`}>
          <Icon name={toast.type === "danger" ? "alert" : "check"} size={16} />
          <span>{toast.message}</span>
          <button onClick={() => setToast(null)} title="Dismiss">✕</button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="metrics four">
        <Metric label="Active STRON coupons" value={String(stats.active)} icon="box" />
        <Metric label="Subscriptions redeemed" value={stats.redeemed.toLocaleString("en-IN")} icon="users" />
        <Metric label="Gym merchant coupons" value={stats.discountSubsidized} icon="wallet" />
        <Metric label="30D Gross platform revenue" value={stats.revenueAttributed} icon="chart" />
      </div>

      <div className="table-panel">
        <div className="table-tools">
          <div className="search-field">
            <Icon name="search" size={16} />
            <input
              placeholder="Search subscription coupon code or campaign..."
              value={couponSearch}
              onChange={(e) => setCouponSearch(e.target.value)}
            />
            <kbd>⌘ K</kbd>
          </div>
          <div className="tool-actions">
            <Button icon="download" onClick={() => { if (isLive) void downloadReportCsv("subscriptions"); }}>Export ledger</Button>
          </div>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>COUPON CODE</th>
                <th>SUBSCRIPTION TIER</th>
                <th>DISCOUNT VALUE</th>
                <th>BILLING DURATION</th>
                <th>REDEMPTIONS & CAP</th>
                <th>REVENUE GENERATED</th>
                <th>VALIDITY</th>
                <th>STATUS</th>
                <th style={{ textAlign: "right" }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {coupons
                .filter((cpn) => !couponSearch.trim() || `${cpn.code} ${cpn.campaignTag} ${cpn.tier}`.toLowerCase().includes(couponSearch.toLowerCase()))
                .map((cpn) => {
                const pct = Math.min(100, Math.round((cpn.redemptions / (cpn.maxRedemptions || 1)) * 100));
                return (
                  <tr key={cpn.id}>
                    <td>
                      <div className="coupon-code-pill">
                        <Icon name="box" size={13} />
                        <b>{cpn.code}</b>
                      </div>
                      <small style={{ color: "var(--muted)", display: "block", marginTop: 2 }}>{cpn.campaignTag}</small>
                    </td>
                    <td>
                      <b style={{ color: "#fff", fontSize: 12 }}>{cpn.tier}</b>
                    </td>
                    <td>
                      <b style={{ color: "#4ade80", fontSize: 13 }}>
                        {cpn.discountValue !== null
                          ? cpn.discountType === "%"
                            ? `${cpn.discountValue}% OFF`
                            : `₹${cpn.discountValue} OFF`
                          : "Store Mapped"}
                      </b>
                    </td>
                    <td>
                      <span style={{ fontSize: 11, color: "#d1d5db" }}>{cpn.billingDuration}</span>
                    </td>
                    <td style={{ minWidth: 150 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#fff" }}>
                        <b>{cpn.redemptions}</b>
                        <span style={{ color: "var(--muted)" }}>/ {cpn.maxRedemptions} max</span>
                      </div>
                      <div className="coupon-progress-bar">
                        <i style={{ width: `${pct}%`, background: pct >= 90 ? "#ef4444" : "#2f80ff" }} />
                      </div>
                    </td>
                    <td>
                      <b style={{ color: "#fff", fontSize: 12 }}>{cpn.revenueGenerated}</b>
                    </td>
                    <td>
                      <span style={{ fontSize: 11, color: "var(--muted)" }}>Until {cpn.expiryDate}</span>
                    </td>
                    <td>
                      <Status>{cpn.status}</Status>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <div className="row-actions" style={{ justifyContent: "flex-end", alignItems: "center", gap: 6 }}>
                        <button
                          className="entity-info-btn"
                          title="Inspect coupon details & telemetry"
                          onClick={() => {
                            onInspect?.({
                              type: "Discount Coupon",
                              id: cpn.code,
                              title: `${cpn.code} (${cpn.discountType === "%" ? `${cpn.discountValue}% OFF` : `₹${cpn.discountValue} OFF`})`,
                              status: cpn.status,
                              subtitle: `Applicable to ${cpn.tier} · ${cpn.billingDuration}`,
                              fields: [
                                ["Coupon Code", cpn.code],
                                ["Target Tier", cpn.tier],
                                ["Discount", cpn.discountType === "%" ? `${cpn.discountValue}%` : `₹${cpn.discountValue}`],
                                ["Billing Duration", cpn.billingDuration],
                                ["Redemptions", `${cpn.redemptions} / ${cpn.maxRedemptions} limit (${pct.toFixed(0)}%)`],
                                ["Revenue Generated", cpn.revenueGenerated],
                                ["Campaign Tag", cpn.campaignTag],
                                ["Expires", cpn.expiryDate],
                              ],
                              details: `Official STRON subscription discount voucher funded directly by platform marketing budget. Enables eligible customers to upgrade to ${cpn.tier}.`,
                              timeline: [
                                [cpn.startDate, `Coupon created and authorized by Admin`, getAdminProfile()?.name || "Admin"],
                                ["Live", `${cpn.redemptions} customers redeemed this voucher code`, "STRON Billing Engine"],
                              ],
                            });
                          }}
                        >
                          <Icon name="info" size={13} />
                          <span>Info</span>
                        </button>
                        <Button
                          tone={cpn.status === "Active" ? "default" : "primary"}
                          onClick={() => handleToggleStatus(cpn.id)}
                        >
                          {cpn.status === "Active" ? "Pause" : "Resume"}
                        </Button>
                        <Button
                          tone="danger"
                          onClick={() => handleDeleteCoupon(cpn.id, cpn.code)}
                        >
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* CREATE COUPON MODAL */}
      {createModal && (
        <div className="req-detail-overlay" onMouseDown={() => setCreateModal(false)}>
          <div className="req-detail-dialog" style={{ maxWidth: 600 }} onMouseDown={(e) => e.stopPropagation()}>
            <div className="req-detail-head">
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span className="req-type-pill plan">
                  <Icon name="box" size={13} />
                  STRON Promotion
                </span>
                <b style={{ color: "#fff", fontSize: 16 }}>Create Subscription Discount Coupon</b>
              </div>
              <button onClick={() => setCreateModal(false)} style={{ background: "transparent", border: 0, color: "#9ca0aa", cursor: "pointer", padding: 6 }}>
                <Icon name="x" size={18} />
              </button>
            </div>

            <form onSubmit={handlePublishCoupon}>
              <div className="req-detail-body" style={{ gap: 14 }}>
                {/* Coupon Code Input */}
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <label style={{ fontSize: 11, color: "#fff", fontWeight: 700 }}>
                    Coupon Code
                  </label>
                  <div style={{ display: "flex", gap: 8 }}>
                    <input
                      placeholder="e.g. STRON50, PRODIWALI, WELCOME20"
                      value={code}
                      onChange={(e) => setCode(e.target.value.toUpperCase())}
                      style={{ flex: 1, padding: "9px 12px", background: "#17191d", border: "1px solid #3c3f47", borderRadius: 8, color: "#fff", font: "700 13px monospace" }}
                      required
                    />
                    <Button tone="default" onClick={handleGenerateCode}>Generate code</Button>
                  </div>
                </div>

                {/* Target Tier & Duration */}
                <div className="req-info-grid">
                  <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 11, color: "#fff", fontWeight: 700 }}>
                    Applicable Subscription Tier
                    <select value={tier} onChange={(e) => setTier(e.target.value as any)}>
                      <option>STRON Pro</option>
                      <option>STRON Plus</option>
                      <option>All Subscriptions</option>
                      <option>Annual Pass</option>
                    </select>
                  </label>

                  <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 11, color: "#fff", fontWeight: 700 }}>
                    Billing Applicability
                    <select value={billingDuration} onChange={(e) => setBillingDuration(e.target.value as any)}>
                      <option>First Cycle Only</option>
                      <option>Every Cycle (Lifetime)</option>
                      <option>Annual Only</option>
                    </select>
                  </label>
                </div>

                {/* Discount Type & Value */}
                <div className="req-info-grid">
                  <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 11, color: "#fff", fontWeight: 700 }}>
                    Discount Calculation
                    <div className="choice-row" style={{ marginTop: 2 }}>
                      <button type="button" className={discountType === "%" ? "active" : ""} onClick={() => setDiscountType("%")}>
                        Percentage (%)
                      </button>
                      <button type="button" className={discountType === "₹" ? "active" : ""} onClick={() => setDiscountType("₹")}>
                        Flat Amount (₹)
                      </button>
                    </div>
                  </label>

                  <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 11, color: "#fff", fontWeight: 700 }}>
                    Discount Value ({discountType})
                    <input
                      type="number"
                      min={1}
                      max={discountType === "%" ? 100 : 5000}
                      value={discountValue}
                      onChange={(e) => setDiscountValue(Number(e.target.value))}
                      style={{ padding: "9px 12px", background: "#17191d", border: "1px solid #3c3f47", borderRadius: 8, color: "#fff" }}
                      required
                    />
                  </label>
                </div>

                {/* Usage Cap & Expiry */}
                <div className="req-info-grid">
                  <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 11, color: "#fff", fontWeight: 700 }}>
                    Max Total Redemptions
                    <input
                      type="number"
                      min={1}
                      value={maxRedemptions}
                      onChange={(e) => setMaxRedemptions(Number(e.target.value))}
                      style={{ padding: "9px 12px", background: "#17191d", border: "1px solid #3c3f47", borderRadius: 8, color: "#fff" }}
                      required
                    />
                  </label>

                  <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 11, color: "#fff", fontWeight: 700 }}>
                    Validity Duration
                    <div style={{ display: "flex", gap: 6 }}>
                      {[7, 30, 90].map((d) => (
                        <button
                          key={d}
                          type="button"
                          className={expiryDays === d ? "button primary" : "button quiet"}
                          style={{ flex: 1, height: 34, fontSize: 11 }}
                          onClick={() => setExpiryDays(d)}
                        >
                          {d} Days
                        </button>
                      ))}
                    </div>
                  </label>
                </div>

                {/* Campaign Tag */}
                <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 11, color: "#fff", fontWeight: 700 }}>
                  Marketing Campaign Name
                  <input
                    placeholder="e.g. Diwali Fitness Promo, Influencer Referral, Beta Launch"
                    value={campaignTag}
                    onChange={(e) => setCampaignTag(e.target.value)}
                    style={{ padding: "9px 12px", background: "#17191d", border: "1px solid #3c3f47", borderRadius: 8, color: "#fff" }}
                  />
                </label>

                <div className="safe-note">
                  <Icon name="lock" size={15} />
                  STRON Platform Funding: Discounts are absorbed directly by STRON platform marketing budget to drive subscription acquisition.
                </div>
              </div>

              <div className="req-detail-footer">
                <Button onClick={() => setCreateModal(false)}>Cancel</Button>
                <Button tone="primary" onClick={handlePublishCoupon}>
                  Publish & Activate Coupon
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function AuthScreen({onComplete}:{onComplete:()=>void}){
  const [step,setStep]=useState<"login"|"mfa"|"forgot"|"invite">("login");
  const [email,setEmail]=useState("admin@stron.app");
  const [password,setPassword]=useState("");
  const [mfaChallengeToken,setMfaChallengeToken]=useState("");
  const [mfaCode,setMfaCode]=useState("");
  const [tokenInput,setTokenInput]=useState("");
  const [nameInput,setNameInput]=useState("");
  const [newPassword,setNewPassword]=useState("");
  const [infoMsg,setInfoMsg]=useState<string|null>(null);
  const [loading,setLoading]=useState(false);
  const [errorMsg,setErrorMsg]=useState<string|null>(null);

  const handleLogin = async () => {
    if (!password.trim()) {
      setErrorMsg("Enter your admin password to connect to the live backend.");
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const res = await loginAdmin(email.trim(), password);
      if (res.mfaRequired && res.mfaChallengeToken) {
        setMfaChallengeToken(res.mfaChallengeToken);
        setMfaCode("");
        setStep("mfa");
        return;
      }
      onComplete();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyMfa = async () => {
    if (!mfaCode.trim()) {
      setErrorMsg("Enter the 6-digit authenticator code or recovery code.");
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      await verifyAdminMfaLogin(mfaChallengeToken, mfaCode.trim());
      onComplete();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Invalid MFA code");
    } finally {
      setLoading(false);
    }
  };

  const handleRequestReset = async () => {
    if (!email.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await forgotAdminPassword(email.trim());
      setInfoMsg(res.message || "If the email is registered, a reset token has been sent.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to send reset email");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReset = async () => {
    if (!tokenInput.trim() || !newPassword.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      await resetAdminPassword(tokenInput.trim(), newPassword);
      setTokenInput("");
      setNewPassword("");
      setInfoMsg("Password updated. Sign in with your new password.");
      setStep("login");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to reset password");
    } finally {
      setLoading(false);
    }
  };

  const handleAcceptInvite = async () => {
    if (!tokenInput.trim() || !newPassword.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      await acceptAdminInvite({
        token: tokenInput.trim(),
        password: newPassword,
        ...(nameInput.trim() ? { name: nameInput.trim() } : {}),
      });
      setTokenInput("");
      setNewPassword("");
      setInfoMsg("Invitation accepted! Sign in with your email and new password.");
      setStep("login");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to accept invitation");
    } finally {
      setLoading(false);
    }
  };

  return <div className="auth-shell"><div className="auth-brand"><div className="brand-mark">S</div><div><b>STRON</b><span>CONTROL CENTER</span></div></div><div className="auth-card">{step==="login"&&<><div className="auth-kicker"><Icon name="lock" size={15}/>Secure company control plane</div><div className="auth-title">Welcome back.</div><p>Sign in with your Stron admin credentials.</p>{infoMsg&&<div style={{color:"#34d399",fontSize:12,marginBottom:8}}>{infoMsg}</div>}{errorMsg&&<div style={{color:"#f87171",fontSize:12,marginBottom:8}}>{errorMsg}</div>}<label>Email<input value={email} onChange={e=>setEmail(e.target.value)} type="email"/></label><label>Password<input value={password} onChange={e=>setPassword(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")void handleLogin()}} placeholder="Enter your password" type="password"/></label><Button tone="primary" onClick={handleLogin}>{loading?"Signing in...":"Continue"} <Icon name="arrow" size={15}/></Button><div style={{display:"flex",justifyContent:"space-between",marginTop:10,gap:8}}><button type="button" className="auth-link" onClick={()=>{setStep("forgot");setErrorMsg(null);setInfoMsg(null);}}>Forgot password?</button><button type="button" className="auth-link" onClick={()=>{setStep("invite");setErrorMsg(null);setInfoMsg(null);}}>Accept invite token</button></div></>}{step==="mfa"&&<><div className="auth-kicker"><Icon name="shield" size={15}/>Mandatory MFA</div><div className="auth-title">Verify it’s you.</div><p>Enter the 6-digit TOTP or recovery code for <b>{email}</b>.</p>{errorMsg&&<div style={{color:"#f87171",fontSize:12,marginBottom:8}}>{errorMsg}</div>}<label>Verification Code<input value={mfaCode} onChange={e=>setMfaCode(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")void handleVerifyMfa()}} placeholder="123456" maxLength={16}/></label><Button tone="primary" onClick={handleVerifyMfa}>{loading?"Verifying...":"Verify & open console"}</Button><button type="button" className="auth-link" onClick={()=>{setStep("login");setErrorMsg(null);}}>← Back to sign in</button></>}{step==="forgot"&&<><div className="auth-kicker"><Icon name="lock" size={15}/>Password Recovery</div><div className="auth-title">Reset admin password.</div>{infoMsg&&<div style={{color:"#34d399",fontSize:12,marginBottom:8}}>{infoMsg}</div>}{errorMsg&&<div style={{color:"#f87171",fontSize:12,marginBottom:8}}>{errorMsg}</div>}<label>Admin Email<input value={email} onChange={e=>setEmail(e.target.value)} type="email"/></label><Button onClick={handleRequestReset}>{loading?"Sending...":"Send reset token"}</Button><label style={{marginTop:10}}>Reset Token<input value={tokenInput} onChange={e=>setTokenInput(e.target.value)} placeholder="Paste token from email"/></label><label>New Strong Password<input value={newPassword} onChange={e=>setNewPassword(e.target.value)} type="password" placeholder="Min 12 chars + symbols"/></label><Button tone="primary" onClick={handleConfirmReset}>{loading?"Updating...":"Confirm password reset"}</Button><button type="button" className="auth-link" onClick={()=>{setStep("login");setErrorMsg(null);}}>← Back to sign in</button></>}{step==="invite"&&<><div className="auth-kicker"><Icon name="shield" size={15}/>Onboarding</div><div className="auth-title">Accept admin invitation.</div>{errorMsg&&<div style={{color:"#f87171",fontSize:12,marginBottom:8}}>{errorMsg}</div>}<label>Invitation Token<input value={tokenInput} onChange={e=>setTokenInput(e.target.value)} placeholder="Paste invitation token"/></label><label>Display Name (optional)<input value={nameInput} onChange={e=>setNameInput(e.target.value)} placeholder="Your name"/></label><label>Set Strong Password<input value={newPassword} onChange={e=>setNewPassword(e.target.value)} type="password" placeholder="Min 12 chars + symbols"/></label><Button tone="primary" onClick={handleAcceptInvite}>{loading?"Activating...":"Activate account"}</Button><button type="button" className="auth-link" onClick={()=>{setStep("login");setErrorMsg(null);}}>← Back to sign in</button></>}</div><div className="auth-foot"><span><i/>Production environment</span><b>Cookie refresh + RBAC audit enabled</b></div></div>;
}

type ConsoleRouteState = {
  active: string;
  section: string;
  detail: { type: string; row: string[] } | null;
};

function findSectionForRoute(item: string): string {
  const found = nav.find(
    (n) =>
      n.items.includes(item as never) ||
      n.items.some((parent) => consolidatedRoutes[parent]?.includes(item)),
  );
  return found ? found.section : "Home";
}

function getInitialConsoleRoute(): ConsoleRouteState {
  if (typeof window === "undefined") {
    return { active: "Overview", section: "Home", detail: null };
  }
  const params = new URLSearchParams(window.location.search);
  const view = params.get("view") || "Overview";
  return {
    active: view,
    section: findSectionForRoute(view),
    detail: null,
  };
}

function buildConsoleRouteUrl(route: ConsoleRouteState): string {
  if (typeof window === "undefined") return "/";
  const params = new URLSearchParams(window.location.search);
  if (route.active === "Overview" && !route.detail) {
    params.delete("view");
  } else {
    params.set("view", route.active);
  }
  const qs = params.toString();
  return `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`;
}

export default function App() {
  const [authenticated,setAuthenticated]=useState(() => hasAdminSession());
  const [bootstrapping,setBootstrapping]=useState(() => !hasAdminSession());
  const [,setAdminProfileVersion]=useState(0);
  useEffect(() => {
    const unsubscribe = subscribeAdminSessionChange((isAuth) => {
      setAuthenticated(isAuth);
      setAdminProfileVersion((v) => v + 1);
    });
    if (!hasAdminSession()) {
      void bootstrapAdminSession()
        .then((ok) => {
          if (ok) setAuthenticated(true);
        })
        .finally(() => {
          setBootstrapping(false);
        });
    } else {
      setBootstrapping(false);
    }
    return unsubscribe;
  }, []);
  const [historyState, setHistoryState] = useState<{ stack: ConsoleRouteState[]; index: number }>(() => ({
    stack: [getInitialConsoleRoute()],
    index: 0,
  }));
  const historyRef = useRef(historyState);
  historyRef.current = historyState;

  const currentRoute = historyState.stack[historyState.index] || historyState.stack[0];
  const active = currentRoute.active;
  const detail = currentRoute.detail;

  const [section,setSection]=useState(() => currentRoute.section);
  const [collapsed,setCollapsed]=useState(false);
  const [search,setSearch]=useState(false);
  const [notifications,setNotifications]=useState(false);
  const [helpOpen,setHelpOpen]=useState(false);
  const [profile,setProfile]=useState(false);
  const [modal,setModal]=useState<{type:string;id:string;name:string}|null>(null);
  const [inspectEntity,setInspectEntity]=useState<EntityInfo|null>(null);
  const [shellAlerts,setShellAlerts]=useState<DashboardAlertItem[]>([]);
  const [shellActionCount,setShellActionCount]=useState<number>(0);
  const [shellHealth,setShellHealth]=useState<string>("healthy");

  useEffect(() => {
    if (!authenticated || !hasAdminSession()) {
      setShellAlerts([]);
      setShellActionCount(0);
      setShellHealth("healthy");
      return;
    }
    let cancelled = false;
    Promise.all([
      fetchCurrentAdmin().catch(() => null),
      fetchDashboardAlerts(),
      fetchDashboardHealth(),
      fetchVerifications({ status: "pending" }),
    ])
      .then(([, al, hl, verif]) => {
        if (cancelled) return;
        setShellAlerts(al?.alerts || []);
        setShellActionCount((verif?.items?.length || 0) + (al?.totalAlerts || 0));
        if (hl?.overall) setShellHealth(hl.overall);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [authenticated]);

  const closeTransientMenus = useCallback(() => {
    setNotifications(false);
    setProfile(false);
    setHelpOpen(false);
    if (typeof window !== "undefined" && window.innerWidth <= 800) setCollapsed(false);
  }, []);

  const pushRoute = useCallback((next: ConsoleRouteState) => {
    const { stack, index } = historyRef.current;
    const curr = stack[index];
    const sameRoute =
      curr &&
      curr.active === next.active &&
      JSON.stringify(curr.detail) === JSON.stringify(next.detail);
    closeTransientMenus();
    if (sameRoute) {
      setSection(next.section);
      return;
    }
    const nextStack = [...stack.slice(0, index + 1), next];
    const nextIdx = nextStack.length - 1;
    const nextState = { stack: nextStack, index: nextIdx };
    historyRef.current = nextState;
    setHistoryState(nextState);
    setSection(next.section);
    if (typeof window !== "undefined") {
      window.history.pushState({ route: next, navIndex: nextIdx }, "", buildConsoleRouteUrl(next));
    }
  }, [closeTransientMenus]);

  const navigate = useCallback((item: string) => {
    pushRoute({
      active: item,
      section: findSectionForRoute(item),
      detail: null,
    });
  }, [pushRoute]);

  const openDetail = useCallback((type: string, row: string[]) => {
    const curr = historyRef.current.stack[historyRef.current.index] || getInitialConsoleRoute();
    pushRoute({
      active: curr.active,
      section: findSectionForRoute(curr.active),
      detail: { type, row },
    });
  }, [pushRoute]);

  const goBack = useCallback(() => {
    closeTransientMenus();
    const { stack, index } = historyRef.current;
    const curr = stack[index];
    if (index > 0) {
      if (typeof window !== "undefined") {
        window.history.back();
        return;
      }
      const nextIdx = index - 1;
      const target = stack[nextIdx];
      const nextState = { stack, index: nextIdx };
      historyRef.current = nextState;
      setHistoryState(nextState);
      setSection(target.section);
      return;
    }
    if (curr?.detail) {
      pushRoute({ active: curr.active, section: curr.section, detail: null });
      return;
    }
    if (curr?.active !== "Overview") {
      navigate("Overview");
    }
  }, [closeTransientMenus, navigate, pushRoute]);

  const goForward = useCallback(() => {
    closeTransientMenus();
    const { stack, index } = historyRef.current;
    if (index < stack.length - 1 && typeof window !== "undefined") {
      window.history.forward();
    }
  }, [closeTransientMenus]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const initial = historyRef.current.stack[0];
    window.history.replaceState({ route: initial, navIndex: 0 }, "", buildConsoleRouteUrl(initial));

    const handlePopState = (event: PopStateEvent) => {
      closeTransientMenus();
      setSearch(false);
      setModal(null);
      setInspectEntity(null);
      const st = event.state as { route?: ConsoleRouteState; navIndex?: number } | null;
      const current = historyRef.current;
      if (
        st &&
        typeof st.navIndex === "number" &&
        st.navIndex >= 0 &&
        st.navIndex < current.stack.length
      ) {
        const target = current.stack[st.navIndex];
        const nextState = { stack: current.stack, index: st.navIndex };
        historyRef.current = nextState;
        setHistoryState(nextState);
        setSection(target.section);
        return;
      }
      const fallbackRoute = st?.route || getInitialConsoleRoute();
      const nextStack = [fallbackRoute];
      const nextState = { stack: nextStack, index: 0 };
      historyRef.current = nextState;
      setHistoryState(nextState);
      setSection(fallbackRoute.section);
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [closeTransientMenus]);

  useEffect(()=>{const fn=(e:KeyboardEvent)=>{if((e.metaKey||e.ctrlKey)&&e.key==="k"){e.preventDefault();setSearch(true)}if(e.key==="Escape"){setSearch(false);setModal(null);setInspectEntity(null);setNotifications(false);setProfile(false);setHelpOpen(false);if(window.innerWidth<=800)setCollapsed(false)}};window.addEventListener("keydown",fn);return()=>window.removeEventListener("keydown",fn)},[]);
  const page=useMemo(()=>{
    if(detail)return <DetailPage type={detail.type} row={detail.row} back={goBack} openModal={()=>setModal({type:detail.type,id:detail.row[1]||detail.row[0]||"",name:detail.row[0]||detail.type})}/>;
    if(active==="Overview")return <Dashboard navigate={navigate} onConnectApi={()=>setAuthenticated(false)} onShellMetaChange={(meta)=>{if(meta.alerts)setShellAlerts(meta.alerts);if(typeof meta.pendingCount==="number")setShellActionCount(meta.pendingCount);if(meta.healthOverall)setShellHealth(meta.healthOverall);}}/>;
    if(["Approvals", "Verification", "Business Verification", "Listing Verification", "Plan Verification"].includes(active)) {
      return <VerificationHubScreen initialSection={active} navigate={navigate} onInspect={setInspectEntity} />;
    }
    if(active==="Analytics") {
      return <AnalyticsOverviewPage navigate={navigate} />;
    }
    if(active==="Listings & Plans") {
      return <ListingsAndPlansScreen navigate={navigate} onSelectRow={openDetail} onInspect={setInspectEntity} />;
    }
    if(active==="Web Catalog")return <WebCatalogPanel/>;
    if(["Individuals", "Businesses", "Trainers"].includes(active)) {
      return <CohortTrackingScreen cohort={active as "Individuals" | "Businesses" | "Trainers"} navigate={navigate} onSelectRow={openDetail} onInspect={setInspectEntity} />;
    }
    if(active==="Promotions" || active==="Coupons") {
      return <SubscriptionCouponsScreen navigate={navigate} onInspect={setInspectEntity} />;
    }
    if(active==="Admin Team")return <AdminTeamPanel/>;
    if(active==="Security Center")return <AdminSecurityCenterPanel onSignedOut={()=>setAuthenticated(false)}/>;
    if(consolidatedRoutes[active])return <ConsolidatedPage title={active} navigate={navigate}/>;
    if(["Live Activity","Alerts","Executive Summary"].includes(active))return <CommandScreen title={active} navigate={navigate}/>;
    if(datasets[active])return <DataPage title={active} onRow={openDetail} onInspect={setInspectEntity}/>;
    if(active==="Commerce Funnel")return <CommerceFunnelScreen/>;
    if(["Product Analytics","User Analytics","Business Analytics","Trainer Analytics","Event Analytics","Revenue Analytics","Retention","Funnels","Cohorts","Segments"].includes(active))return <AnalyticsScreen title={active}/>;
    if(["Business Overview","System Health"].includes(active))return <OverviewPage title={active}/>;
    if(active==="Moderation")return <ModerationScreen/>;
    if(active==="Notifications")return <NotificationScreen/>;
    if(active==="Roles & Permissions")return <RolesMatrixPanel/>;
    if(["Feature Flags","Remote Config","App Versions","Integrations"].includes(active))return <PlatformControlPanel title={active}/>;
    if(["Company","Branding","Billing","Communication","Policies","Data","System"].includes(active))return <CompanySettingsPanel initialSection={active} onSelectSection={navigate}/>;
    if(Object.hasOwn(completeModules,active))return <ModuleScreen title={active} onInspect={setInspectEntity}/>;
    return <div className="page"><div className="panel"><div className="panel-title">Section unavailable</div><div className="panel-sub">This route is not configured.</div></div></div>;
  },[active,detail,navigate,openDetail,goBack]);
  if(bootstrapping)return <div className="auth-shell"><div className="auth-card"><div className="auth-title">Restoring session...</div><p>Verifying admin session with Stron-Backend.</p></div></div>;
  if(!authenticated)return <AuthScreen onComplete={()=>setAuthenticated(true)}/>;
  const canGoBack = Boolean(detail) || historyState.index > 0 || active !== "Overview";
  const canGoForward = historyState.index < historyState.stack.length - 1;
  const previousRoute = historyState.index > 0 ? historyState.stack[historyState.index - 1] : null;
  const previousLabel = detail
    ? active
    : previousRoute
      ? previousRoute.detail
        ? `${previousRoute.active} · ${previousRoute.detail.type}`
        : previousRoute.active
      : "Overview";
  const connectedProfile = getAdminProfile();
  const isLiveApi = hasAdminSession();
  const topNotifications = shellAlerts.map((a) => ({
    tone: a.severity === "critical" ? "Critical" : a.severity === "high" ? "High" : "Medium",
    title: a.title,
    age: `${a.count} item${a.count === 1 ? "" : "s"}`,
    target: mapAlertTargetRoute(a.targetRoute, a.domain),
  }));
  const profileTargets: Record<string, string> = {
    "My Profile": "Admin Team",
    "Admin Settings": "Company",
    "Security": "Security Center",
    "Active Sessions": "Sessions",
    "Switch Workspace": "Overview",
    "Audit Activity": "Audit Logs",
    "Documentation": "Executive Summary",
    "Support": "Support",
  };
  return <div className={`app ${collapsed?"collapsed":""}`}>
    {collapsed&&<div className="sidebar-backdrop" onClick={()=>setCollapsed(false)} aria-hidden="true"/>}
    <aside className="sidebar">
      <div className="brand" onClick={()=>navigate("Overview")}><div className="brand-mark">S</div><div><b>STRON</b><span>CONTROL CENTER</span></div></div>
      <nav>{nav.map(n=>{const visibleItems = n.items.filter(item => hasAnyAdminPermission(NAV_ITEM_PERMISSIONS[item] || [])); if (visibleItems.length === 0) return null; const isOpen=section===n.section;return <div className={`nav-section ${isOpen?"open":""}`} key={n.section}><button type="button" className="nav-heading" aria-expanded={isOpen} onClick={()=>{if(collapsed){setSection(n.section);navigate(visibleItems[0])}else{setSection(prev=>prev===n.section?"":n.section)}}}><Icon name={n.icon as IconName}/><span>{n.section}</span><Icon name="chevron" size={14}/></button><div className="nav-items">{visibleItems.map(item=><button className={active===item||consolidatedRoutes[item]?.includes(active)?"active":""} onClick={()=>navigate(item)} key={item}><span>{item}</span>{item==="Action Queue"&&<i className="nav-badge">{shellActionCount}</i>}</button>)}</div></div>})}</nav>
      <div className="sidebar-foot"><div className="system-status"><i style={isLiveApi && shellHealth !== "healthy" ? { background: "#f59e0b" } : undefined}/><span><b>{isLiveApi && shellHealth !== "healthy" ? "Service degraded" : "Systems operational"}</b><small>{isLiveApi ? "Live · Stron-Backend" : "Offline · v1.0.0"}</small></span></div><button type="button" onClick={()=>setCollapsed(!collapsed)} aria-label={collapsed?"Expand sidebar":"Collapse sidebar"} title={collapsed?"Expand sidebar":"Collapse sidebar"}>{collapsed?"→":"←"}<span> Collapse</span></button></div>
    </aside>
    <header className="topbar">
      <button type="button" className="mobile-menu" onClick={()=>setCollapsed(!collapsed)} aria-label={collapsed?"Toggle sidebar":"Toggle sidebar"} title="Toggle sidebar">☰</button>
      <div className="history-nav-group">
        <button type="button" className="top-icon" disabled={!canGoBack} onClick={goBack} title={canGoBack ? `Back to ${previousLabel}` : "No previous page"} aria-label="Go back">←</button>
        <button type="button" className="top-icon" disabled={!canGoForward} onClick={goForward} title="Go forward" aria-label="Go forward">→</button>
      </div>
      <button className="global-search" onClick={()=>setSearch(true)}><Icon name="search" size={17}/><span>Search accounts, businesses, trainers, events, payments...</span><kbd>⌘ K</kbd></button>
      <div className="top-actions"><button type="button" className="environment" onClick={()=>setAuthenticated(false)} title={isLiveApi?"Connected to Stron-Backend":"Click to authenticate with Stron-Backend"}><i/>{isLiveApi?"API LIVE":"CONNECT API"}</button><div className="popover-wrap"><button className="top-icon" onClick={()=>{setHelpOpen(!helpOpen);setNotifications(false);setProfile(false)}} aria-label="Help"><Icon name="help"/></button>{helpOpen&&<div className="popover notification-pop"><div className="pop-head"><b>Console Shortcuts</b><span>Live</span></div><button onClick={()=>{setHelpOpen(false);setSearch(true)}}><i className="information"/><span><small>Shortcut</small><b>Global Search (⌘K / Ctrl+K)</b><em>Jump to any user, event or payment</em></span></button><button onClick={()=>navigate("System Health")}><i className="operational"/><span><small>Diagnostics</small><b>Check Service Health</b><em>Inspect MongoDB, Redis & Razorpay</em></span></button><button onClick={()=>navigate("Audit Logs")}><i className="operational"/><span><small>Audit</small><b>Inspect Audit Trail</b><em>Review recent admin actions</em></span></button></div>}</div><div className="popover-wrap"><button className="top-icon" onClick={()=>{setNotifications(!notifications);setProfile(false);setHelpOpen(false)}} aria-label="Notifications"><Icon name="bell"/>{topNotifications.length>0&&<i className="notification-dot"/>}</button>{notifications&&<div className="popover notification-pop"><div className="pop-head"><b>Notifications</b><span>{topNotifications.length} {isLiveApi?"active":"new"}</span></div>{topNotifications.length===0?<div style={{padding:"12px 14px",fontSize:12,color:"var(--muted)"}}>No active platform alerts right now.</div>:topNotifications.map(n=><button key={n.title} onClick={()=>navigate(n.target)}><i className={n.tone.toLowerCase()}/><span><small>{n.tone}</small><b>{n.title}</b><em>{n.age}</em></span></button>)}<Button tone="quiet" onClick={()=>navigate("Notifications")}>View notification center</Button></div>}</div><div className="popover-wrap"><button className="profile-button" onClick={()=>{setProfile(!profile);setNotifications(false);setHelpOpen(false)}}><span className="avatar">{(connectedProfile?.name||"AD").slice(0,2).toUpperCase()}</span><span><b>{connectedProfile?.name||"Not Signed In"}</b><small>{connectedProfile?.role||"Guest"}</small></span><Icon name="chevron" size={14}/></button>{profile&&<div className="popover profile-pop">{["My Profile","Admin Settings","Security","Active Sessions","Switch Workspace","Audit Activity"].map(x=><button key={x} onClick={()=>navigate(profileTargets[x]||"Overview")}>{x}</button>)}<hr/>{["Documentation","Support"].map(x=><button key={x} onClick={()=>navigate(profileTargets[x]||"Overview")}>{x}</button>)}<hr/><button className="signout" onClick={()=>{void logoutAdmin();setAuthenticated(false)}}>Sign Out</button></div>}</div></div>
    </header>
    <main>
      {active !== "Overview" && !detail && (
        <div className="route-back-bar">
          <button type="button" className="route-back-btn" onClick={goBack}>
            ← Back to {previousLabel}
          </button>
          <span className="route-breadcrumb">
            {previousLabel !== "Overview" && (
              <>
                <button type="button" className="route-crumb-link" onClick={() => navigate("Overview")}>
                  Overview
                </button>
                <span>/</span>
              </>
            )}
            <span>{section}</span>
            <span>/</span>
            <b>{active}</b>
          </span>
        </div>
      )}
      {page}
    </main>
    {inspectEntity&&<EntityInfoDrawer entity={inspectEntity} close={()=>setInspectEntity(null)} navigate={navigate}/>}
    {search&&<SearchOverlay close={()=>setSearch(false)} navigate={navigate}/>}
    {modal&&<ActionPromptModal mode={{kind:"restrictEntity",entityType:modal.type,entityId:modal.id,entityName:modal.name}} close={()=>setModal(null)} onCompleted={()=>{}}/>}
  </div>;
}
