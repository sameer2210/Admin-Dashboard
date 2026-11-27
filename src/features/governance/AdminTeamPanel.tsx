import { useCallback, useEffect, useState } from "react";
import {
  deleteAdminAccount,
  fetchAdminById,
  fetchAdminInvitations,
  fetchAdminTeam,
  fetchTargetAdminSessions,
  hasAdminSession,
  inviteAdminAccount,
  resendAdminInvitation,
  resetTargetAdminMfa,
  resetTargetAdminPassword,
  revokeAdminInvitation,
  revokeTargetAdminSession,
  updateAdminAccountRole,
  updateAdminAccountStatus,
} from "../../lib/adminApi";
import { StepUpMfaModal, useStepUpAction } from "./StepUpMfaModal";

const ADMIN_ROLE_OPTIONS = [
  "SUPER_ADMIN",
  "OPS_ADMIN",
  "EVENT_ADMIN",
  "SUPPORT_ADMIN",
  "FINANCE",
  "VERIFICATION_ADMIN",
  "MODERATOR",
] as const;

export function AdminTeamPanel() {
  const isLive = hasAdminSession();
  const [tab, setTab] = useState<"admins" | "invitations">("admins");
  const [query, setQuery] = useState("");
  const [admins, setAdmins] = useState<Array<Record<string, unknown>>>([]);
  const [invitations, setInvitations] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<string>("OPS_ADMIN");

  const [selectedSessionsAdmin, setSelectedSessionsAdmin] = useState<{
    id: string;
    name: string;
    sessions: Array<Record<string, unknown>>;
  } | null>(null);

  const [roleModal, setRoleModal] = useState<{ id: string; name: string; role: string } | null>(null);
  const [detailAdmin, setDetailAdmin] = useState<{ admin: Record<string, unknown>; activeSessionCount?: number } | null>(null);
  const { runWithStepUp, modalProps: stepUpModalProps } = useStepUpAction((text) =>
    setToast({ tone: "danger", text }),
  );

  const loadData = useCallback(async () => {
    if (!hasAdminSession()) {
      setAdmins([]);
      setInvitations([]);
      return;
    }
    setLoading(true);
    try {
      const [teamRes, invRes] = await Promise.all([
        fetchAdminTeam({ q: query || undefined, limit: 50 }),
        fetchAdminInvitations().catch(() => ({ invitations: [] })),
      ]);
      setAdmins(teamRes.admins || []);
      setInvitations(invRes.invitations || []);
    } catch (err) {
      setToast({
        tone: "danger",
        text: err instanceof Error ? err.message : "Failed to load admin team",
      });
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSendInvite = async () => {
    if (!inviteName.trim() || !inviteEmail.trim()) return;
    try {
      const res = await inviteAdminAccount({
        name: inviteName.trim(),
        email: inviteEmail.trim(),
        role: inviteRole,
      });
      setInviteOpen(false);
      setInviteName("");
      setInviteEmail("");
      setToast({
        tone: "success",
        text: `Invitation sent (${String(res.invitationId || "issued")}).`,
      });
      await loadData();
    } catch (err) {
      setToast({
        tone: "danger",
        text: err instanceof Error ? err.message : "Failed to invite admin",
      });
    }
  };

  const openSessionsModal = async (admin: Record<string, unknown>) => {
    const id = String(admin._id || admin.id || "");
    if (!id) return;
    try {
      const res = await fetchTargetAdminSessions(id);
      setSelectedSessionsAdmin({
        id,
        name: String(admin.name || admin.email || id),
        sessions: res.sessions || [],
      });
    } catch (err) {
      setToast({
        tone: "danger",
        text: err instanceof Error ? err.message : "Failed to fetch sessions",
      });
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Governance & Team</div>
          <div className="page-title">Admin Team & Invitations</div>
          <div className="page-subtitle">
            Manage privileged administrator accounts, role assignments, invitations, MFA resets, and active sessions.
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" className="button default" onClick={() => void loadData()}>
            <span>Refresh</span>
          </button>
          {isLive && (
            <button type="button" className="button primary" onClick={() => setInviteOpen(true)}>
              <span>+ Invite Admin</span>
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div className={`action-toast ${toast.tone}`} style={{ marginBottom: 12 }}>
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)}>✕</button>
        </div>
      )}

      <div className="tabs" style={{ marginBottom: 14 }}>
        <button
          type="button"
          className={tab === "admins" ? "active" : ""}
          onClick={() => setTab("admins")}
        >
          Admin Accounts ({admins.length})
        </button>
        <button
          type="button"
          className={tab === "invitations" ? "active" : ""}
          onClick={() => setTab("invitations")}
        >
          Invitations ({invitations.length})
        </button>
      </div>

      {tab === "admins" && (
        <div className="table-panel">
          <div className="table-tools">
            <div className="search-field">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search admin name or email..."
              />
            </div>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Admin</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>MFA</th>
                  <th>Last Login</th>
                  <th style={{ textAlign: "right" }}>Lifecycle Actions</th>
                </tr>
              </thead>
              <tbody>
                {admins.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: "center", padding: 20, color: "var(--muted)" }}>
                      {loading ? "Loading admins..." : isLive ? "No admins matched." : "Sign in as Super Admin to manage team."}
                    </td>
                  </tr>
                ) : (
                  admins.map((a) => {
                    const id = String(a._id || a.id || "");
                    const name = String(a.name || a.email || "Admin");
                    const email = String(a.email || "");
                    const role = String(a.role || "OPS_ADMIN");
                    const active = a.isActive !== false;
                    return (
                      <tr key={id || email}>
                        <td>
                          <b>{name}</b>
                          <div style={{ fontSize: 11, color: "var(--muted)" }}>{email}</div>
                        </td>
                        <td><span className="status">{role}</span></td>
                        <td><span className="status">{active ? "Active" : "Suspended"}</span></td>
                        <td><span className="status">{a.mfaEnabled ? "Enabled" : "Unenrolled"}</span></td>
                        <td>{a.lastLoginAt ? new Date(String(a.lastLoginAt)).toLocaleDateString("en-IN") : "—"}</td>
                        <td style={{ textAlign: "right" }}>
                          <div className="row-actions" style={{ justifyContent: "flex-end", gap: 6, flexWrap: "wrap" }}>
                            <button
                              type="button"
                              className="button quiet"
                              onClick={() =>
                                void fetchAdminById(id)
                                  .then((res) => setDetailAdmin(res))
                                  .catch((e) => setToast({ tone: "danger", text: e instanceof Error ? e.message : "Failed to load admin details" }))
                              }
                            >
                              <span>Details</span>
                            </button>
                            <button
                              type="button"
                              className="button quiet"
                              onClick={() => setRoleModal({ id, name, role })}
                            >
                              <span>Role</span>
                            </button>
                            <button
                              type="button"
                              className="button quiet"
                              onClick={() =>
                                void runWithStepUp(
                                  "ADMIN_STATUS_UPDATE",
                                  `${active ? "Suspend" : "Activate"} ${name}`,
                                  async (tok) => {
                                    await updateAdminAccountStatus(id, !active, "Toggled via Admin Team panel", tok);
                                    setToast({ tone: "success", text: `${name} ${!active ? "activated" : "suspended"}.` });
                                    await loadData();
                                  },
                                )
                              }
                            >
                              <span>{active ? "Suspend" : "Activate"}</span>
                            </button>
                            <button
                              type="button"
                              className="button quiet"
                              onClick={() =>
                                void runWithStepUp(
                                  "ADMIN_PASSWORD_RESET",
                                  `Force Password Reset for ${name}`,
                                  async (tok) => {
                                    const res = await resetTargetAdminPassword(id, tok);
                                    setToast({
                                      tone: "success",
                                      text: `Password reset issued for ${email}${res.resetToken ? ` · Token: ${res.resetToken}` : ""}`,
                                    });
                                  },
                                )
                              }
                            >
                              <span>Reset Pwd</span>
                            </button>
                            <button
                              type="button"
                              className="button quiet"
                              onClick={() =>
                                void runWithStepUp(
                                  "ADMIN_MFA_RESET",
                                  `Reset MFA for ${name}`,
                                  async (tok) => {
                                    await resetTargetAdminMfa(id, "Reset via Super Admin console", tok);
                                    setToast({ tone: "success", text: `MFA reset for ${name}.` });
                                    await loadData();
                                  },
                                )
                              }
                            >
                              <span>Reset MFA</span>
                            </button>
                            <button
                              type="button"
                              className="button quiet"
                              onClick={() => void openSessionsModal(a)}
                            >
                              <span>Sessions</span>
                            </button>
                            <button
                              type="button"
                              className="button danger"
                              onClick={() =>
                                void runWithStepUp(
                                  "ADMIN_DELETE",
                                  `Delete ${name}`,
                                  async (tok) => {
                                    await deleteAdminAccount(id, "Removed via Admin Team panel", tok);
                                    setToast({ tone: "success", text: `Removed admin ${name}.` });
                                    await loadData();
                                  },
                                )
                              }
                            >
                              <span>Delete</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "invitations" && (
        <div className="table-panel">
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Invitee</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Expires</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {invitations.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: "center", padding: 20, color: "var(--muted)" }}>
                      No admin invitations found.
                    </td>
                  </tr>
                ) : (
                  invitations.map((inv) => {
                    const id = String(inv._id || inv.id || "");
                    const status = String(inv.status || "pending");
                    return (
                      <tr key={id}>
                        <td>
                          <b>{String(inv.name || "Invitee")}</b>
                          <div style={{ fontSize: 11, color: "var(--muted)" }}>{String(inv.email || "")}</div>
                        </td>
                        <td><span className="status">{String(inv.role || "OPS_ADMIN")}</span></td>
                        <td><span className="status">{status}</span></td>
                        <td>{inv.expiresAt ? new Date(String(inv.expiresAt)).toLocaleDateString("en-IN") : "—"}</td>
                        <td style={{ textAlign: "right" }}>
                          <div className="row-actions" style={{ justifyContent: "flex-end", gap: 6 }}>
                            {status === "pending" && (
                              <>
                                <button
                                  type="button"
                                  className="button quiet"
                                  onClick={() =>
                                    void resendAdminInvitation(id)
                                      .then(() => {
                                        setToast({ tone: "success", text: "Invitation resent." });
                                        void loadData();
                                      })
                                      .catch((e) =>
                                        setToast({ tone: "danger", text: e instanceof Error ? e.message : "Failed" }),
                                      )
                                  }
                                >
                                  <span>Resend</span>
                                </button>
                                <button
                                  type="button"
                                  className="button danger"
                                  onClick={() =>
                                    void revokeAdminInvitation(id)
                                      .then(() => {
                                        setToast({ tone: "success", text: "Invitation revoked." });
                                        void loadData();
                                      })
                                      .catch((e) =>
                                        setToast({ tone: "danger", text: e instanceof Error ? e.message : "Failed" }),
                                      )
                                  }
                                >
                                  <span>Revoke</span>
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {inviteOpen && (
        <div className="modal-backdrop" onClick={() => setInviteOpen(false)}>
          <div className="modal req-detail-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div className="panel-head">
              <div><div className="panel-title">Invite New Admin</div></div>
              <button type="button" className="icon-button" onClick={() => setInviteOpen(false)}>✕</button>
            </div>
            <div style={{ display: "grid", gap: 10, marginTop: 12 }}>
              <label style={{ fontSize: 12 }}>Name<input value={inviteName} onChange={(e) => setInviteName(e.target.value)} placeholder="Priya Nair" /></label>
              <label style={{ fontSize: 12 }}>Email<input type="email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="priya@stron.app" /></label>
              <label style={{ fontSize: 12 }}>Role
                <select value={inviteRole} onChange={(e) => setInviteRole(e.target.value)}>
                  {ADMIN_ROLE_OPTIONS.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </label>
            </div>
            <div className="req-detail-footer" style={{ marginTop: 14 }}>
              <button type="button" className="button default" onClick={() => setInviteOpen(false)}><span>Cancel</span></button>
              <button type="button" className="button primary" onClick={() => void handleSendInvite()}><span>Send Invite</span></button>
            </div>
          </div>
        </div>
      )}

      {roleModal && (
        <div className="modal-backdrop" onClick={() => setRoleModal(null)}>
          <div className="modal req-detail-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div className="panel-head">
              <div><div className="panel-title">Change Role · {roleModal.name}</div></div>
              <button type="button" className="icon-button" onClick={() => setRoleModal(null)}>✕</button>
            </div>
            <div style={{ marginTop: 12 }}>
              <label style={{ fontSize: 12 }}>New Role
                <select value={roleModal.role} onChange={(e) => setRoleModal({ ...roleModal, role: e.target.value })}>
                  {ADMIN_ROLE_OPTIONS.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </label>
            </div>
            <div className="req-detail-footer" style={{ marginTop: 14 }}>
              <button type="button" className="button default" onClick={() => setRoleModal(null)}><span>Cancel</span></button>
              <button
                type="button"
                className="button primary"
                onClick={() => {
                  const target = roleModal;
                  setRoleModal(null);
                  void runWithStepUp("ADMIN_ROLE_UPDATE", `Update role for ${target.name}`, async (tok) => {
                    await updateAdminAccountRole(target.id, target.role, "Updated from Admin Team panel", tok);
                    setToast({ tone: "success", text: `Updated ${target.name} to ${target.role}.` });
                    await loadData();
                  });
                }}
              >
                <span>Update Role</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedSessionsAdmin && (
        <div className="modal-backdrop" onClick={() => setSelectedSessionsAdmin(null)}>
          <div className="modal req-detail-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 620 }}>
            <div className="panel-head">
              <div><div className="panel-title">Sessions · {selectedSessionsAdmin.name}</div></div>
              <button type="button" className="icon-button" onClick={() => setSelectedSessionsAdmin(null)}>✕</button>
            </div>
            <div style={{ marginTop: 12, maxHeight: 320, overflowY: "auto" }}>
              {selectedSessionsAdmin.sessions.length === 0 ? (
                <div style={{ fontSize: 13, color: "var(--muted)" }}>No active sessions found.</div>
              ) : (
                selectedSessionsAdmin.sessions.map((s) => {
                  const sid = String(s.sessionId || "");
                  return (
                    <div key={sid} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderBottom: "1px solid #222630" }}>
                      <div>
                        <b style={{ fontSize: 12 }}>{sid.slice(0, 14)} · {String(s.ipAddress || "—")}</b>
                        <div style={{ fontSize: 11, color: "var(--muted)" }}>{String(s.userAgent || "Admin client")}</div>
                      </div>
                      <button
                        type="button"
                        className="button danger"
                        onClick={() =>
                          void revokeTargetAdminSession(selectedSessionsAdmin.id, sid)
                            .then(() => openSessionsModal({ _id: selectedSessionsAdmin.id, name: selectedSessionsAdmin.name }))
                            .catch((e) => setToast({ tone: "danger", text: e instanceof Error ? e.message : "Failed" }))
                        }
                      >
                        <span>Revoke</span>
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {detailAdmin && (
        <div className="modal-backdrop" onClick={() => setDetailAdmin(null)}>
          <div className="modal req-detail-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 520 }}>
            <div className="panel-head">
              <div>
                <div className="panel-title">Admin Profile · {String(detailAdmin.admin?.name || detailAdmin.admin?.email || "Admin")}</div>
                <div className="panel-sub">{String(detailAdmin.admin?.email || "")}</div>
              </div>
              <button type="button" className="icon-button" onClick={() => setDetailAdmin(null)}>✕</button>
            </div>
            <div style={{ display: "grid", gap: 8, marginTop: 12, fontSize: 13 }}>
              <div className="info-row"><span>Role</span><b>{String(detailAdmin.admin?.role || "—")}</b></div>
              <div className="info-row"><span>Status</span><b>{detailAdmin.admin?.isActive === false ? "Suspended" : "Active"}</b></div>
              <div className="info-row"><span>MFA</span><b>{detailAdmin.admin?.mfaEnabled ? "Enabled" : "Not enrolled"}</b></div>
              <div className="info-row"><span>Active Sessions</span><b>{String(detailAdmin.activeSessionCount ?? 0)}</b></div>
              <div className="info-row"><span>Invited By</span><b>{String(detailAdmin.admin?.invitedBy || "system")}</b></div>
            </div>
            <div className="req-detail-footer" style={{ marginTop: 14 }}>
              <button type="button" className="button primary" onClick={() => setDetailAdmin(null)}><span>Close</span></button>
            </div>
          </div>
        </div>
      )}

      <StepUpMfaModal {...stepUpModalProps} />
    </div>
  );
}
