import { useCallback, useEffect, useState, type ChangeEvent } from "react";
import {
  deleteWebPartnerEntry,
  excludeWebCatalogItem,
  fetchLiveWebCatalogItems,
  fetchWebCatalogExclusions,
  fetchWebCatalogOverview,
  fetchWebPartnerDirectory,
  hasAdminSession,
  importWebPartnerCatalog,
  restoreWebCatalogItem,
  sanitizeWebPartnerCatalog,
  syncDefaultWebPartners,
  toggleWebPartnerVisibility,
  type WebCatalogEntityType,
  type WebCatalogExclusionItem,
  type WebCatalogOverview,
  type WebLiveCatalogItem,
  type WebPartnerDirectoryItem,
} from "../../lib/adminApi";

const INPUT_STYLE = {
  background: "#14161a",
  border: "1px solid #2b2f38",
  borderRadius: 8,
  padding: "8px 10px",
  color: "#fff",
  fontSize: 12,
} as const;

export function WebCatalogPanel() {
  const isLive = hasAdminSession();
  const [subTab, setSubTab] = useState<"live" | "exclusions" | "partners">("live");
  const [overview, setOverview] = useState<WebCatalogOverview | null>(null);
  const [toast, setToast] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  // Live MongoDB catalog items (Events, Registered Businesses, Plans)
  const [liveItems, setLiveItems] = useState<WebLiveCatalogItem[]>([]);
  const [liveTotal, setLiveTotal] = useState(0);
  const [livePage, setLivePage] = useState(1);
  const [liveTotalPages, setLiveTotalPages] = useState(1);
  const [liveType, setLiveType] = useState<"all" | WebCatalogEntityType>("all");
  const [liveQuery, setLiveQuery] = useState("");

  // Exclusions state (manageCatalog.ts equivalent)
  const [exclusions, setExclusions] = useState<WebCatalogExclusionItem[]>([]);
  const [exclFilterType, setExclFilterType] = useState<"all" | WebCatalogEntityType>("all");
  const [exclQuery, setExclQuery] = useState("");
  const [includeRestored, setIncludeRestored] = useState(false);

  const [newType, setNewType] = useState<WebCatalogEntityType>("event");
  const [newAction, setNewAction] = useState<"hide" | "delete">("hide");
  const [newTarget, setNewTarget] = useState("");
  const [newExact, setNewExact] = useState(false);
  const [newReason, setNewReason] = useState("");
  const [submittingExcl, setSubmittingExcl] = useState(false);

  // Partner directory state (buildPartnerCatalog.ts & sanitizePartnerCatalog.mjs equivalent)
  const [partners, setPartners] = useState<WebPartnerDirectoryItem[]>([]);
  const [partnerTotal, setPartnerTotal] = useState(0);
  const [partnerPage, setPartnerPage] = useState(1);
  const [partnerTotalPages, setPartnerTotalPages] = useState(1);
  const [partnerQuery, setPartnerQuery] = useState("");
  const [partnerKind, setPartnerKind] = useState<"all" | "gym" | "club">("all");
  const [partnerVisibility, setPartnerVisibility] = useState<"all" | "visible" | "hidden">("all");
  const [partnerCity, setPartnerCity] = useState("all");

  // Import modal & default sync state
  const [importOpen, setImportOpen] = useState(false);
  const [importMode, setImportMode] = useState<"upsert" | "replace">("upsert");
  const [gymsCsv, setGymsCsv] = useState("");
  const [clubsCsv, setClubsCsv] = useState("");
  const [partnersJsonText, setPartnersJsonText] = useState("");
  const [importing, setImporting] = useState(false);
  const [syncingDefault, setSyncingDefault] = useState(false);

  // Sanitize preview/result state
  const [sanitizeResult, setSanitizeResult] = useState<{
    dryRun: boolean;
    totalScanned: number;
    updatedCount: number;
    cityFixes: number;
    ratingsCleared: number;
    imagesCleaned: number;
    hoursNormalized: number;
    sampleChanges: Array<{ slugId: string; name: string; city: string }>;
  } | null>(null);
  const [sanitizing, setSanitizing] = useState(false);

  const loadData = useCallback(async () => {
    if (!hasAdminSession()) return;
    setLoading(true);
    try {
      const [ov, liveRes, exclRes, partRes] = await Promise.all([
        fetchWebCatalogOverview(),
        fetchLiveWebCatalogItems({
          entityType: liveType,
          q: liveQuery || undefined,
          page: livePage,
          limit: 25,
        }),
        fetchWebCatalogExclusions({
          entityType: exclFilterType,
          includeInactive: includeRestored,
          q: exclQuery || undefined,
        }),
        fetchWebPartnerDirectory({
          q: partnerQuery || undefined,
          city: partnerCity === "all" ? undefined : partnerCity,
          kind: partnerKind,
          visibility: partnerVisibility,
          page: partnerPage,
          limit: 25,
        }),
      ]);
      setOverview(ov);
      setLiveItems(liveRes.items || []);
      setLiveTotal(liveRes.pagination?.total || 0);
      setLiveTotalPages(liveRes.pagination?.totalPages || 1);
      setExclusions(exclRes.items || []);
      setPartners(partRes.items || []);
      setPartnerTotal(partRes.pagination?.total || 0);
      setPartnerTotalPages(partRes.pagination?.totalPages || 1);
    } catch (err) {
      setToast({
        tone: "danger",
        text: err instanceof Error ? err.message : "Failed to load Web Catalog data",
      });
    } finally {
      setLoading(false);
    }
  }, [
    exclFilterType,
    exclQuery,
    includeRestored,
    livePage,
    liveQuery,
    liveType,
    partnerCity,
    partnerKind,
    partnerPage,
    partnerQuery,
    partnerVisibility,
  ]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAddExclusion = async () => {
    if (!newTarget.trim() || submittingExcl) return;
    setSubmittingExcl(true);
    try {
      const res = await excludeWebCatalogItem({
        entityType: newType,
        targetValue: newTarget.trim(),
        exact: newExact,
        action: newAction,
        reason: newReason.trim() || undefined,
      });
      setNewTarget("");
      setNewReason("");
      setToast({
        tone: "success",
        text: `Applied "${newAction}" for ${newType} "${res.exclusion.targetValue}"${res.matchedPartners > 0 ? ` (${res.matchedPartners} directory partner(s) updated)` : ""}.`,
      });
      await loadData();
    } catch (err) {
      setToast({ tone: "danger", text: err instanceof Error ? err.message : "Failed to add exclusion" });
    } finally {
      setSubmittingExcl(false);
    }
  };

  const handleToggleLiveItem = async (item: WebLiveCatalogItem) => {
    try {
      if (item.isHiddenOnWeb && item.exclusionId) {
        await restoreWebCatalogItem(item.exclusionId);
        setToast({ tone: "success", text: `Restored "${item.name}" to public Website.` });
      } else {
        await excludeWebCatalogItem({
          entityType: item.entityType,
          targetValue: item.id,
          exact: true,
          action: "hide",
          reason: `Hidden "${item.name}" from Web Catalog`,
        });
        setToast({ tone: "success", text: `Hidden "${item.name}" from public Website.` });
      }
      await loadData();
    } catch (err) {
      setToast({ tone: "danger", text: err instanceof Error ? err.message : "Failed to update visibility" });
    }
  };

  const handleRestoreExclusion = async (item: WebCatalogExclusionItem) => {
    try {
      const res = await restoreWebCatalogItem(item._id);
      setToast({
        tone: "success",
        text: `Restored "${item.targetValue}" to public Web catalog${res.restoredPartners > 0 ? ` (${res.restoredPartners} partner(s) shown)` : ""}.`,
      });
      await loadData();
    } catch (err) {
      setToast({ tone: "danger", text: err instanceof Error ? err.message : "Failed to restore item" });
    }
  };

  const handleSyncDefaultPartners = async () => {
    if (syncingDefault) return;
    setSyncingDefault(true);
    try {
      const res = await syncDefaultWebPartners();
      setPartnerPage(1);
      setToast({
        tone: "success",
        text: `Synced ${res.parsedCount} Web directory partners into MongoDB (${res.insertedCount} added, ${res.updatedCount} updated).`,
      });
      await loadData();
    } catch (err) {
      setToast({ tone: "danger", text: err instanceof Error ? err.message : "Failed to sync default partners" });
    } finally {
      setSyncingDefault(false);
    }
  };

  const handleFileUpload = (
    setter: (val: string) => void,
  ) => (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setter(typeof reader.result === "string" ? reader.result : "");
    reader.readAsText(file);
  };

  const handleImportSubmit = async () => {
    if (importing) return;
    let parsedJson: Array<Record<string, unknown>> | undefined;
    if (partnersJsonText.trim()) {
      try {
        const parsed = JSON.parse(partnersJsonText);
        if (!Array.isArray(parsed)) {
          setToast({ tone: "danger", text: "Partner JSON must be an array of gym/club objects." });
          return;
        }
        parsedJson = parsed as Array<Record<string, unknown>>;
      } catch {
        setToast({ tone: "danger", text: "Invalid JSON syntax in partner JSON field." });
        return;
      }
    }
    if (!gymsCsv.trim() && !clubsCsv.trim() && (!parsedJson || parsedJson.length === 0)) {
      setToast({ tone: "danger", text: "Provide Gyms CSV, Run Clubs CSV, or Partner JSON to import." });
      return;
    }

    setImporting(true);
    try {
      const res = await importWebPartnerCatalog({
        gymsCsv: gymsCsv.trim() || undefined,
        clubsCsv: clubsCsv.trim() || undefined,
        partnersJson: parsedJson,
        mode: importMode,
      });
      setImportOpen(false);
      setGymsCsv("");
      setClubsCsv("");
      setPartnersJsonText("");
      setPartnerPage(1);
      setSubTab("partners");
      setToast({
        tone: "success",
        text: `Imported ${res.parsedCount} partner rows (${res.insertedCount} added, ${res.updatedCount} updated).`,
      });
      await loadData();
    } catch (err) {
      setToast({ tone: "danger", text: err instanceof Error ? err.message : "Import failed" });
    } finally {
      setImporting(false);
    }
  };

  const handleSanitize = async (dryRun: boolean) => {
    if (sanitizing) return;
    setSanitizing(true);
    try {
      const res = await sanitizeWebPartnerCatalog(dryRun);
      setSanitizeResult(res);
      setToast({
        tone: "success",
        text: dryRun
          ? `Dry-run scanned ${res.totalScanned} partners: ${res.updatedCount} record(s) need sanitization.`
          : `Sanitized ${res.updatedCount} of ${res.totalScanned} partners (cities: ${res.cityFixes}, ratings: ${res.ratingsCleared}, images: ${res.imagesCleaned}, hours: ${res.hoursNormalized}).`,
      });
      if (!dryRun) await loadData();
    } catch (err) {
      setToast({ tone: "danger", text: err instanceof Error ? err.message : "Sanitization failed" });
    } finally {
      setSanitizing(false);
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Product · Public Website Controls</div>
          <div className="page-title">Web Catalog & Partner Directory</div>
          <div className="page-subtitle">
            {isLive
              ? "Manage Website visibility for Events, Gyms & Plans, sync partner directories, and run catalog sanitization."
              : "Sign in to govern the public Website catalog."}
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className="button default"
            onClick={() => void handleSyncDefaultPartners()}
            disabled={!isLive || syncingDefault}
          >
            <span>{syncingDefault ? "Syncing..." : "Sync Default Partners (379)"}</span>
          </button>
          <button
            type="button"
            className="button default"
            onClick={() => void handleSanitize(true)}
            disabled={!isLive || sanitizing}
          >
            <span>{sanitizing ? "Checking..." : "Preview Sanitization"}</span>
          </button>
          <button type="button" className="button primary" onClick={() => setImportOpen(true)} disabled={!isLive}>
            <span>+ Import Gyms / Clubs CSV</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className={`action-toast ${toast.tone}`} style={{ marginBottom: 12 }}>
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)}>✕</button>
        </div>
      )}

      <div className="metrics four">
        <div className="metric-card">
          <div className="metric-top"><span>Website Events (Visible / Total)</span></div>
          <div className="metric-value">
            {overview?.webSummary
              ? `${overview.webSummary.eventsVisible} / ${overview.webSummary.eventsTotal}`
              : "0 / 0"}
          </div>
          {overview?.webSummary && (
            <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 4 }}>
              {overview.webSummary.dbEvents} DB · {overview.webSummary.workshops} workshops · {overview.webSummary.curatedEvents} curated
            </div>
          )}
        </div>
        <div className="metric-card">
          <div className="metric-top"><span>Public Gyms & Plans</span></div>
          <div className="metric-value">
            {overview?.webSummary
              ? `${overview.webSummary.registeredGymsVisible}G · ${overview.webSummary.plansVisible}P`
              : "0G · 0P"}
          </div>
          {overview?.webSummary && (
            <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 4 }}>
              of {overview.webSummary.registeredGymsTotal} gyms · {overview.webSummary.plansTotal} plans on Web
            </div>
          )}
        </div>
        <div className="metric-card">
          <div className="metric-top"><span>Hidden Exclusions</span></div>
          <div className="metric-value">{overview?.exclusions.totalActive ?? 0}</div>
          {overview && (
            <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 4 }}>
              {overview.exclusions.eventCount} events · {overview.exclusions.partnerCount} partners · {overview.exclusions.planCount} plans
            </div>
          )}
        </div>
        <div className="metric-card">
          <div className="metric-top"><span>Managed Web Partners</span></div>
          <div className="metric-value">
            {overview ? `${overview.partners.visible} / ${overview.partners.total}` : "0 / 0"}
          </div>
        </div>
      </div>

      {sanitizeResult && (
        <section className="panel" style={{ marginBottom: 14 }}>
          <div className="panel-head">
            <div>
              <div className="panel-title">
                Sanitization {sanitizeResult.dryRun ? "Dry-Run Preview" : "Applied Report"}
              </div>
              <div className="panel-sub">
                Scanned {sanitizeResult.totalScanned} partners · {sanitizeResult.updatedCount} affected · City fixes: {sanitizeResult.cityFixes} · Ratings cleared: {sanitizeResult.ratingsCleared} · Images cleaned: {sanitizeResult.imagesCleaned} · Hours normalized: {sanitizeResult.hoursNormalized}
              </div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              {sanitizeResult.dryRun && sanitizeResult.updatedCount > 0 && (
                <button type="button" className="button primary" onClick={() => void handleSanitize(false)} disabled={sanitizing}>
                  <span>Apply Sanitization ({sanitizeResult.updatedCount})</span>
                </button>
              )}
              <button type="button" className="button quiet" onClick={() => setSanitizeResult(null)}>
                <span>Dismiss</span>
              </button>
            </div>
          </div>
          {sanitizeResult.sampleChanges.length > 0 && (
            <div style={{ marginTop: 8, fontSize: 12, color: "var(--muted)" }}>
              Sample affected: {sanitizeResult.sampleChanges.map((c) => `${c.name} (${c.city})`).join(", ")}
            </div>
          )}
        </section>
      )}

      <div className="tabs" style={{ marginBottom: 12 }}>
        <button type="button" className={subTab === "live" ? "active" : ""} onClick={() => setSubTab("live")}>
          Live Events, Gyms & Plans ({liveTotal})
        </button>
        <button type="button" className={subTab === "exclusions" ? "active" : ""} onClick={() => setSubTab("exclusions")}>
          Visibility Exclusions ({overview?.exclusions.totalActive ?? exclusions.length})
        </button>
        <button type="button" className={subTab === "partners" ? "active" : ""} onClick={() => setSubTab("partners")}>
          Partner Gyms & Run Clubs ({overview?.partners.total ?? partnerTotal})
        </button>
      </div>

      {subTab === "live" ? (
        <section className="table-panel">
          <div className="table-tools">
            <div className="search-field">
              <input
                value={liveQuery}
                onChange={(e) => {
                  setLiveQuery(e.target.value);
                  setLivePage(1);
                }}
                placeholder="Search live events, businesses, or plans..."
              />
            </div>
            <div className="tool-actions" style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <select
                value={liveType}
                onChange={(e) => {
                  setLiveType(e.target.value as "all" | WebCatalogEntityType);
                  setLivePage(1);
                }}
                style={INPUT_STYLE}
              >
                <option value="all">All types</option>
                <option value="event">Events</option>
                <option value="partner">Registered Gyms</option>
                <option value="plan">Membership Plans</option>
              </select>
              <button type="button" className="button default" onClick={() => void loadData()}>
                <span>Refresh</span>
              </button>
            </div>
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Catalog Item</th>
                  <th>Type</th>
                  <th>Details</th>
                  <th>City / Cycle</th>
                  <th>Web Visibility</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {liveItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: "center", color: "var(--muted)", padding: 20 }}>
                      {loading ? "Loading live catalog items..." : "No live MongoDB events, businesses, or plans found."}
                    </td>
                  </tr>
                ) : (
                  liveItems.map((item) => (
                    <tr key={`${item.entityType}:${item.id}`}>
                      <td>
                        <b>{item.name}</b>
                        <div style={{ fontSize: 11, color: "var(--muted)" }}>{item.id}</div>
                      </td>
                      <td>{item.entityType === "partner" ? "Gym / Business" : item.entityType === "plan" ? "Plan" : "Event"}</td>
                      <td>{item.secondary}</td>
                      <td>{item.city}</td>
                      <td>
                        <span className={`status ${item.isHiddenOnWeb ? "warn" : "good"}`}>
                          <i />{item.isHiddenOnWeb ? "Hidden on Web" : "Visible on Web"}
                        </span>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <button
                          type="button"
                          className={item.isHiddenOnWeb ? "button quiet" : "button danger"}
                          onClick={() => void handleToggleLiveItem(item)}
                        >
                          <span>{item.isHiddenOnWeb ? "Unhide on Web" : "Hide on Web"}</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="pagination">
            <span>Showing page {livePage} of {liveTotalPages} ({liveTotal} live items)</span>
            <div>
              <button type="button" disabled={livePage <= 1} onClick={() => setLivePage((p) => Math.max(1, p - 1))}>
                Previous
              </button>
              <button type="button" className="active">{livePage}</button>
              <button type="button" disabled={livePage >= liveTotalPages} onClick={() => setLivePage((p) => Math.min(liveTotalPages, p + 1))}>
                Next
              </button>
            </div>
          </div>
        </section>
      ) : subTab === "exclusions" ? (
        <section className="panel">
          <div className="panel-head">
            <div>
              <div className="panel-title">Hide / Suppress Catalog Items</div>
              <div className="panel-sub">
                Suppress events, partner gyms, or plans by exact name, ID, or slug (live + static seed records). Short names under 6 chars use exact match automatically.
              </div>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "140px 135px 1fr 1fr auto", gap: 8, marginTop: 12, alignItems: "center" }}>
            <select value={newType} onChange={(e) => setNewType(e.target.value as WebCatalogEntityType)} style={INPUT_STYLE}>
              <option value="event">Event</option>
              <option value="partner">Partner / Gym</option>
              <option value="plan">Membership Plan</option>
            </select>
            <select value={newAction} onChange={(e) => setNewAction(e.target.value as "hide" | "delete")} style={INPUT_STYLE}>
              <option value="hide">Hide</option>
              <option value="delete">Suppress / Delete</option>
            </select>
            <input
              value={newTarget}
              onChange={(e) => setNewTarget(e.target.value)}
              placeholder="Name, ID, or slug (e.g. Alpha Gym)"
              style={INPUT_STYLE}
            />
            <input
              value={newReason}
              onChange={(e) => setNewReason(e.target.value)}
              placeholder="Audit reason (optional)"
              style={INPUT_STYLE}
            />
            <button
              type="button"
              className="button primary"
              onClick={() => void handleAddExclusion()}
              disabled={!isLive || !newTarget.trim() || submittingExcl}
            >
              <span>{submittingExcl ? "Saving..." : "Apply"}</span>
            </button>
          </div>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 6, marginTop: 8, fontSize: 12, color: "var(--muted)" }}>
            <input type="checkbox" checked={newExact} onChange={(e) => setNewExact(e.target.checked)} />
            Force exact name/ID match only (disable substring match)
          </label>

          <div className="table-tools" style={{ marginTop: 14 }}>
            <div className="search-field">
              <input
                value={exclQuery}
                onChange={(e) => setExclQuery(e.target.value)}
                placeholder="Search exclusions by name or reason..."
              />
            </div>
            <div className="tool-actions" style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <select
                value={exclFilterType}
                onChange={(e) => setExclFilterType(e.target.value as "all" | WebCatalogEntityType)}
                style={INPUT_STYLE}
              >
                <option value="all">All types</option>
                <option value="event">Events</option>
                <option value="partner">Partners</option>
                <option value="plan">Plans</option>
              </select>
              <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12 }}>
                <input type="checkbox" checked={includeRestored} onChange={(e) => setIncludeRestored(e.target.checked)} />
                Show restored
              </label>
            </div>
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Target</th>
                  <th>Type</th>
                  <th>Action</th>
                  <th>Match</th>
                  <th>Added By</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {exclusions.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: "center", color: "var(--muted)", padding: 20 }}>
                      {loading ? "Loading exclusions..." : "No catalog exclusions added yet. Use the bar above or click \"Hide on Web\" in the Live Items tab."}
                    </td>
                  </tr>
                ) : (
                  exclusions.map((item) => (
                    <tr key={item._id}>
                      <td>
                        <b>{item.targetValue}</b>
                        {item.reason && <div style={{ fontSize: 11, color: "var(--muted)" }}>{item.reason}</div>}
                      </td>
                      <td>{item.entityType}</td>
                      <td>{item.action}</td>
                      <td>{item.exact ? "Exact" : "Substring (>=6)"}</td>
                      <td>{item.addedBy}</td>
                      <td>
                        <span className={`status ${item.isActive ? "warn" : "good"}`}>
                          <i />{item.isActive ? "Hidden" : "Restored"}
                        </span>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        {item.isActive ? (
                          <button
                            type="button"
                            className="button quiet"
                            onClick={() => void handleRestoreExclusion(item)}
                          >
                            <span>Unhide / Restore</span>
                          </button>
                        ) : (
                          <span style={{ fontSize: 11, color: "var(--muted)" }}>
                            Restored by {item.restoredBy || "admin"}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="table-panel">
          <div className="table-tools">
            <div className="search-field">
              <input
                value={partnerQuery}
                onChange={(e) => {
                  setPartnerQuery(e.target.value);
                  setPartnerPage(1);
                }}
                placeholder="Search partner gyms or run clubs..."
              />
            </div>
            <div className="tool-actions" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <select value={partnerKind} onChange={(e) => { setPartnerKind(e.target.value as "all" | "gym" | "club"); setPartnerPage(1); }} style={INPUT_STYLE}>
                <option value="all">All kinds</option>
                <option value="gym">Gyms</option>
                <option value="club">Run Clubs</option>
              </select>
              <select value={partnerCity} onChange={(e) => { setPartnerCity(e.target.value); setPartnerPage(1); }} style={INPUT_STYLE}>
                <option value="all">All cities</option>
                <option value="mumbai">Mumbai</option>
                <option value="delhi">New Delhi</option>
                <option value="bangalore">Bangalore</option>
                <option value="pune">Pune</option>
                <option value="hyderabad">Hyderabad</option>
                <option value="bhopal">Bhopal</option>
                <option value="indore">Indore</option>
                <option value="jaipur">Jaipur</option>
                <option value="ahmedabad">Ahmedabad</option>
                <option value="chennai">Chennai</option>
                <option value="kolkata">Kolkata</option>
              </select>
              <select value={partnerVisibility} onChange={(e) => { setPartnerVisibility(e.target.value as "all" | "visible" | "hidden"); setPartnerPage(1); }} style={INPUT_STYLE}>
                <option value="all">All visibility</option>
                <option value="visible">Visible</option>
                <option value="hidden">Hidden</option>
              </select>
              <button
                type="button"
                className="button default"
                onClick={() => void handleSanitize(false)}
                disabled={!isLive || sanitizing}
              >
                <span>Run Sanitize</span>
              </button>
            </div>
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Partner</th>
                  <th>Kind</th>
                  <th>City</th>
                  <th>Hours & Contact</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {partners.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: "center", color: "var(--muted)", padding: 24 }}>
                      {loading ? (
                        "Loading partners..."
                      ) : (
                        <div style={{ display: "grid", gap: 10, justifyItems: "center" }}>
                          <span>No Web partner directory records in MongoDB yet.</span>
                          <div style={{ display: "flex", gap: 8 }}>
                            <button
                              type="button"
                              className="button primary"
                              onClick={() => void handleSyncDefaultPartners()}
                              disabled={!isLive || syncingDefault}
                            >
                              <span>{syncingDefault ? "Syncing 379 partners..." : "Sync Default Web Partners (379)"}</span>
                            </button>
                            <button type="button" className="button default" onClick={() => setImportOpen(true)}>
                              <span>+ Import Custom CSV / JSON</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </td>
                  </tr>
                ) : (
                  partners.map((p) => (
                    <tr key={p._id || p.slugId}>
                      <td>
                        <b>{p.name}</b>
                        <div style={{ fontSize: 11, color: "var(--muted)" }}>{p.slugId} · {p.location}</div>
                      </td>
                      <td>{p.kind === "club" ? "Run Club" : p.category || "Gym"}</td>
                      <td>{p.cityName} ({p.city})</td>
                      <td>
                        <div>{p.openHours?.today || "Hours not listed"}</div>
                        <div style={{ fontSize: 11, color: "var(--muted)" }}>{p.contact?.phone || "No phone"}</div>
                      </td>
                      <td>
                        <span className={`status ${p.isHidden ? "warn" : "good"}`}>
                          <i />{p.isHidden ? "Hidden" : "Visible"}
                        </span>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <div className="row-actions" style={{ justifyContent: "flex-end", gap: 6 }}>
                          <button
                            type="button"
                            className="button quiet"
                            onClick={() =>
                              void toggleWebPartnerVisibility(p._id, !p.isHidden)
                                .then(() => {
                                  setToast({ tone: "success", text: `${p.name} ${!p.isHidden ? "hidden from" : "restored to"} Web directory.` });
                                  return loadData();
                                })
                                .catch((e) => setToast({ tone: "danger", text: e instanceof Error ? e.message : "Update failed" }))
                            }
                          >
                            <span>{p.isHidden ? "Show" : "Hide"}</span>
                          </button>
                          <button
                            type="button"
                            className="button danger"
                            onClick={() =>
                              void deleteWebPartnerEntry(p._id)
                                .then(() => {
                                  setToast({ tone: "success", text: `Deleted partner "${p.name}".` });
                                  return loadData();
                                })
                                .catch((e) => setToast({ tone: "danger", text: e instanceof Error ? e.message : "Delete failed" }))
                            }
                          >
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="pagination">
            <span>Showing page {partnerPage} of {partnerTotalPages} ({partnerTotal} partners)</span>
            <div>
              <button type="button" disabled={partnerPage <= 1} onClick={() => setPartnerPage((p) => Math.max(1, p - 1))}>
                Previous
              </button>
              <button type="button" className="active">{partnerPage}</button>
              <button type="button" disabled={partnerPage >= partnerTotalPages} onClick={() => setPartnerPage((p) => Math.min(partnerTotalPages, p + 1))}>
                Next
              </button>
            </div>
          </div>
        </section>
      )}

      {importOpen && (
        <div className="modal-backdrop" onClick={() => setImportOpen(false)}>
          <div className="modal req-detail-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 640 }}>
            <div className="panel-head">
              <div>
                <div className="panel-title">Import Web Partner Catalog (CSV / JSON)</div>
                <div className="panel-sub">Auto-detects cities, formats hours, strips unsafe URLs, and rejects expired Google image tokens.</div>
              </div>
              <button type="button" className="icon-button" onClick={() => setImportOpen(false)}>✕</button>
            </div>

            <div style={{ display: "grid", gap: 10, marginTop: 12 }}>
              <label style={{ fontSize: 12 }}>Import Mode
                <select value={importMode} onChange={(e) => setImportMode(e.target.value as "upsert" | "replace")} style={INPUT_STYLE}>
                  <option value="upsert">Upsert (add new / update matching slugId)</option>
                  <option value="replace">Replace All (wipe existing directory then import)</option>
                </select>
              </label>

              <label style={{ fontSize: 12 }}>
                Gyms Sheet CSV (`Name,Category,...`) — <input type="file" accept=".csv,text/csv" onChange={handleFileUpload(setGymsCsv)} />
                <textarea rows={3} value={gymsCsv} onChange={(e) => setGymsCsv(e.target.value)} placeholder="Optional: upload .csv or paste Gyms CSV here..." style={INPUT_STYLE} />
              </label>

              <label style={{ fontSize: 12 }}>
                Run Clubs Sheet CSV (`S.No.,Name,...`) — <input type="file" accept=".csv,text/csv" onChange={handleFileUpload(setClubsCsv)} />
                <textarea rows={3} value={clubsCsv} onChange={(e) => setClubsCsv(e.target.value)} placeholder="Optional: upload .csv or paste Run Clubs CSV here..." style={INPUT_STYLE} />
              </label>

              <label style={{ fontSize: 12 }}>
                Existing Partner Catalog JSON (`sheet-partner-gyms.json`) — <input type="file" accept=".json,application/json" onChange={handleFileUpload(setPartnersJsonText)} />
                <textarea rows={3} value={partnersJsonText} onChange={(e) => setPartnersJsonText(e.target.value)} placeholder="Optional: upload sheet-partner-gyms.json or paste JSON array..." style={INPUT_STYLE} />
              </label>
            </div>

            <div className="req-detail-footer" style={{ marginTop: 14 }}>
              <button type="button" className="button default" onClick={() => setImportOpen(false)} disabled={importing}>
                <span>Cancel</span>
              </button>
              <button type="button" className="button primary" onClick={() => void handleImportSubmit()} disabled={importing}>
                <span>{importing ? "Importing..." : "Run Catalog Import"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
