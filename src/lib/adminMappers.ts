import {
  fetchEventsList,
  fetchEventCheckins,
  fetchProductDomain,
  fetchRevenueList,
  fetchDisputes,
  fetchSupportTickets,
  fetchConsentRecords,
  fetchWhatsappOps,
  fetchWebhooks,
  fetchJobsHealth,
  fetchUsers,
  fetchUserCohort,
  fetchAnalyticsDomain,
  fetchDashboardActivity,
  fetchDashboardHealth,
  fetchDashboardSummary,
  fetchAdminSettings,
  fetchAdminTeam,
  fetchAuditLogs,
  fetchOwnAdminSessions,
  fetchImpersonations,
  fetchPlatformPlans,
  fetchListingsAndPlans,
  fetchVerifications,
  fetchRevenueOverview,
  fetchOpsReports,
} from "./adminApi";

const formatInr = (value: unknown) => {
  const num = Number(value || 0);
  return Number.isFinite(num) ? `₹${num.toLocaleString("en-IN")}` : "₹0";
};

const shortDate = (value: unknown) => {
  if (!value) return "—";
  const d = new Date(String(value));
  return Number.isNaN(d.getTime())
    ? String(value)
    : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

/**
 * Fetches live backend rows and total count formatted for generic `DataPage` views.
 */
export async function loadLiveDataPageResult(
  title: string,
  q?: string,
  page = 1,
): Promise<{ rows: string[][]; total?: number } | null> {
  if (title === "Accounts" || title === "Users") {
    const res = await fetchUsers({ q, page, limit: 25 });
    const rows = (res.users || []).map((u) => {
      const profiles: string[] = [];
      const p = (u.profiles || {}) as Record<string, boolean>;
      if (p.individual !== false) profiles.push("Individual");
      if (p.trainer) profiles.push("Trainer");
      if (p.business) profiles.push("Business");
      if (p.admin) profiles.push("Admin");
      return [
        String(u.name || u.username || u.email || u.uid || "User"),
        String(u.uid || u.id || ""),
        profiles.join(" · ") || "Individual",
        profiles[0] || "Individual",
        u.status === "banned" ? "High" : "Low",
        u.status === "banned" ? "Suspended" : "Active",
        shortDate(u.createdAt),
      ];
    });
    return { rows, total: res.pagination?.total ?? rows.length };
  }

  if (title === "Businesses") {
    const res = await fetchUserCohort("businesses", { q, page, limit: 25 });
    const rows = (res.items || []).map((b) => [
      String(b.businessName || "Business"),
      String(b.id || b._id || ""),
      String(b.city || "India"),
      String(b.ownerId || "—"),
      b.isVerified ? "Verified" : "Pending",
      "Active",
      shortDate(b.createdAt),
    ]);
    return { rows, total: res.pagination?.total ?? rows.length };
  }

  if (title === "Events") {
    const res = await fetchEventsList({ q, page, limit: 25 });
    const rows = (res.events || []).map((e) => [
      String(e.title || "Event"),
      String(e.key || ""),
      String(e.organizerName || e.organizerUid || "Organizer"),
      String(e.format || "marathon"),
      String(e.registrationCount || 0),
      String(e.status || "published"),
      shortDate(e.startsAt || e.createdAt),
    ]);
    return { rows, total: res.pagination?.total ?? rows.length };
  }

  if (title === "Admin Team") {
    try {
      const res = await fetchAdminTeam({ q, page, limit: 25 });
      const rows = (res.admins || []).map((a) => [
        String(a.name || a.email || "Admin"),
        String(a.role || "SUPER_ADMIN"),
        a.isActive === false ? "Suspended" : "Active",
        a.lastLoginAt ? shortDate(a.lastLoginAt) : shortDate(a.createdAt),
        a.mfaEnabled ? "Enabled" : "Not enrolled",
      ]);
      return { rows, total: res.pagination?.total ?? rows.length };
    } catch {
      const settings = await fetchAdminSettings();
      const list = Array.isArray(settings.authorizedAdmins)
        ? (settings.authorizedAdmins as Array<Record<string, unknown>>)
        : [];
      const filtered = q
        ? list.filter((a) => JSON.stringify(a).toLowerCase().includes(q.toLowerCase()))
        : list;
      const rows = filtered.map((a) => [
        String(a.name || a.email || "Admin"),
        String(a.role || "admin").toUpperCase(),
        "Active",
        shortDate(a.addedAt),
        "Enabled",
      ]);
      return { rows, total: filtered.length };
    }
  }

  if (title === "Audit Logs") {
    const res = await fetchAuditLogs({ action: q || undefined, page, limit: 25 });
    const logs = res.items || [];
    const rows = logs.map((l) => [
      l.timestamp
        ? new Date(String(l.timestamp)).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          })
        : "—",
      String(l.adminEmail || "Admin"),
      String(l.action || "Action"),
      String(l.resource || "System"),
      String(l.resourceId || "—"),
      "Success",
    ]);
    return { rows, total: res.pagination?.total ?? rows.length };
  }

  if (title === "Report Cases") {
    const res = await fetchOpsReports({ q, limit: 25 });
    const rows = (res.items || []).map((r) => [
      String(r._id || ""),
      String(r.category || "Report"),
      String(r.reporterUid || "—"),
      `${String(r.targetType || "target")}:${String(r.targetId || "")}`,
      String(r.priority || "Medium"),
      String(r.status || "open"),
      shortDate(r.createdAt),
    ]);
    return { rows, total: res.pagination?.total ?? rows.length };
  }

  return null;
}

/**
 * Fetches live backend rows formatted for generic `DataPage` views (`Accounts`, `Businesses`, `Events`, `Users`).
 */
export async function loadLiveDataPageRows(title: string, q?: string): Promise<string[][] | null> {
  const res = await loadLiveDataPageResult(title, q);
  return res ? res.rows : null;
}

/**
 * Fetches live backend rows formatted for Ankush's `ModuleScreen` tables across Product, Revenue & Operations.
 */
export async function loadLiveModuleRows(title: string, q?: string, page = 1): Promise<string[][] | null> {
  const productDomainMap: Record<string, string> = {
    Activity: "races",
    "Social Feed": "posts",
    Friendships: "friends",
    Challenges: "challenges",
    Leaderboards: "leaderboards",
    Reviews: "reviews",
    "Training Programs": "workouts",
    "Workout Sessions": "workouts",
    "Training Assignments": "workouts",
    "Performance Records": "workouts",
    "Diet Plans": "diet_plans",
    "Exercise Library": "exercises",
    "Progress Media": "progress",
    "Weight & Body Metrics": "weights",
    Partnerships: "partnerships",
    "Plan Requests": "partnerships",
    Content: "content",
  };

  const productDomain = productDomainMap[title];
  if (productDomain) {
    const res = await fetchProductDomain(productDomain, { q, page, limit: 25 });
    return (res.items || []).map((item) => [
      String(
        item.title ||
          item.workoutTitle ||
          item.name ||
          item.targetName ||
          item.displayName ||
          item.eventKey ||
          item.raceId ||
          item.userId ||
          item._id ||
          "Record",
      ),
      String(item._id || item.id || item.raceId || ""),
      String(item.userId || item.authorUid || item.requesterUid || item.trainerUid || "Platform"),
      String(item.category || item.muscleGroup || item.boardType || item.challengeType || item.type || title),
      shortDate(item.updatedAt || item.createdAt || item.completedAt),
      item.isDeleted ? "Removed" : String(item.status || "Active"),
    ]);
  }

  if (title === "Listings" || title === "Gym Plans" || title === "Trainer Plans") {
    const type =
      title === "Listings" ? "listing" : title === "Gym Plans" ? "gym_plan" : "trainer_plan";
    const res = await fetchListingsAndPlans({ type, q });
    return (res.items || []).map((item) => [
      String(item.name || "Offering"),
      String(item.creatorName || "Creator"),
      String(item.category || item.creatorType || title),
      item.price !== undefined ? formatInr(item.price) : "Free",
      String(item.registrations ?? 0),
      String(item.status || "Active"),
    ]);
  }

  if (title === "Approvals") {
    const res = await fetchVerifications({ status: "pending", q });
    return (res.items || []).map((v) => [
      String(v.id || ""),
      String(v.type || "verification"),
      String(v.title || v.subtitle || "Pending item"),
      "Standard",
      shortDate(v.submittedAt || v.createdAt),
      String(v.status || "pending"),
    ]);
  }

  if (title === "Sessions") {
    const res = await fetchOwnAdminSessions();
    return (res.sessions || []).map((s) => [
      String(s.sessionId || "").slice(0, 12),
      String(s.userAgent || "Browser"),
      "Admin Console",
      String(s.ipAddress || "—"),
      shortDate(s.createdAt),
      shortDate(s.lastActivityAt),
      s.isCurrent ? "Current Session" : "Active",
    ]);
  }

  if (title === "Impersonation") {
    const res = await fetchImpersonations();
    return (res.items || []).map((imp) => [
      String(imp.adminEmail || "Admin"),
      String(imp.targetName || imp.targetUid || ""),
      String(imp.reason || "Support"),
      shortDate(imp.createdAt),
      shortDate(imp.expiresAt),
      String(imp.status || "active"),
    ]);
  }

  if (title === "Plans") {
    const res = await fetchPlatformPlans();
    return (res.items || []).map((p) => [
      String(p.name || "Plan"),
      String(p.id || ""),
      String(p.category || "Tier"),
      String(p.price || "—"),
      String(p.activeSubscribers ?? 0),
      String(p.status || "Active"),
    ]);
  }

  if (title === "Event Publishing") {
    const res = await fetchEventsList({ q, limit: 25 });
    return (res.events || []).map((e) => [
      String(e.title || "Event"),
      String(e.key || ""),
      String(e.organizerName || e.organizerUid || "—"),
      String(e.format || "marathon"),
      shortDate(e.startsAt || e.createdAt),
      String(e.status || "pending_review"),
    ]);
  }

  if (title === "Event Check-ins") {
    const res = await fetchEventCheckins(q);
    return (res.checkins || []).map((c) => [
      String(c.entityName || c.entityId || "Event Check-in"),
      String(c.uid || ""),
      String(c.entityType || "event"),
      String(c.checkedInDate || shortDate(c.checkedInAt || c.createdAt)),
      "Verified",
    ]);
  }

  const revenueMap: Record<
    string,
    "orders" | "payments" | "subscriptions" | "memberships" | "payouts" | "bank-accounts"
  > = {
    Revenue: "payments",
    Orders: "orders",
    Payments: "payments",
    Refunds: "payments",
    Subscriptions: "subscriptions",
    "Business Memberships": "memberships",
    Payouts: "payouts",
    "Bank Accounts": "bank-accounts",
  };
  const revKind = revenueMap[title];
  if (revKind) {
    const res = await fetchRevenueList(revKind, {
      q,
      status: title === "Refunds" ? "refunded" : undefined,
      limit: 25,
    });
    return (res.items || []).map((r) => [
      String(r.orderId || r.eventKey || r.planName || r.accountHolderName || r.planCode || r._id || "Record"),
      String(r.id || r._id || ""),
      String(r.customerUid || r.organizerUid || r.userId || r.ownerType || r.businessId || "—"),
      r.amount !== undefined
        ? formatInr(r.amount)
        : r.netPayable !== undefined
          ? formatInr(r.netPayable)
          : r.price !== undefined
            ? formatInr(r.price)
            : String(r.maskedAccountNumber || r.ifsc || "—"),
      shortDate(r.createdAt || r.updatedAt),
      String(r.status || r.verificationStatus || "Active"),
    ]);
  }

  if (title === "Disputes") {
    const res = await fetchDisputes();
    return (res.items || []).map((d) => [
      String(d._id || ""),
      String(d.type || "dispute"),
      String(d.raisedByUid || ""),
      String(d.againstId || ""),
      formatInr(d.amount),
      shortDate(d.createdAt),
      String(d.status || "open"),
    ]);
  }

  if (title === "Support") {
    const res = await fetchSupportTickets();
    return (res.items || []).map((t) => [
      String(t._id || ""),
      String(t.subject || "Support Ticket"),
      String(t.customerUid || ""),
      String(t.priority || "Medium"),
      shortDate(t.createdAt),
      String(t.status || "open"),
    ]);
  }

  if (title === "Consent & Permissions") {
    const res = await fetchConsentRecords();
    return (res.items || []).map((c) => [
      String(c.uid || ""),
      String(c.username || c.email || c.uid || "User"),
      c.phoneVerified ? "Phone Verified" : "Unverified",
      c.analyticsOptOut ? "Opted Out" : "Analytics Granted",
      shortDate(c.updatedAt),
      "Active",
    ]);
  }

  if (title === "WhatsApp Automations") {
    const res = await fetchWhatsappOps("automations");
    return (res.items || []).map((a) => [
      String(a.title || a.type || "Automation"),
      String(a.businessId || ""),
      String(a.audience || "ALL"),
      shortDate(a.updatedAt),
      a.isActive ? "Active" : "Paused",
    ]);
  }

  if (title === "Message Templates") {
    const res = await fetchWhatsappOps("templates");
    return (res.items || []).map((t) => [
      String(t.name || "template"),
      String(t.category || "UTILITY"),
      String(t.kind || ""),
      String(t.language || "en"),
      String(t.status || "APPROVED"),
    ]);
  }

  if (title === "Delivery Logs" || title === "Business Broadcasts") {
    const res = await fetchWhatsappOps("delivery-logs");
    return (res.items || []).map((m) => [
      String(m.type || "OUTBOUND"),
      String(m.to || m.businessId || ""),
      String(m.direction || "OUTBOUND"),
      shortDate(m.sentAt || m.createdAt),
      String(m.status || "QUEUED"),
    ]);
  }

  if (title === "Credit Ledger") {
    const res = await fetchWhatsappOps("credit-ledger");
    return (res.items || []).map((w) => [
      String(w.businessId || ""),
      String(w.balance ?? 0),
      String(Array.isArray(w.ledger) ? w.ledger.length : 0),
      shortDate(w.updatedAt),
      Number(w.balance || 0) > 0 ? "Funded" : "Empty",
    ]);
  }

  if (title === "Webhooks") {
    const res = await fetchWebhooks();
    return (res.items || []).map((w) => [
      String(w._id || w.eventKey || ""),
      String(w.provider || "Razorpay / Meta"),
      String(w.eventKey || w.field || "messages"),
      shortDate(w.createdAt),
      String(w.failureReason || w.retryCount || "0"),
      String(w.status || "RECEIVED"),
    ]);
  }

  if (title === "Background Jobs") {
    const res = await fetchJobsHealth();
    return [
      [
        `Queue Mode: ${String(res.queueMode || "in_memory")}`,
        "Redis",
        res.redisReachable ? "Connected" : "Fallback",
        "Now",
        res.redisReachable ? "Healthy" : "Degraded",
      ],
    ];
  }

  return null;
}

/**
 * Computes live backend KPI strip cards for any `ModuleScreen` so zero mock figures show when connected.
 */
export async function loadLiveModuleMetrics(
  title: string,
  loadedRows: string[][],
): Promise<Array<[string, string]>> {
  const rowCount = loadedRows.length;
  const activeCount = loadedRows.filter((r) =>
    /active|verified|approved|published|live|paid|success|healthy|funded/i.test(r[r.length - 1] || ""),
  ).length;
  const pendingCount = loadedRows.filter((r) =>
    /pending|review|open|received|queued/i.test(r[r.length - 1] || ""),
  ).length;
  const failedCount = loadedRows.filter((r) =>
    /fail|removed|rejected|disputed|blocked|suspended/i.test(r[r.length - 1] || ""),
  ).length;

  try {
    if (["Orders", "Payments", "Refunds", "Subscriptions", "Business Memberships", "Payouts", "Bank Accounts", "Revenue"].includes(title)) {
      const ov = (await fetchRevenueOverview(30)) as Record<string, any>;
      return [
        ["Loaded records", String(rowCount)],
        ["30D Gym Revenue", formatInr(ov?.gymRevenue30d ?? ov?.gymRevenue ?? 0)],
        ["30D Ticket Revenue", formatInr(ov?.ticketRevenue30d ?? ov?.ticketRevenue ?? 0)],
        ["30D Gross", formatInr(ov?.gross30d ?? ov?.grossRevenue ?? 0)],
        ["Pending / Open", String(pendingCount)],
        ["Flagged / Failed", String(failedCount)],
      ];
    }
    if (title === "Event Check-ins") {
      const ci = await fetchEventCheckins();
      const m = ci.metrics || {};
      return [
        ["Total check-ins", String(m.total ?? rowCount)],
        ["Today", String(m.today ?? rowCount)],
        ["Event check-ins", String(m.events ?? rowCount)],
        ["Gym check-ins", String(m.businesses ?? 0)],
        ["Verified", String(activeCount)],
        ["Failed", String(failedCount)],
      ];
    }
    if (title === "Background Jobs" || title === "Webhooks") {
      const [jobs, hl] = await Promise.all([fetchJobsHealth(), fetchDashboardHealth()]);
      return [
        ["Queue mode", String((jobs as any).queueMode || "in_memory")],
        ["Redis reachable", (jobs as any).redisReachable ? "Yes" : "No"],
        ["Backend health", String(hl.overall || "healthy")],
        ["Loaded items", String(rowCount)],
        ["Healthy / Sent", String(activeCount)],
        ["Failed / Retrying", String(failedCount)],
      ];
    }
    if (title === "Event Publishing" || title === "Approvals") {
      const summary = await fetchDashboardSummary();
      return [
        ["Total events", String(summary.events.total)],
        ["Pending review", String(summary.events.pendingReview)],
        ["Published", String(summary.events.published)],
        ["Live now", String(summary.events.live)],
        ["Pending businesses", String(summary.businesses.pendingVerification)],
        ["Loaded queue", String(rowCount)],
      ];
    }
  } catch {
    // Fall back cleanly to row-derived counts below
  }

  return [
    ["Loaded records", String(rowCount)],
    ["Active / Healthy", String(activeCount)],
    ["Pending / Review", String(pendingCount)],
    ["Flagged / Closed", String(failedCount)],
    ["Source", "Stron-Backend"],
    ["Status", "Live"],
  ];
}

export async function loadAnalyticsMetrics(
  title: string,
  period: "7D" | "30D" | "90D" | "1Y" = "30D",
): Promise<Array<[string, string]> | null> {
  const map: Record<string, string> = {
    "Product Analytics": "product",
    "User Analytics": "user",
    "Business Analytics": "business",
    "Trainer Analytics": "trainer",
    "Event Analytics": "event",
    "Revenue Analytics": "revenue",
    Retention: "retention",
    Funnels: "funnels",
    Cohorts: "retention",
    Segments: "user",
    "Commerce Funnel": "commerce_funnel",
  };
  const domain = map[title];
  if (!domain) return null;
  const data = await fetchAnalyticsDomain(domain, period);
  if (Array.isArray(data.steps)) {
    return (data.steps as Array<{ stage: string; count: number }>).map((s) => [
      s.stage,
      String(s.count ?? 0),
    ]);
  }
  if (Array.isArray(data.stages)) {
    return (data.stages as Array<{ stage: string; count: number }>).map((s) => [
      s.stage,
      String(s.count ?? 0),
    ]);
  }
  const source =
    data.metrics && typeof data.metrics === "object"
      ? (data.metrics as Record<string, unknown>)
      : data;
  return Object.entries(source)
    .filter(([, v]) => typeof v === "number" || typeof v === "string")
    .slice(0, 6)
    .map(([k, v]) => [k.replace(/([A-Z])/g, " $1").trim(), String(v)]);
}
