// In-memory reader for the tar that `GET /containers/{id}/archive` returns (ADR-015 rule 11.2).
// It accepts regular files and directories only. A symlink, hard link, device, FIFO, absolute path,
// `..` segment or a file over a cap makes the whole archive unreadable: fail closed (R1, R9).
// ASSUMPTION: the Docker daemon writes ustar headers, with PAX extended headers for long names or
// big sizes (Go archive/tar default). GNU long-name entries are refused; if the daemon uses them,
// extraction fails closed and this reader needs a GNU case.

export interface TarLimits {
  /** Total bytes of all regular files (ADR-015 rule 6: 50 MB per run). */
  readonly maxTotalBytes: number;
  /** Bytes of one file (PROPOSED 10 MB). */
  readonly maxFileBytes: number;
  /** Number of regular files (PROPOSED 2,000). */
  readonly maxFiles: number;
}

export interface TarFile {
  /** Normalised, relative, `/`-separated path with no `.` or `..` segment. */
  readonly path: string;
  readonly bytes: Uint8Array;
}

export class ArtifactTarError extends Error {
  constructor(
    readonly reason:
      | "symlink"
      | "unsupported_entry"
      | "unsafe_path"
      | "too_large"
      | "too_many_files"
      | "malformed",
    message: string,
  ) {
    super(message);
    this.name = "ArtifactTarError";
  }
}

const BLOCK = 512;
const decoder = new TextDecoder("utf-8", { fatal: true });

function cString(block: Uint8Array, start: number, length: number): string {
  const field = block.subarray(start, start + length);
  const end = field.indexOf(0);
  return decoder.decode(end === -1 ? field : field.subarray(0, end));
}

function octal(block: Uint8Array, start: number, length: number): number {
  const field = block.subarray(start, start + length);
  // Base-256 sizes (high bit set) only appear for files over 8 GB: far over every cap.
  if (((field[0] ?? 0) & 0x80) !== 0) {
    throw new ArtifactTarError("too_large", "Archive entry is too large.");
  }
  const text = cString(block, start, length).trim();
  if (text === "") return 0;
  if (!/^[0-7]+$/.test(text)) throw new ArtifactTarError("malformed", "Bad number in tar header.");
  return Number.parseInt(text, 8);
}

function checksumOk(block: Uint8Array): boolean {
  let sum = 0;
  for (let i = 0; i < BLOCK; i += 1) sum += i >= 148 && i < 156 ? 0x20 : (block[i] as number);
  return sum === octal(block, 148, 8);
}

/** PAX records: `<length> <key>=<value>\n`. Only `path` changes what we read; `size` is refused. */
function paxRecords(data: Uint8Array): Map<string, string> {
  const records = new Map<string, string>();
  let offset = 0;
  while (offset < data.length) {
    const space = data.indexOf(0x20, offset);
    if (space === -1) throw new ArtifactTarError("malformed", "Bad PAX header.");
    const length = Number.parseInt(decoder.decode(data.subarray(offset, space)), 10);
    if (
      !Number.isSafeInteger(length) ||
      length <= space - offset + 1 ||
      offset + length > data.length
    ) {
      throw new ArtifactTarError("malformed", "Bad PAX header.");
    }
    const record = decoder.decode(data.subarray(space + 1, offset + length - 1));
    const equals = record.indexOf("=");
    if (equals === -1) throw new ArtifactTarError("malformed", "Bad PAX header.");
    records.set(record.slice(0, equals), record.slice(equals + 1));
    offset += length;
  }
  return records;
}

/**
 * A safe relative path, or null for the archive root (`.` or `./`). Throws for anything that could
 * leave the extraction root: absolute paths, drive letters, backslashes, NUL, `..`.
 */
export function normaliseArchivePath(raw: string): string | null {
  if (raw.includes("\0") || raw.includes("\\") || raw.startsWith("/") || /^[A-Za-z]:/.test(raw)) {
    throw new ArtifactTarError("unsafe_path", "Archive path is not allowed.");
  }
  const segments: string[] = [];
  for (const segment of raw.split("/")) {
    if (segment === "" || segment === ".") continue;
    if (segment === "..") throw new ArtifactTarError("unsafe_path", "Archive path is not allowed.");
    segments.push(segment);
  }
  return segments.length === 0 ? null : segments.join("/");
}

/**
 * Reads every regular file of the archive. Never touches the disk. A file that `skip` names is
 * checked like any other entry but is neither returned nor counted against the limits.
 */
export function readTarFiles(
  tar: Uint8Array,
  limits: TarLimits,
  skip: (path: string) => boolean = () => false,
): TarFile[] {
  const files: TarFile[] = [];
  const seen = new Set<string>();
  let total = 0;
  let offset = 0;
  let pax: Map<string, string> | null = null;

  while (offset + BLOCK <= tar.length) {
    const header = tar.subarray(offset, offset + BLOCK);
    offset += BLOCK;
    if (header.every((byte) => byte === 0)) break; // end-of-archive marker
    if (!checksumOk(header)) throw new ArtifactTarError("malformed", "Bad tar checksum.");

    const type = String.fromCharCode(header[156] ?? 0);
    const size = octal(header, 124, 12);
    const prefix = cString(header, 345, 155);
    let name = prefix === "" ? cString(header, 0, 100) : `${prefix}/${cString(header, 0, 100)}`;

    const dataEnd = offset + size;
    if (dataEnd > tar.length) throw new ArtifactTarError("malformed", "Truncated archive.");
    const data = tar.subarray(offset, dataEnd);
    offset += Math.ceil(size / BLOCK) * BLOCK;

    if (type === "x") {
      pax = paxRecords(data);
      continue;
    }
    if (type === "g") continue; // global PAX defaults: nothing we use
    if (pax) {
      // A PAX size only differs from the header for files over 8 GB: far over every cap.
      if (pax.has("size")) throw new ArtifactTarError("too_large", "File is too large.");
      name = pax.get("path") ?? name;
      pax = null;
    }

    if (type === "2" || type === "1") {
      throw new ArtifactTarError("symlink", "Archive contains a link.");
    }
    if (type === "5") {
      normaliseArchivePath(name); // still refuse an unsafe directory name
      continue;
    }
    if (type !== "0" && type !== "\0") {
      throw new ArtifactTarError(
        "unsupported_entry",
        `Archive entry type "${type}" is not allowed.`,
      );
    }

    const path = normaliseArchivePath(name);
    if (path === null) throw new ArtifactTarError("unsafe_path", "Archive path is not allowed.");
    if (seen.has(path)) throw new ArtifactTarError("malformed", "Archive repeats a path.");
    seen.add(path);
    if (size !== data.length) throw new ArtifactTarError("malformed", "Bad entry size.");
    if (skip(path)) continue;
    if (size > limits.maxFileBytes) throw new ArtifactTarError("too_large", "File is too large.");
    total += size;
    if (total > limits.maxTotalBytes)
      throw new ArtifactTarError("too_large", "Archive is too large.");
    if (files.length + 1 > limits.maxFiles) {
      throw new ArtifactTarError("too_many_files", "Archive has too many files.");
    }
    // Copy so the file does not keep the whole archive buffer alive.
    files.push({ path, bytes: Uint8Array.from(data) });
  }
  return files;
}
