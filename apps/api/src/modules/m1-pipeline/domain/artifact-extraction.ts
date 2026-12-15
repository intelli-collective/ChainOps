// From the files of the Build archive to the artifacts a run produced (ADR-015 rule 11, ADR-026
// rule 6). Pure: no disk, no database. The worker never loads `hardhat.config` or repository code
// (ADR-015 rule 11.4); it only reads JSON written by the repository's own toolchain.
// Both layouts put a contract in `artifacts/<source>.sol/<Name>.json` and `solcVersion` and
// `input.settings` in `artifacts/build-info/<id>.json`. Hardhat 3 names that file with `buildInfoId`;
// Hardhat 2 points at it from a sibling `<Name>.dbg.json`. Hardhat 3 also writes the compiler output
// to `<id>.output.json`, which is large and not read.
import {
  type ArtifactKind,
  classifyArtifactKind,
  type Sha256Hex,
  sha256OfStoredBytes,
} from "@chainops/contracts";
import { posix } from "node:path";
import { buildInfoSchema, hardhatArtifactSchema, hardhatDebugSchema } from "./artifact-schema.js";
import { normaliseArchivePath, type TarFile } from "./artifact-tar.js";

const ARTIFACTS_ROOT = "artifacts";
const BUILD_INFO_DIR = `${ARTIFACTS_ROOT}/build-info`;

/** Archive entries that are never read, so they do not count against the artifact size limits. */
export function isUnreadArtifactFile(path: string): boolean {
  return path.startsWith(`${BUILD_INFO_DIR}/`) && path.endsWith(".output.json");
}

export class ArtifactExtractionError extends Error {
  constructor(
    readonly reason: "unreadable_artifact" | "build_info_missing" | "mismatch",
    message: string,
  ) {
    super(message);
    this.name = "ArtifactExtractionError";
  }
}

/** One contract of the run, with the exact bytes that will be stored and fingerprinted. */
export interface ExtractedArtifact {
  readonly contractName: string;
  /** Repo-relative source path, as Hardhat reports it. */
  readonly sourceFile: string;
  readonly kind: ArtifactKind;
  /** The exact stored file; `sha256` is computed over these bytes. */
  readonly bytes: Uint8Array;
  readonly sha256: Sha256Hex;
  readonly sizeBytes: number;
  readonly compilerVersion: string;
  readonly compilerSettings: Readonly<Record<string, unknown>>;
}

const decoder = new TextDecoder("utf-8", { fatal: true });

function parseJson(file: TarFile): unknown {
  try {
    return JSON.parse(decoder.decode(file.bytes));
  } catch {
    throw new ArtifactExtractionError("unreadable_artifact", `${file.path} is not valid JSON.`);
  }
}

/** `artifacts/contracts/Escrow.sol/Escrow.json` → its source name and contract name, else null. */
function artifactLocation(path: string): { sourceName: string; contractName: string } | null {
  if (!path.startsWith(`${ARTIFACTS_ROOT}/`) || path.startsWith(`${BUILD_INFO_DIR}/`)) return null;
  if (!path.endsWith(".json") || path.endsWith(".dbg.json")) return null;
  const segments = path.split("/").slice(1);
  const fileName = segments.pop() ?? "";
  const sourceName = segments.join("/");
  if (!sourceName.endsWith(".sol")) return null;
  return { sourceName, contractName: fileName.slice(0, -".json".length) };
}

/**
 * Every deployable or test-only contract in the archive, ordered by source path then name.
 * Contracts with empty creation bytecode (interfaces, abstract contracts) are skipped (rule 6.3).
 * Throws {@link ArtifactExtractionError} if any file cannot be read: there is never a partial set.
 */
export function extractHardhatArtifacts(files: ReadonlyArray<TarFile>): ExtractedArtifact[] {
  const byPath = new Map(files.map((file) => [file.path, file]));
  const buildInfos = new Map<string, { version: string; settings: Record<string, unknown> }>();
  const extracted: ExtractedArtifact[] = [];

  for (const file of files) {
    const location = artifactLocation(file.path);
    if (!location) continue;

    const parsed = hardhatArtifactSchema.safeParse(parseJson(file));
    if (!parsed.success) {
      throw new ArtifactExtractionError("unreadable_artifact", `${file.path} failed validation.`);
    }
    const artifact = parsed.data;
    if (
      artifact.contractName !== location.contractName ||
      artifact.sourceName !== location.sourceName
    ) {
      throw new ArtifactExtractionError("mismatch", `${file.path} does not match its location.`);
    }
    if (artifact.bytecode === "0x") continue;

    const compiler = compilerOf(file.path, artifact.buildInfoId, byPath, buildInfos);
    const sha256 = sha256OfStoredBytes(file.bytes);
    extracted.push({
      contractName: artifact.contractName,
      sourceFile: artifact.sourceName,
      kind: classifyArtifactKind(artifact.sourceName, artifact.contractName),
      bytes: file.bytes,
      sha256,
      sizeBytes: file.bytes.length,
      compilerVersion: compiler.version,
      compilerSettings: compiler.settings,
    });
  }

  return extracted.sort(
    (a, b) =>
      a.sourceFile.localeCompare(b.sourceFile, "en") ||
      a.contractName.localeCompare(b.contractName, "en"),
  );
}

function compilerOf(
  artifactPath: string,
  buildInfoId: string | undefined,
  byPath: ReadonlyMap<string, TarFile>,
  cache: Map<string, { version: string; settings: Record<string, unknown> }>,
): { version: string; settings: Record<string, unknown> } {
  const missing = (message: string) =>
    new ArtifactExtractionError("build_info_missing", `${message} for ${artifactPath}.`);
  const buildInfoPath = buildInfoId
    ? `${BUILD_INFO_DIR}/${buildInfoId}.json`
    : debugBuildInfoPath(artifactPath, byPath);
  if (buildInfoPath === null) throw missing("No build-info");
  if (!buildInfoPath.startsWith(`${BUILD_INFO_DIR}/`)) throw missing("Bad build-info path");
  const cached = cache.get(buildInfoPath);
  if (cached) return cached;

  const file = byPath.get(buildInfoPath);
  const info = file ? buildInfoSchema.safeParse(parseJson(file)) : null;
  if (!info?.success) throw missing("Build-info missing");
  const value = { version: info.data.solcVersion, settings: info.data.input.settings };
  cache.set(buildInfoPath, value);
  return value;
}

/** Hardhat 2: the build-info path that `<Name>.dbg.json` points at, else null. */
function debugBuildInfoPath(
  artifactPath: string,
  byPath: ReadonlyMap<string, TarFile>,
): string | null {
  const debugFile = byPath.get(`${artifactPath.slice(0, -".json".length)}.dbg.json`);
  const debug = debugFile ? hardhatDebugSchema.safeParse(parseJson(debugFile)) : null;
  if (!debug?.success) return null;
  try {
    return normaliseArchivePath(posix.join(posix.dirname(artifactPath), debug.data.buildInfo));
  } catch {
    return null;
  }
}
