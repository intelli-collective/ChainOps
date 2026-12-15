// One stage command in the run container. Every value passed in the environment is registered with
// the log masker before any output arrives (ADR-015 rule 9), so it is never stored.
import { Injectable } from "@nestjs/common";
import type { RunId } from "@chainops/contracts";
import type { StageLog } from "../domain/stage-log.js";
import { stageExecSpec, type StageCommand } from "../infra/docker/exec-spec.js";
import { RunDockerClient } from "../infra/docker/run-docker.client.js";

/** `chainops-stage` exits with this when the compiler cache was changed (ADR-015 rule 2.5). */
const CACHE_REJECTED_EXIT_CODE = 70;

export type StageCommandResult = "succeeded" | "failed" | "timed_out" | "cache_rejected";

@Injectable()
export class StageCommandService {
  constructor(private readonly docker: RunDockerClient) {}

  /** `signal` is the stage's time limit. After `timed_out` the caller removes the container. */
  async run(
    target: { readonly containerId: string; readonly runId: RunId },
    command: StageCommand,
    log: StageLog,
    signal: AbortSignal,
  ): Promise<StageCommandResult> {
    const spec = stageExecSpec(command);
    for (const value of Object.values(command.env)) log.addSecret(value);
    let exitCode: number;
    try {
      exitCode = await this.docker.exec(
        target.containerId,
        target.runId,
        spec,
        (text) => log.write(text),
        signal,
      );
    } catch (error) {
      if (signal.aborted) return "timed_out";
      throw error;
    }
    if (exitCode === CACHE_REJECTED_EXIT_CODE) return "cache_rejected";
    return exitCode === 0 ? "succeeded" : "failed";
  }
}
