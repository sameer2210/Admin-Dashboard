import { useEffect, useState } from "react";
import {
  fetchEventDetails,
  fetchUserWorkspaceTabs,
  hasAdminSession,
} from "../../lib/adminApi";

const fmtDate = (val: unknown) => {
  if (!val) return "—";
  const d = new Date(String(val));
  return Number.isNaN(d.getTime())
    ? String(val)
    : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

const fmtInr = (val: unknown) => `₹${Number(val || 0).toLocaleString("en-IN")}`;

function SimpleTable({
  title,
  columns,
  rows,
}: {
  title: string;
  columns: string[];
  rows: string[][];
}) {
  return (
    <section className="panel tab-table">
      <div className="panel-head">
        <div>
          <div className="panel-title">{title}</div>
          <div className="panel-sub">{rows.length} live backend records</div>
        </div>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {columns.map((c) => <th key={c}>{c}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} style={{ textAlign: "center", color: "var(--muted)", padding: 18 }}>
                  No {title.toLowerCase()} records found in Stron-Backend.
                </td>
              </tr>
            ) : (
              rows.map((r, i) => (
                <tr key={i}>
                  {r.map((cell, j) => (
                    <td key={j}>
                      {j === r.length - 1 ? (
                        <span className={`status ${/active|verified|completed|paid|published|successful|live/i.test(cell) ? "good" : "warn"}`}>
                          <i />{cell}
                        </span>
                      ) : j === 0 ? <b>{cell}</b> : cell}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function LiveEntityDetailTabs({
  type,
  tab,
  entityId,
  summaryValues,
}: {
  type: string;
  tab: string;
  entityId: string;
  summaryValues: [string, string][];
}) {
  const isLive = hasAdminSession();
  const isEvent = type === "Events";
  const [workspace, setWorkspace] = useState<Record<string, any> | null>(null);
  const [eventData, setEventData] = useState<{
    event: Record<string, any>;
    participants: Array<Record<string, any>>;
    checkins: Array<Record<string, any>>;
    totalParticipants: number;
  } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!hasAdminSession() || !entityId) {
      setWorkspace(null);
      setEventData(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    if (isEvent) {
      fetchEventDetails(entityId)
        .then((res) => { if (!cancelled) setEventData(res as any); })
        .catch(() => { if (!cancelled) setEventData(null); })
        .finally(() => { if (!cancelled) setLoading(false); });
    } else {
      fetchUserWorkspaceTabs(entityId)
        .then((res) => { if (!cancelled) setWorkspace(res); })
        .catch(() => { if (!cancelled) setWorkspace(null); })
        .finally(() => { if (!cancelled) setLoading(false); });
    }
    return () => { cancelled = true; };
  }, [entityId, isEvent]);

  if (!isLive) {
    return (
      <section className="panel" style={{ padding: 20, color: "var(--muted)", fontSize: 13 }}>
        Sign in with an admin session to inspect live {type.toLowerCase()} telemetry.
      </section>
    );
  }

  if (loading && !workspace && !eventData) {
    return (
      <section className="panel" style={{ padding: 20, color: "var(--muted)", fontSize: 13 }}>
        Loading live {tab.toLowerCase()} data from Stron-Backend...
      </section>
    );
  }

  if (tab === "Overview" || tab === "Summary") {
    return (
      <div className="metrics three">
        {summaryValues.map(([k, v]) => (
          <div className="metric-card" key={k}>
            <div className="metric-top"><span>{k}</span></div>
            <div className="metric-value">{v}</div>
          </div>
        ))}
      </div>
    );
  }

  if (isEvent) {
    const ev = eventData?.event || {};
    if (tab === "Event Details" || tab === "Creator Profile" || tab === "Publishing") {
      return (
        <section className="panel business-profile">
          <div className="panel-head">
            <div>
              <div className="panel-title">{String(ev.title || entityId)}</div>
              <div className="panel-sub">{String(ev.format || "event")} · {String(ev.listingType || "stron_managed")}</div>
            </div>
            <span className="status good"><i />{String(ev.status || "published")}</span>
          </div>
          <div className="record-fields">
            {[
              ["Key", String(ev.key || entityId)],
              ["Organizer", String(ev.organizerName || "—")],
              ["Creator UID", String(ev.organizerUid || "—")],
              ["City", String(ev.city || "India")],
              ["Registrations", String(eventData?.totalParticipants ?? ev.registrationCount ?? 0)],
              ["Start date", fmtDate(ev.startsAt || ev.startDate)],
            ].map(([a, b]) => <div key={a}><span>{a}</span><b>{b}</b></div>)}
          </div>
        </section>
      );
    }
    if (tab === "Tickets") {
      const tickets = Array.isArray(ev.ticketTypes) ? ev.ticketTypes : [];
      return (
        <SimpleTable
          title="Ticket Tiers"
          columns={["Tier", "ID", "Price", "Capacity", "Status"]}
          rows={tickets.map((t: any) => [
            String(t.label || "General"),
            String(t.id || "—"),
            fmtInr(t.price),
            String(t.capacity ?? "Unlimited"),
            "Active",
          ])}
        />
      );
    }
    if (tab === "Check-ins") {
      return (
        <SimpleTable
          title="Event Check-ins"
          columns={["UID", "Method", "Code", "Checked At", "Status"]}
          rows={(eventData?.checkins || []).map((c: any) => [
            String(c.uid || "—"),
            String(c.method || "QR"),
            String(c.checkinCode || c._id || "—"),
            fmtDate(c.checkedInAt || c.createdAt),
            "Verified",
          ])}
        />
      );
    }
    return (
      <SimpleTable
        title="Participants"
        columns={["UID", "Ticket Tier", "Amount", "Joined", "Status"]}
        rows={(eventData?.participants || []).map((p: any) => [
          String(p.uid || p.userId || "—"),
          String(p.ticketLabel || p.ticketTypeId || "Standard"),
          fmtInr(p.amountPaid ?? p.amount ?? 0),
          fmtDate(p.createdAt),
          String(p.status || "Registered"),
        ])}
      />
    );
  }

  const ws = workspace || {};
  const u = ws.user || {};
  const b = ws.business || {};
  const t = ws.trainer || {};

  if (tab === "Public Profile" || tab === "Profile") {
    const profileFields: [string, string][] =
      type === "Businesses" || type === "Gyms"
        ? [
            ["Business name", String(b.businessName || "—")],
            ["City", String(b.city || "India")],
            ["Owner UID", String(b.ownerId || ws.resolvedUid || "—")],
            ["Slug", String(b.slug || "—")],
            ["Verified", b.isVerified ? "Verified" : "Pending"],
            ["Created", fmtDate(b.createdAt)],
          ]
        : type === "Trainers"
          ? [
              ["Display name", String(t.displayName || u.username || "—")],
              ["Location", String(t.location || u.city || "India")],
              ["Experience", String(t.experience || "—")],
              ["Services", Array.isArray(t.services) ? t.services.join(", ") || "—" : "—"],
              ["Verification", String(t.verificationStatus || (t.isVerified ? "VERIFIED" : "PENDING"))],
            ]
          : [
              ["Username", String(u.username || "—")],
              ["Email", String(u.email || "—")],
              ["City", String(u.city || "India")],
              ["Steps today", String(u.todaysStepCount ?? 0)],
              ["Best steps", String(u.bestStepCount ?? 0)],
              ["Joined", fmtDate(u.createdAt)],
            ];

    return (
      <section className="panel business-profile">
        <div className="panel-head">
          <div>
            <div className="panel-title">{type} Profile</div>
            <div className="panel-sub">Synced live from Stron-Backend</div>
          </div>
          <span className="status good"><i />Live</span>
        </div>
        <div className="record-fields">
          {profileFields.map(([k, v]) => <div key={k}><span>{k}</span><b>{v}</b></div>)}
        </div>
      </section>
    );
  }

  if (tab === "Workouts" || tab === "Activity" || tab === "Exercise History") {
    const list = tab === "Workouts" ? ws.workouts || [] : ws.workoutSessions || [];
    return (
      <SimpleTable
        title={tab}
        columns={["Title", "ID", "Metric / Volume", "Date", "Status"]}
        rows={list.map((w: any) => [
          String(w.title || "Workout"),
          String(w._id || "—"),
          w.totalVolumeKg !== undefined ? `${w.totalVolumeKg} kg` : String(w.exercises?.length ?? 0),
          fmtDate(w.completedAt || w.updatedAt),
          "Completed",
        ])}
      />
    );
  }

  if (tab === "Diet" || tab === "Diet Plans") {
    return (
      <SimpleTable
        title="Diet Plans"
        columns={["Plan Title", "Meals", "Target", "Updated", "Status"]}
        rows={(ws.dietPlans || []).map((d: any) => [
          String(d.title || "Diet Plan"),
          String(Array.isArray(d.meals) ? d.meals.length : 0),
          String(d.dailyCalories ? `${d.dailyCalories} kcal` : "—"),
          fmtDate(d.updatedAt),
          d.isDeleted ? "Removed" : "Active",
        ])}
      />
    );
  }

  if (tab === "Weight") {
    return (
      <SimpleTable
        title="Weight Logs"
        columns={["Log ID", "Weight", "Note", "Logged At", "Status"]}
        rows={(ws.weightLogs || []).map((w: any) => [
          String(w._id || "—"),
          `${w.weight ?? "—"} ${w.unit || "kg"}`,
          String(w.note || "Manual entry"),
          fmtDate(w.loggedAt || w.createdAt),
          "Recorded",
        ])}
      />
    );
  }

  if (tab === "Friends") {
    return (
      <SimpleTable
        title="Friendships"
        columns={["Requester", "Recipient", "Updated", "Status"]}
        rows={(ws.friends || []).map((f: any) => [
          String(f.requesterUid || "—"),
          String(f.recipientUid || "—"),
          fmtDate(f.updatedAt),
          String(f.status || "pending"),
        ])}
      />
    );
  }

  if (tab === "Feed & Posts") {
    return (
      <SimpleTable
        title="Feed Posts"
        columns={["Title / Caption", "Likes", "Comments", "Created", "Status"]}
        rows={(ws.posts || []).map((p: any) => [
          String(p.workoutTitle || p.caption || p._id || "Post"),
          String(p.likesCount ?? 0),
          String(p.commentsCount ?? 0),
          fmtDate(p.createdAt),
          p.isDeleted ? "Removed" : "Published",
        ])}
      />
    );
  }

  if (tab === "Members" || tab === "Business Memberships") {
    const list = tab === "Members" ? ws.businessMembers || [] : ws.memberships || [];
    return (
      <SimpleTable
        title={tab}
        columns={["Member / User UID", "Plan ID", "Amount", "End Date", "Status"]}
        rows={list.map((m: any) => [
          String(m.userId || m.memberId || "—"),
          String(m.planId || "—"),
          fmtInr(m.finalAmount ?? m.priceAtPurchase ?? 0),
          fmtDate(m.endDate),
          String(m.status || "ACTIVE"),
        ])}
      />
    );
  }

  if (tab === "Staff" || tab === "Partnerships" || tab === "Businesses") {
    return (
      <SimpleTable
        title={tab}
        columns={["Name / Staff", "Role", "Phone", "Updated", "Status"]}
        rows={(ws.businessStaff || []).map((s: any) => [
          String(s.name || s.userId || "Staff"),
          String(s.role || "TRAINER"),
          String(s.phone || "—"),
          fmtDate(s.updatedAt),
          String(s.status || "ACTIVE"),
        ])}
      />
    );
  }

  if (tab === "Plans" || tab === "Gym Plans") {
    return (
      <SimpleTable
        title="Plans"
        columns={["Plan Name", "Billing", "Price", "Duration", "Status"]}
        rows={(ws.businessPlans || []).map((p: any) => [
          String(p.name || "Plan"),
          String(p.billingCycle || "MONTHLY"),
          fmtInr(p.price),
          `${p.duration ?? 1} ${p.durationUnit || "MONTHS"}`,
          String(p.status || "ACTIVE"),
        ])}
      />
    );
  }

  if (tab === "Business Events" || tab === "Event Registrations" || tab === "Events") {
    const evList = tab === "Business Events" || tab === "Events" ? ws.businessEvents || [] : ws.registrations || [];
    return (
      <SimpleTable
        title={tab}
        columns={["Event", "Key", "Organizer / Amount", "Date", "Status"]}
        rows={evList.map((e: any) => [
          String(e.title || e.eventKey || "Event"),
          String(e.key || e.eventKey || "—"),
          e.organizerName ? String(e.organizerName) : fmtInr(e.amountPaid ?? 0),
          fmtDate(e.startsAt || e.createdAt),
          String(e.status || "Active"),
        ])}
      />
    );
  }

  if (tab === "Payments" || tab === "Orders" || tab === "Earnings" || tab === "Payment History") {
    return (
      <SimpleTable
        title={tab}
        columns={["Payment ID", "User UID", "Amount", "Date", "Status"]}
        rows={(ws.payments || []).map((p: any) => [
          String(p._id || p.razorpayPaymentId || "—"),
          String(p.userId || "—"),
          fmtInr(p.amount),
          fmtDate(p.createdAt),
          String(p.status || "Active"),
        ])}
      />
    );
  }

  if (tab === "Payouts" || tab === "Bank Account") {
    if (tab === "Bank Account") {
      return (
        <SimpleTable
          title="Settlement Bank Accounts"
          columns={["Holder", "Bank", "Masked Account", "IFSC", "Status"]}
          rows={(ws.payoutAccounts || []).map((a: any) => [
            String(a.accountHolderName || "—"),
            String(a.bankName || "—"),
            String(a.maskedAccountNumber || "—"),
            String(a.ifsc || "—"),
            String(a.verificationStatus || "PENDING"),
          ])}
        />
      );
    }
    return (
      <SimpleTable
        title="Settlements / Payouts"
        columns={["Event Key", "Net Payable", "Created", "Status"]}
        rows={(ws.settlements || []).map((s: any) => [
          String(s.eventKey || s._id || "—"),
          fmtInr(s.netPayable ?? 0),
          fmtDate(s.createdAt),
          String(s.status || "pending"),
        ])}
      />
    );
  }

  if (tab === "Check-ins") {
    return (
      <SimpleTable
        title="Check-ins"
        columns={["Target", "Type", "Code", "Time", "Status"]}
        rows={(ws.checkins || []).map((c: any) => [
          String(c.entityName || c.entityId || "—"),
          String(c.entityType || "gym"),
          String(c.checkinCode || c._id || "—"),
          fmtDate(c.checkedInAt || c.createdAt),
          "Verified",
        ])}
      />
    );
  }

  if (tab === "Coupons") {
    return (
      <SimpleTable
        title="Business Coupons"
        columns={["Code", "Type", "Value", "Used", "Status"]}
        rows={(ws.businessCoupons || []).map((c: any) => [
          String(c.code || "—"),
          String(c.discountType || "PERCENT"),
          String(c.discountValue ?? 0),
          String(c.usedCount ?? 0),
          c.isActive ? "Active" : "Paused",
        ])}
      />
    );
  }

  if (tab === "STRON Plus" || tab === "Subscription") {
    const sub = ws.subscription || {};
    return (
      <section className="panel subscription-card">
        <div>
          <span>Platform subscription</span>
          <b>{String(sub.planCode || "NONE")}</b>
          <span className={`status ${sub.status ? "good" : "warn"}`}><i />{String(sub.status || "Inactive")}</span>
        </div>
        <div className="record-fields">
          {[
            ["Price", fmtInr(sub.price ?? 0)],
            ["Started", fmtDate(sub.startDate || sub.createdAt)],
            ["Expires", fmtDate(sub.endDate || sub.expiresAt)],
            ["Source", String(sub.source || "—")],
          ].map(([k, v]) => <div key={k}><span>{k}</span><b>{v}</b></div>)}
        </div>
      </section>
    );
  }

  return (
    <SimpleTable
      title={tab}
      columns={["Field", "Value", "Status"]}
      rows={summaryValues.map(([k, v]) => [k, v, "Live"])}
    />
  );
}
