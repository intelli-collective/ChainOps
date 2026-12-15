// The Test stage (ADR-015 rules 6, 10; ADR-026 rules 2, 5): run the project's test command in the
// run container. The network was cut at the end of Build and is not turned on again. The settings
// are the version this run was created with, never the project's latest.
import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { ProjectId, RunId, RunOutcome } from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import type { StageLog } from "../domain/stage-log.js";
import { RunDockerClient } from "../infra/docker/run-docker.client.js";
import { PipelineConfigRepository } from "../infra/pipeline-config.repository.js";
import { RunsRepository } from "../infra/runs.repository.js";
import { StageCommandService } from "./stage-command.service.js";

export interface TestRun {
  readonly projectId: ProjectId;
  readonly runId: RunId;
  readonly containerId: string;
}

export type TestResult =
  | { readonly status: "passed" }
  | {
      readonly status: "failed";
      readonly summary: string;
      readonly outcome: Extract<RunOutcome, "test_failed" | "execution_error">;
    };

@Injectable()
export class TestStageService {
  private readonly logger = new Logger(TestStageService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly runs: RunsRepository,
    private readonly configs: PipelineConfigRepository,
    private readonly commands: StageCommandService,
    private readonly docker: RunDockerClient,
    private readonly config: ConfigService,
  ) {}

  async test(run: TestRun, log: StageLog): Promise<TestResult> {
    const failed = (
      summary: string,
      outcome: "test_failed" | "execution_error" = "execution_error",
    ): TestResult => {
      log.writeLine(summary);
      return { status: "failed", summary, outcome };
    };
    const settings = await this.settings(run);
    if (!settings) return failed("Pipeline settings unavailable");

    const signal = AbortSignal.timeout(
      this.config.getOrThrow<number>("CHAINOPS_STAGE_TIMEOUT_TEST_MINUTES") * 60_000,
    );
    log.writeLine(`Test: ${settings.testCommand}`);
    // No env: Build variables are for Build only (ASSUMPTION: tests get none; if they need
    // some, a ticket adds them with the masking that Build already has).
    const result = await this.commands.run(
      { containerId: run.containerId, runId: run.runId },
      { command: settings.testCommand, rootDirectory: settings.rootDirectory, env: {} },
      log,
      signal,
    );
    if (result === "succeeded") return { status: "passed" };
    if (result === "failed") return failed("Tests failed", "test_failed");
    if (result === "timed_out") {
      // Kill what still runs; Cleanup removes the container.
      await this.docker.killProcesses(run.containerId, run.runId).catch((err: unknown) => {
        this.logger.warn({ event: "run.test_kill_failed", runId: run.runId, err });
      });
      return failed("Test timed out");
    }
    return failed("Compiler cache check failed");
  }

  private async settings(run: TestRun) {
    return this.database.withTransaction(async (tx) => {
      const [row] = await this.runs.findByIdsInTx(tx, run.projectId, [run.runId]);
      if (!row) return undefined;
      return this.configs.findByIdInTx(tx, run.projectId, row.configVersionId);
    });
  }
}
