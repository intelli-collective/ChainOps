import type { CorrelationId, ErrorCode } from "@chainops/contracts";

export abstract class PlatformError extends Error {
  readonly correlationId?: CorrelationId;

  constructor(
    readonly code: ErrorCode,
    message: string = code,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class NonRetryableJobError extends PlatformError {}
