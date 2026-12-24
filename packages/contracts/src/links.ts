// @provider platform (lead, packages/contracts)
// @consumers m1, m2, m3, m4, m5, web
// In-app link builders (ADR-003 rule 8). Every link another module or a notification/audit record
// needs is built here, never by string concatenation in features. Paths follow ADR-003 rule 6;
// links.spec.ts checks each one against apps/web/src/app.
import type {
  AlertId,
  ArtifactId,
  DeploymentAttemptId,
  EnvironmentId,
  ProjectId,
  RegistryEntryId,
  ScanId,
  WatcherFailureId,
  WatcherId,
} from "./common/brands.js";

const seg = (value: string | number): string => encodeURIComponent(String(value));
const org = (orgSlug: string): string => `/orgs/${seg(orgSlug)}`;
const project = (orgSlug: string, projectId: ProjectId): string =>
  `${org(orgSlug)}/projects/${seg(projectId)}`;

// ASSUMPTION: builder names are new (only `links.run(orgSlug, projectId, runNumber)` is named in
// ADR-003 r8); all take (orgSlug, projectId, …) in that order. The deployment detail segment is
// the attempt ID (ADR-003 r6 `[deploymentId]`).
export const links = {
  // Organization and user
  newOrganization: () => "/orgs/new",
  orgProjects: (orgSlug: string) => org(orgSlug),
  newProject: (orgSlug: string) => `${org(orgSlug)}/projects/new`,
  orgPeople: (orgSlug: string) => `${org(orgSlug)}/people`,
  orgSettings: (orgSlug: string) => `${org(orgSlug)}/settings`,
  orgIntegrations: (orgSlug: string) => `${org(orgSlug)}/integrations`,
  notifications: () => "/notifications",
  account: () => "/account",

  // Project (base P = /orgs/[orgSlug]/projects/[projectId])
  projectOverview: (orgSlug: string, projectId: ProjectId) =>
    `${project(orgSlug, projectId)}/overview`,
  builds: (orgSlug: string, projectId: ProjectId) => `${project(orgSlug, projectId)}/build`,
  run: (orgSlug: string, projectId: ProjectId, runNumber: number) =>
    `${project(orgSlug, projectId)}/build/runs/${seg(runNumber)}`,
  artifacts: (orgSlug: string, projectId: ProjectId) => `${project(orgSlug, projectId)}/artifacts`,
  artifact: (orgSlug: string, projectId: ProjectId, artifactId: ArtifactId) =>
    `${project(orgSlug, projectId)}/artifacts/${seg(artifactId)}`,
  scans: (orgSlug: string, projectId: ProjectId) => `${project(orgSlug, projectId)}/security/scans`,
  scan: (orgSlug: string, projectId: ProjectId, scanId: ScanId) =>
    `${project(orgSlug, projectId)}/security/scans/${seg(scanId)}`,
  approvals: (orgSlug: string, projectId: ProjectId) => `${project(orgSlug, projectId)}/approvals`,
  approval: (orgSlug: string, projectId: ProjectId, runNumber: number) =>
    `${project(orgSlug, projectId)}/approvals/${seg(runNumber)}`,
  deployments: (orgSlug: string, projectId: ProjectId) =>
    `${project(orgSlug, projectId)}/deployments`,
  deployment: (orgSlug: string, projectId: ProjectId, deploymentAttemptId: DeploymentAttemptId) =>
    `${project(orgSlug, projectId)}/deployments/${seg(deploymentAttemptId)}`,
  registry: (orgSlug: string, projectId: ProjectId) => `${project(orgSlug, projectId)}/registry`,
  registryEntry: (orgSlug: string, projectId: ProjectId, entryId: RegistryEntryId) =>
    `${project(orgSlug, projectId)}/registry/${seg(entryId)}`,
  releaseReport: (orgSlug: string, projectId: ProjectId, entryId: RegistryEntryId) =>
    `${project(orgSlug, projectId)}/registry/${seg(entryId)}/report`,
  monitoring: (orgSlug: string, projectId: ProjectId) =>
    `${project(orgSlug, projectId)}/monitoring`,
  watchers: (orgSlug: string, projectId: ProjectId) =>
    `${project(orgSlug, projectId)}/monitoring/watchers`,
  addWatcher: (orgSlug: string, projectId: ProjectId) =>
    `${project(orgSlug, projectId)}/monitoring/watchers/new`,
  watcher: (orgSlug: string, projectId: ProjectId, watcherId: WatcherId) =>
    `${project(orgSlug, projectId)}/monitoring/watchers/${seg(watcherId)}`,
  addWatcherEvent: (orgSlug: string, projectId: ProjectId, watcherId: WatcherId) =>
    `${project(orgSlug, projectId)}/monitoring/watchers/${seg(watcherId)}/events/new`,
  events: (orgSlug: string, projectId: ProjectId) =>
    `${project(orgSlug, projectId)}/monitoring/events`,
  failures: (orgSlug: string, projectId: ProjectId) =>
    `${project(orgSlug, projectId)}/monitoring/failures`,
  failure: (orgSlug: string, projectId: ProjectId, failureId: WatcherFailureId) =>
    `${project(orgSlug, projectId)}/monitoring/failures/${seg(failureId)}`,
  alerts: (orgSlug: string, projectId: ProjectId) => `${project(orgSlug, projectId)}/alerts`,
  alertRules: (orgSlug: string, projectId: ProjectId) =>
    `${project(orgSlug, projectId)}/alerts/rules`,
  createAlertRule: (orgSlug: string, projectId: ProjectId) =>
    `${project(orgSlug, projectId)}/alerts/rules/new`,
  alert: (orgSlug: string, projectId: ProjectId, alertId: AlertId) =>
    `${project(orgSlug, projectId)}/alerts/${seg(alertId)}`,
  environments: (orgSlug: string, projectId: ProjectId) =>
    `${project(orgSlug, projectId)}/environments`,
  environment: (orgSlug: string, projectId: ProjectId, environmentId: EnvironmentId) =>
    `${project(orgSlug, projectId)}/environments/${seg(environmentId)}`,
  variables: (orgSlug: string, projectId: ProjectId) => `${project(orgSlug, projectId)}/variables`,
  audit: (orgSlug: string, projectId: ProjectId) => `${project(orgSlug, projectId)}/audit`,
  team: (orgSlug: string, projectId: ProjectId) => `${project(orgSlug, projectId)}/team`,
  projectSettings: (
    orgSlug: string,
    projectId: ProjectId,
    tab: "general" | "integrations" | "governance" | "danger-zone",
  ) => `${project(orgSlug, projectId)}/settings/${tab}`,
} as const;
