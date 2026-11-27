import { useCallback, useEffect, useState } from "react";
import {
  createPrivacyRequest,
  downloadBlobAsFile,
  exportPrivacyRequestBundle,
  fetchAdminSettings,
  fetchCompanySettings,
  fetchPrivacyRequests,
  fetchSettingsHistory,
  hasAdminSession,
  rollbackAdminSettings,
  updateCompanySettingsSection,
  updatePrivacyRequest,
} from "../../lib/adminApi";
import { StepUpMfaModal, useStepUpAction } from "./StepUpMfaModal";

const SECTION_DESCRIPTIONS: Record<string, string> = {
  Company: "Legal company identity, tax identifiers, and headquarters details.",
  Branding: "STRON brand assets across certificates, emails, and admin console.",
  Billing: "Invoice defaults, payment providers, and settlement schedules.",
  Communication: "Email, push, and WhatsApp sender defaults.",
  Policies: "Versioned platform, privacy, refund, and creator policies.",
  Data: "Live database retention counts and privacy retention defaults.",
  System: "Global timezone, locale, maintenance mode, and security controls.",
};

const READONLY_DATA_KEYS = new Set([
  "activeUserRecords",
  "deletedUserRecords",
  "sealedAuditRecords",
]);

export function CompanySettingsPanel({
  initialSection,
  onSelectSection,
}: {
  initialSection: string;
  onSelectSection?: (sec: string) => void;
}) {
  const isLive = hasAdminSession();
  const [activeSection, setActiveSection] = useState(
    SECTION_DESCRIPTIONS[initialSection] ? initialSection : "Company",
  );
  const [sections, setSections] = useState<
    Record<string, Record<string, string | number | boolean>>
  >({});
  const [updatedBy, setUpdatedBy] = useState("—");
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Record<string, string | number | boolean>>({});
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [historyItems, setHistoryItems] = useState<Array<Record<string, unknown>>>([]);
  const [currentSettingsVersion, setCurrentSettingsVersion] = useState<number>(1);
  const [privacyItems, setPrivacyItems] = useState<Array<Record<string, unknown>>>([]);
  const [newPrType, setNewPrType] = useState<"export" | "deletion">("export");
  const [newPrUid, setNewPrUid] = useState("");
  const [newPrReason, setNewPrReason] = useState("");
  const { runWithStepUp, modalProps: stepUpModalProps } = useStepUpAction((text) =>
    setToast({ tone: "danger", text }),
  );

  useEffect(() => {
    if (SECTION_DESCRIPTIONS[initialSection]) {
      setActiveSection(initialSection);
      setEditing(false);
    }
  }, [initialSection]);

  const loadConfig = useCallback(async () => {
    if (!hasAdminSession()) {
      setSections({});
      setHistoryItems([]);
      setPrivacyItems([]);
      return;
    }
    try {
      const [res, globalSet, histRes, privRes] = await Promise.all([
        fetchCompanySettings(),
        fetchAdminSettings().catch(() => ({} as Record<string, unknown>)),
        fetchSettingsHistory(1, 15).catch(() => ({ history: [] })),
        fetchPrivacyRequests({ limit: 25 }).catch(() => ({ items: [] })),
      ]);
      setSections(res.sections || {});
      setUpdatedBy(res.updatedBy || "Admin");
      setUpdatedAt(res.updatedAt || null);
      setCurrentSettingsVersion(Number(globalSet?.version || 1));
      setHistoryItems(histRes.history || []);
      setPrivacyItems(privRes.items || []);
      const sec = SECTION_DESCRIPTIONS[initialSection] ? initialSection : activeSection;
      setDraft({ ...(res.sections?.[sec] || {}) });
    } catch (err) {
      setToast({
        tone: "danger",
        text: err instanceof Error ? err.message : "Failed to load company settings",
      });
    }
  }, [activeSection, initialSection]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const switchSection = (sec: string) => {
    setActiveSection(sec);
    setEditing(false);
    setDraft({ ...(sections[sec] || {}) });
    onSelectSection?.(sec);
  };

  const handleSave = async () => {
    if (!isLive) return;
    setSaving(true);
    setToast(null);
    try {
      const payload: Record<string, string | number | boolean> = {};
      for (const [k, v] of Object.entries(draft)) {
        if (!READONLY_DATA_KEYS.has(k)) payload[k] = v;
      }
      const res = await updateCompanySettingsSection(
        activeSection,
        payload,
        `Updated ${activeSection} settings from console`,
      );
      setSections(res.sections || {});
      setUpdatedBy(res.updatedBy || "Admin");
      setUpdatedAt(res.updatedAt || null);
      setEditing(false);
      setToast({ tone: "success", text: `${activeSection} settings saved and audited.` });
    } catch (err) {
      setToast({
        tone: "danger",
        text: err instanceof Error ? err.message : "Failed to save settings",
      });
    } finally {
      setSaving(false);
    }
  };

  const currentFields = sections[activeSection] || {};
  const formatLabel = (key: string) =>
    key.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Settings</div>
          <div className="page-title">{activeSection}</div>
          <div className="page-subtitle">
            {SECTION_DESCRIPTIONS[activeSection] || "Manage platform settings."}
          </div>
        </div>
        {isLive && (
          <button
            type="button"
            className="button primary"
            onClick={() => (editing ? void handleSave() : setEditing(true))}
          >
            <span>{saving ? "Saving..." : editing ? "Save changes" : `Edit ${activeSection}`}</span>
          </button>
        )}
      </div>

      {toast && (
        <div className={`action-toast ${toast.tone}`} style={{ marginBottom: 12 }}>
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)}>✕</button>
        </div>
      )}

      <div className="setting-page">
        <aside>
          {Object.keys(SECTION_DESCRIPTIONS).map((sec) => (
            <button
              type="button"
              className={sec === activeSection ? "active" : ""}
              key={sec}
              onClick={() => switchSection(sec)}
            >
              {sec}
            </button>
          ))}
        </aside>

        <div>
          <section className="panel setting-section">
            <div className="panel-head">
              <div>
                <div className="panel-title">{activeSection} configuration</div>
                <div className="panel-sub">
                  {isLive
                    ? `Last updated by ${updatedBy}${updatedAt ? ` · ${new Date(updatedAt).toLocaleDateString("en-IN")}` : ""}`
                    : "Sign in to load live MongoDB configuration."}
                </div>
              </div>
              {editing && (
                <button
                  type="button"
                  className="button quiet"
                  onClick={() => {
                    setDraft({ ...currentFields });
                    setEditing(false);
                  }}
                >
                  <span>Cancel</span>
                </button>
              )}
            </div>

            {Object.keys(currentFields).length === 0 ? (
              <div style={{ padding: 16, fontSize: 13, color: "var(--muted)" }}>
                {isLive ? "Loading configuration..." : "Connect and sign in to view configuration fields."}
              </div>
            ) : (
              Object.entries(currentFields).map(([k, val]) => {
                const isReadonly = READONLY_DATA_KEYS.has(k);
                return (
                  <div className="setting-field" key={k}>
                    <label>{formatLabel(k)}</label>
                    <div>
                      {editing && !isReadonly ? (
                        typeof val === "boolean" ? (
                          <input
                            type="checkbox"
                            checked={Boolean(draft[k])}
                            onChange={(e) =>
                              setDraft((d) => ({ ...d, [k]: e.target.checked }))
                            }
                          />
                        ) : (
                          <input
                            value={String(draft[k] ?? "")}
                            type={typeof val === "number" ? "number" : "text"}
                            onChange={(e) =>
                              setDraft((d) => ({
                                ...d,
                                [k]: typeof val === "number" ? Number(e.target.value) : e.target.value,
                              }))
                            }
                            style={{
                              width: "100%",
                              padding: "6px 10px",
                              background: "#14161a",
                              border: "1px solid #2b2f38",
                              borderRadius: 6,
                              color: "#fff",
                            }}
                          />
                        )
                      ) : typeof val === "boolean" ? (
                        val ? "Enabled" : "Disabled"
                      ) : (
                        String(val || "—")
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </section>

          <div className="settings-audit">
            <span>
              <b>All settings changes are audited</b>
              <small>Every update writes before/after snapshots to AdminAuditLog.</small>
            </span>
          </div>

          {isLive && activeSection === "Data" && (
            <section className="panel" style={{ marginTop: 14 }}>
              <div className="panel-head">
                <div>
                  <div className="panel-title">GDPR Privacy Requests Queue ({privacyItems.length})</div>
                  <div className="panel-sub">Tracked export & account deletion requests in MongoDB</div>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "140px 1fr 1.5fr auto", gap: 8, marginTop: 10, alignItems: "center" }}>
                <select value={newPrType} onChange={(e) => setNewPrType(e.target.value as "export" | "deletion")}>
                  <option value="export">Data Export</option>
                  <option value="deletion">Account Deletion</option>
                </select>
                <input value={newPrUid} onChange={(e) => setNewPrUid(e.target.value)} placeholder="Target User UID" />
                <input value={newPrReason} onChange={(e) => setNewPrReason(e.target.value)} placeholder="Privacy / SAR ticket reason" />
                <button
                  type="button"
                  className="button primary"
                  onClick={() => {
                    if (!newPrUid.trim() || !newPrReason.trim()) return;
                    void createPrivacyRequest({
                      type: newPrType,
                      uid: newPrUid.trim(),
                      reason: newPrReason.trim(),
                    })
                      .then(() => {
                        setNewPrUid("");
                        setNewPrReason("");
                        setToast({ tone: "success", text: "Privacy request logged in queue." });
                        return loadConfig();
                      })
                      .catch((e) => setToast({ tone: "danger", text: e instanceof Error ? e.message : "Failed" }));
                  }}
                >
                  <span>Log Request</span>
                </button>
              </div>
              <div className="table-scroll" style={{ marginTop: 12 }}>
                <table>
                  <thead>
                    <tr><th>Request ID</th><th>Type</th><th>User UID</th><th>Reason</th><th>Status</th><th style={{ textAlign: "right" }}>Action</th></tr>
                  </thead>
                  <tbody>
                    {privacyItems.length === 0 ? (
                      <tr><td colSpan={6} style={{ textAlign: "center", padding: 14, color: "var(--muted)" }}>No GDPR export or deletion requests in queue.</td></tr>
                    ) : privacyItems.map((pr) => {
                      const prId = String(pr.requestId || pr._id || "");
                      const st = String(pr.status || "pending");
                      return (
                        <tr key={prId}>
                          <td><b>{prId}</b></td>
                          <td>{String(pr.type || "export")}</td>
                          <td>{String(pr.uid || "—")}</td>
                          <td>{String(pr.reason || "—")}</td>
                          <td><span className="status">{st}</span></td>
                          <td style={{ textAlign: "right" }}>
                            <div className="row-actions" style={{ justifyContent: "flex-end", gap: 6 }}>
                              {String(pr.type || "") === "export" && (
                                <button
                                  type="button"
                                  className="button default"
                                  onClick={() =>
                                    void exportPrivacyRequestBundle(prId)
                                      .then((bundle) => {
                                        const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
                                        downloadBlobAsFile(blob, `${prId}_sar_export.json`);
                                        setToast({ tone: "success", text: `Downloaded SAR export bundle for ${prId}.` });
                                      })
                                      .catch((e) => setToast({ tone: "danger", text: e instanceof Error ? e.message : "Export failed" }))
                                  }
                                >
                                  <span>Download SAR</span>
                                </button>
                              )}
                              {st !== "completed" && st !== "rejected" && (
                                <>
                                  <button
                                    type="button"
                                    className="button quiet"
                                    onClick={() =>
                                      void updatePrivacyRequest(prId, "completed", "Completed via Company Data panel")
                                        .then(() => {
                                          setToast({ tone: "success", text: `Privacy request ${prId} completed.` });
                                          return loadConfig();
                                        })
                                        .catch((e) => setToast({ tone: "danger", text: e instanceof Error ? e.message : "Failed" }))
                                    }
                                  >
                                    <span>Complete</span>
                                  </button>
                                  <button
                                    type="button"
                                    className="button danger"
                                    onClick={() =>
                                      void updatePrivacyRequest(prId, "rejected", "Rejected after verification review")
                                        .then(() => loadConfig())
                                        .catch((e) => setToast({ tone: "danger", text: e instanceof Error ? e.message : "Failed" }))
                                    }
                                  >
                                    <span>Reject</span>
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {isLive && (
            <section className="panel" style={{ marginTop: 14 }}>
              <div className="panel-head">
                <div>
                  <div className="panel-title">Global Policy Versions & Rollback (Current v{currentSettingsVersion})</div>
                  <div className="panel-sub">Redacted AdminSettingsHistory snapshots stored in MongoDB</div>
                </div>
              </div>
              <div className="table-scroll" style={{ marginTop: 10 }}>
                <table>
                  <thead>
                    <tr><th>Version</th><th>Action</th><th>Updated By</th><th>Reason</th><th style={{ textAlign: "right" }}>Rollback</th></tr>
                  </thead>
                  <tbody>
                    {historyItems.length === 0 ? (
                      <tr><td colSpan={5} style={{ textAlign: "center", padding: 14, color: "var(--muted)" }}>No version snapshots recorded yet.</td></tr>
                    ) : historyItems.map((h) => {
                      const ver = Number(h.version || 1);
                      return (
                        <tr key={String(h._id || ver)}>
                          <td><b>v{ver}</b></td>
                          <td><span className="status">{String(h.action || "update")}</span></td>
                          <td>{String(h.updatedBy || "system")}</td>
                          <td>{String(h.reason || "—")}</td>
                          <td style={{ textAlign: "right" }}>
                            {ver !== currentSettingsVersion && (
                              <button
                                type="button"
                                className="button quiet"
                                onClick={() =>
                                  void runWithStepUp(
                                    "SETTINGS_ROLLBACK",
                                    `Rollback global settings to v${ver}`,
                                    async (stepUpToken) => {
                                      await rollbackAdminSettings(
                                        ver,
                                        currentSettingsVersion,
                                        `Rollback to v${ver} from settings panel`,
                                        stepUpToken,
                                      );
                                      setToast({ tone: "success", text: `Rolled back global settings to v${ver}.` });
                                      await loadConfig();
                                    },
                                    { confirmLabel: "Confirm Rollback" },
                                  )
                                }
                              >
                                <span>Restore v{ver}</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      </div>

      <StepUpMfaModal {...stepUpModalProps} />
    </div>
  );
}
