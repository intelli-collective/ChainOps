// Turns GitHub's tarball of one commit into the archive that is put into the run container
// (ADR-015 rule 8.2): top folder stripped, every entry owned by the runner user. Reading reuses
// `readTarFiles`, so links, devices and paths that leave the folder are refused (R1, R9).
// ASSUMPTION: a repository needs no symlinks and no executable bit; with links it is refused.
import { gunzipSync } from "node:zlib";
import { ArtifactTarError, readTarFiles, type TarFile, type TarLimits } from "./artifact-tar.js";

const BLOCK = 512;
const RUNNER_ID = 10001;
// Room for headers and padding on top of the file bytes.
const HEADER_ALLOWANCE = 2 * BLOCK;
// Repacking is synchronous, so its cost is bounded by these and not by the stage timeout.
// ASSUMPTION: no repository nests deeper or has longer paths.
const MAX_DEPTH = 64;
const MAX_PATH_BYTES = 1024;

const REFUSALS = {
  symlink: "it contains a link",
  unsupported_entry: "it contains a special file",
  unsafe_path: "it contains an unsafe path",
  too_large: "it is too large",
  too_many_files: "it has too many files",
  too_many_folders: "it has too many folders",
  path_too_long: "it has a path that is too long or too deep",
  malformed: "it cannot be read",
} as const;

export class SourceArchiveError extends Error {
  /** Why, in words a member can read; never a path from the archive. */
  readonly reason: string;

  constructor(code: keyof typeof REFUSALS, cause?: unknown) {
    super(`The source archive cannot be used: ${REFUSALS[code]}.`, { cause });
    this.reason = REFUSALS[code];
    this.name = "SourceArchiveError";
  }
}

export interface RepackedSource {
  readonly tar: Buffer;
  readonly fileCount: number;
}

function header(name: string, type: "0" | "5" | "x", size: number): Buffer {
  const block = Buffer.alloc(BLOCK);
  const octal = (value: number, offset: number, length: number) =>
    block.write(value.toString(8).padStart(length - 1, "0"), offset);
  block.write(name, 0, 100);
  octal(type === "5" ? 0o755 : 0o644, 100, 8);
  octal(RUNNER_ID, 108, 8);
  octal(RUNNER_ID, 116, 8);
  octal(size, 124, 12);
  octal(0, 136, 12);
  block.write(type, 156);
  block.write("ustar\u000000", 257);
  block.fill(" ", 148, 156);
  const sum = block.reduce((total, byte) => total + byte, 0);
  block.write(`${sum.toString(8).padStart(6, "0")}\0 `, 148);
  return block;
}

/** A PAX record counts its own length digits. */
function paxPath(path: string): Buffer {
  const body = ` path=${path}\n`;
  let length = Buffer.byteLength(body);
  while (String(length).length + Buffer.byteLength(body) !== length) {
    length = String(length).length + Buffer.byteLength(body);
  }
  return Buffer.from(`${length}${body}`);
}

function padded(data: Uint8Array): Buffer {
  const block = Buffer.alloc(Math.ceil(data.length / BLOCK) * BLOCK);
  block.set(data);
  return block;
}

function entry(path: string, type: "0" | "5", data: Uint8Array): Buffer[] {
  const blocks: Buffer[] = [];
  if (Buffer.byteLength(path) > 100) {
    const record = paxPath(path);
    blocks.push(header("PaxHeader", "x", record.length), padded(record));
  }
  blocks.push(header(path, type, data.length), padded(data));
  return blocks;
}

function pack(files: readonly TarFile[], maxFolders: number): RepackedSource {
  const blocks: Buffer[] = [];
  const folders = new Set<string>();
  let fileCount = 0;
  for (const file of files) {
    const segments = file.path.split("/").slice(1); // GitHub's top folder
    if (segments.length === 0) continue;
    const path = segments.join("/");
    if (segments.length > MAX_DEPTH || Buffer.byteLength(path) > MAX_PATH_BYTES) {
      throw new SourceArchiveError("path_too_long");
    }
    // Folders are written out, or the daemon would create them owned by root. The walk goes up
    // from the deepest one and stops at the first already written, whose parents are written too.
    const missing: string[] = [];
    for (let end = path.lastIndexOf("/"); end > 0; end = path.lastIndexOf("/", end - 1)) {
      const folder = path.slice(0, end);
      if (folders.has(folder)) break;
      folders.add(folder);
      missing.push(folder);
    }
    if (folders.size > maxFolders) throw new SourceArchiveError("too_many_folders");
    for (const folder of missing.reverse()) {
      blocks.push(...entry(folder, "5", new Uint8Array()));
    }
    blocks.push(...entry(path, "0", file.bytes));
    fileCount += 1;
  }
  return { tar: Buffer.concat([...blocks, Buffer.alloc(HEADER_ALLOWANCE)]), fileCount };
}

export function repackSource(gzipped: Uint8Array, limits: TarLimits): RepackedSource {
  try {
    const tar = gunzipSync(gzipped, {
      maxOutputLength: limits.maxTotalBytes + limits.maxFiles * HEADER_ALLOWANCE,
    });
    return pack(readTarFiles(tar, limits), limits.maxFiles);
  } catch (error) {
    if (error instanceof SourceArchiveError) throw error;
    const code = error instanceof ArtifactTarError ? error.reason : "malformed";
    throw new SourceArchiveError(code, error);
  }
}
