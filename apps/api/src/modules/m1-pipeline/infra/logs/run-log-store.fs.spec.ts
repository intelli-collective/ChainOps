import type { ProjectId, RunId } from "@chainops/contracts";
import { ConfigService } from "@nestjs/config";
import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { RunLogStore, RunLogStoreError } from "./run-log-store.fs.js";

const PROJECT = "01900000-0000-7000-8000-000000000001" as ProjectId;
const RUN = "01900000-0000-7000-8000-000000000002" as RunId;
const KEY = `logs/${PROJECT}/${RUN}/build.log`;

describe("RunLogStore", () => {
  let base: string;
  let root: string;
  let outside: string;
  let store: RunLogStore;

  beforeEach(async () => {
    base = await mkdtemp(join(tmpdir(), "chainops-log-store-"));
    root = join(base, "storage");
    outside = join(base, "outside");
    await mkdir(root);
    await mkdir(outside);
    await writeFile(join(outside, "build.log"), "outside\n");
    store = new RunLogStore(new ConfigService({ CHAINOPS_STORAGE_DIR: root }));
  });

  afterEach(async () => {
    await rm(base, { recursive: true, force: true });
  });

  it("[AC-M1.4.F02] writes, reads and removes one stage's log", async () => {
    await expect(store.write(PROJECT, RUN, "build", "compiled\n")).resolves.toBe(KEY);
    await expect(store.read(KEY)).resolves.toBe("compiled\n");
    await expect(readdir(join(root, "logs", PROJECT, RUN))).resolves.toEqual(["build.log"]);
    await store.remove(KEY);
    await expect(store.read(KEY)).rejects.toThrow("(ENOENT)");
  });

  it("[AC-M1.4.F02] refuses a key outside the log layout", async () => {
    for (const key of [
      `logs/${PROJECT}/${RUN}/../build.log`,
      `logs/${PROJECT}/${RUN}/deploy.log`,
      `artifacts/${PROJECT}/${RUN}/build.log`,
      "/etc/hostname",
    ]) {
      await expect(store.read(key)).rejects.toThrow(RunLogStoreError);
      await expect(store.remove(key)).rejects.toThrow(RunLogStoreError);
    }
  });

  it("[AC-M1.4.F02] follows no symlinked folder or file", async () => {
    await mkdir(join(root, "logs", PROJECT), { recursive: true });
    await symlink(outside, join(root, "logs", PROJECT, RUN));
    await expect(store.read(KEY)).rejects.toThrow(RunLogStoreError);
    await expect(store.write(PROJECT, RUN, "build", "x")).rejects.toThrow(RunLogStoreError);
    await expect(store.remove(KEY)).rejects.toThrow(RunLogStoreError);

    await rm(join(root, "logs", PROJECT, RUN));
    await mkdir(join(root, "logs", PROJECT, RUN));
    await symlink(join(outside, "build.log"), join(root, "logs", PROJECT, RUN, "build.log"));
    await expect(store.read(KEY)).rejects.toThrow(RunLogStoreError);
    await expect(store.write(PROJECT, RUN, "build", "x")).rejects.toThrow(RunLogStoreError);
    await expect(readFile(join(outside, "build.log"), "utf8")).resolves.toBe("outside\n");
  });
});
