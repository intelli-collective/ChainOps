// ArtifactStore (ADR-012 rule 11): where the exact bytes of a stored artifact live. Content-addressed
// and write-once. The filesystem adapter is in `infra/artifact-store.fs.ts`; an S3-compatible
// adapter is "later, if needed" (ADR-012 rule 15).
import type { ProjectId, Sha256Hex } from "@chainops/contracts";

/** `artifacts/<projectId>/<sha256>` (Shared-Tables T-19). */
export type ArtifactStorageKey = string;

export interface StoredArtifactFile {
  readonly storageKey: ArtifactStorageKey;
  readonly sha256: Sha256Hex;
  readonly sizeBytes: number;
}

export type ArtifactStoreFailure = "missing" | "symlink" | "unsafe_key" | "write_failed";

/** Raised for a store failure; the message never carries a host path. */
export class ArtifactStoreError extends Error {
  constructor(
    readonly reason: ArtifactStoreFailure,
    message: string,
  ) {
    super(message);
    this.name = "ArtifactStoreError";
  }
}

export interface ArtifactStore {
  /**
   * Stores the bytes under their own SHA-256. Write-once: an existing file with the same key is
   * left as it is, after its bytes are checked to be the same.
   */
  put(projectId: ProjectId, bytes: Uint8Array): Promise<StoredArtifactFile>;
  /** The stored bytes. Refuses a symlink, and a key that is not one `put` returned. */
  read(storageKey: ArtifactStorageKey): Promise<Uint8Array>;
}

/** DI token for the store, bound in the module (api and worker). */
export const ARTIFACT_STORE = Symbol("ARTIFACT_STORE");
