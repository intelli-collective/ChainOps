import { describe, expect, it } from "vitest";
import { fx } from "../../../../test/support/fixtures/index.js";
import { m1Ids } from "../../../../test/support/stand-ins/m1/index.js";
import { STAND_IN_CORRELATION_ID } from "../../../../test/support/stand-ins/m5/index.js";
import type { ArtifactRow, RunRow } from "../infra/runs.repository.js";
import {
  decodeRunCursor,
  encodeRunCursor,
  toRunEvidence,
  toRunSummary,
} from "./run-read.service.js";

const queued: RunRow = {
  id: m1Ids.run129,
  projectId: fx.project.chainVault.id,
  runNumber: 129,
  trigger: "manual",
  rerunOfRunId: null,
  triggeredByUserId: fx.user.developer.id,
  githubPusherLogin: null,
  commitSha: null,
  branch: "feature/escrow-fees",
  configVersionId: m1Ids.configV1,
  status: "queued",
  outcome: null,
  outcomeReason: null,
  testsPassed: null,
  testsFailed: null,
  toolVersions: null,
  buildVariableNames: [],
  correlationId: STAND_IN_CORRELATION_ID,
  createdAt: new Date("2026-12-05T10:00:00.000Z"),
  startedAt: null,
  outcomeAt: null,
  finishedAt: null,
  cancelRequestedByUserId: null,
  cancelRequestedAt: null,
  updatedAt: new Date("2026-12-05T10:00:00.000Z"),
};

const artifact = (compilerVersion: string, contractName: string): ArtifactRow => ({
  id: m1Ids.escrowArtifact,
  runId: m1Ids.run129,
  projectId: fx.project.chainVault.id,
  contractName,
  sourceFile: `contracts/${contractName}.sol`,
  kind: "deployable",
  storageKey: "internal-key",
  sha256: "a".repeat(64),
  sizeBytes: 8,
  compilerVersion,
  compilerSettings: {},
  createdAt: new Date("2026-12-05T10:01:00.000Z"),
});

describe("run read mapping (T-M1-022)", () => {
  it("a queued run has no duration, SHA or finish time", () => {
    expect(toRunSummary(queued)).toMatchObject({
      status: "queued",
      outcome: null,
      commitSha: null,
      finishedAt: null,
      durationMs: null,
      createdAt: "2026-12-05T10:00:00.000Z",
    });
  });

  it("duration runs from the executor's start to the end of the run", () => {
    const finished: RunRow = {
      ...queued,
      status: "finished",
      outcome: "passed",
      startedAt: new Date("2026-12-05T10:00:30.000Z"),
      finishedAt: new Date("2026-12-05T10:04:30.000Z"),
    };
    expect(toRunSummary(finished).durationMs).toBe(240_000);
  });

  it("[C-007] evidence: missing stages are pending, compiler versions are unique and sorted, tool versions are strings only", () => {
    const evidence = toRunEvidence(
      { ...queued, toolVersions: { node: "24.23.0", bad: 3 } },
      [],
      [artifact("0.8.28", "Escrow"), artifact("0.8.20", "Mock"), artifact("0.8.28", "Vault")],
    );

    expect(evidence.build).toEqual({ status: "pending", compilerVersions: ["0.8.20", "0.8.28"] });
    expect(evidence.tests).toEqual({ status: "pending", passed: 0, failed: 0 });
    expect(evidence.toolVersions).toEqual({ node: "24.23.0" });
    expect(JSON.stringify(evidence)).not.toContain("internal-key");
  });

  it("cursors round-trip and reject anything else", () => {
    expect(decodeRunCursor(encodeRunCursor(128))).toBe(128);
    for (const bad of [
      "not-ours",
      Buffer.from("{}").toString("base64url"),
      Buffer.from('{"n":0}').toString("base64url"),
      Buffer.from('{"n":"5"}').toString("base64url"),
      Buffer.from('{"n":1.5}').toString("base64url"),
    ]) {
      expect(decodeRunCursor(bad)).toBeNull();
    }
  });
});
