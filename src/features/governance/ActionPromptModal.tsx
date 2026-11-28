import { useEffect, useState } from "react";
import {
  adjustWhatsappCredits,
  banUser,
  createChallengeMatch,
  createContentBanner,
  createExerciseItem,
  createOpsDispute,
  createOpsReportCase,
  createOpsSupportTicket,
  deleteUser,
  fetchChallengeDetails,
  fetchEntitlementTimeline,
  fetchUserDetails,
  generateIdempotencyKey,
  grantEntitlement,
  inviteAdminAccount,
  refundPayment,
  rejectEvent,
  releasePayout,
  restoreUser,
  revokeEntitlement,
  revokeImpersonation,
  revokeOtherOwnAdminSessions,
  revokeOwnAdminSession,
  runBatchPayouts,
  sendAdminTestNotification,
  startImpersonation,
  unbanUser,
  updateOpsDispute,
  updateOpsSupportTicket,
  verifyBankAccount,
} from "../../lib/adminApi";
import { StepUpMfaModal, useStepUpAction } from "./StepUpMfaModal";

export type LiveConsoleActionMode =
  | { kind: "inviteAdmin" }
  | { kind: "startImpersonation"; initialUid?: string }
  | { kind: "grantEntitlement"; initialUid?: string }
  | { kind: "revokeEntitlement"; initialUid?: string }
  | { kind: "entitlementTimeline"; userId: string }
  | { kind: "refundPayment"; paymentId?: string; label?: string }
  | { kind: "releasePayout"; payoutId: string; label?: string }
  | { kind: "runBatchPayouts" }
  | { kind: "verifyBankAccount"; bankId: string; label?: string }
  | { kind: "adjustCredits"; businessId?: string }
  | { kind: "createDispute" }
  | { kind: "updateDispute"; disputeId: string; label?: string }
  | { kind: "createTicket" }
  | { kind: "updateTicket"; ticketId: string; label?: string }
  | { kind: "createReportCase" }
  | { kind: "createChallenge" }
  | { kind: "challengeDetails"; challengeId: string; title?: string }
  | { kind: "createContentBanner" }
  | { kind: "createExercise" }
  | { kind: "sendTestPush" }
  | { kind: "restrictEntity"; entityType: string; entityId: string; entityName: string }
  | { kind: "revokeSession"; sessionId: string }
  | { kind: "revokeAllSessions" }
  | { kind: "revokeImpersonation"; id: string };

export function ActionPromptModal({
  mode,
  close,
  onCompleted,
}: {
  mode: LiveConsoleActionMode;
  close: () => void;
  onCompleted: (message: string) => void;
}) {
  const [fieldA, setFieldA] = useState(
    mode.kind === "startImpersonation" ||
      mode.kind === "grantEntitlement" ||
      mode.kind === "revokeEntitlement"
      ? mode.initialUid || ""
      : mode.kind === "adjustCredits"
        ? mode.businessId || ""
        : "",
  );
  const [fieldB, setFieldB] = useState("");
  const [fieldC, setFieldC] = useState(
    mode.kind === "inviteAdmin"
      ? "OPS_ADMIN"
      : mode.kind === "refundPayment"
        ? "event"
        : mode.kind === "verifyBankAccount"
          ? "business"
          : mode.kind === "adjustCredits"
            ? "CREDIT"
            : mode.kind === "grantEntitlement"
              ? "30"
              : mode.kind === "createChallenge"
                ? "face_off"
                : mode.kind === "createContentBanner"
                  ? "Announcement"
                  : mode.kind === "createExercise"
                    ? "strength"
                    : mode.kind === "createDispute"
                      ? "payment"
                      : mode.kind === "updateDispute"
                        ? "in_review"
                        : mode.kind === "updateTicket"
                          ? "resolved"
                          : mode.kind === "createReportCase"
                            ? "Fraud"
                            : mode.kind === "restrictEntity"
                              ? "suspend"
                              : "",
  );
  const [fieldD, setFieldD] = useState(mode.kind === "createExercise" ? "Barbell" : "");
  const [fieldE, setFieldE] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reconcileWarning, setReconcileWarning] = useState<string | null>(null);
  const [extraData, setExtraData] = useState<Record<string, unknown> | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState(() => generateIdempotencyKey(mode.kind));
  const { runWithStepUp, modalProps: stepUpModalProps } = useStepUpAction((msg) => setError(msg));

  useEffect(() => {
    setIdempotencyKey(generateIdempotencyKey(mode.kind));
    setReconcileWarning(null);
  }, [mode]);

  useEffect(() => {
    if (mode.kind === "entitlementTimeline") {
      fetchEntitlementTimeline(mode.userId)
        .then(setExtraData)
        .catch((err) => setError(err instanceof Error ? err.message : "Failed to load timeline"));
    } else if (mode.kind === "challengeDetails") {
      fetchChallengeDetails(mode.challengeId)
        .then(setExtraData)
        .catch((err) => setError(err instanceof Error ? err.message : "Failed to load challenge details"));
    } else if (
      mode.kind === "restrictEntity" &&
      /user|individual|account|trainer/i.test(mode.entityType) &&
      mode.entityId
    ) {
      fetchUserDetails(mode.entityId)
        .then((res) => setExtraData(res.user))
        .catch(() => {});
    }
  }, [mode]);

  const handleSubmit = async () => {
    if (mode.kind === "entitlementTimeline" || mode.kind === "challengeDetails") {
      close();
      return;
    }
    if (submitting) return;
    setError(null);
    setReconcileWarning(null);

    const executeStepUpProtected = (
      action: string,
      label: string,
      fn: (stepUpToken?: string) => Promise<string>,
    ) => {
      void runWithStepUp(action, label, async (stepUpToken) => {
        setSubmitting(true);
        try {
          const msg = await fn(stepUpToken);
          onCompleted(msg);
          close();
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : "Operation failed";
          if (/reconcil/i.test(errMsg)) {
            setReconcileWarning(errMsg);
          } else {
            setError(errMsg);
          }
        } finally {
          setSubmitting(false);
        }
      });
    };

    if (mode.kind === "startImpersonation") {
      executeStepUpProtected("IMPERSONATION_START", `Start impersonation for ${fieldA.trim()}`, async (stepUpToken) => {
        const res = await startImpersonation(fieldA.trim(), fieldB.trim(), 15, stepUpToken);
        return `Started read-only impersonation ${String((res.session as Record<string, unknown>)?.impersonationId || "")} for ${fieldA.trim()}.`;
      });
      return;
    }
    if (mode.kind === "revokeImpersonation") {
      executeStepUpProtected("IMPERSONATION_REVOKE", `Revoke impersonation ${mode.id}`, async (stepUpToken) => {
        await revokeImpersonation(mode.id, fieldB.trim() || "Ended from admin console", stepUpToken);
        return "Impersonation session revoked.";
      });
      return;
    }
    if (mode.kind === "refundPayment") {
      const targetPaymentId = (mode.paymentId || fieldE).trim();
      if (!targetPaymentId) {
        setError("Enter the Transaction / Payment ID to refund.");
        return;
      }
      executeStepUpProtected("FINANCE_REFUND", `Refund payment ${targetPaymentId}`, async (stepUpToken) => {
        const res = await refundPayment(
          targetPaymentId,
          fieldC === "gym_payment" ? "gym_payment" : "event",
          fieldB.trim() || "Refund approved via admin console",
          fieldA.trim() ? Number(fieldA.trim()) : undefined,
          { stepUpToken, idempotencyKey },
        );
        if (res?.status === "RECONCILE_REQUIRED" || res?.reconcileRequired) {
          throw new Error("RECONCILE_REQUIRED: Refund outcome from provider is pending verification. Do NOT blindly retry; inspect operation status.");
        }
        return `Refund processed for ${targetPaymentId}.`;
      });
      return;
    }
    if (mode.kind === "releasePayout") {
      executeStepUpProtected("FINANCE_PAYOUT_RELEASE", `Release payout ${mode.payoutId}`, async (stepUpToken) => {
        const res = await releasePayout(
          mode.payoutId,
          fieldA.trim() || `UTR_${Date.now()}`,
          fieldB.trim() || "Released via console",
          { stepUpToken, idempotencyKey },
        );
        if (res?.status === "RECONCILE_REQUIRED" || res?.reconcileRequired) {
          throw new Error("RECONCILE_REQUIRED: Payout outcome is awaiting reconciliation. Do NOT blindly retry.");
        }
        return `Payout ${mode.payoutId} released.`;
      });
      return;
    }
    if (mode.kind === "runBatchPayouts") {
      executeStepUpProtected("FINANCE_PAYOUT_BATCH", "Execute batch payouts", async (stepUpToken) => {
        const res = await runBatchPayouts(
          fieldB.trim() || "Scheduled batch payout",
          fieldA.trim() || "BATCH-UTR",
          { stepUpToken, idempotencyKey },
        );
        if (res?.status === "RECONCILE_REQUIRED" || res?.reconcileRequired) {
          throw new Error("RECONCILE_REQUIRED: One or more batch payouts require reconciliation. Do NOT blindly retry.");
        }
        return "Batch payout run executed.";
      });
      return;
    }
    if (mode.kind === "verifyBankAccount") {
      executeStepUpProtected("FINANCE_BANK_VERIFY", `Verify bank account ${mode.bankId}`, async (stepUpToken) => {
        await verifyBankAccount(
          mode.bankId,
          fieldC === "trainer" ? "trainer" : "business",
          fieldD === "FAILED" ? "FAILED" : "VERIFIED",
          fieldB.trim() || "Verified via admin console",
          { stepUpToken },
        );
        return `Bank account ${mode.bankId} updated.`;
      });
      return;
    }
    if (mode.kind === "restrictEntity" && /payment/i.test(mode.entityType)) {
      const reason = fieldB.trim() || "Action confirmed via admin console";
      executeStepUpProtected("FINANCE_REFUND", `Refund payment ${mode.entityId}`, async (stepUpToken) => {
        await refundPayment(mode.entityId, "event", reason, undefined, { stepUpToken, idempotencyKey });
        return `Payment ${mode.entityId} refunded.`;
      });
      return;
    }

    setSubmitting(true);
    try {
      let msg = "Action completed.";
      if (mode.kind === "inviteAdmin") {
        const res = await inviteAdminAccount({
          name: fieldA.trim(),
          email: fieldB.trim(),
          role: fieldC || "OPS_ADMIN",
        });
        msg = `Admin invite issued for ${fieldB.trim()} (${String(res.invitationId || "OK")}).`;
      } else if (mode.kind === "grantEntitlement") {
        await grantEntitlement(
          {
            userId: fieldA.trim(),
            ...(fieldE.trim() ? { businessId: fieldE.trim() } : {}),
            source: (fieldD === "promo" || fieldD === "support" ? fieldD : "complimentary"),
            days: Number(fieldC) || 30,
            reason: fieldB.trim() || "Admin console grant",
          },
          idempotencyKey,
        );
        msg = `Granted entitlement to ${fieldA.trim()}.`;
      } else if (mode.kind === "revokeEntitlement") {
        await revokeEntitlement(
          {
            userId: fieldA.trim(),
            ...(fieldE.trim() ? { businessId: fieldE.trim() } : {}),
            reason: fieldB.trim() || "Revoked via admin console",
          },
          idempotencyKey,
        );
        msg = `Revoked entitlement for ${fieldA.trim()}.`;
      } else if (mode.kind === "adjustCredits") {
        await adjustWhatsappCredits({
          businessId: fieldA.trim(),
          type: fieldC === "DEBIT" ? "DEBIT" : "CREDIT",
          amount: Number(fieldD) || 100,
          reason: fieldB.trim() || "Console credit adjustment",
        });
        msg = `Adjusted WhatsApp credits for ${fieldA.trim()}.`;
      } else if (mode.kind === "createDispute") {
        await createOpsDispute({
          type: fieldC || "payment",
          raisedByUid: fieldA.trim(),
          againstId: fieldD.trim() || "platform",
          description: fieldB.trim(),
        });
        msg = "Dispute case logged.";
      } else if (mode.kind === "updateDispute") {
        await updateOpsDispute(
          mode.disputeId,
          fieldC || "resolved",
          fieldB.trim() || "Updated via admin console",
        );
        msg = `Dispute ${mode.disputeId} marked ${fieldC}.`;
      } else if (mode.kind === "createTicket") {
        await createOpsSupportTicket({
          customerUid: fieldA.trim(),
          subject: fieldD.trim() || "Support inquiry",
          description: fieldB.trim(),
          priority: fieldC || "Medium",
        });
        msg = "Support ticket created.";
      } else if (mode.kind === "updateTicket") {
        await updateOpsSupportTicket(mode.ticketId, {
          status: fieldC || "resolved",
          ...(fieldA.trim() ? { assignedAdmin: fieldA.trim() } : {}),
          resolutionNote: fieldB.trim() || "Updated via admin console",
        });
        msg = `Ticket ${mode.ticketId} updated to ${fieldC}.`;
      } else if (mode.kind === "createReportCase") {
        await createOpsReportCase({
          category: (fieldC || "Fraud") as "Fraud" | "Event issue" | "Harassment" | "Review issue" | "Abuse" | "Other",
          reporterUid: fieldA.trim(),
          targetType: (fieldE || "user") as "user" | "business" | "event" | "post" | "review",
          targetId: fieldD.trim(),
          evidenceNotes: fieldB.trim(),
        });
        msg = "Trust & safety report case created.";
      } else if (mode.kind === "createChallenge") {
        const uids = fieldD
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        await createChallengeMatch({
          challengeType: fieldC === "king_of_hill" ? "king_of_hill" : "face_off",
          eventKey: fieldA.trim(),
          participantUids: uids,
          includeBot: true,
        });
        msg = `Created ${fieldC} challenge for event "${fieldA.trim()}".`;
      } else if (mode.kind === "createContentBanner") {
        await createContentBanner({
          title: fieldA.trim(),
          type: (fieldC || "Announcement") as "Banner" | "Announcement" | "Education" | "Promotion",
          audience: fieldD.trim() || "All users",
          status: fieldE === "published" ? "published" : "draft",
        });
        msg = `Created content item "${fieldA.trim()}".`;
      } else if (mode.kind === "createExercise") {
        await createExerciseItem({
          name: fieldA.trim(),
          category: fieldB.trim() || "Strength",
          muscleGroup: fieldE.trim() || "Full Body",
          equipment: fieldD.trim() || "Barbell",
          type: fieldC === "speed" ? "speed" : "strength",
        });
        msg = `Added exercise "${fieldA.trim()}" to library.`;
      } else if (mode.kind === "sendTestPush") {
        await sendAdminTestNotification({
          token: fieldA.trim(),
          title: fieldD.trim(),
          body: fieldB.trim(),
        });
        msg = "Test push notification dispatched via FCM.";
      } else if (mode.kind === "restrictEntity") {
        const reason = fieldB.trim() || "Action confirmed via admin console";
        if (/event/i.test(mode.entityType)) {
          await rejectEvent(mode.entityId, reason);
          msg = `Event "${mode.entityName}" rejected / unpublished.`;
        } else if (/payment/i.test(mode.entityType)) {
          await refundPayment(mode.entityId, "event", reason);
          msg = `Payment ${mode.entityId} refunded.`;
        } else if (fieldC === "restore") {
          await unbanUser(mode.entityId);
          msg = `Unbanned account "${mode.entityName}".`;
        } else if (fieldC === "restore_deleted") {
          await restoreUser(mode.entityId, reason);
          msg = `Restored soft-deleted account "${mode.entityName}".`;
        } else if (fieldC === "delete") {
          await deleteUser(mode.entityId);
          msg = `Deleted account "${mode.entityName}".`;
        } else {
          await banUser(mode.entityId, reason);
          msg = `Restricted / banned account "${mode.entityName}".`;
        }
      } else if (mode.kind === "revokeSession") {
        await revokeOwnAdminSession(mode.sessionId);
        msg = `Session ${mode.sessionId} revoked.`;
      } else if (mode.kind === "revokeAllSessions") {
        await revokeOtherOwnAdminSessions();
        msg = "Revoked all other admin sessions.";
      }
      onCompleted(msg);
      close();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Operation failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={close}>
      <div className="modal req-detail-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
        <div className="panel-head">
          <div>
            <div className="panel-title">
              {mode.kind === "inviteAdmin" ? "Invite Admin Account" :
               mode.kind === "startImpersonation" ? "Start Read-Only Impersonation" :
               mode.kind === "grantEntitlement" ? "Grant Subscription Entitlement" :
               mode.kind === "revokeEntitlement" ? "Revoke Subscription Entitlement" :
               mode.kind === "entitlementTimeline" ? `Entitlement Timeline (${mode.userId})` :
               mode.kind === "refundPayment" ? (mode.paymentId ? `Issue Refund (${mode.label || mode.paymentId})` : "Create Refund") :
               mode.kind === "releasePayout" ? `Release Payout (${mode.label || mode.payoutId})` :
               mode.kind === "runBatchPayouts" ? "Run Batch Payouts" :
               mode.kind === "verifyBankAccount" ? `Verify Bank Account (${mode.label || mode.bankId})` :
               mode.kind === "adjustCredits" ? "Adjust WhatsApp Credits" :
               mode.kind === "createDispute" ? "Create Dispute Case" :
               mode.kind === "updateDispute" ? `Update Dispute (${mode.label || mode.disputeId})` :
               mode.kind === "createTicket" ? "Create Support Ticket" :
               mode.kind === "updateTicket" ? `Update Support Ticket (${mode.label || mode.ticketId})` :
               mode.kind === "createReportCase" ? "Log Report Case" :
               mode.kind === "createChallenge" ? "Create Challenge Match" :
               mode.kind === "challengeDetails" ? `Challenge Details (${mode.title || mode.challengeId})` :
               mode.kind === "createContentBanner" ? "Create Content Banner" :
               mode.kind === "createExercise" ? "Add Library Exercise" :
               mode.kind === "sendTestPush" ? "Send Test Push Notification" :
               mode.kind === "restrictEntity" ? `Manage Restriction · ${mode.entityName}` :
               mode.kind === "revokeAllSessions" ? "Revoke Other Admin Sessions" :
               "Confirm Action"}
            </div>
            <div className="panel-sub">Executed directly on Stron-Backend & audited</div>
          </div>
          <button type="button" className="icon-button" onClick={close}>✕</button>
        </div>

        {error && <div style={{ color: "#f87171", fontSize: 12, marginTop: 10 }}>{error}</div>}
        {reconcileWarning && (
          <div style={{ color: "#fbbf24", background: "#2a200a", border: "1px solid #92400e", padding: 10, borderRadius: 8, fontSize: 12, marginTop: 10 }}>
            <b>Reconciliation Required:</b> {reconcileWarning}
          </div>
        )}

        <div style={{ display: "grid", gap: 10, marginTop: 12 }}>
          {mode.kind === "inviteAdmin" && (
            <>
              <label style={{ fontSize: 12 }}>Full Name<input value={fieldA} onChange={(e) => setFieldA(e.target.value)} placeholder="Priya Nair" /></label>
              <label style={{ fontSize: 12 }}>Email<input type="email" value={fieldB} onChange={(e) => setFieldB(e.target.value)} placeholder="priya@stron.app" /></label>
              <label style={{ fontSize: 12 }}>Role
                <select value={fieldC} onChange={(e) => setFieldC(e.target.value)}>
                  <option value="OPS_ADMIN">OPS_ADMIN</option>
                  <option value="EVENT_ADMIN">EVENT_ADMIN</option>
                  <option value="SUPPORT_ADMIN">SUPPORT_ADMIN</option>
                  <option value="FINANCE">FINANCE</option>
                  <option value="VERIFICATION_ADMIN">VERIFICATION_ADMIN</option>
                  <option value="MODERATOR">MODERATOR</option>
                </select>
              </label>
            </>
          )}

          {mode.kind === "startImpersonation" && (
            <>
              <label style={{ fontSize: 12 }}>Target User UID<input value={fieldA} onChange={(e) => setFieldA(e.target.value)} placeholder="User UID" /></label>
              <label style={{ fontSize: 12 }}>Audit Reason (min 5 chars)<input value={fieldB} onChange={(e) => setFieldB(e.target.value)} placeholder="Investigating support ticket..." /></label>
            </>
          )}

          {mode.kind === "grantEntitlement" && (
            <>
              <label style={{ fontSize: 12 }}>User UID<input value={fieldA} onChange={(e) => setFieldA(e.target.value)} placeholder="Target UID" /></label>
              <label style={{ fontSize: 12 }}>Source
                <select value={fieldD === "promo" || fieldD === "support" ? fieldD : "complimentary"} onChange={(e) => setFieldD(e.target.value)}>
                  <option value="complimentary">complimentary</option>
                  <option value="promo">promo</option>
                  <option value="support">support</option>
                </select>
              </label>
              <label style={{ fontSize: 12 }}>Business ID (optional)<input value={fieldE} onChange={(e) => setFieldE(e.target.value)} placeholder="Optional business _id" /></label>
              <label style={{ fontSize: 12 }}>Days (1–3650)<input type="number" min={1} max={3650} value={fieldC} onChange={(e) => setFieldC(e.target.value)} /></label>
              <label style={{ fontSize: 12 }}>Reason<input value={fieldB} onChange={(e) => setFieldB(e.target.value)} placeholder="Customer goodwill grant" /></label>
            </>
          )}

          {mode.kind === "revokeEntitlement" && (
            <>
              <label style={{ fontSize: 12 }}>User UID<input value={fieldA} onChange={(e) => setFieldA(e.target.value)} placeholder="Target UID" /></label>
              <label style={{ fontSize: 12 }}>Business ID (optional)<input value={fieldE} onChange={(e) => setFieldE(e.target.value)} placeholder="Optional business _id" /></label>
              <label style={{ fontSize: 12 }}>Reason<input value={fieldB} onChange={(e) => setFieldB(e.target.value)} placeholder="Chargeback / policy violation" /></label>
            </>
          )}

          {(mode.kind === "entitlementTimeline" || mode.kind === "challengeDetails") && (
            <div style={{ maxHeight: 280, overflowY: "auto", fontSize: 12 }}>
              <pre style={{ whiteSpace: "pre-wrap", color: "#cbd5e1", background: "#11141a", padding: 10, borderRadius: 8 }}>
                {extraData ? JSON.stringify(extraData, null, 2) : "Loading live details from Stron-Backend..."}
              </pre>
            </div>
          )}

          {mode.kind === "refundPayment" && (
            <>
              {!mode.paymentId && (
                <label style={{ fontSize: 12 }}>Payment / Transaction ID
                  <input value={fieldE} onChange={(e) => setFieldE(e.target.value)} placeholder="Mongo Transaction or Payment _id" />
                </label>
              )}
              <label style={{ fontSize: 12 }}>Payment Source
                <select value={fieldC} onChange={(e) => setFieldC(e.target.value)}>
                  <option value="event">event</option>
                  <option value="gym_payment">gym_payment</option>
                </select>
              </label>
              <label style={{ fontSize: 12 }}>Partial Amount (optional)<input type="number" value={fieldA} onChange={(e) => setFieldA(e.target.value)} placeholder="Full amount if empty" /></label>
              <label style={{ fontSize: 12 }}>Refund Reason<input value={fieldB} onChange={(e) => setFieldB(e.target.value)} placeholder="Duplicate payment / user cancellation" /></label>
            </>
          )}

          {(mode.kind === "releasePayout" || mode.kind === "runBatchPayouts") && (
            <>
              <label style={{ fontSize: 12 }}>UTR / Release Reference<input value={fieldA} onChange={(e) => setFieldA(e.target.value)} placeholder="UTR_123456" /></label>
              <label style={{ fontSize: 12 }}>Reason<input value={fieldB} onChange={(e) => setFieldB(e.target.value)} placeholder="Approved payout release" /></label>
            </>
          )}

          {mode.kind === "verifyBankAccount" && (
            <>
              <label style={{ fontSize: 12 }}>Owner Type
                <select value={fieldC} onChange={(e) => setFieldC(e.target.value)}>
                  <option value="business">business</option>
                  <option value="trainer">trainer</option>
                </select>
              </label>
              <label style={{ fontSize: 12 }}>Decision
                <select value={fieldD || "VERIFIED"} onChange={(e) => setFieldD(e.target.value)}>
                  <option value="VERIFIED">VERIFIED</option>
                  <option value="FAILED">FAILED</option>
                </select>
              </label>
              <label style={{ fontSize: 12 }}>Verification Note<input value={fieldB} onChange={(e) => setFieldB(e.target.value)} placeholder="Matched penny-drop & PAN" /></label>
            </>
          )}

          {mode.kind === "adjustCredits" && (
            <>
              <label style={{ fontSize: 12 }}>Business ID<input value={fieldA} onChange={(e) => setFieldA(e.target.value)} placeholder="Mongo Business _id" /></label>
              <label style={{ fontSize: 12 }}>Type
                <select value={fieldC} onChange={(e) => setFieldC(e.target.value)}>
                  <option value="CREDIT">CREDIT</option>
                  <option value="DEBIT">DEBIT</option>
                </select>
              </label>
              <label style={{ fontSize: 12 }}>Credits<input type="number" value={fieldD} onChange={(e) => setFieldD(e.target.value)} placeholder="100" /></label>
              <label style={{ fontSize: 12 }}>Reason<input value={fieldB} onChange={(e) => setFieldB(e.target.value)} placeholder="Onboarding bonus credits" /></label>
            </>
          )}

          {mode.kind === "createDispute" && (
            <>
              <label style={{ fontSize: 12 }}>Raised By UID<input value={fieldA} onChange={(e) => setFieldA(e.target.value)} placeholder="User UID" /></label>
              <label style={{ fontSize: 12 }}>Against ID<input value={fieldD} onChange={(e) => setFieldD(e.target.value)} placeholder="Business / Trainer ID" /></label>
              <label style={{ fontSize: 12 }}>Type
                <select value={fieldC || "payment"} onChange={(e) => setFieldC(e.target.value)}>
                  <option value="payment">payment</option>
                  <option value="partnership_split">partnership_split</option>
                  <option value="service">service</option>
                  <option value="messaging_consent">messaging_consent</option>
                </select>
              </label>
              <label style={{ fontSize: 12 }}>Description<textarea value={fieldB} onChange={(e) => setFieldB(e.target.value)} placeholder="Dispute details..." /></label>
            </>
          )}

          {mode.kind === "updateDispute" && (
            <>
              <label style={{ fontSize: 12 }}>Next Status
                <select value={fieldC} onChange={(e) => setFieldC(e.target.value)}>
                  <option value="in_review">in_review</option>
                  <option value="escalated">escalated</option>
                  <option value="resolved">resolved</option>
                </select>
              </label>
              <label style={{ fontSize: 12 }}>Resolution Note<textarea value={fieldB} onChange={(e) => setFieldB(e.target.value)} placeholder="Reviewed payment gateway logs..." /></label>
            </>
          )}

          {mode.kind === "createTicket" && (
            <>
              <label style={{ fontSize: 12 }}>Customer UID<input value={fieldA} onChange={(e) => setFieldA(e.target.value)} placeholder="User UID" /></label>
              <label style={{ fontSize: 12 }}>Subject<input value={fieldD} onChange={(e) => setFieldD(e.target.value)} placeholder="Issue summary" /></label>
              <label style={{ fontSize: 12 }}>Priority
                <select value={fieldC || "Medium"} onChange={(e) => setFieldC(e.target.value)}>
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Critical">Critical</option>
                </select>
              </label>
              <label style={{ fontSize: 12 }}>Description<textarea value={fieldB} onChange={(e) => setFieldB(e.target.value)} placeholder="Ticket details..." /></label>
            </>
          )}

          {mode.kind === "updateTicket" && (
            <>
              <label style={{ fontSize: 12 }}>Status
                <select value={fieldC} onChange={(e) => setFieldC(e.target.value)}>
                  <option value="pending">pending</option>
                  <option value="escalated">escalated</option>
                  <option value="resolved">resolved</option>
                </select>
              </label>
              <label style={{ fontSize: 12 }}>Assignee Email (optional)<input value={fieldA} onChange={(e) => setFieldA(e.target.value)} placeholder="ops@stron.app" /></label>
              <label style={{ fontSize: 12 }}>Resolution Note<textarea value={fieldB} onChange={(e) => setFieldB(e.target.value)} placeholder="Customer issue resolved" /></label>
            </>
          )}

          {mode.kind === "createReportCase" && (
            <>
              <label style={{ fontSize: 12 }}>Category
                <select value={fieldC} onChange={(e) => setFieldC(e.target.value)}>
                  <option value="Fraud">Fraud</option>
                  <option value="Event issue">Event issue</option>
                  <option value="Harassment">Harassment</option>
                  <option value="Review issue">Review issue</option>
                  <option value="Abuse">Abuse</option>
                  <option value="Other">Other</option>
                </select>
              </label>
              <label style={{ fontSize: 12 }}>Reporter UID<input value={fieldA} onChange={(e) => setFieldA(e.target.value)} placeholder="Reporter UID" /></label>
              <label style={{ fontSize: 12 }}>Target Type
                <select value={fieldE || "user"} onChange={(e) => setFieldE(e.target.value)}>
                  <option value="user">user</option>
                  <option value="business">business</option>
                  <option value="event">event</option>
                  <option value="post">post</option>
                  <option value="review">review</option>
                </select>
              </label>
              <label style={{ fontSize: 12 }}>Target ID<input value={fieldD} onChange={(e) => setFieldD(e.target.value)} placeholder="Target ID" /></label>
              <label style={{ fontSize: 12 }}>Evidence Notes<textarea value={fieldB} onChange={(e) => setFieldB(e.target.value)} /></label>
            </>
          )}

          {mode.kind === "createChallenge" && (
            <>
              <label style={{ fontSize: 12 }}>Challenge Mode
                <select value={fieldC} onChange={(e) => setFieldC(e.target.value)}>
                  <option value="face_off">1v1 Face-Off</option>
                  <option value="king_of_hill">King of the Hill</option>
                </select>
              </label>
              <label style={{ fontSize: 12 }}>Event Key<input value={fieldA} onChange={(e) => setFieldA(e.target.value)} placeholder="stron-weekly-faceoff" /></label>
              <label style={{ fontSize: 12 }}>Participant UIDs (comma-separated)<input value={fieldD} onChange={(e) => setFieldD(e.target.value)} placeholder="uid1, uid2" /></label>
            </>
          )}

          {mode.kind === "createContentBanner" && (
            <>
              <label style={{ fontSize: 12 }}>Title<input value={fieldA} onChange={(e) => setFieldA(e.target.value)} placeholder="Summer Run Challenge Banner" /></label>
              <label style={{ fontSize: 12 }}>Type
                <select value={fieldC} onChange={(e) => setFieldC(e.target.value)}>
                  <option value="Announcement">Announcement</option>
                  <option value="Banner">Banner</option>
                  <option value="Education">Education</option>
                  <option value="Promotion">Promotion</option>
                </select>
              </label>
              <label style={{ fontSize: 12 }}>Audience<input value={fieldD} onChange={(e) => setFieldD(e.target.value)} placeholder="All users" /></label>
              <label style={{ fontSize: 12 }}>Initial Status
                <select value={fieldE || "published"} onChange={(e) => setFieldE(e.target.value)}>
                  <option value="published">published</option>
                  <option value="draft">draft</option>
                  <option value="scheduled">scheduled</option>
                </select>
              </label>
            </>
          )}

          {mode.kind === "createExercise" && (
            <>
              <label style={{ fontSize: 12 }}>Exercise Name<input value={fieldA} onChange={(e) => setFieldA(e.target.value)} placeholder="Bulgarian Split Squat" /></label>
              <label style={{ fontSize: 12 }}>Type
                <select value={fieldC} onChange={(e) => setFieldC(e.target.value)}>
                  <option value="strength">strength</option>
                  <option value="speed">speed</option>
                </select>
              </label>
              <label style={{ fontSize: 12 }}>Category<input value={fieldB} onChange={(e) => setFieldB(e.target.value)} placeholder="Lower Body" /></label>
              <label style={{ fontSize: 12 }}>Muscle Group<input value={fieldE} onChange={(e) => setFieldE(e.target.value)} placeholder="Quads" /></label>
              <label style={{ fontSize: 12 }}>Equipment<input value={fieldD} onChange={(e) => setFieldD(e.target.value)} placeholder="Dumbbell" /></label>
            </>
          )}

          {mode.kind === "sendTestPush" && (
            <>
              <label style={{ fontSize: 12 }}>FCM Device Token<input value={fieldA} onChange={(e) => setFieldA(e.target.value)} placeholder="Target FCM push token" /></label>
              <label style={{ fontSize: 12 }}>Title<input value={fieldD} onChange={(e) => setFieldD(e.target.value)} placeholder="STRON Test Push" /></label>
              <label style={{ fontSize: 12 }}>Body<textarea value={fieldB} onChange={(e) => setFieldB(e.target.value)} placeholder="Notification payload..." /></label>
            </>
          )}

          {mode.kind === "restrictEntity" && (
            <>
              {extraData && (
                <div style={{ fontSize: 11, padding: 8, background: "#11141a", borderRadius: 6, color: "var(--muted)" }}>
                  Live Account: <b>{String(extraData.username || extraData.email || mode.entityId)}</b> · Blocked: {extraData.isBlocked ? "Yes" : "No"}
                </div>
              )}
              <label style={{ fontSize: 12 }}>Action
                <select value={fieldC} onChange={(e) => setFieldC(e.target.value)}>
                  <option value="suspend">Suspend / Block user</option>
                  <option value="restore">Unban user account</option>
                  <option value="restore_deleted">Restore deleted user account</option>
                  <option value="delete">Delete profile permanently</option>
                </select>
              </label>
              <label style={{ fontSize: 12 }}>Reason / Justification
                <textarea value={fieldB} onChange={(e) => setFieldB(e.target.value)} placeholder="Clear operational reason recorded in AuditLog" />
              </label>
            </>
          )}

          {(mode.kind === "revokeImpersonation" || mode.kind === "revokeSession" || mode.kind === "revokeAllSessions") && (
            <p style={{ fontSize: 13, color: "var(--muted)" }}>
              This will immediately revoke the active privileged session on the backend and write an audit log entry.
            </p>
          )}
        </div>

        <div className="req-detail-footer" style={{ marginTop: 16 }}>
          <button type="button" className="button default" onClick={close} disabled={submitting}><span>Cancel</span></button>
          <button type="button" className="button primary" onClick={() => void handleSubmit()} disabled={submitting}>
            <span>{mode.kind === "entitlementTimeline" || mode.kind === "challengeDetails" ? "Close" : submitting ? "Executing..." : "Confirm & Execute"}</span>
          </button>
        </div>
      </div>
      <StepUpMfaModal {...stepUpModalProps} />
    </div>
  );
}
