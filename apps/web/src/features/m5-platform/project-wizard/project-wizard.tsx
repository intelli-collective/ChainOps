"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { links, type ProjectId } from "@chainops/contracts";
import { ApiResponseError } from "#api/response-error";
import { ErrorDisplay, retryAfterSeconds, type ProblemDetails } from "#api/error-display";
import { Button } from "#ui/button";
import { Denied, ErrorPanel, Loading } from "#ui/screen-states";
import { canCreateProject, useOrgProjects } from "#m5/orgs";
import { mapProblemFields } from "../../../components/forms/problem-fields";
import { useCreateProject, useRepositories } from "./use-project-wizard";
import {
  DetailsStep,
  InvitationList,
  PipelineStep,
  RepositoryStep,
  Stepper,
  TeamStep,
} from "./wizard-steps";
import {
  EMPTY_DRAFT,
  WIZARD_STEPS,
  createAttemptGuard,
  startSubmit,
  SERVER_FIELD_PATHS,
  firstInvalidStep,
  placeM1Refusal,
  placeServerErrors,
  rpcUrlProblem,
  validateStep,
  type CreateOutcome,
  type StepErrors,
  type StepId,
  type WizardDraft,
} from "./wizard";
import styles from "./wizard.module.css";

const HEADINGS: Readonly<Record<StepId, { title: string; lead: string }>> = {
  details: {
    title: "Create a new project",
    lead: "Set up your project details to get started with smart contract development.",
  },
  repository: {
    title: "Connect your repository",
    lead: "Link your repository to enable automated builds, security checks and deployments.",
  },
  pipeline: {
    title: "Configure pipeline",
    lead: "Set the build and test commands for your project.",
  },
  team: {
    title: "Invite your team",
    lead: "Step 4 of 5 · Assign a project role before sending each invitation.",
  },
  review: {
    title: "Review project & team",
    lead: "Step 5 of 5 · Confirm project details and assigned team roles.",
  },
};
const CONTINUE_LABEL: Readonly<Record<StepId, string>> = {
  details: "Continue to repository →",
  repository: "Connect repository →",
  pipeline: "Invite team →",
  team: "Continue to review →",
  review: "Create project →",
};

function problemOf(error: unknown): ProblemDetails | undefined {
  return error instanceof ApiResponseError
    ? (error.problem as ProblemDetails | undefined)
    : undefined;
}

/** M5.4.F01: five steps, one create call (ADR-024 rule 6). Figma 6290:40083 … 6290:40172. */
export function ProjectWizard({ orgSlug }: { readonly orgSlug: string }) {
  const router = useRouter();
  const org = useOrgProjects(orgSlug);
  const orgId = org.data?.organization.id;
  const repositories = useRepositories(orgId);
  const create = useCreateProject(orgSlug, orgId);
  const [stepIndex, setStepIndex] = useState(0);
  const [draft, setDraft] = useState<WizardDraft>(EMPTY_DRAFT);
  const [errors, setErrors] = useState<StepErrors>({});
  const [attempt] = useState(() => createAttemptGuard());
  // The mutation keeps its variables (the draft with the RPC URL) until reset. Keep only the
  // outcome here and reset the mutation as soon as it succeeds.
  const [created, setCreated] = useState<CreateOutcome>();
  const { isSuccess, data: createData, reset: resetCreate } = create;
  useEffect(() => {
    if (isSuccess && createData) {
      setCreated(createData);
      resetCreate();
    }
  }, [isSuccess, createData, resetCreate]);

  if (org.isPending) return <Loading message="Loading…" />;
  if (org.error || !org.data) {
    const problem = problemOf(org.error);
    const retry = (
      <Button variant="secondary" onClick={() => void org.refetch()}>
        Try again
      </Button>
    );
    return problem ? (
      <ErrorDisplay problem={problem} action={retry} />
    ) : (
      <ErrorPanel
        title="The wizard could not be loaded"
        message="Try again shortly."
        action={retry}
      />
    );
  }
  if (!canCreateProject(org.data.organization.role)) {
    return (
      <Denied
        title="You can’t create projects here"
        message="Ask an organization Owner or Admin to create a project."
        action={
          <Link className={styles.link} href={links.orgProjects(orgSlug)}>
            Back to projects
          </Link>
        }
      />
    );
  }

  const step = WIZARD_STEPS[stepIndex]!;
  const heading = HEADINGS[step.id];

  function change(patch: Partial<WizardDraft>) {
    attempt.renew();
    if (create.isError) create.reset();
    setDraft((previous) => ({ ...previous, ...patch }));
    setErrors((previous) => {
      const next = { ...previous };
      for (const field of Object.keys(patch)) delete next[field];
      return next;
    });
  }

  function go(target: StepId) {
    setErrors({});
    setStepIndex(WIZARD_STEPS.findIndex((item) => item.id === target));
  }

  function next() {
    const found = validateStep(step.id, draft);
    setErrors(found);
    if (Object.keys(found).length === 0) setStepIndex(stepIndex + 1);
  }

  function back() {
    if (stepIndex === 0) router.back();
    else go(WIZARD_STEPS[stepIndex - 1]!.id);
  }

  function submit() {
    const invalid = firstInvalidStep(draft);
    if (invalid) {
      setErrors(validateStep(invalid, draft));
      setStepIndex(WIZARD_STEPS.findIndex((item) => item.id === invalid));
      return;
    }
    startSubmit(attempt, (idempotencyKey, settled) =>
      create.mutate(
        { draft, idempotencyKey },
        {
          onSuccess: (outcome) => {
            // The RPC URL is not kept once it has been sent.
            setDraft((previous) => ({ ...previous, sepoliaRpcUrl: "" }));
            if (outcome.environment !== "failed") {
              // The project opens on its runs, where Run #1 is listed (#156).
              router.push(links.builds(orgSlug, outcome.project.projectId as ProjectId));
            }
          },
          onError: (error) => {
            // A refused field sends the user back to the step that edits it.
            const refused = mapProblemFields(problemOf(error), SERVER_FIELD_PATHS);
            const placed =
              refused.kind === "validation"
                ? placeServerErrors(refused.fields)
                : placeM1Refusal(problemOf(error));
            if (!placed) return;
            if (placed.step === "repository") {
              // The choice is no longer possible: clear it and read the list again.
              setDraft((previous) => ({ ...previous, repositoryId: "" }));
              attempt.renew();
              void repositories.refetch();
            }
            setErrors(placed.errors);
            setStepIndex(WIZARD_STEPS.findIndex((item) => item.id === placed.step));
          },
          onSettled: settled,
        },
      ),
    );
  }

  if (created?.environment === "failed") {
    const projectId = created.project.projectId as ProjectId;
    const environmentProblem = problemOf(created.environmentError);
    return (
      <section className={styles.screen} aria-labelledby="wizard-heading">
        <h1 id="wizard-heading">Project created</h1>
        <div className={styles.panel} role="alert">
          <p className={styles.facts}>
            The project was created, but its Sepolia environment could not be saved. You can add it
            again from the project’s environments page.
          </p>
          {environmentProblem && <ErrorDisplay problem={environmentProblem} />}
          <div className={styles.row}>
            <Link className={styles.link} href={links.environments(orgSlug, projectId)}>
              Add the environment
            </Link>
            <Link className={styles.link} href={links.builds(orgSlug, projectId)}>
              Open the project
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const error = create.error;
  const problem = problemOf(error);
  const feedback = problem ? mapProblemFields(problem, SERVER_FIELD_PATHS) : undefined;
  const repository = repositories.data?.find((entry) => entry.repositoryId === draft.repositoryId);

  return (
    <section className={styles.screen} aria-labelledby="wizard-heading">
      <nav aria-label="Breadcrumb" className={styles.breadcrumbs}>
        <Link href={links.orgProjects(orgSlug)}>Projects</Link>
        <ChevronRight size={16} aria-hidden="true" />
        <span aria-current="page">{heading.title}</span>
      </nav>
      <h1 id="wizard-heading">{heading.title}</h1>
      <p className={styles.lead}>{heading.lead}</p>
      <div className={styles.layout}>
        <Stepper current={step.id} onGo={go} />
        <form
          className={styles.panel}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (step.id === "review") submit();
            else next();
          }}
        >
          {step.id === "details" && <DetailsStep draft={draft} errors={errors} onChange={change} />}
          {step.id === "repository" && orgId && (
            <RepositoryStep
              orgSlug={orgSlug}
              orgId={orgId}
              draft={draft}
              errors={errors}
              onChange={change}
            />
          )}
          {step.id === "pipeline" && (
            <PipelineStep draft={draft} errors={errors} onChange={change} />
          )}
          {step.id === "team" && <TeamStep draft={draft} onChange={change} />}
          {step.id === "review" && (
            <>
              <h2 className={styles.ready}>Ready to create {draft.name.trim()}</h2>
              <div className={styles.facts}>
                <p>{repository?.fullName ?? "Repository chosen"} · Hardhat · main (from GitHub)</p>
                <p>
                  Pipeline: Checkout → Build → Test → Slither → Policy → Cleanup · Triggers: push to
                  main, manual · Node {draft.nodeVersion}
                </p>
                {!rpcUrlProblem(draft.sepoliaRpcUrl) && draft.sepoliaRpcUrl.trim() && (
                  <p>Sepolia RPC URL: set, saved after the project is created.</p>
                )}
              </div>
              <p className={styles.strong}>
                You will be added to this project as Project Manager (PM).
              </p>
              <p className={styles.hint}>
                ▶ Run #1 starts on the latest commit of main as soon as you create the project.
              </p>
              <p className={styles.strong}>
                Invitations · {draft.invitations.length} listed, not sent yet
              </p>
              <InvitationList draft={draft} />
              <p className={styles.note}>
                Each invite is tied to its email and assigned project role. Invitations do not grant
                workspace-wide administrator access.
              </p>
            </>
          )}
          {feedback?.kind === "validation" && feedback.summary.length > 0 && (
            <div role="alert" className={styles.summary}>
              {feedback.summary.map((message, index) => (
                <p key={index}>{message}</p>
              ))}
            </div>
          )}
          {error && feedback?.kind !== "validation" && !placeM1Refusal(problem) && (
            <div role="alert">
              {problem ? (
                <ErrorDisplay
                  problem={problem}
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
          <div className={styles.actions}>
            <Button
              variant="secondary"
              onClick={back}
              disabled={create.isPending || created !== undefined}
            >
              ← Back
            </Button>
            <Button
              type="submit"
              disabled={
                create.isPending ||
                created !== undefined ||
                // A failed refresh keeps the old list cached, so data alone is not enough.
                (step.id === "repository" && (!repositories.data || repositories.isError))
              }
              aria-busy={create.isPending}
            >
              {create.isPending ? "Creating…" : CONTINUE_LABEL[step.id]}
            </Button>
          </div>
        </form>
      </div>
    </section>
  );
}
