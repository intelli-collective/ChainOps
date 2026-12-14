// Stage logs on the storage volume: `logs/<projectId>/<runId>/<stage>.log` (Shared-Tables T-18,
// ADR-012; decides LATER-M1-008 and the log part of LATER-M1-012). One plain-text file per stage,
// already masked and capped by `StageLog`. No symlink is followed.
import { type ProjectId, type RunId, type StageName } from "@chainops/contracts";
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { randomUUID } from "node:crypto";
import { lstat, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const KEY_PATTERN = new RegExp(
  `^logs/(${UUID})/(${UUID})/(?:checkout|build|test|slither|policy|cleanup)\\.log$`,
);

/** The message never carries a host path: only the system error code, such as `ENOENT`. */
export class RunLogStoreError extends Error {
  constructor(readonly reason?: string) {
    super(`The stage log could not be read or written${reason ? ` (${reason})` : ""}.`);
    this.name = "RunLogStoreError";
  }
}

function storeError(error: unknown): RunLogStoreError {
  if (error instanceof RunLogStoreError) return error;
  return new RunLogStoreError((error as NodeJS.ErrnoException).code);
}

@Injectable()
export class RunLogStore {
  private readonly root: string;

  constructor(config: ConfigService) {
    this.root = config.getOrThrow<string>("CHAINOPS_STORAGE_DIR");
  }

  /** Returns the storage key to keep on the stage row. */
  async write(projectId: ProjectId, runId: RunId, stage: StageName, text: string): Promise<string> {
    const key = `logs/${projectId}/${runId}/${stage}.log`;
    const path = this.pathOf(key);
    try {
      await mkdir(join(this.root, "logs", projectId, runId), { recursive: true });
      await this.refuseSymlinks(key);
      const temporary = `${path}.${randomUUID()}.tmp`;
      try {
        await writeFile(temporary, text, { flag: "wx", mode: 0o644 });
        await rename(temporary, path);
      } finally {
        await rm(temporary, { force: true });
      }
      return key;
    } catch (error) {
      throw storeError(error);
    }
  }

  async read(key: string): Promise<string> {
    const path = this.pathOf(key);
    try {
      await this.refuseSymlinks(key);
      return await readFile(path, "utf8");
    } catch (error) {
      throw storeError(error);
    }
  }

  /** Removes a log that no stage row points at. */
  async remove(key: string): Promise<void> {
    const path = this.pathOf(key);
    try {
      await this.refuseSymlinks(key);
      await rm(path, { force: true });
    } catch (error) {
      throw storeError(error);
    }
  }

  private pathOf(key: string): string {
    if (!KEY_PATTERN.test(key)) throw new RunLogStoreError();
    return join(this.root, ...key.split("/"));
  }

  private async refuseSymlinks(key: string): Promise<void> {
    let path = this.root;
    for (const part of key.split("/")) {
      path = join(path, part);
      const stat = await lstat(path).catch((error: NodeJS.ErrnoException) => {
        if (error.code === "ENOENT") return null;
        throw error;
      });
      if (stat?.isSymbolicLink()) throw new RunLogStoreError();
    }
  }
}
