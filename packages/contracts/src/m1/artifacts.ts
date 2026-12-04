// @provider m1
// @consumers m2, m3 (ABI), m4, m5 (report)
// C-017 artifact read API (contracts.d.ts §9; ADR-026 rule 9). Helpers (C-036) are in common/helpers.ts.
import type {
  ArtifactId,
  CallContext,
  Hex,
  ProjectId,
  Result,
  RunId,
  Sha256Hex,
} from "../common/index.js";
import type { ArtifactRef } from "./runs.js";

/** Full artifact read (ADR-026 rule 9.2). ABI has been schema-validated (ADR-021 rule 3.1). */
export interface ArtifactDetail {
  readonly ref: ArtifactRef;
  readonly abi: ReadonlyArray<AbiItem>;
  readonly compilerVersion: string;
  readonly sizeBytes: number;
}
/** Minimal validated ABI item (names match `^[A-Za-z_$][A-Za-z0-9_$]{0,63}$`). */
export interface AbiItem {
  readonly type: "function" | "constructor" | "event" | "error" | "fallback" | "receive";
  readonly name?: string;
  readonly inputs?: ReadonlyArray<AbiParameter>;
  readonly outputs?: ReadonlyArray<AbiParameter>;
  readonly stateMutability?: "pure" | "view" | "nonpayable" | "payable";
  readonly anonymous?: boolean;
}
export interface AbiParameter {
  readonly name: string;
  readonly type: string;
  readonly indexed?: boolean;
  readonly components?: ReadonlyArray<AbiParameter>;
}
/** Deployable bytes, re-hashed before return (ADR-017 rule 3.3). */
export interface DeployableArtifact {
  readonly artifactId: ArtifactId;
  readonly runId: RunId;
  readonly projectId: ProjectId;
  readonly kind: "deployable";
  readonly sha256: Sha256Hex;
  readonly creationBytecode: Hex;
  readonly abi: ReadonlyArray<AbiItem>;
}

/**
 * C-017 — Artifact read API.
 * @provider m1  @consumers m2 (all three methods), m3 (get: ABI), m4 (listForRun, get), m5 (report)
 * @mode sync, in-process, read-only. `getDeployableArtifact` — M2 and the signer only (lint rule).
 */
export interface ArtifactReadService {
  listForRun(ctx: CallContext, runId: RunId): Promise<Result<ReadonlyArray<ArtifactRef>>>;
  get(ctx: CallContext, artifactId: ArtifactId): Promise<Result<ArtifactDetail>>;
  /** Errors: M1_ARTIFACT_INTEGRITY_FAILED (ineligible), M1_ARTIFACT_NOT_DEPLOYABLE (ineligible), PLATFORM_NOT_FOUND. */
  getDeployableArtifact(
    ctx: CallContext,
    artifactId: ArtifactId,
  ): Promise<Result<DeployableArtifact>>;
}
