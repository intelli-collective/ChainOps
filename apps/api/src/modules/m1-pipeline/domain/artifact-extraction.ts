// From the files of the Build archive to the artifacts a run produced (ADR-015 rule 11, ADR-026
// rule 6). Pure: no disk, no database. The worker never loads `hardhat.config` or repository code
// (ADR-015 rule 11.4); it only reads JSON written by the repository's own toolchain.
// ASSUMPTION: Hardhat 2 layout: `artifacts/<source>.sol/<Name>.json`, a sibling `<Name>.dbg.json`
// that points at `artifacts/build-info/<hash>.json`, which holds `solcVersion` and `input.settings`.
// A Hardhat 3 layout (separate build-info output files) is not read yet; it fails closed with
// "build-info missing" (rule 6.4: a run with unreadable artifacts ends as Execution error).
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

    const compiler = compilerOf(file.path, byPath, buildInfos);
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
  byPath: ReadonlyMap<string, TarFile>,
  cache: Map<string, { version: string; settings: Record<string, unknown> }>,
): { version: string; settings: Record<string, unknown> } {
  const debugFile = byPath.get(`${artifactPath.slice(0, -".json".length)}.dbg.json`);
  const debug = debugFile ? hardhatDebugSchema.safeParse(parseJson(debugFile)) : null;
  if (!debugFile || !debug?.success) {
    throw new ArtifactExtractionError("build_info_missing", `No build-info for ${artifactPath}.`);
  }
  let buildInfoPath: string | null;
  try {
    buildInfoPath = normaliseArchivePath(
      posix.join(posix.dirname(artifactPath), debug.data.buildInfo),
    );
  } catch {
    throw new ArtifactExtractionError(
      "build_info_missing",
      `Bad build-info path for ${artifactPath}.`,
    );
  }
  if (buildInfoPath === null || !buildInfoPath.startsWith(`${BUILD_INFO_DIR}/`)) {
    throw new ArtifactExtractionError(
      "build_info_missing",
      `Bad build-info path for ${artifactPath}.`,
    );
  }
  const cached = cache.get(buildInfoPath);
  if (cached) return cached;

  const file = byPath.get(buildInfoPath);
  const info = file ? buildInfoSchema.safeParse(parseJson(file)) : null;
  if (!info?.success) {
    throw new ArtifactExtractionError(
      "build_info_missing",
      `Build-info missing for ${artifactPath}.`,
    );
  }
  const value = { version: info.data.solcVersion, settings: info.data.input.settings };
  cache.set(buildInfoPath, value);
  return value;
}
