// Real stored files for the artifact rows of run #128 (seedRun128 inserts rows with placeholder
// storage keys and SHA-256 values). The rows keep their fixed IDs, so the C-017 contract suite and
// the demo seed run unchanged against the real service; the files are real Hardhat artifacts and
// the rows carry their real SHA-256.
import { sha256OfStoredBytes } from "@chainops/contracts";
import { and, eq } from "drizzle-orm";
import type { Tx } from "../../../src/platform/db/database.service.js";
import { artifacts } from "../../../src/modules/m1-pipeline/infra/tables/artifacts.table.js";
import type {
  ArtifactStore,
  StoredArtifactFile,
} from "../../../src/modules/m1-pipeline/public/artifact-store.js";
import { fx } from "../fixtures/index.js";
import { escrowArtifactRef, m1Ids, mockArtifactRef } from "../stand-ins/m1/index.js";
import { escrowAbi } from "./hardhat-artifacts.js";

const projectId = fx.project.chainVault.id;

function artifactFile(sourceName: string, contractName: string, bytecode: string): Uint8Array {
  return new TextEncoder().encode(
    JSON.stringify({
      _format: "hh-sol-artifact-1",
      contractName,
      sourceName,
      abi: contractName === "Escrow" ? escrowAbi : [],
      bytecode,
      deployedBytecode: "0x6080",
    }),
  );
}

/** The exact bytes stored for run #128's two contracts; the source paths match the rows. */
export const run128Files = {
  escrow: artifactFile(
    escrowArtifactRef.sourcePath,
    escrowArtifactRef.contractName,
    "0x6080604052348015600f57600080fd5b50",
  ),
  mock: artifactFile(mockArtifactRef.sourcePath, mockArtifactRef.contractName, "0x6080"),
} as const;

/** Their fingerprints: constants, because the bytes are. */
export const run128Sha256 = {
  escrow: sha256OfStoredBytes(run128Files.escrow),
  mock: sha256OfStoredBytes(run128Files.mock),
} as const;

/** Stores both files and points run #128's artifact rows at them. Safe to run again. */
export async function linkRun128Files(
  tx: Tx,
  store: ArtifactStore,
): Promise<{ escrow: StoredArtifactFile; mock: StoredArtifactFile }> {
  const escrow = await store.put(projectId, run128Files.escrow);
  const mock = await store.put(projectId, run128Files.mock);
  for (const [id, file] of [
    [m1Ids.escrowArtifact, escrow],
    [m1Ids.mockArtifact, mock],
  ] as const) {
    await tx
      .update(artifacts)
      .set({ storageKey: file.storageKey, sha256: file.sha256, sizeBytes: file.sizeBytes })
      .where(and(eq(artifacts.projectId, projectId), eq(artifacts.id, id)));
  }
  return { escrow, mock };
}

export function seedStoredRun128Artifacts(
  db: { withTransaction<T>(operation: (tx: Tx) => Promise<T>): Promise<T> },
  store: ArtifactStore,
) {
  return db.withTransaction((tx) => linkRun128Files(tx, store));
}
