"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { links, type ProjectId } from "@chainops/contracts";
import { toErrorDisplay, type ProblemDetails } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";
import { mapProblemFields } from "../../../components/forms/problem-fields";
import { useOrgProjects } from "#m5/orgs";
import { Button } from "#ui/button";
import { Checkbox, TextInput } from "#ui/fields";
import { Denied, Empty, Loading } from "#ui/screen-states";
import {
  draftFromEnvironment,
  environmentMessages,
  networkLabels,
  toUpdateRequest,
  validateEditDraft,
  type EditDraft,
  type EnvironmentView,
} from "./environments";
import { LoadError } from "./environments-list-screen";
import { useEditAccess, useEnvironments, useUpdateEnvironment } from "./use-environments";
import styles from "./environments.module.css";

type FieldErrors = Readonly<Partial<Record<keyof EditDraft, string>>>;
const FIELDS = ["name", "rpcUrl", "explorerUrl"] as const;

function problemOf(error: unknown): ProblemDetails | undefined {
  return error instanceof ApiResponseError
    ? (error.problem as ProblemDetails | undefined)
    : undefined;
}

export function EditEnvironmentForm({
  environment,
  draft,
  errors,
  formError,
  saving,
  cancelHref,
  onChange,
  onSubmit,
}: {
  readonly environment: EnvironmentView;
  readonly draft: EditDraft;
  readonly errors: FieldErrors;
  readonly formError: string | undefined;
  readonly saving: boolean;
  readonly cancelHref: string;
  readonly onChange: (next: EditDraft) => void;
  readonly onSubmit: () => void;
}) {
  const sepolia = environment.network === "sepolia";
  const error = (field: keyof EditDraft) => (errors[field] ? [errors[field]] : undefined);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };
  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <fieldset className={styles.panel}>
        <legend>Basic information</legend>
        <TextInput
          label="Name"
          required
          value={draft.name}
          errors={error("name")}
          maxLength={80}
          onChange={(event) => onChange({ ...draft, name: event.target.value })}
        />
      </fieldset>
      <fieldset className={styles.panel}>
        <legend>Network configuration</legend>
        <div className={styles.readonly}>
          <TextInput label="Network" readOnly value={networkLabels[environment.network]} />
          <TextInput
            label="Chain ID"
            readOnly
            value={`${environment.chainId} · fixed`}
            description="The network and chain ID cannot be changed after creation."
          />
        </div>
        {sepolia ? (
          <TextInput
            label="New RPC URL"
            // Masked, empty and never read back: the saved URL is encrypted and cannot be viewed.
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={draft.rpcUrl}
            placeholder="Leave empty to keep the saved URL"
            description="Encrypted when saved. A URL on a different chain is refused."
            errors={error("rpcUrl")}
            onChange={(event) => onChange({ ...draft, rpcUrl: event.target.value })}
          />
        ) : (
          <p className={styles.note}>
            Local Hardhat uses the hardhat-node container in the ChainOps stack. Its address is
            fixed.
          </p>
        )}
        <TextInput
          label="Block explorer"
          type="url"
          value={draft.explorerUrl}
          errors={error("explorerUrl")}
          placeholder={sepolia ? "https://sepolia.etherscan.io" : "Optional"}
          onChange={(event) => onChange({ ...draft, explorerUrl: event.target.value })}
        />
      </fieldset>
      <fieldset className={styles.panel}>
        <legend>Monitoring</legend>
        <Checkbox
          label="Start a watcher for contracts deployed here"
          checked={draft.watcherAutoStart}
          onChange={(event) => onChange({ ...draft, watcherAutoStart: event.target.checked })}
        />
      </fieldset>
      {formError ? (
        <p role="alert" className={styles.formError}>
          {formError}
        </p>
      ) : null}
      <div className={styles.actions}>
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save changes"}
        </Button>
        <Link className={styles.link} href={cancelHref}>
          Cancel
        </Link>
      </div>
    </form>
  );
}

/** M1.6.F01: edit an environment (list frame 6290:40353, state frame 6290:46591). */
export function EditEnvironmentScreen({
  orgSlug,
  projectId,
  environmentId,
}: {
  readonly orgSlug: string;
  readonly projectId: string;
  readonly environmentId: string;
}) {
  const router = useRouter();
  const org = useOrgProjects(orgSlug);
  const orgId = org.data?.organization.id;
  const access = useEditAccess(orgSlug, projectId);
  const environments = useEnvironments(orgId, projectId);
  const update = useUpdateEnvironment(orgId, projectId, environmentId);
  const [draft, setDraft] = useState<EditDraft>();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string>();
  const listHref = links.environments(orgSlug, projectId as ProjectId);

  const failed = org.error ?? access.error ?? environments.error;
  if (failed) {
    return (
      <LoadError
        error={failed}
        onRetry={() =>
          void (org.error
            ? org.refetch()
            : access.error
              ? access.refetch()
              : environments.refetch())
        }
      />
    );
  }
  if (org.isPending || access.isPending || environments.isPending) {
    return <Loading message="Loading…" />;
  }
  if (access.data?.visibility !== "shown") {
    return (
      <Denied
        title="You can't edit environments"
        message={access.data?.reason ?? "Only the project PM can edit environments."}
        action={
          <Link className={styles.link} href={listHref}>
            Back to environments
          </Link>
        }
      />
    );
  }
  const environment = environments.data?.find((item) => item.id === environmentId);
  if (!environment) {
    return (
      <Empty
        title="Environment not found"
        message="It may have been removed, or you don't have access."
      />
    );
  }
  const current = draft ?? draftFromEnvironment(environment);

  const submit = () => {
    const found = validateEditDraft(current, environment.network);
    setErrors(found);
    setFormError(undefined);
    if (Object.keys(found).length > 0) return;
    const request = toUpdateRequest(current, environment);
    if (Object.keys(request).length === 0) return router.push(listHref);
    update.mutate(request, {
      onSuccess: () => {
        setDraft(undefined);
        router.push(listHref);
      },
      onError: (error) => {
        const problem = problemOf(error);
        if (!problem) return setFormError("Could not save the changes. Try again.");
        const mapped = mapProblemFields(problem, FIELDS);
        if (mapped.kind === "validation") {
          setErrors(Object.fromEntries([...mapped.fields].map(([key, value]) => [key, value[0]])));
          setFormError(mapped.summary[0]);
          return;
        }
        // By code; the server never echoes the RPC URL (Error-Codes.md).
        setFormError(toErrorDisplay(problem, [environmentMessages]).message);
      },
    });
  };

  return (
    <section className={styles.screen} aria-labelledby="edit-environment-heading">
      <p className={styles.breadcrumbs}>
        <Link href={listHref}>Environments</Link>
        <ChevronRight size={16} aria-hidden="true" /> Edit {environment.name}
      </p>
      <h1 id="edit-environment-heading">Edit environment</h1>
      <p className={styles.intro}>
        Change how this project reaches the network. Secrets are encrypted and cannot be viewed
        again after saving.
      </p>
      <EditEnvironmentForm
        environment={environment}
        draft={current}
        errors={errors}
        formError={formError}
        saving={update.isPending}
        cancelHref={listHref}
        onChange={setDraft}
        onSubmit={submit}
      />
    </section>
  );
}
