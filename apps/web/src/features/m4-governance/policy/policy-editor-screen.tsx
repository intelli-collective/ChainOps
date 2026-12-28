"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { links, FINDING_SEVERITY_VALUES, type ProjectId } from "@chainops/contracts";
import type { operations } from "@chainops/api-client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "#api/client";
import { ApiResponseError } from "#api/response-error";
import { ErrorDisplay, type ErrorMessageTable, type ProblemDetails } from "#api/error-display";
import { Button } from "#ui/button";
import { Dialog } from "#ui/dialog";
import { ErrorPanel, Loading } from "#ui/screen-states";
import { ToastProvider, useToast } from "#ui/toast";
import { ScanBreadcrumb } from "../scans/scan-breadcrumb";
import styles from "./policy-editor.module.css";

type Policy =
  operations["ProjectPolicyController_get"]["responses"][200]["content"]["application/json"];
type Draft = Policy["policy"];
const policyMessages = {
  M4_POLICY_INVALID: "The policy contains unsupported or invalid rules.",
} satisfies ErrorMessageTable;
const labels = {
  high: "High",
  medium: "Medium",
  low: "Low",
  informational: "Informational",
  optimization: "Optimization",
};

function Switch({
  label,
  description,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  disabled: boolean;
  onChange?: () => void;
}) {
  return (
    <div className={styles.row}>
      <div>
        <strong>{label}</strong>
        <p>{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-label={label}
        aria-checked={checked}
        disabled={disabled}
        onClick={onChange}
        className={styles.switch}
      >
        <Image
          src={checked ? "/policy/switch-on.svg" : "/policy/switch-off.svg"}
          alt=""
          width={44}
          height={24}
        />
      </button>
    </div>
  );
}

export function PolicyEditorView({
  orgSlug,
  projectId,
  document,
  draft,
  setDraft,
  save,
  busy,
  error,
  reload,
}: {
  orgSlug: string;
  projectId: string;
  document: Policy;
  draft: Draft;
  setDraft: (draft: Draft) => void;
  save: () => void;
  busy: boolean;
  error: unknown;
  reload: () => void;
}) {
  const project = projectId as ProjectId;
  const dirty = JSON.stringify(document.policy) !== JSON.stringify(draft);
  const editable = document.canEdit && !busy;
  const failure =
    error instanceof ApiResponseError ? (error.problem as ProblemDetails | undefined) : undefined;
  const toggle = (
    field: "blockOnSeverities" | "reviewOnSeverities",
    severity: (typeof FINDING_SEVERITY_VALUES)[number],
  ) =>
    setDraft({
      ...draft,
      [field]: draft[field].includes(severity)
        ? draft[field].filter((value) => value !== severity)
        : FINDING_SEVERITY_VALUES.filter(
            (value) => value === severity || draft[field].includes(value),
          ),
    });
  return (
    <section className={styles.screen} aria-labelledby="release-policy-heading">
      <ScanBreadcrumb
        backHref={links.scans(orgSlug, project)}
        backLabel="Back to security scans"
        trail={[
          { label: "Security", href: links.scans(orgSlug, project) },
          { label: "Release Policies" },
        ]}
      />
      <header className={styles.heading}>
        <h1 id="release-policy-heading">Release Policies</h1>
        {document.canEdit && (
          <Button onClick={save} disabled={!editable || !dirty}>
            {busy ? "Saving…" : "Save Policy"}
          </Button>
        )}
      </header>
      <p className={styles.intro}>
        Rules that decide whether a run is allowed, blocked or sent for review.
      </p>
      {!document.canEdit && (
        <p className={styles.note}>
          Read-only. Only a Project Manager on an active project can edit the release policy.
        </p>
      )}
      {Boolean(error) &&
        (failure ? (
          <ErrorDisplay
            problem={failure}
            tables={[policyMessages]}
            action={
              <Button variant="secondary" onClick={reload}>
                Reload policy and discard changes
              </Button>
            }
          />
        ) : (
          <ErrorPanel
            title="Policy could not be saved"
            message="Your changes are preserved. Try saving again."
          />
        ))}
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          if (editable && dirty) save();
        }}
      >
        <section className={styles.card}>
          <h2>Build &amp; test gates</h2>
          <p>Minimum validation requirements before a run can qualify for release.</p>
          <Switch
            label="Require successful compilation"
            description="Compilation errors stop the run; this safeguard is always enforced."
            checked
            disabled
          />
          <Switch
            label="Require passing tests"
            description="Test failures stop the run; this safeguard is always enforced."
            checked
            disabled
          />
        </section>
        <section className={styles.card}>
          <h2>Security finding thresholds</h2>
          <p>Blocking takes precedence when a severity also requires review.</p>
          {FINDING_SEVERITY_VALUES.map((severity) => (
            <div key={severity}>
              <Switch
                label={`Block ${labels[severity].toLowerCase()} findings`}
                description={`${labels[severity]} findings prevent release.`}
                checked={draft.blockOnSeverities.includes(severity)}
                disabled={!editable}
                onChange={() => toggle("blockOnSeverities", severity)}
              />
              <Switch
                label={`Review ${labels[severity].toLowerCase()} findings`}
                description={`Require a human review for ${severity} findings when no blocking rule matches.`}
                checked={draft.reviewOnSeverities.includes(severity)}
                disabled={!editable}
                onChange={() => toggle("reviewOnSeverities", severity)}
              />
            </div>
          ))}
        </section>
        <section className={styles.card}>
          <h2>Review &amp; approval</h2>
          <p>Define governance checks for runs allowed by the policy.</p>
          <Switch
            label="Require human approval"
            description="When off, future Allowed main runs are approved automatically for Local Hardhat only. Review-required runs and Sepolia still need a human."
            checked={draft.requireHumanApproval}
            disabled={!editable || !document.canChangeHumanApproval}
            onChange={() =>
              setDraft({ ...draft, requireHumanApproval: !draft.requireHumanApproval })
            }
          />
          <div className={styles.row}>
            <div>
              <strong>One approval per run</strong>
              <p>
                Approver access and self-approval are managed in{" "}
                <Link href={links.projectSettings(orgSlug, project, "governance")}>
                  Governance settings
                </Link>
                .
              </p>
            </div>
          </div>
        </section>
        <section className={styles.card}>
          <h2>Policy management</h2>
          <p>Saving creates a new immutable version for future Policy stages.</p>
          <Switch
            label="Record configuration changes"
            description="Policy changes are always captured by the shared audit trail."
            checked
            disabled
          />
        </section>
        <footer className={styles.footer}>
          <div>
            <strong>Policy v{document.policyVersion}</strong>
            <p>
              Saved{" "}
              {new Date(document.createdAt)
                .toISOString()
                .replace("T", " ")
                .replace(".000Z", " UTC")}
            </p>
          </div>
          {document.canEdit && (
            <div className={styles.actions}>
              <Button
                variant="secondary"
                onClick={() => setDraft(document.policy)}
                disabled={busy || !dirty}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={!editable || !dirty}>
                {busy ? "Saving…" : "Save changes"}
              </Button>
            </div>
          )}
        </footer>
      </form>
    </section>
  );
}

const queryKey = (projectId: string) => ["m4", projectId, "release-policy"];
async function read(projectId: string, signal?: AbortSignal) {
  const result = await api.GET("/api/v1/projects/{projectId}/security/policy", {
    params: { path: { projectId } },
    signal,
  });
  if (!result.response.ok || !result.data)
    throw new ApiResponseError(result.error, result.response);
  return result.data;
}

function Editor({ document, ...scope }: { document: Policy; orgSlug: string; projectId: string }) {
  const [draft, setDraft] = useState<Draft>(document.policy);
  const [promptOpen, setPromptOpen] = useState(false);
  const attempt = useRef<{ payload: string; key: string } | null>(null);
  const client = useQueryClient();
  const toast = useToast();
  const mutation = useMutation({
    mutationFn: async (reevaluatePending: boolean) => {
      const body = {
        basePolicyVersionId: document.policyVersionId,
        policy: draft,
        reevaluatePending,
      };
      const payload = JSON.stringify(body);
      if (attempt.current?.payload !== payload)
        attempt.current = { payload, key: crypto.randomUUID() };
      const result = await api.POST("/api/v1/projects/{projectId}/security/policy", {
        params: {
          path: { projectId: scope.projectId },
          header: { "Idempotency-Key": attempt.current.key },
        },
        body,
      });
      if (!result.response.ok || !result.data)
        throw new ApiResponseError(result.error, result.response);
      attempt.current = null;
      return result.data;
    },
    onSuccess: async (result) => {
      const refresh = [client.invalidateQueries({ queryKey: queryKey(scope.projectId) })];
      if (result.reevaluatedRunIds.length > 0) {
        refresh.push(
          client.invalidateQueries({
            queryKey: ["m4", "approvals", scope.orgSlug, scope.projectId],
          }),
          client.invalidateQueries({
            queryKey: ["m4", "approval-review", scope.orgSlug, scope.projectId],
          }),
        );
      }
      await Promise.all(refresh);
      toast.notify({
        severity: "success",
        title: `Policy v${result.policyVersion} saved`,
        message: "Change recorded in the audit trail.",
      });
    },
  });
  const save = (reevaluatePending: boolean) => {
    setPromptOpen(false);
    mutation.mutate(reevaluatePending);
  };
  return (
    <>
      <PolicyEditorView
        {...scope}
        document={document}
        draft={draft}
        setDraft={setDraft}
        save={() => setPromptOpen(true)}
        busy={mutation.isPending}
        error={mutation.error}
        reload={() => {
          setDraft(document.policy);
          mutation.reset();
          attempt.current = null;
          void client.invalidateQueries({ queryKey: queryKey(scope.projectId) });
        }}
      />
      <Dialog
        open={promptOpen}
        onOpenChange={setPromptOpen}
        title="Re-check waiting runs?"
        description="Apply the new policy to runs waiting for approval. Newly blocked runs will leave the Pending list."
        footer={
          <div className={styles.actions}>
            <Button variant="secondary" onClick={() => save(false)}>
              Save without re-checking
            </Button>
            <Button onClick={() => save(true)}>Save and re-check</Button>
          </div>
        }
      />
    </>
  );
}

function PolicyEditor({ projectId, orgSlug }: { projectId: string; orgSlug: string }) {
  const query = useQuery({
    queryKey: queryKey(projectId),
    queryFn: ({ signal }) => read(projectId, signal),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  if (query.error)
    return query.error instanceof ApiResponseError && query.error.problem ? (
      <ErrorDisplay
        problem={query.error.problem as ProblemDetails}
        action={<Button onClick={() => void query.refetch()}>Try again</Button>}
      />
    ) : (
      <ErrorPanel
        title="Release policy could not be loaded"
        message="Try again."
        action={<Button onClick={() => void query.refetch()}>Try again</Button>}
      />
    );
  if (!query.data) return <Loading message="Loading release policy…" />;
  return (
    <Editor
      key={query.data.policyVersionId}
      document={query.data}
      projectId={projectId}
      orgSlug={orgSlug}
    />
  );
}
export function PolicyEditorScreen(props: { projectId: string; orgSlug: string }) {
  return (
    <ToastProvider>
      <PolicyEditor {...props} />
    </ToastProvider>
  );
}
