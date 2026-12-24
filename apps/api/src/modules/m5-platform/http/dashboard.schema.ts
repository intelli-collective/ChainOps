// Response schema for GET /api/v1/projects/{projectId}/dashboard (C-034, #294 / P-50).
// ASSUMPTION: kept inside M5 like governance.schema.ts (API-21 would put it in packages/contracts,
// which needs the lead). Only the sections that have a provider today are typed in full:
// `pipeline`, `deployments` and `recentActivity`. `governance` and `monitoring` stay `unknown`
// until the module that binds each provider (P-51) adds its section here.
import {
  AUDIT_ACTION_VALUES,
  AUDIT_RESOURCE_TYPE_VALUES,
  CONNECTION_STATUS_VALUES,
  DEPLOYMENT_FAILURE_REASON_VALUES,
  DEPLOYMENT_STAGE_VALUES,
  DEPLOYMENT_STATUS_VALUES,
  NETWORK_VALUES,
  REGISTRY_STATUS_VALUES,
  REGISTRY_SYNC_STATUS_VALUES,
  RUN_OUTCOME_VALUES,
  RUN_STATUS_VALUES,
  RUN_TRIGGER_VALUES,
  SYSTEM_COMPONENT_VALUES,
} from "@chainops/contracts";
import { z } from "zod";

/** ADR-027 rule 6.3: a failed section answers by itself, with the error code and correlation ID. */
const section = <T extends z.ZodType>(data: T) =>
  z.discriminatedUnion("status", [
    z.strictObject({ status: z.literal("ok"), data }),
    z.strictObject({
      status: z.literal("unavailable"),
      code: z.string(),
      correlationId: z.string(),
    }),
  ]);

const runSummary = z.strictObject({
  runId: z.string(),
  projectId: z.string(),
  runNumber: z.number().int(),
  status: z.enum(RUN_STATUS_VALUES),
  outcome: z.enum(RUN_OUTCOME_VALUES).nullable(),
  branch: z.string(),
  commitSha: z.string().nullable(),
  trigger: z.enum(RUN_TRIGGER_VALUES),
  triggeredByUserId: z.string().nullable(),
  createdAt: z.string(),
  finishedAt: z.string().nullable(),
  durationMs: z.number().nullable(),
});

const sourceStatus = z.strictObject({
  repositoryId: z.string(),
  repoFullName: z.string(),
  defaultBranch: z.string(),
  releaseBranch: z.literal("main"),
  status: z.enum(CONNECTION_STATUS_VALUES),
  lastError: z.string().nullable(),
  installationStatus: z.enum(CONNECTION_STATUS_VALUES),
});

const pipelineSummary = z.strictObject({
  latestRuns: z.array(runSummary),
  source: sourceStatus.nullable(),
});

const deploymentSummary = z.strictObject({
  deploymentAttemptId: z.string(),
  environmentId: z.string(),
  runId: z.string(),
  contractName: z.string(),
  status: z.enum(DEPLOYMENT_STATUS_VALUES),
  stage: z.enum(DEPLOYMENT_STAGE_VALUES).nullable(),
  failureReason: z.enum(DEPLOYMENT_FAILURE_REASON_VALUES).nullable(),
  registrySyncStatus: z.enum(REGISTRY_SYNC_STATUS_VALUES).nullable(),
  requestedAt: z.string(),
});

/** `deployBlockNumber` is a decimal string (R10, API-09). */
const releaseEvidence = z.strictObject({
  registryEntryId: z.string(),
  deploymentAttemptId: z.string(),
  runId: z.string(),
  artifactId: z.string(),
  environmentId: z.string(),
  network: z.enum(NETWORK_VALUES),
  contractName: z.string(),
  txHash: z.string(),
  contractAddress: z.string(),
  deployBlockNumber: z.string(),
  confirmedAt: z.string(),
  version: z.number().int(),
  lifecycle: z.enum(REGISTRY_STATUS_VALUES),
  requestedByUserId: z.string(),
});

const deploymentsSummary = z.strictObject({
  latestDeploymentPerEnvironment: z.array(deploymentSummary),
  latestReleases: z.array(
    z.strictObject({ environmentId: z.string(), release: releaseEvidence.nullable() }),
  ),
});

const person = z.strictObject({ userId: z.string(), displayName: z.string().nullable() });

const activityItem = z.strictObject({
  id: z.string(),
  occurredAt: z.string(),
  actor: z.discriminatedUnion("kind", [
    z.strictObject({
      kind: z.literal("user"),
      userId: z.string(),
      displayName: z.string().nullable(),
    }),
    z.strictObject({
      kind: z.literal("system"),
      component: z.enum(SYSTEM_COMPONENT_VALUES),
      onBehalfOf: person.nullable(),
    }),
  ]),
  action: z.enum(AUDIT_ACTION_VALUES),
  resource: z.strictObject({ type: z.enum(AUDIT_RESOURCE_TYPE_VALUES), id: z.string() }),
  correlationId: z.string(),
});

export const projectDashboard = z.strictObject({
  projectId: z.string(),
  generatedAt: z.string(),
  pipeline: section(pipelineSummary),
  governance: section(z.unknown()),
  deployments: section(deploymentsSummary),
  monitoring: section(z.unknown()),
  recentActivity: section(z.array(activityItem)),
});
export type ProjectDashboardResponse = z.infer<typeof projectDashboard>;
