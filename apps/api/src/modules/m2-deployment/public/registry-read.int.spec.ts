// C-026 contract suite: Registry and deployment reads (ADR-027 rules 3.5-3.6, TST-11).
// Runs against the stand-in now; the real facade ticket adds the real side.
import type {
  Address,
  ArtifactId,
  CallContext,
  CorrelationId,
  DeploymentAttemptId,
  EnvironmentId,
  IsoUtcString,
  m2,
  ProjectId,
  RegistryEntryId,
  RunId,
  TxHash,
} from "@chainops/contracts";
import { expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { RegistryReadStandIn } from "../../../../test/support/stand-ins/m2/index.js";

type DeploymentSummary = m2.DeploymentSummary;
type RegistryReadService = m2.RegistryReadService;
type ReleaseEvidence = m2.ReleaseEvidence;

// ASSUMPTION: registry entry, deployment attempt, run, artifact, and environment IDs are local to
// this suite until M1/M2 add them to shared fixtures. Same UUIDv7 layout as fixtures/index.ts.
const projectId = fx.project.chainVault.id;
const emptyProjectId = "019ae000-0000-7000-8000-000000000303" as ProjectId;
const envLocal = "019ae000-0000-7000-8000-000000000f01" as EnvironmentId;
const envSepolia = "019ae000-0000-7000-8000-000000000f02" as EnvironmentId;
const unknownEntryId = "019ae000-0000-7000-8000-000000000a99" as RegistryEntryId;

const supersededV1: ReleaseEvidence = {
  registryEntryId: "019ae000-0000-7000-8000-000000000a01" as RegistryEntryId,
  deploymentAttemptId: "019ae000-0000-7000-8000-000000000e21" as DeploymentAttemptId,
  runId: "019ae000-0000-7000-8000-000000000701" as RunId,
  artifactId: "019ae000-0000-7000-8000-000000000801" as ArtifactId,
  environmentId: envLocal,
  network: "local_hardhat",
  contractName: "Vault",
  txHash: "0x0000000000000000000000000000000000000000000000000000000000000001" as TxHash,
  contractAddress: "0x1111111111111111111111111111111111111111" as Address,
  deployBlockNumber: 10n,
  confirmedAt: "2026-12-05T10:00:00.000Z" as IsoUtcString,
  version: 1,
  lifecycle: "superseded",
  requestedByUserId: fx.user.developer.id,
};

const activeV2: ReleaseEvidence = {
  ...supersededV1,
  registryEntryId: "019ae000-0000-7000-8000-000000000a02" as RegistryEntryId,
  deploymentAttemptId: "019ae000-0000-7000-8000-000000000e22" as DeploymentAttemptId,
  txHash: "0x0000000000000000000000000000000000000000000000000000000000000002" as TxHash,
  contractAddress: "0x2222222222222222222222222222222222222222" as Address,
  deployBlockNumber: 14n,
  confirmedAt: "2026-12-05T11:00:00.000Z" as IsoUtcString,
  version: 2,
  lifecycle: "active",
};

const activeTokenV3: ReleaseEvidence = {
  ...supersededV1,
  registryEntryId: "019ae000-0000-7000-8000-000000000a04" as RegistryEntryId,
  deploymentAttemptId: "019ae000-0000-7000-8000-000000000e24" as DeploymentAttemptId,
  contractName: "Token",
  txHash: "0x0000000000000000000000000000000000000000000000000000000000000004" as TxHash,
  contractAddress: "0x4444444444444444444444444444444444444444" as Address,
  deployBlockNumber: 12n,
  confirmedAt: "2026-12-05T10:30:00.000Z" as IsoUtcString,
  version: 3,
  lifecycle: "active",
};

const resetSepolia: ReleaseEvidence = {
  ...supersededV1,
  registryEntryId: "019ae000-0000-7000-8000-000000000a03" as RegistryEntryId,
  deploymentAttemptId: "019ae000-0000-7000-8000-000000000e23" as DeploymentAttemptId,
  environmentId: envSepolia,
  network: "sepolia",
  version: 1,
  lifecycle: "local_network_reset",
};

const latestDeployment: DeploymentSummary = {
  deploymentAttemptId: activeV2.deploymentAttemptId,
  environmentId: envLocal,
  runId: activeV2.runId,
  contractName: "Vault",
  status: "confirmed",
  stage: null,
  failureReason: null,
  registrySyncStatus: "registered",
  requestedAt: "2026-12-05T10:59:00.000Z" as IsoUtcString,
};

const ctx: CallContext = {
  actor: { kind: "user", userId: fx.user.developer.id },
  organizationId: fx.org.chainOpsTeam.id,
  projectId,
  correlationId: "019ae000-0000-7000-8000-000000000c13" as CorrelationId,
};

const registryReadContract = defineContractSuite<RegistryReadService>(
  "RegistryReadService",
  (service) => {
    it("[AC-T-M2-001] returns release evidence for a known registry entry", async () => {
      expect(await service().getReleaseEvidence(ctx, activeV2.registryEntryId)).toEqual({
        ok: true,
        value: activeV2,
      });
    });

    it("[AC-T-M2-001] returns PLATFORM_NOT_FOUND for an unknown registry entry", async () => {
      const result = await service().getReleaseEvidence(ctx, unknownEntryId);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.category).toBe("notFound");
        expect(result.error.code).toBe("PLATFORM_NOT_FOUND");
      }
    });

    it("[AC-T-M2-001] lists newest active release by confirmedAt across contract families (excludes superseded/reset)", async () => {
      const releases = await service().listLatestReleases(ctx, projectId);
      // ASSUMPTION: empty-state (omit vs release: null) is open under M5.6.F01; the real side decides.
      expect(releases.find((r) => r.environmentId === envLocal)).toEqual({
        environmentId: envLocal,
        release: activeV2,
      });
      // Local-reset is never "latest" (ADR-027 rule 3.5), whichever empty state is chosen.
      expect(releases.find((r) => r.environmentId === envSepolia)?.release ?? null).toBeNull();
    });

    it("[AC-T-M2-001] returns latest deployments for a project and empty for projects without deployments", async () => {
      expect(await service().getLatestDeployments(ctx, projectId)).toEqual([latestDeployment]);
      expect(await service().getLatestDeployments(ctx, emptyProjectId)).toEqual([]);
    });
  },
);

registryReadContract(
  "stand-in",
  () =>
    new RegistryReadStandIn({
      entries: [
        { projectId, evidence: supersededV1 },
        { projectId, evidence: activeTokenV3 },
        { projectId, evidence: activeV2 },
        { projectId, evidence: resetSepolia },
      ],
      deployments: [{ projectId, summary: latestDeployment }],
    }),
);
