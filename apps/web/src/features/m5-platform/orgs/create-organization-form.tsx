"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { links } from "@chainops/contracts";
import { ApiResponseError } from "#api/response-error";
import { ErrorDisplay, retryAfterSeconds, type ProblemDetails } from "#api/error-display";
import Link from "next/link";
import { authMessages } from "../auth/auth";
import { Select, TextInput } from "#ui/fields";
import { Button } from "#ui/button";
import { mapProblemFields } from "../../../components/forms/problem-fields";
import { TEAM_SIZES, suggestSlug, type TeamSize } from "./orgs";
import { useCreateOrganization } from "./use-orgs";
import styles from "./orgs.module.css";

const FIELDS = ["name", "slug", "teamSize"] as const;
type Field = (typeof FIELDS)[number];

/** M5.3.F01: name, slug, optional team size. The server owns slug rules and uniqueness. */
export function CreateOrganizationForm() {
  const router = useRouter();
  const create = useCreateOrganization();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [teamSize, setTeamSize] = useState<TeamSize>("just-me");
  const [local, setLocal] = useState<Partial<Record<Field, string>>>({});

  const error = create.error;
  const problem =
    error instanceof ApiResponseError ? (error.problem as ProblemDetails | undefined) : undefined;
  const feedback = problem ? mapProblemFields(problem, FIELDS) : undefined;
  const serverFields = feedback?.kind === "validation" ? feedback.fields : undefined;
  const errorsFor = (field: Field): string[] => [
    ...(local[field] ? [local[field]] : []),
    ...(serverFields?.get(field) ?? []),
  ];

  function submit(event: FormEvent) {
    event.preventDefault();
    if (create.isPending) return;
    const trimmed = name.trim();
    const problems: Partial<Record<Field, string>> = {};
    if (!trimmed) problems.name = "Enter an organization name.";
    if (!slug.trim()) problems.slug = "Enter an organization slug.";
    setLocal(problems);
    if (Object.keys(problems).length) return;
    create.mutate(
      { name: trimmed, slug: slug.trim(), teamSize },
      { onSuccess: (organization) => router.push(links.orgProjects(organization.slug)) },
    );
  }

  return (
    <main className={styles.page}>
      <form className={styles.card} onSubmit={submit} noValidate>
        <h1>Create your organization</h1>
        <p className={styles.lead}>
          Set up your team’s workspace. Projects can be created afterward.
        </p>
        <div className={styles.details}>
          <h2>Organization details</h2>
          <TextInput
            label="Organization name"
            name="name"
            autoComplete="organization"
            maxLength={100}
            required
            value={name}
            errors={errorsFor("name")}
            onChange={(event) => {
              setLocal((previous) => ({
                ...previous,
                name: undefined,
                ...(slugEdited ? {} : { slug: undefined }),
              }));
              setName(event.target.value);
              if (!slugEdited) setSlug(suggestSlug(event.target.value));
            }}
          />
          <TextInput
            label="Organization slug"
            name="slug"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={100}
            required
            description="3–40 lowercase letters, digits and single hyphens. It appears in your organization’s web address."
            value={slug}
            errors={errorsFor("slug")}
            onChange={(event) => {
              setLocal((previous) => ({ ...previous, slug: undefined }));
              setSlugEdited(true);
              setSlug(event.target.value);
            }}
          />
          <Select
            label="Team size (optional)"
            name="teamSize"
            value={teamSize}
            errors={errorsFor("teamSize")}
            onChange={(event) => setTeamSize(event.target.value as TeamSize)}
          >
            {TEAM_SIZES.map((size) => (
              <option key={size.value} value={size.value}>
                {size.label}
              </option>
            ))}
          </Select>
          {feedback?.kind === "validation" && feedback.summary.length > 0 && (
            <div role="alert" className={styles.summary}>
              {feedback.summary.map((message, index) => (
                <p key={index}>{message}</p>
              ))}
            </div>
          )}
          {error && !serverFields && (
            <div role="alert">
              {problem ? (
                <ErrorDisplay
                  problem={problem}
                  tables={[authMessages]}
                  retryAfter={retryAfterSeconds(
                    error instanceof ApiResponseError
                      ? error.response.headers.get("Retry-After")
                      : null,
                  )}
                />
              ) : (
                <p className={styles.summary}>Something went wrong. Try again.</p>
              )}
            </div>
          )}
          {problem?.code === "M5_EMAIL_NOT_VERIFIED" && (
            <p>
              <Link href="/verify-email">Verify your email address</Link>
            </p>
          )}
          <div className={styles.actions}>
            <Button variant="secondary" onClick={() => router.back()} disabled={create.isPending}>
              ← Back
            </Button>
            <Button type="submit" disabled={create.isPending} aria-busy={create.isPending}>
              {create.isPending ? "Creating…" : "Create organization →"}
            </Button>
          </div>
        </div>
      </form>
    </main>
  );
}
