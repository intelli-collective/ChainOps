// Real stored files for the artifact rows of run #128 (seedRun128 inserts rows with placeholder
// storage keys). The rows keep their fixed IDs, so the C-017 contract suite runs unchanged against
// the real service; the files are real Hardhat artifacts and the rows carry their real SHA-256.
import { and, eq } from "drizzle-orm";
import type { DatabaseService } from "../../../src/platform/db/database.service.js";
import { artifacts } from "../../../src/modules/m1-pipeline/infra/tables/artifacts.table.js";
import type { StoredArtifactFile } from "../../../src/modules/m1-pipeline/public/artifact-store.js";
import type { ArtifactStore } from "../../../src/modules/m1-pipeline/public/artifact-store.js";
import { fx } from "../fixtures/index.js";
import { m1Ids } from "../stand-ins/m1/index.js";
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

export async function seedStoredRun128Artifacts(
  db: DatabaseService,
  store: ArtifactStore,
): Promise<{ escrow: StoredArtifactFile; mock: StoredArtifactFile }> {
  const escrow = await store.put(
    projectId,
    artifactFile("contracts/Escrow.sol", "Escrow", "0x6080604052348015600f57600080fd5b50"),
  );
  const mock = await store.put(
    projectId,
    artifactFile("contracts/mocks/MockToken.sol", "MockToken", "0x6080"),
  );
  await db.withTransaction(async (tx) => {
    for (const [id, file] of [
      [m1Ids.escrowArtifact, escrow],
      [m1Ids.mockArtifact, mock],
    ] as const) {
      await tx
        .update(artifacts)
        .set({ storageKey: file.storageKey, sha256: file.sha256, sizeBytes: file.sizeBytes })
        .where(and(eq(artifacts.projectId, projectId), eq(artifacts.id, id)));
    }
  });
  return { escrow, mock };
}
