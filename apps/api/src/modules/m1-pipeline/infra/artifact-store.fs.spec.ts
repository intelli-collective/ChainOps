import { type ProjectId, sha256OfStoredBytes } from "@chainops/contracts";
import { ConfigService } from "@nestjs/config";
import { chmod, mkdtemp, readdir, readFile, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { recheckStoredArtifact } from "../application/artifact-recheck.js";
import { ArtifactStoreError } from "../public/artifact-store.js";
import { FilesystemArtifactStore } from "./artifact-store.fs.js";

const PROJECT = "019ae000-0000-7000-8000-000000000001" as ProjectId;
const bytes = (text: string) => new TextEncoder().encode(text);

let root: string;
let store: FilesystemArtifactStore;
let canSymlink = true;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "chainops-artifacts-"));
  store = new FilesystemArtifactStore(new ConfigService({ CHAINOPS_STORAGE_DIR: root }));
  // Creating a symlink needs a privilege on some Windows set-ups; the CI Linux runner has it.
  try {
    await symlink(root, join(root, "probe-link"));
  } catch {
    canSymlink = false;
  }
});

afterAll(() => rm(root, { recursive: true, force: true }));

/** Files are stored read-only (write-once); a test that plays the attacker has to undo that. */
async function tamper(storageKey: string, content: string): Promise<void> {
  await chmod(join(root, storageKey), 0o644);
  await writeFile(join(root, storageKey), content);
}

async function reason(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ArtifactStoreError) return error.reason;
    throw error;
  }
  return null;
}

describe("FilesystemArtifactStore (ADR-012 rule 11)", () => {
  it("[AC-M1.5.F01-02] stores the exact bytes under their own SHA-256", async () => {
    const content = bytes('{"abi":[]}');
    const stored = await store.put(PROJECT, content);
    expect(stored.sha256).toBe(sha256OfStoredBytes(content));
    expect(stored.storageKey).toBe(`artifacts/${PROJECT}/${stored.sha256}`);
    expect(stored.sizeBytes).toBe(content.length);
    expect(Array.from(await store.read(stored.storageKey))).toEqual(Array.from(content));
  });

  it("[AC-M1.5.F01-03] storing the same bytes twice keeps one file", async () => {
    const first = await store.put(PROJECT, bytes("same"));
    const before = (await stat(join(root, first.storageKey))).mtimeMs;
    const second = await store.put(PROJECT, bytes("same"));
    expect(second).toEqual(first);
    expect((await stat(join(root, second.storageKey))).mtimeMs).toBe(before);
  });

  it("[AC-M1.5.F01-03] two writers of the same bytes at once both succeed and leave no temporary file", async () => {
    const [a, b] = await Promise.all([
      store.put(PROJECT, bytes("racing")),
      store.put(PROJECT, bytes("racing")),
    ]);
    expect(a).toEqual(b);
    const names = await readdir(join(root, "artifacts", PROJECT));
    expect(names.filter((name) => name.endsWith(".tmp"))).toEqual([]);
  });

  it("[AC-M1.5.F01-03] refuses to keep a file whose bytes no longer match its key", async () => {
    const stored = await store.put(PROJECT, bytes("original"));
    await tamper(stored.storageKey, "tampered");
    expect(await reason(store.put(PROJECT, bytes("original")))).toBe("write_failed");
  });

  it.each([
    "../escape",
    "artifacts/../../escape",
    `artifacts/${PROJECT}/not-a-hash`,
    `artifacts/${PROJECT}/${"a".repeat(64)}/../${"b".repeat(64)}`,
    `/etc/passwd`,
  ])("refuses the storage key %s", async (key) => {
    expect(await reason(store.read(key))).toBe("unsafe_key");
  });

  it("a missing file is reported as missing", async () => {
    expect(await reason(store.read(`artifacts/${PROJECT}/${"c".repeat(64)}`))).toBe("missing");
  });

  it("[AC-M1.5.F01-03] Symlinked artifact refused", async (context) => {
    if (!canSymlink) context.skip();
    const stored = await store.put(PROJECT, bytes("real"));
    const target = join(root, "outside.json");
    await writeFile(target, bytes("real"));
    const linked = `artifacts/${PROJECT}/${"d".repeat(64)}`;
    await symlink(target, join(root, linked));
    expect(await reason(store.read(linked))).toBe("symlink");
    // The honest file next to it still reads.
    expect(await store.read(stored.storageKey)).toBeDefined();
  });

  it("a symlinked project folder is refused", async (context) => {
    if (!canSymlink) context.skip();
    const other = "019ae000-0000-7000-8000-000000000002" as ProjectId;
    const outside = await mkdtemp(join(tmpdir(), "chainops-outside-"));
    try {
      await writeFile(join(outside, "e".repeat(64)), "x");
      await symlink(outside, join(root, "artifacts", other), "dir");
      expect(await reason(store.read(`artifacts/${other}/${"e".repeat(64)}`))).toBe("symlink");
      expect(await reason(store.put(other, bytes("x")))).toBe("symlink");
    } finally {
      await rm(outside, { recursive: true, force: true });
    }
  });
});

describe("recheckStoredArtifact (ADR-026 rule 9.3)", () => {
  it("[AC-M1.5.F01-03] Fingerprint recheck helper accepts untouched bytes", async () => {
    const stored = await store.put(PROJECT, bytes("untouched"));
    expect(await recheckStoredArtifact(store, stored)).toMatchObject({ ok: true });
  });

  it("[AC-M1.5.F01-03] Fingerprint recheck helper detects a changed file", async () => {
    const stored = await store.put(PROJECT, bytes("before"));
    await tamper(stored.storageKey, "after!");
    expect(await recheckStoredArtifact(store, stored)).toEqual({ ok: false, reason: "changed" });
    expect(await readFile(join(root, stored.storageKey), "utf8")).toBe("after!");
  });

  it("detects a file with the same size but different bytes", async () => {
    const stored = await store.put(PROJECT, bytes("12345"));
    await tamper(stored.storageKey, "12346");
    expect(await recheckStoredArtifact(store, stored)).toEqual({ ok: false, reason: "changed" });
  });

  it("reports a deleted file as missing", async () => {
    const stored = await store.put(PROJECT, bytes("gone"));
    await rm(join(root, stored.storageKey), { force: true });
    expect(await recheckStoredArtifact(store, stored)).toEqual({ ok: false, reason: "missing" });
  });

  it("treats a damaged key as missing", async () => {
    expect(
      await recheckStoredArtifact(store, {
        storageKey: "../x",
        sha256: "0".repeat(64),
        sizeBytes: 1,
      }),
    ).toEqual({ ok: false, reason: "missing" });
  });
});
