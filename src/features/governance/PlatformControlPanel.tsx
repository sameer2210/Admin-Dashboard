import { useCallback, useEffect, useState } from "react";
import {
  createFeatureFlag,
  fetchAppVersions,
  fetchDashboardHealth,
  fetchFeatureFlags,
  fetchRemoteConfig,
  fetchWebhooks,
  hasAdminSession,
  updateFeatureFlag,
  updateRemoteConfig,
} from "../../lib/adminApi";

type PlatformRow = {
  key?: string;
  cells: string[];
  enabled?: boolean;
};

const PLATFORM_META: Record<string, { columns: string[]; primary: string; subtitle: string }> = {
  "Feature Flags": {
    subtitle: "Control feature rollout stored in MongoDB AdminFeatureFlag without releasing a new app binary.",
    columns: ["Feature", "Environment", "Target", "Rollout", "Updated", "Status"],
    primary: "Create flag",
  },
  "Remote Config": {
    subtitle: "Safely govern runtime platform limits and operating defaults.",
    columns: ["Key", "Value", "Type", "Platform", "Updated", "Status"],
    primary: "Edit config",
  },
  "App Versions": {
    subtitle: "Live Node/backend runtime version and dependency readiness.",
    columns: ["Service", "Category", "Version / Mode", "Status", "Checked"],
    primary: "Refresh checks",
  },
  Integrations: {
    subtitle: "Live external providers, queues, and webhook delivery telemetry.",
    columns: ["Integration", "Category", "Detail", "Configured", "Status"],
    primary: "Refresh integrations",
  },
};

export function PlatformControlPanel({ title }: { title: string }) {
  const isLive = hasAdminSession();
  const cfg = PLATFORM_META[title] || PLATFORM_META["Feature Flags"];

  const [rows, setRows] = useState<PlatformRow[]>([]);
  const [searchQ, setSearchQ] = useState("");
  const [toast, setToast] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [flagModalOpen, setFlagModalOpen] = useState(false);
  const [rcModalOpen, setRcModalOpen] = useState(false);

  // Create flag state
  const [flagKey, setFlagKey] = useState("");
  const [flagName, setFlagName] = useState("");
  const [flagEnv, setFlagEnv] = useState<"production" | "staging" | "internal">("production");
  const [flagTarget, setFlagTarget] = useState("All users");
  const [flagRollout, setFlagRollout] = useState("100");

  // Remote config draft
  const [rcDraft, setRcDraft] = useState<{
    maintenanceMode: boolean;
    maxScrapeLimit: number;
    defaultEventListingStatus: "published" | "pending_review";
    timezone: string;
  }>({
    maintenanceMode: false,
    maxScrapeLimit: 50,
    defaultEventListingStatus: "pending_review",
    timezone: "Asia/Kolkata",
  });

  const loadData = useCallback(async () => {
    if (!hasAdminSession()) {
      setRows([]);
      return;
    }
    try {
      if (title === "Feature Flags") {
        const res = await fetchFeatureFlags();
        setRows(
          (res.items || []).map((f) => ({
            key: String(f.key || ""),
            enabled: Boolean(f.enabled),
            cells: [
              String(f.name || f.key || ""),
              String(f.environment || "production"),
              String(f.target || "All users"),
              `${Number(f.rolloutPct ?? (f.enabled ? 100 : 0))}%`,
              f.updatedAt ? new Date(String(f.updatedAt)).toLocaleDateString("en-IN") : "Live",
              f.enabled ? "Enabled" : "Disabled",
            ],
          })),
        );
      } else if (title === "Remote Config") {
        const res = await fetchRemoteConfig();
        setRcDraft({
          maintenanceMode: Boolean(res.raw?.maintenanceMode),
          maxScrapeLimit: Number(res.raw?.maxScrapeLimit ?? 50),
          defaultEventListingStatus:
            res.raw?.defaultEventListingStatus === "published" ? "published" : "pending_review",
          timezone: String(res.raw?.timezone || "Asia/Kolkata"),
        });
        setRows(
          (res.items || []).map((r) => ({
            cells: [
              String(r.key || ""),
              String(r.value ?? ""),
              String(r.type || "String"),
              String(r.platform || "System"),
              r.updatedAt ? new Date(String(r.updatedAt)).toLocaleDateString("en-IN") : "Live",
              String(r.status || "Active"),
            ],
          })),
        );
      } else if (title === "App Versions") {
        const res = await fetchAppVersions();
        setRows(
          (res.items || []).map((v) => ({
            cells: [
              String(v.service || ""),
              String(v.category || ""),
              String(v.mode || ""),
              String(v.status || "unknown"),
              v.checkedAt ? new Date(String(v.checkedAt)).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Now",
            ],
          })),
        );
      } else {
        const [hl, hooks] = await Promise.all([
          fetchDashboardHealth(),
          fetchWebhooks().catch(() => ({ items: [] })),
        ]);
        const list = Object.entries(hl.services || {}).map(([name, info]) => ({
          cells: [
            name.toUpperCase(),
            "Backend Integration",
            String(info?.state || hl.overall || "runtime"),
            String(info?.configured === false ? "No" : "Yes"),
            String(info?.status || "unknown"),
          ],
        }));
        list.push({
          cells: [
            "WEBHOOK LOGS",
            "Delivery Feed",
            `${(hooks.items || []).length} events recorded`,
            "Yes",
            "Active",
          ],
        });
        setRows(list);
      }
    } catch (err) {
      setToast({
        tone: "danger",
        text: err instanceof Error ? err.message : `Failed to load ${title}`,
      });
    }
  }, [title]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleToggleFlag = async (key: string, current: boolean) => {
    if (!isLive) return;
    try {
      await updateFeatureFlag(key, { enabled: !current, rolloutPct: !current ? 100 : 0 });
      setToast({ tone: "success", text: `Updated flag '${key}' → ${!current ? "Enabled" : "Disabled"}` });
      await loadData();
    } catch (err) {
      setToast({ tone: "danger", text: err instanceof Error ? err.message : "Failed to update flag" });
    }
  };

  const handleCreateFlag = async () => {
    if (!flagKey.trim() || !flagName.trim()) {
      setToast({ tone: "danger", text: "Provide both flag key and display name." });
      return;
    }
    try {
      await createFeatureFlag({
        key: flagKey.trim(),
        name: flagName.trim(),
        environment: flagEnv,
        target: flagTarget.trim() || "All users",
        rolloutPct: Math.min(100, Math.max(0, Number(flagRollout) || 0)),
        enabled: true,
      });
      setFlagModalOpen(false);
      setFlagKey("");
      setFlagName("");
      setToast({ tone: "success", text: `Created feature flag '${flagKey.trim()}'.` });
      await loadData();
    } catch (err) {
      setToast({ tone: "danger", text: err instanceof Error ? err.message : "Failed to create flag" });
    }
  };

  const handleSaveRemoteConfig = async () => {
    try {
      await updateRemoteConfig(rcDraft);
      setRcModalOpen(false);
      setToast({ tone: "success", text: "Saved remote configuration to MongoDB." });
      await loadData();
    } catch (err) {
      setToast({ tone: "danger", text: err instanceof Error ? err.message : "Failed to save remote config" });
    }
  };

  const visibleRows = rows.filter(
    (r) => !searchQ.trim() || r.cells.join(" ").toLowerCase().includes(searchQ.toLowerCase()),
  );

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Platform · {isLive ? "Live Governance" : "Not Connected"}</div>
          <div className="page-title">{title}</div>
          <div className="page-subtitle">{cfg.subtitle}</div>
        </div>
        <button
          type="button"
          className="button primary"
          onClick={() => {
            if (title === "Feature Flags" && isLive) setFlagModalOpen(true);
            else if (title === "Remote Config" && isLive) setRcModalOpen(true);
            else void loadData();
          }}
        >
          <span>{cfg.primary}</span>
        </button>
      </div>

      {toast && (
        <div className={`action-toast ${toast.tone}`} style={{ marginBottom: 12 }}>
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)}>✕</button>
        </div>
      )}

      <div className="table-panel">
        <div className="table-tools">
          <div className="search-field">
            <input
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder={`Search ${title.toLowerCase()}...`}
            />
          </div>
          <div className="tool-actions">
            <button type="button" className="button default" onClick={() => void loadData()}>
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {cfg.columns.map((c) => <th key={c}>{c}</th>)}
                <th />
              </tr>
            </thead>
            <tbody>
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={cfg.columns.length + 1} style={{ textAlign: "center", color: "var(--muted)", padding: 20 }}>
                    {isLive ? `No ${title.toLowerCase()} records found.` : "Sign in to load live platform configuration."}
                  </td>
                </tr>
              ) : (
                visibleRows.map((r, i) => (
                  <tr key={r.key || i}>
                    {r.cells.map((x, j) => (
                      <td key={j}>
                        {j === r.cells.length - 1 ? (
                          <span className={`status ${/enabled|active|healthy|yes|configured/i.test(x) ? "good" : "warn"}`}>
                            <i />{x}
                          </span>
                        ) : j === 0 ? <b>{x}</b> : x}
                      </td>
                    ))}
                    <td>
                      {r.key && isLive ? (
                        <button
                          type="button"
                          className="button quiet"
                          onClick={() => void handleToggleFlag(r.key!, Boolean(r.enabled))}
                        >
                          <span>{r.enabled ? "Disable" : "Enable"}</span>
                        </button>
                      ) : (
                        <span style={{ fontSize: 11, color: "var(--muted)" }}>{isLive ? "Live" : "Offline"}</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {flagModalOpen && (
        <div className="modal-backdrop" onClick={() => setFlagModalOpen(false)}>
          <div className="modal req-detail-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <div className="panel-head">
              <div>
                <div className="panel-title">Create Feature Flag</div>
                <div className="panel-sub">Persisted in MongoDB AdminFeatureFlag & audited</div>
              </div>
              <button type="button" className="icon-button" onClick={() => setFlagModalOpen(false)}>✕</button>
            </div>
            <div style={{ display: "grid", gap: 10, marginTop: 12 }}>
              <label style={{ fontSize: 12 }}>Key
                <input value={flagKey} onChange={(e) => setFlagKey(e.target.value)} placeholder="e.g. gym_pass_v2" />
              </label>
              <label style={{ fontSize: 12 }}>Name
                <input value={flagName} onChange={(e) => setFlagName(e.target.value)} placeholder="Display name" />
              </label>
              <label style={{ fontSize: 12 }}>Environment
                <select value={flagEnv} onChange={(e) => setFlagEnv(e.target.value as typeof flagEnv)}>
                  <option value="production">production</option>
                  <option value="staging">staging</option>
                  <option value="internal">internal</option>
                </select>
              </label>
              <label style={{ fontSize: 12 }}>Target audience
                <input value={flagTarget} onChange={(e) => setFlagTarget(e.target.value)} />
              </label>
              <label style={{ fontSize: 12 }}>Rollout %
                <input type="number" min={0} max={100} value={flagRollout} onChange={(e) => setFlagRollout(e.target.value)} />
              </label>
            </div>
            <div className="req-detail-footer" style={{ marginTop: 16 }}>
              <button type="button" className="button default" onClick={() => setFlagModalOpen(false)}><span>Cancel</span></button>
              <button type="button" className="button primary" onClick={() => void handleCreateFlag()}><span>Create flag</span></button>
            </div>
          </div>
        </div>
      )}

      {rcModalOpen && (
        <div className="modal-backdrop" onClick={() => setRcModalOpen(false)}>
          <div className="modal req-detail-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <div className="panel-head">
              <div>
                <div className="panel-title">Update Remote Config</div>
                <div className="panel-sub">Updates runtime defaults across Stron-Backend</div>
              </div>
              <button type="button" className="icon-button" onClick={() => setRcModalOpen(false)}>✕</button>
            </div>
            <div style={{ display: "grid", gap: 10, marginTop: 12 }}>
              <label style={{ fontSize: 12, display: "flex", alignItems: "center", gap: 8 }}>
                <input
                  type="checkbox"
                  checked={rcDraft.maintenanceMode}
                  onChange={(e) => setRcDraft((d) => ({ ...d, maintenanceMode: e.target.checked }))}
                />
                Maintenance mode enabled
              </label>
              <label style={{ fontSize: 12 }}>Default event status
                <select
                  value={rcDraft.defaultEventListingStatus}
                  onChange={(e) =>
                    setRcDraft((d) => ({
                      ...d,
                      defaultEventListingStatus: e.target.value as "published" | "pending_review",
                    }))
                  }
                >
                  <option value="pending_review">pending_review</option>
                  <option value="published">published</option>
                </select>
              </label>
              <label style={{ fontSize: 12 }}>Max crawler scrape limit
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={rcDraft.maxScrapeLimit}
                  onChange={(e) => setRcDraft((d) => ({ ...d, maxScrapeLimit: Number(e.target.value) || 50 }))}
                />
              </label>
              <label style={{ fontSize: 12 }}>Timezone
                <input
                  value={rcDraft.timezone}
                  onChange={(e) => setRcDraft((d) => ({ ...d, timezone: e.target.value }))}
                />
              </label>
            </div>
            <div className="req-detail-footer" style={{ marginTop: 16 }}>
              <button type="button" className="button default" onClick={() => setRcModalOpen(false)}><span>Cancel</span></button>
              <button type="button" className="button primary" onClick={() => void handleSaveRemoteConfig()}><span>Save config</span></button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
