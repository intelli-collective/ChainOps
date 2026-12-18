// What the run sandbox accepts from its caller (ADR-026 r13.2, C-008). `SlitherArgs` stays the
// contract type; M1 accepts only a small part of it, because a repository path filter or a detector
// list can hide findings (INV-03). M4 sends `target: "."` and one output file only.
import type { m1 } from "@chainops/contracts";
import { SandboxError } from "./sandbox-error.js";

/** A flat file name in the workspace, so the output path never leaves the root directory. */
export const SLITHER_OUTPUT_FILE = /^[A-Za-z0-9.][A-Za-z0-9._-]{0,99}\.json$/;

export function parseSlitherArgs(tool: unknown, args: m1.SlitherArgs): { jsonOutPath: string } {
  if (tool !== "slither") throw new SandboxError("M1_SANDBOX_ARGS_REJECTED");
  const known = new Set(["target", "jsonOutPath", "excludeDetectors", "filterPaths"]);
  if (typeof args !== "object" || Object.keys(args).some((key) => !known.has(key))) {
    throw new SandboxError("M1_SANDBOX_ARGS_REJECTED");
  }
  if (args.target !== ".") throw new SandboxError("M1_SANDBOX_ARGS_REJECTED");
  if (args.excludeDetectors !== undefined && args.excludeDetectors.length > 0) {
    throw new SandboxError("M1_SANDBOX_ARGS_REJECTED");
  }
  if (args.filterPaths !== undefined && args.filterPaths.length > 0) {
    throw new SandboxError("M1_SANDBOX_ARGS_REJECTED");
  }
  if (typeof args.jsonOutPath !== "string" || !SLITHER_OUTPUT_FILE.test(args.jsonOutPath)) {
    throw new SandboxError("M1_SANDBOX_ARGS_REJECTED");
  }
  return { jsonOutPath: args.jsonOutPath };
}

// Plain folder and file names only, so the path is also valid for the archive call.
const SEGMENT = /^[A-Za-z0-9._-]+$/;

/** A path relative to the working root: no `..`, no absolute path, no drive letter, no odd name. */
export function parseWorkspaceFile(relPath: unknown): string {
  if (typeof relPath !== "string" || relPath === "" || relPath.length > 300) {
    throw new SandboxError("M1_SANDBOX_PATH_REJECTED");
  }
  const segments = relPath.split("/");
  if (segments.some((segment) => segment === "." || segment === ".." || !SEGMENT.test(segment))) {
    throw new SandboxError("M1_SANDBOX_PATH_REJECTED");
  }
  return segments.join("/");
}
