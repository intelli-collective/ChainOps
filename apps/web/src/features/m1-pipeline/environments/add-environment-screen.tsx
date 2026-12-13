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
import { Checkbox, Select, TextInput } from "#ui/fields";
import { Denied, Loading } from "#ui/screen-states";
import {
  emptyDraft,
  environmentMessages,
  networkDefaults,
  networkLabels,
  toRequest,
  validateDraft,
  type AddDraft,
} from "./environments";
import { LoadError } from "./environments-list-screen";
import { useCreateEnvironment, useEditAccess } from "./use-environments";
import styles from "./environments.module.css";

type FieldErrors = Readonly<Partial<Record<keyof AddDraft, string>>>;
const FIELDS = ["name", "network", "rpcUrl", "explorerUrl"] as const;

function problemOf(error: unknown): ProblemDetails | undefined {
  return error instanceof ApiResponseError
    ? (error.problem as ProblemDetails | undefined)
    : undefined;
}

export function AddEnvironmentForm({
  draft,
  errors,
  formError,
  saving,
  cancelHref,
  onChange,
  onSubmit,
}: {
  readonly draft: AddDraft;
  readonly errors: FieldErrors;
  readonly formError: string | undefined;
  readonly saving: boolean;
  readonly cancelHref: string;
  readonly onChange: (next: AddDraft) => void;
  readonly onSubmit: () => void;
}) {
  const sepolia = draft.network === "sepolia";
  const defaults = networkDefaults[draft.network];
  const error = (field: keyof AddDraft) => (errors[field] ? [errors[field]] : undefined);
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
        <Select
          label="Network"
          required
          value={draft.network}
          onChange={(event) =>
            onChange({ ...draft, network: event.target.value as AddDraft["network"], rpcUrl: "" })
          }
        >
          <option value="local_hardhat">{networkLabels.local_hardhat}</option>
          <option value="sepolia">{networkLabels.sepolia}</option>
        </Select>
        {sepolia ? (
          <TextInput
            label="RPC URL"
            required
            // Masked and never read back: the URL is encrypted on save and cannot be viewed again.
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={draft.rpcUrl}
            description="Encrypted when saved. It cannot be viewed again."
            errors={error("rpcUrl")}
            onChange={(event) => onChange({ ...draft, rpcUrl: event.target.value })}
          />
        ) : (
          <p className={styles.note}>
            Local Hardhat uses the hardhat-node container in the ChainOps stack. There is no RPC URL
            or key to enter.
          </p>
        )}
        <div className={styles.readonly}>
          <TextInput
            label="Chain ID"
            readOnly
            value={`${defaults.chainId} · from network`}
            description="A different chain behind the RPC URL is refused on save."
          />
          <TextInput
            label="Block explorer"
            type="url"
            value={draft.explorerUrl}
            errors={error("explorerUrl")}
            placeholder={sepolia ? "https://sepolia.etherscan.io" : "Optional"}
            onChange={(event) => onChange({ ...draft, explorerUrl: event.target.value })}
          />
        </div>
      </fieldset>
      <fieldset className={styles.panel}>
        <legend>Deployer account and rules</legend>
        <p className={styles.note}>
          {sepolia
            ? "ChainOps generates a deployer account for this environment. The private key is encrypted and never shown. Fund the address with Sepolia ETH before the first deployment."
            : "Hardhat built-in account #0. Pre-funded test ETH, no key to manage."}
        </p>
        <div className={styles.readonly}>
          <TextInput label="Block confirmations" readOnly value={String(defaults.confirmations)} />
          <TextInput label="Who can deploy" readOnly value={defaults.rule} />
        </div>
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
          {saving ? "Saving…" : "Save environment"}
        </Button>
        <Link className={styles.link} href={cancelHref}>
          Cancel
        </Link>
      </div>
    </form>
  );
}

/** M1.6.F01: add Local Hardhat or Sepolia (Figma 6290:44770, 6290:46324). */
export function AddEnvironmentScreen({
  orgSlug,
  projectId,
}: {
  readonly orgSlug: string;
  readonly projectId: string;
}) {
  const router = useRouter();
  const org = useOrgProjects(orgSlug);
  const access = useEditAccess(orgSlug, projectId);
  const create = useCreateEnvironment(org.data?.organization.id, projectId);
  const [draft, setDraft] = useState<AddDraft>(emptyDraft);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string>();
  const listHref = links.environments(orgSlug, projectId as ProjectId);

  if (org.error) return <LoadError error={org.error} onRetry={() => void org.refetch()} />;
  // A failed permissions call is a load problem, not a refusal.
  if (access.error) return <LoadError error={access.error} onRetry={() => void access.refetch()} />;
  if (org.isPending || access.isPending) return <Loading message="Loading…" />;
  if (access.data?.visibility !== "shown") {
    return (
      <Denied
        title="You can't add environments"
        message={access.data?.reason ?? "Only the project PM can add environments."}
        action={
          <Link className={styles.link} href={listHref}>
            Back to environments
          </Link>
        }
      />
    );
  }

  const submit = () => {
    const found = validateDraft(draft);
    setErrors(found);
    setFormError(undefined);
    if (Object.keys(found).length > 0) return;
    create.mutate(toRequest(draft), {
      onSuccess: () => {
        setDraft(emptyDraft);
        router.push(listHref);
      },
      onError: (error) => {
        const problem = problemOf(error);
        if (!problem) return setFormError("Could not save the environment. Try again.");
        const mapped = mapProblemFields(problem, FIELDS);
        if (mapped.kind === "validation") {
          setErrors(Object.fromEntries([...mapped.fields].map(([key, value]) => [key, value[0]])));
          setFormError(mapped.summary[0]);
          return;
        }
        // The server's own message by code; it never echoes the RPC URL (Error-Codes.md).
        setFormError(toErrorDisplay(problem, [environmentMessages]).message);
      },
    });
  };

  return (
    <section className={styles.screen} aria-labelledby="add-environment-heading">
      <p className={styles.breadcrumbs}>
        <Link href={listHref}>Environments</Link>
        <ChevronRight size={16} aria-hidden="true" /> Add environment
      </p>
      <h1 id="add-environment-heading">Add environment</h1>
      <p className={styles.intro}>
        Connect a network this project can deploy to. Secrets are encrypted and cannot be viewed
        again after saving.
      </p>
      <AddEnvironmentForm
        draft={draft}
        errors={errors}
        formError={formError}
        saving={create.isPending}
        cancelHref={listHref}
        onChange={setDraft}
        onSubmit={submit}
      />
    </section>
  );
}
