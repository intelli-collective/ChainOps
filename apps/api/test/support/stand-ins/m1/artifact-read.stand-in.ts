// Stand-in for M1's C-017 artifact reads (TST-10, TST-11; ADR-026 rule 9).
// In memory only: the Escrow (Deployable) and MockToken (Test only) artifacts of run #128 by default.
import type { ArtifactId, CallContext, Hex, m1, Result, RunId } from "@chainops/contracts";
import { fail, ok } from "../../../../src/platform/errors/result.js";
import { fx } from "../../fixtures/index.js";
import { escrowArtifactRef, mockArtifactRef } from "./run-read.stand-in.js";

type AbiItem = m1.AbiItem;
type ArtifactDetail = m1.ArtifactDetail;
type ArtifactReadService = m1.ArtifactReadService;
type ArtifactRef = m1.ArtifactRef;
type DeployableArtifact = m1.DeployableArtifact;

export const escrowAbi: ReadonlyArray<AbiItem> = [
  { type: "constructor", inputs: [{ name: "arbiter", type: "address" }] },
  {
    type: "event",
    name: "Released",
    inputs: [{ name: "amount", type: "uint256", indexed: false }],
    anonymous: false,
  },
  { type: "function", name: "release", inputs: [], outputs: [], stateMutability: "nonpayable" },
];

/** Placeholder creation bytecode (not a compiled contract). */
export const escrowBytecode: Hex = "0x6080604052348015600f57600080fd5b50";

export interface ArtifactSeed {
  readonly ref: ArtifactRef;
  readonly abi: ReadonlyArray<AbiItem>;
  readonly creationBytecode: Hex;
}

export interface ArtifactReadOptions {
  readonly artifacts?: ReadonlyArray<ArtifactSeed>;
  /** Artifacts whose stored bytes no longer match their SHA-256 (ADR-026 rule 9.3). */
  readonly integrityFailures?: ReadonlyArray<ArtifactId>;
  /** Runs in scope; default: the runs of the seeded artifacts. Other runs are not found. */
  readonly runIds?: ReadonlyArray<RunId>;
}

export const defaultArtifacts: ReadonlyArray<ArtifactSeed> = [
  { ref: escrowArtifactRef, abi: escrowAbi, creationBytecode: escrowBytecode },
  { ref: mockArtifactRef, abi: [], creationBytecode: "0x6080" },
];

export class ArtifactReadServiceStandIn implements ArtifactReadService {
  private readonly artifacts: ReadonlyMap<ArtifactId, ArtifactSeed>;
  private readonly corrupt: ReadonlySet<ArtifactId>;
  private readonly runIds: ReadonlySet<RunId>;

  constructor(options: ArtifactReadOptions = {}) {
    const artifacts = options.artifacts ?? defaultArtifacts;
    this.artifacts = new Map(artifacts.map((a) => [a.ref.artifactId, a]));
    this.corrupt = new Set(options.integrityFailures ?? []);
    this.runIds = new Set(options.runIds ?? artifacts.map((a) => a.ref.runId));
  }

  listForRun(_ctx: CallContext, runId: RunId): Promise<Result<ReadonlyArray<ArtifactRef>>> {
    if (!this.runIds.has(runId)) {
      return Promise.resolve(fail("notFound", "PLATFORM_NOT_FOUND", "Run not found."));
    }
    const refs = [...this.artifacts.values()].map((a) => a.ref).filter((r) => r.runId === runId);
    return Promise.resolve(ok(refs));
  }

  get(_ctx: CallContext, artifactId: ArtifactId): Promise<Result<ArtifactDetail>> {
    const artifact = this.artifacts.get(artifactId);
    if (!artifact) return Promise.resolve(notFound());
    return Promise.resolve(
      ok({
        ref: artifact.ref,
        abi: artifact.abi,
        compilerVersion: "0.8.28",
        sizeBytes: (artifact.creationBytecode.length - 2) / 2,
      }),
    );
  }

  getDeployableArtifact(
    _ctx: CallContext,
    artifactId: ArtifactId,
  ): Promise<Result<DeployableArtifact>> {
    const artifact = this.artifacts.get(artifactId);
    if (!artifact) return Promise.resolve(notFound());
    if (artifact.ref.kind !== "deployable") {
      return Promise.resolve(
        fail("ineligible", "M1_ARTIFACT_NOT_DEPLOYABLE", "Test-only contracts can't be deployed."),
      );
    }
    if (this.corrupt.has(artifactId)) {
      return Promise.resolve(
        fail(
          "ineligible",
          "M1_ARTIFACT_INTEGRITY_FAILED",
          "This artifact failed its integrity check and can't be deployed.",
        ),
      );
    }
    return Promise.resolve(
      ok({
        artifactId,
        runId: artifact.ref.runId,
        projectId: fx.project.chainVault.id,
        kind: "deployable",
        sha256: artifact.ref.sha256,
        creationBytecode: artifact.creationBytecode,
        abi: artifact.abi,
      }),
    );
  }
}

function notFound(): Result<never> {
  return fail("notFound", "PLATFORM_NOT_FOUND", "Artifact not found.");
}
