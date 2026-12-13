// Filesystem adapter of the ArtifactStore on the storage volume (ADR-012 rule 11).
// Files are `<CHAINOPS_STORAGE_DIR>/artifacts/<projectId>/<sha256>`, written once with the `wx`
// flag, so a second writer can never replace a stored file. Reads use lstat first and refuse a
// symlink at the file or at the project folder (ADR-015 rule 11.2, "Symlinked artifact refused").
import { type ProjectId, sha256OfStoredBytes } from "@chainops/contracts";
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { lstat, mkdir, open, readFile, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import {
  type ArtifactStorageKey,
  ArtifactStoreError,
  type ArtifactStore,
  type StoredArtifactFile,
} from "../public/artifact-store.js";

const KEY_PATTERN =
  /^artifacts\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/([0-9a-f]{64})$/;

@Injectable()
export class FilesystemArtifactStore implements ArtifactStore {
  private readonly root: string;

  constructor(config: ConfigService) {
    this.root = config.getOrThrow<string>("CHAINOPS_STORAGE_DIR");
  }

  async put(projectId: ProjectId, bytes: Uint8Array): Promise<StoredArtifactFile> {
    const sha256 = sha256OfStoredBytes(bytes);
    const storageKey: ArtifactStorageKey = `artifacts/${projectId}/${sha256}`;
    const path = this.pathOf(storageKey);
    const folder = join(this.root, "artifacts", projectId);
    try {
      await mkdir(folder, { recursive: true });
      await this.refuseSymlink(folder);
      if (await this.exists(path)) {
        // Content-addressed, so the same key must hold the same bytes. Anything else is damage.
        const existing = await this.read(storageKey);
        if (sha256OfStoredBytes(existing) !== sha256) {
          throw new ArtifactStoreError("write_failed", "A stored artifact does not match its key.");
        }
        return { storageKey, sha256, sizeBytes: bytes.length };
      }
      // Write to a private name first, then move into place: a reader never sees half a file.
      const temporary = `${path}.${process.pid}.${Date.now()}.tmp`;
      const handle = await open(temporary, "wx", 0o444);
      try {
        await handle.writeFile(bytes);
        await handle.sync();
      } finally {
        await handle.close();
      }
      try {
        await rename(temporary, path);
      } catch (error) {
        await rm(temporary, { force: true });
        throw error;
      }
      return { storageKey, sha256, sizeBytes: bytes.length };
    } catch (error) {
      if (error instanceof ArtifactStoreError) throw error;
      throw new ArtifactStoreError("write_failed", "The artifact could not be stored.");
    }
  }

  async read(storageKey: ArtifactStorageKey): Promise<Uint8Array> {
    const path = this.pathOf(storageKey);
    const match = KEY_PATTERN.exec(storageKey);
    await this.refuseSymlink(join(this.root, "artifacts", match?.[1] ?? ""));
    await this.refuseSymlink(path);
    try {
      return new Uint8Array(await readFile(path));
    } catch {
      throw new ArtifactStoreError("missing", "The stored artifact file is missing.");
    }
  }

  /** The disk path of a key, only for keys of the exact shape `put` returns (no `..`, no `/`). */
  private pathOf(storageKey: ArtifactStorageKey): string {
    const match = KEY_PATTERN.exec(storageKey);
    if (!match) throw new ArtifactStoreError("unsafe_key", "The storage key is not valid.");
    return join(this.root, "artifacts", match[1] as string, match[2] as string);
  }

  private async exists(path: string): Promise<boolean> {
    try {
      await lstat(path);
      return true;
    } catch {
      return false;
    }
  }

  /** Throws `symlink` for a link and `missing` for nothing at all. */
  private async refuseSymlink(path: string): Promise<void> {
    let stats;
    try {
      stats = await lstat(path);
    } catch {
      throw new ArtifactStoreError("missing", "The stored artifact file is missing.");
    }
    if (stats.isSymbolicLink()) {
      throw new ArtifactStoreError("symlink", "The stored artifact is a symbolic link.");
    }
  }
}
