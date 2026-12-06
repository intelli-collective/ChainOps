// Stand-in for M1's C-007 run reads (TST-10, TST-11; ADR-026 rule 13.3).
// In memory only: tests seed runs through the constructor; run #128 (passed, `main`) is the default.
import type {
  CallContext,
  CommitSha,
  IsoUtcString,
  m1,
  Result,
  RunId,
  Sha256Hex,
} from "@chainops/contracts";
import { fail, ok } from "../../../../src/platform/errors/result.js";
import { fx } from "../../fixtures/index.js";
import { m1Ids } from "./ids.js";

type ArtifactRef = m1.ArtifactRef;
type RunEvidence = m1.RunEvidence;
type RunReadService = m1.RunReadService;
type RunSummary = m1.RunSummary;

/** Placeholder commit and hashes (TST-07): readable, never real repository data. */
export const placeholderCommitSha = "1".repeat(40) as CommitSha;
export const placeholderSha256 = (n: number) => String(n).padStart(64, "0") as Sha256Hex;

export const escrowArtifactRef: ArtifactRef = {
  artifactId: m1Ids.escrowArtifact,
  runId: m1Ids.run128,
  contractName: "Escrow",
  sourcePath: "contracts/Escrow.sol",
  kind: "deployable",
  sha256: placeholderSha256(1),
};

export const mockArtifactRef: ArtifactRef = {
  artifactId: m1Ids.mockArtifact,
  runId: m1Ids.run128,
  contractName: "MockToken",
  sourcePath: "contracts/test/MockToken.sol",
  kind: "test_only",
  sha256: placeholderSha256(2),
};

export const run128Evidence: RunEvidence = {
  runId: m1Ids.run128,
  projectId: fx.project.chainVault.id,
  runNumber: 128,
  branch: "main",
  commitSha: placeholderCommitSha,
  trigger: "push",
  triggeredByUserId: fx.user.developer.id,
  githubPusherLogin: null,
  configVersionId: m1Ids.configV1,
  build: { status: "passed", compilerVersions: ["0.8.28"] },
  tests: { status: "passed", passed: 12, failed: 0 },
  artifacts: [escrowArtifactRef, mockArtifactRef],
  toolVersions: { node: "24.23.0", hardhat: "3.0.0", slither: "0.11.3" },
  buildVariableNames: ["ETHERSCAN_NETWORK"],
};

export const run128Summary: RunSummary = {
  runId: m1Ids.run128,
  projectId: fx.project.chainVault.id,
  runNumber: 128,
  status: "finished",
  outcome: "passed",
  branch: "main",
  commitSha: placeholderCommitSha,
  trigger: "push",
  triggeredByUserId: fx.user.developer.id,
  createdAt: "2026-12-05T10:00:00.000Z" as IsoUtcString,
  finishedAt: "2026-12-05T10:04:00.000Z" as IsoUtcString,
  durationMs: 240_000,
};

export interface RunSeed {
  readonly summary: RunSummary;
  /** Absent while the run has no evidence yet (queued or running). */
  readonly evidence?: RunEvidence;
}

export class RunReadServiceStandIn implements RunReadService {
  private readonly runs: ReadonlyMap<RunId, RunSeed>;

  constructor(
    runs: ReadonlyArray<RunSeed> = [{ summary: run128Summary, evidence: run128Evidence }],
  ) {
    this.runs = new Map(runs.map((run) => [run.summary.runId, run]));
  }

  getEvidence(_ctx: CallContext, runId: RunId): Promise<Result<RunEvidence>> {
    const evidence = this.runs.get(runId)?.evidence;
    return Promise.resolve(
      evidence ? ok(evidence) : fail("notFound", "PLATFORM_NOT_FOUND", "Run not found."),
    );
  }

  /** Batched; runs outside the stand-in's data are omitted, as runs outside `ctx` scope are. */
  getRunSummaries(
    _ctx: CallContext,
    runIds: ReadonlyArray<RunId>,
  ): Promise<ReadonlyMap<RunId, RunSummary>> {
    const found = new Map<RunId, RunSummary>();
    for (const runId of runIds) {
      const run = this.runs.get(runId);
      if (run) found.set(runId, run.summary);
    }
    return Promise.resolve(found);
  }
}
