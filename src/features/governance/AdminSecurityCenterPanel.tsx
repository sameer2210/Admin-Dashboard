import { useCallback, useEffect, useState } from "react";
import {
  changeAdminPassword,
  disableMfa,
  downloadBlobAsFile,
  fetchAuditLogs,
  fetchMfaStatus,
  fetchOwnAdminSessions,
  getAdminProfile,
  hasAdminSession,
  initiateMfaEnroll,
  logoutAllAdminSessions,
  reenrollMfa,
  regenerateMfaRecoveryCodes,
  revokeOtherOwnAdminSessions,
  revokeOwnAdminSession,
  verifyMfaEnroll,
  type MfaEnrollInitData,
  type MfaStatusData,
} from "../../lib/adminApi";
import { qrTextToDataUrl } from "../../lib/qrSvg";

export function AdminSecurityCenterPanel({ onSignedOut }: { onSignedOut?: () => void }) {
  const isLive = hasAdminSession();
  const profile = getAdminProfile();
  const [mfaStatus, setMfaStatus] = useState<MfaStatusData | null>(null);
  const [sessions, setSessions] = useState<Array<Record<string, unknown>>>([]);
  const [recentAudits, setRecentAudits] = useState<Array<Record<string, unknown>>>([]);
  const [toast, setToast] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const [mfaPassword, setMfaPassword] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [enrollData, setEnrollData] = useState<MfaEnrollInitData | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);

  const loadSecurity = useCallback(async () => {
    if (!hasAdminSession()) return;
    try {
      const [mfa, sess, logs] = await Promise.all([
        fetchMfaStatus().catch(() => null),
        fetchOwnAdminSessions().catch(() => ({ sessions: [] })),
        fetchAuditLogs({ limit: 8 }).catch(() => ({ items: [] })),
      ]);
      setMfaStatus(mfa);
      setSessions(sess.sessions || []);
      setRecentAudits(logs.items || []);
    } catch {
      // ignore initial error
    }
  }, []);

  useEffect(() => {
    void loadSecurity();
  }, [loadSecurity]);

  const mfaEnabled = Boolean(mfaStatus?.enabled || mfaStatus?.status === "enabled");
  const manualKey = enrollData?.manualEntryKey || enrollData?.secret || "";
  const otpauthUri = enrollData?.otpauthUri || enrollData?.otpauthUrl || "";
  const qrDataUrl = otpauthUri ? qrTextToDataUrl(otpauthUri) : null;

  const copyText = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setToast({ tone: "success", text: `${label} copied to clipboard.` });
    } catch {
      setToast({ tone: "danger", text: `Unable to copy ${label}. Copy it manually.` });
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword) return;
    try {
      await changeAdminPassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setToast({ tone: "success", text: "Password changed cleanly. Other sessions rotated." });
    } catch (err) {
      setToast({ tone: "danger", text: err instanceof Error ? err.message : "Password change failed" });
    }
  };

  const handleStartEnroll = async () => {
    try {
      const res = await initiateMfaEnroll(mfaPassword);
      setEnrollData(res);
      setToast({ tone: "success", text: "MFA setup initiated — scan or copy secret below and verify 6-digit code." });
    } catch (err) {
      setToast({ tone: "danger", text: err instanceof Error ? err.message : "Failed to initiate MFA" });
    }
  };

  const handleVerifyEnroll = async () => {
    try {
      const res = await verifyMfaEnroll(mfaCode.trim());
      setEnrollData(null);
      setMfaCode("");
      if (Array.isArray(res.recoveryCodes)) setRecoveryCodes(res.recoveryCodes);
      setToast({ tone: "success", text: "TOTP MFA enabled on your account." });
      await loadSecurity();
    } catch (err) {
      setToast({ tone: "danger", text: err instanceof Error ? err.message : "Failed to verify MFA code" });
    }
  };

  const handleReenroll = async () => {
    try {
      const res = await reenrollMfa(mfaPassword, mfaCode.trim());
      setEnrollData(res);
      setMfaCode("");
      setToast({ tone: "success", text: "MFA re-enrollment initiated." });
    } catch (err) {
      setToast({ tone: "danger", text: err instanceof Error ? err.message : "Re-enroll failed" });
    }
  };

  const handleRegenerateCodes = async () => {
    try {
      const res = await regenerateMfaRecoveryCodes(mfaCode.trim());
      setRecoveryCodes(res.recoveryCodes || []);
      setToast({ tone: "success", text: "New recovery codes generated. Save them offline." });
    } catch (err) {
      setToast({ tone: "danger", text: err instanceof Error ? err.message : "Failed to regenerate recovery codes" });
    }
  };

  const handleDisableMfa = async () => {
    try {
      await disableMfa({ password: mfaPassword, code: mfaCode.trim() || undefined });
      setMfaCode("");
      setMfaPassword("");
      setToast({ tone: "success", text: "MFA disabled on this account." });
      await loadSecurity();
    } catch (err) {
      setToast({ tone: "danger", text: err instanceof Error ? err.message : "Failed to disable MFA" });
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Governance · Self Security</div>
          <div className="page-title">Security Center</div>
          <div className="page-subtitle">
            {isLive
              ? `Signed in as ${profile?.email || "Admin"} (${profile?.role || "ADMIN"}) · Manage credentials, MFA, and active sessions.`
              : "Sign in to manage password, TOTP MFA, recovery codes, and sessions."}
          </div>
        </div>
        {isLive && (
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              className="button default"
              onClick={() =>
                void revokeOtherOwnAdminSessions()
                  .then(() => {
                    setToast({ tone: "success", text: "Revoked all other active sessions." });
                    return loadSecurity();
                  })
                  .catch((e) => setToast({ tone: "danger", text: e instanceof Error ? e.message : "Failed" }))
              }
            >
              <span>Revoke Other Sessions</span>
            </button>
            <button
              type="button"
              className="button danger"
              onClick={() =>
                void logoutAllAdminSessions()
                  .then(() => {
                    onSignedOut?.();
                  })
                  .catch((e) => setToast({ tone: "danger", text: e instanceof Error ? e.message : "Failed" }))
              }
            >
              <span>Logout All Devices</span>
            </button>
          </div>
        )}
      </div>

      {toast && (
        <div className={`action-toast ${toast.tone}`} style={{ marginBottom: 12 }}>
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)}>✕</button>
        </div>
      )}

      <div className="content-grid">
        <div className="main-column">
          <section className="panel">
            <div className="panel-head">
              <div>
                <div className="panel-title">Two-Factor Authentication (TOTP MFA)</div>
                <div className="panel-sub">
                  Status: {mfaEnabled ? "Enabled & Required for Step-Up" : String(mfaStatus?.status || "Disabled")}
                  {typeof mfaStatus?.remainingRecoveryCodesCount === "number"
                    ? ` · ${mfaStatus.remainingRecoveryCodesCount} recovery codes remaining`
                    : ""}
                </div>
              </div>
              <span className="status">{mfaEnabled ? "Protected" : "Unenrolled"}</span>
            </div>

            <div style={{ display: "grid", gap: 10, marginTop: 10 }}>
              <label style={{ fontSize: 12 }}>Current Admin Password
                <input type="password" value={mfaPassword} onChange={(e) => setMfaPassword(e.target.value)} placeholder="Confirm password for MFA action" />
              </label>
              <label style={{ fontSize: 12 }}>6-Digit TOTP Code
                <input value={mfaCode} onChange={(e) => setMfaCode(e.target.value)} placeholder="123456" maxLength={12} />
              </label>

              {enrollData && (
                <div style={{ padding: 12, background: "#11141a", borderRadius: 8, border: "1px solid #2b313c", fontSize: 12 }}>
                  {qrDataUrl && (
                    <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 10 }}>
                      <img
                        src={qrDataUrl}
                        alt="TOTP Authenticator QR Code"
                        width={140}
                        height={140}
                        style={{ borderRadius: 6, background: "#ffffff", padding: 4 }}
                      />
                      <div style={{ color: "var(--muted)", lineHeight: 1.5 }}>
                        Scan this QR code with Google Authenticator, Authy, or 1Password, then enter the 6-digit code below to activate MFA.
                      </div>
                    </div>
                  )}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <div><b>Manual Setup Key:</b> <code>{manualKey || "Not provided"}</code></div>
                    {manualKey && (
                      <button type="button" className="button quiet" onClick={() => void copyText("Setup key", manualKey)}>
                        <span>Copy Key</span>
                      </button>
                    )}
                  </div>
                  {otpauthUri && (
                    <div style={{ marginTop: 8 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                        <b>Authenticator URI (otpauth):</b>
                        <button type="button" className="button quiet" onClick={() => void copyText("OTPAuth URI", otpauthUri)}>
                          <span>Copy URI</span>
                        </button>
                      </div>
                      <div style={{ marginTop: 4, wordBreak: "break-all", color: "var(--muted)" }}>
                        {otpauthUri}
                      </div>
                    </div>
                  )}
                  {enrollData.expiresAt && (
                    <div style={{ marginTop: 6, color: "var(--muted)" }}>
                      Pending enrollment expires: {new Date(enrollData.expiresAt).toLocaleTimeString("en-IN")}
                    </div>
                  )}
                </div>
              )}

              {recoveryCodes && recoveryCodes.length > 0 && (
                <div style={{ padding: 12, background: "#11141a", borderRadius: 8, border: "1px solid #2b313c", fontSize: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <b>Backup Recovery Codes (save immediately):</b>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button type="button" className="button quiet" onClick={() => void copyText("Recovery codes", recoveryCodes.join("\n"))}>
                        <span>Copy All</span>
                      </button>
                      <button
                        type="button"
                        className="button quiet"
                        onClick={() => downloadBlobAsFile(new Blob([recoveryCodes.join("\n") + "\n"], { type: "text/plain" }), "stron-admin-recovery-codes.txt")}
                      >
                        <span>Download .txt</span>
                      </button>
                    </div>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 4, marginTop: 6 }}>
                    {recoveryCodes.map((c) => <code key={c}>{c}</code>)}
                  </div>
                </div>
              )}

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {!mfaEnabled ? (
                  <>
                    <button type="button" className="button primary" onClick={() => void handleStartEnroll()}>
                      <span>Start MFA Enrollment</span>
                    </button>
                    <button type="button" className="button default" onClick={() => void handleVerifyEnroll()}>
                      <span>Verify Enrollment Code</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" className="button default" onClick={() => void handleReenroll()}>
                      <span>Rotate Secret (Re-enroll)</span>
                    </button>
                    {enrollData && (
                      <button type="button" className="button primary" onClick={() => void handleVerifyEnroll()}>
                        <span>Verify New Authenticator Code</span>
                      </button>
                    )}
                    <button type="button" className="button default" onClick={() => void handleRegenerateCodes()}>
                      <span>Regenerate Recovery Codes</span>
                    </button>
                    <button type="button" className="button danger" onClick={() => void handleDisableMfa()}>
                      <span>Disable MFA</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </section>

          <section className="panel" style={{ marginTop: 14 }}>
            <div className="panel-head">
              <div>
                <div className="panel-title">Active Admin Sessions ({sessions.length})</div>
                <div className="panel-sub">Real refresh/access session tokens tracked in MongoDB</div>
              </div>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr><th>Session</th><th>IP Address</th><th>User Agent</th><th>Last Active</th><th style={{ textAlign: "right" }}>Action</th></tr>
                </thead>
                <tbody>
                  {sessions.map((s) => {
                    const sid = String(s.sessionId || "");
                    return (
                      <tr key={sid}>
                        <td><b>{sid.slice(0, 14)}</b> {s.isCurrent ? <span className="status">Current</span> : null}</td>
                        <td>{String(s.ipAddress || "—")}</td>
                        <td style={{ maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis" }}>{String(s.userAgent || "Browser")}</td>
                        <td>{s.lastActivityAt ? new Date(String(s.lastActivityAt)).toLocaleString("en-IN") : "—"}</td>
                        <td style={{ textAlign: "right" }}>
                          <button
                            type="button"
                            className="button danger"
                            onClick={() =>
                              void revokeOwnAdminSession(sid)
                                .then(() => loadSecurity())
                                .catch((e) => setToast({ tone: "danger", text: e instanceof Error ? e.message : "Failed" }))
                            }
                          >
                            <span>Revoke</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <div className="side-column">
          <section className="panel">
            <div className="panel-title">Rotate Admin Password</div>
            <div style={{ display: "grid", gap: 10, marginTop: 10 }}>
              <label style={{ fontSize: 12 }}>Current Password
                <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
              </label>
              <label style={{ fontSize: 12 }}>New Strong Password
                <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
              </label>
              <button type="button" className="button primary" onClick={() => void handleChangePassword()}>
                <span>Update Password</span>
              </button>
            </div>
          </section>

          <section className="panel" style={{ marginTop: 14 }}>
            <div className="panel-title">Recent Security & Audit Events</div>
            <div style={{ display: "grid", gap: 8, marginTop: 10 }}>
              {recentAudits.length === 0 ? (
                <div style={{ fontSize: 12, color: "var(--muted)" }}>No recent audit records loaded.</div>
              ) : (
                recentAudits.map((log, i) => (
                  <div className="info-row" key={String(log._id || i)}>
                    <span>{String(log.action || "Action")}</span>
                    <b>{String(log.adminEmail || "Admin")}</b>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
