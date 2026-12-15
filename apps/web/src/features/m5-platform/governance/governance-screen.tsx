"use client";

import { useState } from "react";
import { ApiResponseError } from "#api/response-error";
import { ErrorDisplay, type ProblemDetails } from "#api/error-display";
import { Button } from "#ui/button";
import { ErrorPanel, Loading } from "#ui/screen-states";
import { ToastProvider, useToast } from "#ui/toast";
import { READ_ONLY_NOTE, SAVED_TOAST } from "./governance";
import { useSaveSelfApproval, useSelfApproval, useSelfApprovalAccess } from "./use-governance";
import styles from "./governance.module.css";

function problemOf(error: unknown): ProblemDetails | undefined {
  return error instanceof ApiResponseError
    ? (error.problem as ProblemDetails | undefined)
    : undefined;
}

function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const retry = (
    <Button variant="secondary" onClick={onRetry}>
      Try again
    </Button>
  );
  const problem = problemOf(error);
  return problem ? (
    <ErrorDisplay problem={problem} action={retry} />
  ) : (
    <ErrorPanel
      title="Governance settings could not be loaded"
      message="Try again shortly."
      action={retry}
    />
  );
}

function SelfApprovalCard({
  projectId,
  orgSlug,
}: {
  readonly projectId: string;
  readonly orgSlug: string;
}) {
  const toast = useToast();
  const setting = useSelfApproval(projectId);
  const access = useSelfApprovalAccess(orgSlug, projectId);
  const save = useSaveSelfApproval(projectId);
  // Undefined until the person touches the switch; then the unsaved choice.
  const [draft, setDraft] = useState<boolean>();

  if (setting.error)
    return <LoadError error={setting.error} onRetry={() => void setting.refetch()} />;
  // A failed permissions call is a load problem, not a refusal.
  if (access.error) return <LoadError error={access.error} onRetry={() => void access.refetch()} />;
  if (setting.isPending || access.isPending) return <Loading message="Loading…" />;

  const saved = setting.data;
  const editable = access.data.visibility === "shown";
  const checked = draft ?? saved;
  const dirty = checked !== saved;

  const submit = () =>
    save.mutate(checked, {
      onSuccess: () => {
        setDraft(undefined);
        toast.notify({ severity: "success", ...SAVED_TOAST });
      },
    });
  const failure = save.error ? problemOf(save.error) : undefined;

  return (
    <>
      <section className={styles.card} aria-labelledby="self-approval-heading">
        <header>
          <h2 id="self-approval-heading">Self-approval</h2>
          <p>Whether people can approve a run they started.</p>
        </header>
        <div className={styles.row}>
          <div>
            <label htmlFor="allow-self-approval">Allow self-approval</label>
            <p id="allow-self-approval-help">
              When on, anyone in this project can approve a run they started. Each self-approval is
              marked in the audit trail. Off by default.
            </p>
            {!editable && <p className={styles.note}>{access.data.reason ?? READ_ONLY_NOTE}</p>}
          </div>
          <input
            id="allow-self-approval"
            className={styles.switch}
            type="checkbox"
            role="switch"
            checked={checked}
            disabled={!editable || save.isPending}
            aria-describedby="allow-self-approval-help"
            onChange={(event) => setDraft(event.currentTarget.checked)}
          />
        </div>
      </section>
      {save.error &&
        (failure ? (
          <ErrorDisplay problem={failure} />
        ) : (
          <ErrorPanel title="Could not save" message="Try again shortly." />
        ))}
      {editable && (
        <div className={styles.actions}>
          <Button
            variant="secondary"
            disabled={!dirty || save.isPending}
            onClick={() => setDraft(undefined)}
          >
            Cancel
          </Button>
          <Button disabled={!dirty || save.isPending} onClick={submit}>
            Save changes
          </Button>
        </div>
      )}
    </>
  );
}

/**
 * M5.4 governance tab, self-approval card only (ticket #414, Figma 6800:22578, 6800:22935,
 * 6800:23199). ASSUMPTION: the other cards in the frame (approver list, two approvals, deployment
 * approval) belong to #151, P-27 and the deployment tickets, so they are not drawn here.
 */
export function GovernanceScreen({
  orgSlug,
  projectId,
}: {
  readonly orgSlug: string;
  readonly projectId: string;
}) {
  return (
    <ToastProvider>
      <div className={styles.screen}>
        <p className={styles.intro}>
          Only the Project Manager can change these settings. Every change is recorded in the audit
          trail.
        </p>
        <SelfApprovalCard orgSlug={orgSlug} projectId={projectId} />
      </div>
    </ToastProvider>
  );
}
