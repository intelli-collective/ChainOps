"use client";

import { useState } from "react";
import Link from "next/link";
import { links } from "@chainops/contracts";
import type { ProjectRole, RunnerNodeVersion } from "@chainops/contracts";
import { ApiResponseError } from "#api/response-error";
import { ErrorDisplay, type ProblemDetails } from "#api/error-display";
import { Select, TextInput } from "#ui/fields";
import { Button } from "#ui/button";
import { Loading } from "#ui/screen-states";
import { useGitHubConnection } from "#m1/github";
import { useRepositories } from "./use-project-wizard";
import {
  EMPTY_DRAFT,
  NODE_VERSIONS,
  PROJECT_ROLES,
  ROLE_LABELS,
  WIZARD_STEPS,
  normalizeEmail,
  repositoryBlock,
  validateInvitation,
  type StepErrors,
  type StepId,
  type WizardDraft,
} from "./wizard";
import styles from "./wizard.module.css";

export type StepProps = {
  readonly draft: WizardDraft;
  readonly errors: StepErrors;
  readonly onChange: (patch: Partial<WizardDraft>) => void;
};
const messages = (errors: StepErrors, field: string): string[] =>
  errors[field] ? [errors[field]] : [];

export function Stepper({
  current,
  onGo,
}: {
  readonly current: StepId;
  readonly onGo: (step: StepId) => void;
}) {
  const index = WIZARD_STEPS.findIndex((step) => step.id === current);
  return (
    <ol className={styles.steps} aria-label="Project creation steps">
      {WIZARD_STEPS.map((step, position) => {
        const state = position < index ? "Done" : position === index ? "Current" : "Upcoming";
        return (
          <li
            key={step.id}
            className={[styles.step, styles[`step${state}`]].filter(Boolean).join(" ")}
            aria-current={state === "Current" ? "step" : undefined}
          >
            <span className={styles.marker} aria-hidden="true">
              {state === "Done" ? "✓" : position + 1}
            </span>
            <span className={styles.stepText}>
              {state === "Done" ? (
                <button type="button" className={styles.stepTitle} onClick={() => onGo(step.id)}>
                  {step.title}
                </button>
              ) : (
                <span className={styles.stepTitle}>{step.title}</span>
              )}
              <span className={styles.stepDescription}>{step.description}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Figma 6290:40083. ASSUMPTION: Hardhat is the only framework; the create command has no framework field. */
export function DetailsStep({ draft, errors, onChange }: StepProps) {
  return (
    <>
      <h2>Project details</h2>
      <TextInput
        label="Project name"
        name="name"
        autoComplete="off"
        maxLength={100}
        required
        value={draft.name}
        errors={messages(errors, "name")}
        onChange={(event) => onChange({ name: event.target.value })}
      />
      <TextInput
        label="Description"
        name="description"
        autoComplete="off"
        maxLength={500}
        value={draft.description}
        errors={messages(errors, "description")}
        onChange={(event) => onChange({ description: event.target.value })}
      />
      <TextInput
        label="Smart contract framework"
        name="framework"
        readOnly
        value="Hardhat"
        description="Hardhat is the supported framework."
      />
    </>
  );
}

/**
 * Figma 6290:40609 and 6290:45929 (not connected). The list comes from M1; a repository backs one
 * project and needs `main`. Installing happens on Integrations, which owns the return from GitHub.
 */
export function RepositoryStep({
  orgSlug,
  orgId,
  draft,
  errors,
  onChange,
}: StepProps & { readonly orgSlug: string; readonly orgId: string }) {
  const { data, error, isPending, isFetching, refetch } = useRepositories(orgId);
  const connection = useGitHubConnection(orgId).data;
  const problem =
    error instanceof ApiResponseError ? (error.problem as ProblemDetails | undefined) : undefined;

  if (problem?.code === "M1_GITHUB_NOT_CONNECTED") {
    return (
      <>
        <h2>GitHub connection · Not connected</h2>
        <Link className={styles.link} href={links.orgIntegrations(orgSlug)}>
          Install GitHub App
        </Link>
        <p role="alert" className={styles.note}>
          This organization hasn’t connected GitHub yet. Org Owners and Admins can install the
          ChainOps GitHub App on the Integrations page. What you typed here is not kept.
        </p>
      </>
    );
  }

  const account = connection?.accountLogin ?? data?.[0]?.fullName.split("/")[0];
  const manageUrl = connection?.manageUrl;
  return (
    <>
      <h2>GitHub connection</h2>
      {isPending && <Loading message="Loading repositories…" />}
      {error && (
        <div role="alert">
          {problem ? (
            <ErrorDisplay
              problem={problem}
              action={
                <Button variant="secondary" onClick={() => void refetch()}>
                  Try again
                </Button>
              }
            />
          ) : (
            <>
              <p className={styles.summary}>
                The repository list could not be read. If trying again does not help, ask an
                administrator to check the GitHub integration.
              </p>
              <Button variant="secondary" onClick={() => void refetch()}>
                Try again
              </Button>
            </>
          )}
        </div>
      )}
      {data && (
        <>
          <div className={styles.connection}>
            <span>
              <span aria-hidden="true" className={styles.connected}>
                ✓
              </span>{" "}
              Installed{account ? ` on ${account}` : ""} · {data.length}{" "}
              {data.length === 1 ? "repository" : "repositories"} granted
            </span>
            {manageUrl && (
              <a className={styles.link} href={manageUrl} target="_blank" rel="noreferrer">
                Manage on GitHub ↗
              </a>
            )}
          </div>
          <p className={styles.note}>
            Connected once for the whole organization. Pick one of the repositories the organization
            granted to ChainOps.
          </p>
          <TextInput
            label="Organization / Account"
            name="account"
            readOnly
            value={account ? `${account} · GitHub App installed` : "GitHub App installed"}
          />
          <Select
            label="Repository"
            name="repositoryId"
            required
            value={draft.repositoryId}
            errors={messages(errors, "repositoryId")}
            onChange={(event) => onChange({ repositoryId: event.target.value })}
          >
            <option value="">Choose a repository</option>
            {data.map((entry) => {
              const block = repositoryBlock(entry);
              return (
                <option key={entry.repositoryId} value={entry.repositoryId} disabled={!!block}>
                  {entry.fullName}
                  {block ? ` — ${block}` : ""}
                </option>
              );
            })}
          </Select>
          <div className={styles.inline}>
            {manageUrl && (
              <a className={styles.hint} href={manageUrl} target="_blank" rel="noreferrer">
                Repo not listed? Configure repository access on GitHub ↗
              </a>
            )}
            <button
              type="button"
              className={styles.remove}
              disabled={isFetching}
              onClick={() => void refetch()}
            >
              {isFetching ? "Refreshing…" : "Refresh list"}
            </button>
          </div>
          <TextInput
            label="Default branch"
            name="branch"
            readOnly
            value="main · from GitHub"
            description="ChainOps releases from main."
          />
          <p className={styles.hint}>
            Push events arrive automatically through the ChainOps GitHub App.
          </p>
        </>
      )}
    </>
  );
}

/**
 * Figma 6290:40652. Triggers are text, not checkboxes: both are always on and nothing stores a
 * choice. Node versions come from the contract, not from Figma's "20 LTS" (AGENTS.md R5).
 */
export function PipelineStep({ draft, errors, onChange }: StepProps) {
  return (
    <>
      <h2>Build &amp; test</h2>
      <div className={styles.row}>
        <TextInput
          label="Root directory"
          name="rootDirectory"
          autoComplete="off"
          spellCheck={false}
          value={draft.rootDirectory}
          errors={messages(errors, "rootDirectory")}
          onChange={(event) => onChange({ rootDirectory: event.target.value })}
        />
        <Select
          label="Node version"
          name="nodeVersion"
          value={draft.nodeVersion}
          errors={messages(errors, "nodeVersion")}
          onChange={(event) => onChange({ nodeVersion: event.target.value as RunnerNodeVersion })}
        >
          {NODE_VERSIONS.map((version) => (
            <option key={version} value={version}>
              Node {version}
            </option>
          ))}
        </Select>
      </div>
      <TextInput
        label="Install command"
        name="installCommand"
        autoComplete="off"
        spellCheck={false}
        value={draft.installCommand}
        errors={messages(errors, "installCommand")}
        description={`Leave empty to use ${EMPTY_DRAFT.installCommand}.`}
        onChange={(event) => onChange({ installCommand: event.target.value })}
      />
      <TextInput
        label="Build command"
        name="compileCommand"
        autoComplete="off"
        spellCheck={false}
        value={draft.compileCommand}
        errors={messages(errors, "compileCommand")}
        description={`Leave empty to use ${EMPTY_DRAFT.compileCommand}.`}
        onChange={(event) => onChange({ compileCommand: event.target.value })}
      />
      <TextInput
        label="Test command"
        name="testCommand"
        autoComplete="off"
        spellCheck={false}
        value={draft.testCommand}
        errors={messages(errors, "testCommand")}
        description={`Leave empty to use ${EMPTY_DRAFT.testCommand}.`}
        onChange={(event) => onChange({ testCommand: event.target.value })}
      />
      <TextInput
        label="Sepolia RPC URL (optional)"
        name="sepoliaRpcUrl"
        type="password"
        autoComplete="new-password"
        autoCapitalize="none"
        spellCheck={false}
        value={draft.sepoliaRpcUrl}
        errors={messages(errors, "sepoliaRpcUrl")}
        description="Saved to the project’s Sepolia environment right after the project is created. It is never shown again."
        onChange={(event) => onChange({ sepoliaRpcUrl: event.target.value })}
      />
      <p className={styles.hint}>Triggers: push to main (default branch) · manual runs</p>
      <p className={styles.note}>
        Required stages: Checkout → Build → Test → Slither → Policy → Cleanup. Slither always runs.
        Run #1 starts as soon as the project is created.
      </p>
    </>
  );
}

/**
 * Figma 5266:41488. ASSUMPTION: the create command refuses `invitations` until the invitations
 * ticket lands (#163), so this list is kept for review only and is not sent.
 */
export function TeamStep({ draft, onChange }: Pick<StepProps, "draft" | "onChange">) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ProjectRole>("developer");
  const [problem, setProblem] = useState<string>();

  function add() {
    const found = validateInvitation(email, draft.invitations);
    setProblem(found);
    if (found) return;
    onChange({ invitations: [...draft.invitations, { email: normalizeEmail(email), role }] });
    setEmail("");
  }

  return (
    <>
      <h2>Invite by email</h2>
      <p className={styles.note}>
        Give each person one project role. Developers cannot approve runs, and nobody can approve a
        run they triggered.
      </p>
      <p role="status" className={styles.hint}>
        Sending invitations from this screen is not available yet. Nothing in this list is sent when
        you create the project.
      </p>
      <TextInput
        label="Email address"
        name="inviteEmail"
        type="email"
        autoComplete="off"
        value={email}
        errors={problem ? [problem] : []}
        onChange={(event) => {
          setProblem(undefined);
          setEmail(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            add();
          }
        }}
      />
      <Select
        label="Project role"
        name="inviteRole"
        required
        value={role}
        onChange={(event) => setRole(event.target.value as ProjectRole)}
      >
        {PROJECT_ROLES.map((value) => (
          <option key={value} value={value}>
            {ROLE_LABELS[value]}
          </option>
        ))}
      </Select>
      <Button variant="secondary" onClick={add}>
        Add to list
      </Button>
      <p className={styles.strong}>Team invitation list · {draft.invitations.length} members</p>
      <InvitationList draft={draft} onChange={onChange} />
      <p className={styles.note}>
        Existing users sign in. New users create an account. Project access activates only after the
        invitation is accepted.
      </p>
    </>
  );
}

export function InvitationList({
  draft,
  onChange,
}: {
  readonly draft: WizardDraft;
  readonly onChange?: (patch: Partial<WizardDraft>) => void;
}) {
  return (
    <ul className={styles.list} aria-label="Invitations">
      <li className={styles.listHead}>
        <span>Email</span>
        <span>Project role</span>
        <span>Status</span>
        <span />
      </li>
      {draft.invitations.map((entry) => (
        <li key={entry.email} className={styles.listRow}>
          <span>{entry.email}</span>
          <span className={styles.role}>{ROLE_LABELS[entry.role]}</span>
          <span className={styles.status}>Not sent yet</span>
          {onChange ? (
            <button
              type="button"
              className={styles.remove}
              aria-label={`Remove ${entry.email}`}
              onClick={() =>
                onChange({ invitations: draft.invitations.filter((item) => item !== entry) })
              }
            >
              Remove
            </button>
          ) : (
            <span />
          )}
        </li>
      ))}
    </ul>
  );
}
