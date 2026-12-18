// Errors of the C-008 RunSandbox, with the M1_SANDBOX_* codes of Error-Codes.md. Callers check
// `code` only (contracts.d.ts names no class).
import type { ErrorCode } from "@chainops/contracts";
import { PlatformError } from "../../../platform/errors/platform.error.js";

export type SandboxErrorCode = Extract<
  ErrorCode,
  | "M1_SANDBOX_ARGS_REJECTED"
  | "M1_SANDBOX_PATH_REJECTED"
  | "M1_SANDBOX_FILE_TOO_LARGE"
  | "M1_SANDBOX_CLOSED"
  | "PLATFORM_NOT_FOUND"
>;

export class SandboxError extends PlatformError {
  constructor(code: SandboxErrorCode, message: string = code) {
    super(code, message);
  }
}
