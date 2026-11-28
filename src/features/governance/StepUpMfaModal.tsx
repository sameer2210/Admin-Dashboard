import { useCallback, useState } from "react";
import { initiateStepUpChallenge, verifyStepUpChallenge } from "../../lib/adminApi";

interface PendingStepUp {
  label: string;
  confirmLabel: string;
  challengeToken: string;
  onToken: (stepUpToken?: string) => Promise<void>;
}

export interface StepUpMfaModalProps {
  pending: { label: string; confirmLabel: string } | null;
  code: string;
  submitting: boolean;
  error: string | null;
  onChangeCode: (value: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Coordinates an MFA step-up challenge flow and returns modal props for `<StepUpMfaModal />`. */
export function useStepUpAction(onError?: (message: string) => void) {
  const [pending, setPending] = useState<PendingStepUp | null>(null);
  const [code, setCode] = useState("");
  const [initiating, setInitiating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cancel = useCallback(() => {
    setPending(null);
    setCode("");
    setError(null);
  }, []);

  const runWithStepUp = useCallback(
    async (
      action: string,
      label: string,
      exec: (stepUpToken?: string) => Promise<void>,
      options?: { confirmLabel?: string },
    ) => {
      if (initiating || submitting || pending) return;
      setInitiating(true);
      try {
        const challenge = await initiateStepUpChallenge(action);
        const needsChallenge = Boolean(
          (challenge.stepUpRequired ?? challenge.required) && challenge.challengeToken,
        );
        if (needsChallenge && challenge.challengeToken) {
          setCode("");
          setError(null);
          setPending({
            label,
            confirmLabel: options?.confirmLabel || "Verify & Execute",
            challengeToken: challenge.challengeToken,
            onToken: exec,
          });
          return;
        }
        await exec(undefined);
      } catch (err) {
        const msg = err instanceof Error ? err.message : `Failed: ${label}`;
        onError?.(msg);
      } finally {
        setInitiating(false);
      }
    },
    [initiating, onError, pending, submitting],
  );

  const confirm = useCallback(async () => {
    if (!pending || !code.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const { stepUpToken } = await verifyStepUpChallenge(pending.challengeToken, code.trim());
      const callback = pending.onToken;
      setPending(null);
      setCode("");
      await callback(stepUpToken);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Step-up verification failed";
      setError(msg);
      onError?.(msg);
    } finally {
      setSubmitting(false);
    }
  }, [code, onError, pending, submitting]);

  return {
    runWithStepUp,
    modalProps: {
      pending: pending ? { label: pending.label, confirmLabel: pending.confirmLabel } : null,
      code,
      submitting,
      error,
      onChangeCode: (value: string) => {
        setCode(value);
        if (error) setError(null);
      },
      onCancel: cancel,
      onConfirm: () => {
        void confirm();
      },
    } satisfies StepUpMfaModalProps,
  };
}

/** Shared MFA step-up verification modal used across protected governance actions. */
export function StepUpMfaModal({
  pending,
  code,
  submitting,
  error,
  onChangeCode,
  onCancel,
  onConfirm,
}: StepUpMfaModalProps) {
  if (!pending) return null;
  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal req-detail-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 400 }}>
        <div className="panel-head">
          <div>
            <div className="panel-title">MFA Step-Up Required</div>
            <div className="panel-sub">{pending.label}</div>
          </div>
          <button type="button" className="icon-button" onClick={onCancel}>✕</button>
        </div>
        {error && (
          <div style={{ color: "#f87171", fontSize: 12, marginTop: 8 }}>{error}</div>
        )}
        <label style={{ fontSize: 12, marginTop: 10 }}>
          Authenticator 6-digit code or recovery code
          <input
            value={code}
            onChange={(e) => onChangeCode(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && code.trim() && !submitting) {
                e.preventDefault();
                onConfirm();
              }
            }}
            placeholder="123456"
            maxLength={16}
            autoFocus
          />
        </label>
        <div className="req-detail-footer" style={{ marginTop: 14 }}>
          <button type="button" className="button default" onClick={onCancel} disabled={submitting}>
            <span>Cancel</span>
          </button>
          <button
            type="button"
            className="button primary"
            onClick={onConfirm}
            disabled={!code.trim() || submitting}
          >
            <span>{submitting ? "Verifying..." : pending.confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
