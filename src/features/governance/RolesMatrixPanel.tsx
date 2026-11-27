import { useCallback, useEffect, useState } from "react";
import {
  fetchAdminRoles,
  hasAdminSession,
  updateAdminRolePermissions,
  type AdminRoleSummary,
} from "../../lib/adminApi";
import { StepUpMfaModal, useStepUpAction } from "./StepUpMfaModal";

export function RolesMatrixPanel() {
  const isLive = hasAdminSession();
  const [roles, setRoles] = useState<AdminRoleSummary[]>([]);
  const [allPerms, setAllPerms] = useState<string[]>([]);
  const [selectedRole, setSelectedRole] = useState<string>("OPS_ADMIN");
  const [draftPerms, setDraftPerms] = useState<string[]>([]);
  const [reason, setReason] = useState("Updated via admin console");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const { runWithStepUp, modalProps: stepUpModalProps } = useStepUpAction((text) =>
    setNotice({ tone: "danger", text }),
  );

  const loadRoles = useCallback(async () => {
    if (!hasAdminSession()) {
      setRoles([]);
      setAllPerms([]);
      return;
    }
    try {
      const res = await fetchAdminRoles();
      const loaded = res.roles || [];
      setRoles(loaded);
      setAllPerms(res.availablePermissions || []);
      const current = loaded.find((r) => r.role === selectedRole) || loaded[0];
      if (current) {
        setSelectedRole(current.role);
        setDraftPerms([...current.permissions]);
      }
    } catch (err) {
      setNotice({
        tone: "danger",
        text: err instanceof Error ? err.message : "Failed to load roles",
      });
    }
  }, [selectedRole]);

  useEffect(() => {
    void loadRoles();
  }, [loadRoles]);

  const activeSpec = roles.find((r) => r.role === selectedRole);

  const selectRoleCard = (roleObj: AdminRoleSummary) => {
    setSelectedRole(roleObj.role);
    setDraftPerms([...roleObj.permissions]);
    setNotice(null);
  };

  const togglePerm = (perm: string) => {
    if (activeSpec?.isProtected) return;
    setDraftPerms((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm],
    );
  };

  const publishChanges = async () => {
    if (!activeSpec || activeSpec.isProtected || !isLive) return;
    setNotice(null);
    await runWithStepUp(
      "ADMIN_ROLE_UPDATE",
      `Publish ${draftPerms.length} permissions for ${activeSpec.label}`,
      async (stepUpToken) => {
        setSaving(true);
        try {
          await updateAdminRolePermissions(
            activeSpec.role,
            draftPerms,
            reason.trim() || "Role matrix updated",
            stepUpToken,
          );
          setNotice({ tone: "success", text: `Saved ${draftPerms.length} permissions for ${activeSpec.label}.` });
          await loadRoles();
        } finally {
          setSaving(false);
        }
      },
      { confirmLabel: "Verify & Publish" },
    );
  };

  const permGroups = allPerms.reduce<Record<string, string[]>>((acc, perm) => {
    const [resource] = perm.split(":");
    if (!acc[resource]) acc[resource] = [];
    acc[resource].push(perm);
    return acc;
  }, {});

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Security · RBAC Matrix</div>
          <div className="page-title">Roles & Permissions</div>
          <div className="page-subtitle">
            {isLive
              ? "Live role permission matrix synchronized with Stron-Backend."
              : "Sign in to load and govern admin RBAC roles."}
          </div>
        </div>
        <button type="button" className="button default" onClick={() => void loadRoles()}>
          <span>Refresh roles</span>
        </button>
      </div>

      {notice && (
        <div className={`action-toast ${notice.tone}`} style={{ marginBottom: 14 }}>
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)}>✕</button>
        </div>
      )}

      {roles.length === 0 ? (
        <div className="panel" style={{ padding: 24, color: "var(--muted)", fontSize: 13 }}>
          {isLive ? "Loading roles..." : "Connect and sign in to view RBAC roles."}
        </div>
      ) : (
        <>
          <div className="role-cards">
            {roles.map((r) => (
              <button
                type="button"
                key={r.role}
                className={r.role === selectedRole ? "active" : ""}
                onClick={() => selectRoleCard(r)}
              >
                <b>{r.label}</b>
                <span>
                  {r.isProtected ? "All permissions (Locked)" : `${r.permissionCount} permissions`} · {r.memberCount} admins
                </span>
              </button>
            ))}
          </div>

          {activeSpec && (
            <section className="panel permission-panel">
              <div className="panel-head">
                <div>
                  <div className="panel-title">{activeSpec.label} ({activeSpec.role})</div>
                  <div className="panel-sub">{activeSpec.description}</div>
                </div>
                <span className={`status ${activeSpec.isProtected ? "good" : "warn"}`}>
                  <i />
                  {activeSpec.isProtected ? "Protected role" : `${draftPerms.length} assigned`}
                </span>
              </div>

              <table>
                <thead>
                  <tr>
                    <th>Domain</th>
                    <th>Permissions</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(permGroups).map(([resource, perms]) => (
                    <tr key={resource}>
                      <td><b style={{ textTransform: "capitalize" }}>{resource.replace(/_/g, " ")}</b></td>
                      <td>
                        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                          {perms.map((perm) => {
                            const checked = activeSpec.isProtected || draftPerms.includes(perm);
                            return (
                              <label
                                key={perm}
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 6,
                                  fontSize: 12,
                                  color: checked ? "#e5e7eb" : "var(--muted)",
                                  cursor: activeSpec.isProtected ? "not-allowed" : "pointer",
                                }}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={activeSpec.isProtected}
                                  onChange={() => togglePerm(perm)}
                                />
                                <span>{perm}</span>
                              </label>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {!activeSpec.isProtected && (
                <div style={{ display: "flex", gap: 10, marginTop: 14, flexWrap: "wrap", alignItems: "center" }}>
                  <input
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Audit reason for permission update..."
                    style={{ flex: 1, minWidth: 220, padding: "8px 10px", background: "#14161a", border: "1px solid #2b2f38", borderRadius: 8, color: "#fff", fontSize: 12 }}
                  />
                </div>
              )}

              <div className="permission-foot">
                <span>Changes are step-up guarded when MFA is active and sealed in AdminAuditLog.</span>
                {!activeSpec.isProtected && (
                  <button
                    type="button"
                    className="button primary"
                    onClick={() => void publishChanges()}
                  >
                    <span>{saving ? "Publishing..." : "Publish changes"}</span>
                  </button>
                )}
              </div>
            </section>
          )}
        </>
      )}
      <StepUpMfaModal {...stepUpModalProps} />
    </div>
  );
}
