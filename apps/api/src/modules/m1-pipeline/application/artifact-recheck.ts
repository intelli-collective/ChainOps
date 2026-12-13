// Fingerprint recheck (ADR-026 rule 9.3, ADR-017 rule 3.3): read the stored bytes again and hash
// them with the shared helper (C-036), the same one used when the file was stored. M1's
// getDeployableArtifact and the signer both go through here. A changed, missing or symlinked file
// is refused; the bytes of a refused file are never returned.
import { type Sha256Hex, sha256OfStoredBytes } from "@chainops/contracts";
import {
  type ArtifactStore,
  ArtifactStoreError,
  type ArtifactStorageKey,
} from "../public/artifact-store.js";

export type RecheckFailure = "missing" | "symlink" | "changed";

export type RecheckResult =
  | { readonly ok: true; readonly bytes: Uint8Array }
  | { readonly ok: false; readonly reason: RecheckFailure };

export interface StoredArtifactRecord {
  readonly storageKey: ArtifactStorageKey;
  readonly sha256: Sha256Hex | string;
  readonly sizeBytes: number;
}

export async function recheckStoredArtifact(
  store: ArtifactStore,
  record: StoredArtifactRecord,
): Promise<RecheckResult> {
  let bytes: Uint8Array;
  try {
    bytes = await store.read(record.storageKey);
  } catch (error) {
    if (error instanceof ArtifactStoreError) {
      // An unsafe key can only come from a damaged row: same outcome as a missing file.
      return { ok: false, reason: error.reason === "symlink" ? "symlink" : "missing" };
    }
    throw error;
  }
  if (bytes.length !== record.sizeBytes || sha256OfStoredBytes(bytes) !== record.sha256) {
    return { ok: false, reason: "changed" };
  }
  return { ok: true, bytes };
}
