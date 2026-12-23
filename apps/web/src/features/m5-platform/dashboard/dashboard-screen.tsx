"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Box } from "lucide-react";
import { links, type DeploymentAttemptId, type ProjectId } from "@chainops/contracts";
import { ErrorDisplay, type ProblemDetails } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";
import { useEnvironments } from "#m1/environments";
import { useOrgProjects, type OrgProject } from "#m5/orgs";
import { Button } from "#ui/button";
import { ErrorPanel, Loading } from "#ui/screen-states";
import { StatusBadge } from "#ui/status-badge";
import { actionLabel, actorLabel, formatAuditTime, resourceHref } from "../audit/audit";
import { losesAccess } from "../audit/audit-screen";
import {
  activeRuns,
  attemptToShow,
  contractLabel,
  environmentCards,
  formatConfirmedDay,
  formatRunDay,
  isForbiddenCode,
  isWaitingForRegistry,
  latestFinishedRun,
  networkName,
  newestAttempt,
  registryWaitLine,
  repositoryLine,
  runCounts,
  shortAddress,
  shortCommit,
  type Dashboard,
  type DashboardEnvironment,
  type DashboardRun,
  type DashboardSection,
  type DeploymentsSummary,
  type EnvironmentCard,
  type PipelineSummary,
} from "./dashboard";
import { useDashboard } from "./use-dashboard";
import styles from "./dashboard.module.css";

type Unavailable = Extract<DashboardSection<unknown>, { status: "unavailable" }>;

/** One run's status: the outcome once it has finished, otherwise where it is in its life. */
function RunBadge({ run }: { readonly run: DashboardRun }) {
  return run.status === "finished" && run.outcome ? (
    <StatusBadge domain="runOutcome" value={run.outcome} variant="pill" />
  ) : (
    <StatusBadge domain="runStatus" value={run.status} variant="pill" />
  );
}

/** ADR-027 rule 6.3: this card says it is unavailable; the other cards keep working. */
function CardUnavailable({
  what,
  section,
  onRetry,
}: {
  readonly what: string;
  readonly section: Unavailable;
  readonly onRetry: () => void;
}) {
  return (
    <div role="alert" className={styles.unavailable}>
      <p>{what} is unavailable right now.</p>
      {section.correlationId ? (
        <p className={styles.muted}>Reference: {section.correlationId}</p>
      ) : null}
      <Button variant="secondary" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

function Card({
  id,
  title,
  aside,
  children,
}: {
  readonly id: string;
  readonly title: string;
  readonly aside?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <section className={styles.card} aria-labelledby={id}>
      <div className={styles.cardHeader}>
        <h2 id={id}>{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function HappeningNow({
  pipeline,
  orgSlug,
  projectId,
  onRetry,
}: {
  readonly pipeline: DashboardSection<PipelineSummary>;
  readonly orgSlug: string;
  readonly projectId: ProjectId;
  readonly onRetry: () => void;
}) {
  return (
    <Card
      id="dashboard-now"
      title="Happening now"
      aside={<span className={styles.live}>Live</span>}
    >
      {pipeline.status === "unavailable" ? (
        <CardUnavailable what="Pipeline status" section={pipeline} onRetry={onRetry} />
      ) : activeRuns(pipeline.data.latestRuns).length === 0 ? (
        <p className={styles.muted}>No run is running or queued.</p>
      ) : (
        <ul className={styles.list}>
          {activeRuns(pipeline.data.latestRuns).map((run) => (
            <li key={run.runNumber} className={styles.row}>
              <strong>Run #{run.runNumber}</strong>
              <span className={styles.muted}>{shortCommit(run.commitSha)}</span>
              <RunBadge run={run} />
              <Link className={styles.link} href={links.run(orgSlug, projectId, run.runNumber)}>
                View run →
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function ProjectHealth({
  pipeline,
  deployments,
  environments,
  orgSlug,
  projectId,
}: {
  readonly pipeline: DashboardSection<PipelineSummary>;
  readonly deployments: DashboardSection<DeploymentsSummary>;
  readonly environments: readonly DashboardEnvironment[] | undefined;
  readonly orgSlug: string;
  readonly projectId: ProjectId;
}) {
  const finished =
    pipeline.status === "ok" ? latestFinishedRun(pipeline.data.latestRuns) : undefined;
  const counts = pipeline.status === "ok" ? runCounts(pipeline.data.latestRuns) : undefined;
  const attempt = deployments.status === "ok" ? newestAttempt(deployments.data) : undefined;
  const attemptEnvironment = attempt
    ? (environments?.find((environment) => environment.id === attempt.environmentId)?.name ??
      "An environment")
    : undefined;
  return (
    <Card id="dashboard-health" title="Project health">
      <ul className={styles.list}>
        <li className={styles.row}>
          <div className={styles.healthText}>
            <strong>Pipeline</strong>
            <span className={styles.muted}>
              {counts
                ? `${counts.running} running · ${counts.queued} queued`
                : "Pipeline status is unavailable."}
            </span>
          </div>
          {finished?.outcome ? (
            <StatusBadge domain="runOutcome" value={finished.outcome} variant="pill" />
          ) : null}
          <Link className={styles.link} href={links.builds(orgSlug, projectId)}>
            Runs →
          </Link>
        </li>
        <li className={styles.row}>
          <div className={styles.healthText}>
            <strong>Deployments</strong>
            <span className={styles.muted}>
              {deployments.status === "unavailable"
                ? "Deployment status is unavailable."
                : attempt
                  ? `Latest: ${attemptEnvironment} · ${attempt.contractName}`
                  : "No deployments yet."}
            </span>
          </div>
          {attempt ? (
            <StatusBadge domain="deploymentStatus" value={attempt.status} variant="pill" />
          ) : null}
          <Link className={styles.link} href={links.deployments(orgSlug, projectId)}>
            Deploy →
          </Link>
        </li>
      </ul>
    </Card>
  );
}

function DetailRow({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <div className={styles.detail}>
      <dt className={styles.muted}>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/**
 * One environment (Figma 6437:20702). The same layout for every environment: what is confirmed
 * there now, or that nothing is. A newer attempt that did not confirm, or that is confirmed and
 * waiting for its Registry entry, is shown by its own status next to what is live.
 */
function EnvironmentCardView({
  card,
  orgSlug,
  projectId,
}: {
  readonly card: EnvironmentCard;
  readonly orgSlug: string;
  readonly projectId: ProjectId;
}) {
  const { release } = card;
  const headingId = `dashboard-env-${card.environmentId}`;
  // The attempt behind the release adds no row. Another attempt does: one that did not confirm, or
  // one confirmed on the network whose Registry entry is not there yet (R294-09).
  const pending = attemptToShow(card);
  const waiting = !release && pending && isWaitingForRegistry(pending) ? pending : null;
  return (
    <section className={styles.envCard} aria-labelledby={headingId}>
      <div className={styles.cardHeader}>
        <h3 id={headingId}>{card.name}</h3>
        {card.connectionStatus ? (
          <StatusBadge
            domain="environmentConnectionStatus"
            value={card.connectionStatus}
            variant="pill"
          />
        ) : null}
      </div>
      {release ? (
        <div className={styles.contract}>
          <strong>{contractLabel(release.contractName, release.version)}</strong>
          <StatusBadge domain="deploymentStatus" value="confirmed" variant="pill" />
        </div>
      ) : waiting ? (
        <p className={styles.muted}>{registryWaitLine(waiting)}</p>
      ) : (
        <p className={styles.muted}>No confirmed deployment yet</p>
      )}
      <dl className={styles.details}>
        {release ? (
          <>
            <DetailRow label="Contract address">
              <span title={release.contractAddress}>{shortAddress(release.contractAddress)}</span>
            </DetailRow>
            <DetailRow label="Confirmed">
              <time dateTime={release.confirmedAt}>{formatConfirmedDay(release.confirmedAt)}</time>
            </DetailRow>
          </>
        ) : card.network ? (
          <DetailRow label="Network">{networkName[card.network]}</DetailRow>
        ) : null}
        {pending ? (
          <DetailRow label="Latest attempt">
            <span className={styles.inline}>
              <StatusBadge domain="deploymentStatus" value={pending.status} variant="pill" />
              {isWaitingForRegistry(pending) && pending.registrySyncStatus ? (
                <StatusBadge
                  domain="registrySyncStatus"
                  value={pending.registrySyncStatus}
                  variant="pill"
                />
              ) : null}
              <Link
                className={styles.link}
                href={links.deployment(
                  orgSlug,
                  projectId,
                  pending.deploymentAttemptId as DeploymentAttemptId,
                )}
                aria-label={`Details of the latest attempt on ${card.name}`}
              >
                Details →
              </Link>
            </span>
          </DetailRow>
        ) : null}
      </dl>
      <div className={styles.actions}>
        {release || waiting ? (
          <>
            <Link className={styles.link} href={links.registry(orgSlug, projectId)}>
              Registry →
            </Link>
            <Link className={styles.link} href={links.deployments(orgSlug, projectId)}>
              Deployment history →
            </Link>
          </>
        ) : (
          <>
            <Link className={styles.link} href={`${links.deployments(orgSlug, projectId)}/new`}>
              New deployment →
            </Link>
            <Link className={styles.link} href={links.environments(orgSlug, projectId)}>
              Environments →
            </Link>
          </>
        )}
      </div>
    </section>
  );
}

/** Figma 6437:20698: what is confirmed on each environment. */
function DeployedNow({
  deployments,
  environments,
  orgSlug,
  projectId,
  onRetry,
}: {
  readonly deployments: DashboardSection<DeploymentsSummary>;
  readonly environments: readonly DashboardEnvironment[] | undefined;
  readonly orgSlug: string;
  readonly projectId: ProjectId;
  readonly onRetry: () => void;
}) {
  const cards = deployments.status === "ok" ? environmentCards(environments, deployments.data) : [];
  return (
    <section className={styles.group} aria-labelledby="dashboard-deployed">
      <div className={styles.groupHeader}>
        <h2 id="dashboard-deployed">Deployed now</h2>
        <p className={styles.muted}>What is confirmed on each environment</p>
      </div>
      {deployments.status === "unavailable" ? (
        <div className={styles.card}>
          <CardUnavailable what="Deployed now" section={deployments} onRetry={onRetry} />
        </div>
      ) : cards.length === 0 ? (
        <div className={styles.card}>
          <p className={styles.muted}>
            No environments yet. Add one to deploy a contract and see it here.
          </p>
          <Link className={styles.link} href={links.environments(orgSlug, projectId)}>
            Environments →
          </Link>
        </div>
      ) : (
        <div className={styles.columns}>
          {cards.map((card) => (
            <EnvironmentCardView
              key={card.environmentId}
              card={card}
              orgSlug={orgSlug}
              projectId={projectId}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function RecentRuns({
  pipeline,
  orgSlug,
  projectId,
  onRetry,
}: {
  readonly pipeline: DashboardSection<PipelineSummary>;
  readonly orgSlug: string;
  readonly projectId: ProjectId;
  readonly onRetry: () => void;
}) {
  return (
    <Card
      id="dashboard-runs"
      title="Recent runs"
      aside={
        <Link className={styles.link} href={links.builds(orgSlug, projectId)}>
          All runs →
        </Link>
      }
    >
      {pipeline.status === "unavailable" ? (
        <CardUnavailable what="Recent runs" section={pipeline} onRetry={onRetry} />
      ) : pipeline.data.latestRuns.length === 0 ? (
        <p className={styles.muted}>No runs yet. Runs appear here after the first push or run.</p>
      ) : (
        <ul className={styles.list}>
          {pipeline.data.latestRuns.map((run) => (
            <li key={run.runNumber} className={styles.row}>
              <Link className={styles.link} href={links.run(orgSlug, projectId, run.runNumber)}>
                #{run.runNumber}
              </Link>
              <span className={styles.muted}>{shortCommit(run.commitSha)}</span>
              <RunBadge run={run} />
              <time className={styles.muted} dateTime={run.createdAt}>
                {formatRunDay(run.createdAt)}
              </time>
              <Link
                className={styles.link}
                href={links.run(orgSlug, projectId, run.runNumber)}
                aria-label={`Details of run #${run.runNumber}`}
              >
                Details →
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function RecentActivity({
  activity,
  orgSlug,
  projectId,
  onRetry,
}: {
  readonly activity: Dashboard["recentActivity"];
  readonly orgSlug: string;
  readonly projectId: ProjectId;
  readonly onRetry: () => void;
}) {
  return (
    <Card
      id="dashboard-activity"
      title="Recent activity"
      aside={
        <Link className={styles.link} href={links.audit(orgSlug, projectId)}>
          Audit trail →
        </Link>
      }
    >
      {activity.status === "unavailable" ? (
        isForbiddenCode(activity.code) ? (
          <p className={styles.muted}>
            Recent activity is shown to the project manager and organization admins.
          </p>
        ) : (
          <CardUnavailable what="Recent activity" section={activity} onRetry={onRetry} />
        )
      ) : activity.data.length === 0 ? (
        <p className={styles.muted}>No activity yet.</p>
      ) : (
        <ul className={styles.list}>
          {activity.data.map((item) => {
            const href = resourceHref(orgSlug, projectId, item.resource);
            return (
              <li key={item.id} className={styles.row}>
                <span className={styles.dot} aria-hidden="true" />
                <div className={styles.healthText}>
                  <strong>{actionLabel(item.action)}</strong>
                  <span className={styles.muted}>
                    {actorLabel(item.actor)} · {formatAuditTime(item.occurredAt)}
                  </span>
                </div>
                {href ? (
                  <Link className={styles.link} href={href}>
                    View →
                  </Link>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function ConnectionChip({ source }: { readonly source: PipelineSummary["source"] }) {
  if (source === null) return <span className={styles.chip}>No repository connected</span>;
  const connected = source.status === "connected" && source.installationStatus === "connected";
  return (
    <span className={connected ? styles.chipOk : styles.chipWarn}>
      {connected ? "GitHub connected" : "GitHub disconnected"}
    </span>
  );
}

function LoadError({ error, onRetry }: { readonly error: unknown; readonly onRetry: () => void }) {
  const problem =
    error instanceof ApiResponseError ? (error.problem as ProblemDetails | undefined) : undefined;
  const retry = (
    <Button variant="secondary" onClick={onRetry}>
      Try again
    </Button>
  );
  return problem ? (
    <ErrorDisplay problem={problem} action={retry} />
  ) : (
    <ErrorPanel
      title="The dashboard could not be loaded"
      message="Try again shortly."
      action={retry}
    />
  );
}

export function DashboardView({
  orgSlug,
  projectId,
  project,
  environments,
  data,
  error,
  onRetry,
}: {
  readonly orgSlug: string;
  readonly projectId: string;
  /** Undefined until the project list has loaded. */
  readonly project?: OrgProject;
  /** M1's environment list; undefined until it has loaded or if it could not be read. */
  readonly environments?: readonly DashboardEnvironment[];
  readonly data: Dashboard | undefined;
  readonly error: unknown;
  readonly onRetry: () => void;
}) {
  if (error && (!data || losesAccess(error))) {
    return (
      <div className={styles.screen}>
        <LoadError error={error} onRetry={onRetry} />
      </div>
    );
  }
  if (!data) return <Loading message="Loading the dashboard…" />;

  const id = projectId as ProjectId;
  const source = data.pipeline.status === "ok" ? data.pipeline.data.source : null;
  const line = repositoryLine(source, project?.framework);
  return (
    <section className={styles.screen} aria-labelledby="dashboard-heading">
      <header className={styles.header}>
        <h1 id="dashboard-heading">{project?.name ?? "Project"}</h1>
        <p className={styles.intro}>
          Project overview · Repository, pipeline results and deployment evidence.
        </p>
        <div className={styles.identity}>
          <Box size={48} aria-hidden="true" className={styles.icon} />
          <div className={styles.identityText}>
            {project ? <StatusBadge domain="projectLifecycle" value={project.lifecycle} /> : null}
            {line ? <p className={styles.muted}>{line}</p> : null}
          </div>
        </div>
        {data.pipeline.status === "ok" ? <ConnectionChip source={source} /> : null}
      </header>
      {error ? <p role="status">Could not refresh. Showing the last result.</p> : null}
      <div className={styles.columns}>
        <HappeningNow pipeline={data.pipeline} orgSlug={orgSlug} projectId={id} onRetry={onRetry} />
        <ProjectHealth
          pipeline={data.pipeline}
          deployments={data.deployments}
          environments={environments}
          orgSlug={orgSlug}
          projectId={id}
        />
      </div>
      <DeployedNow
        deployments={data.deployments}
        environments={environments}
        orgSlug={orgSlug}
        projectId={id}
        onRetry={onRetry}
      />
      <div className={styles.columns}>
        <RecentRuns pipeline={data.pipeline} orgSlug={orgSlug} projectId={id} onRetry={onRetry} />
        <RecentActivity
          activity={data.recentActivity}
          orgSlug={orgSlug}
          projectId={id}
          onRetry={onRetry}
        />
      </div>
    </section>
  );
}

/** M5.6.F01: the project dashboard (Figma 6290:40216). */
export function DashboardScreen({
  orgSlug,
  projectId,
}: {
  readonly orgSlug: string;
  readonly projectId: string;
}) {
  const { data, error, refetch } = useDashboard(projectId);
  // Display only: the name, framework and lifecycle from the caller's own project list.
  const projects = useOrgProjects(orgSlug);
  const project = projects.data?.projects.find((candidate) => candidate.id === projectId);
  // Display only: M1's environment list names the cards. If it cannot be read, the cards fall back
  // to the networks M2 reports and the page still works.
  const environments = useEnvironments(projects.data?.organization.id, projectId);
  return (
    <DashboardView
      orgSlug={orgSlug}
      projectId={projectId}
      project={project}
      environments={environments.data}
      data={data}
      error={error}
      onRetry={() => void refetch()}
    />
  );
}
