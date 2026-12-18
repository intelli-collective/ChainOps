import { Inject, Injectable } from "@nestjs/common";
import {
  m1,
  m4,
  type CallContext,
  type PolicyEvaluationId,
  type RunId,
  type RunOutcome,
  type StageName,
} from "@chainops/contracts";
import type { StageLog } from "../domain/stage-log.js";
import { BuildStageService } from "./build-stage.service.js";
import { TestStageService } from "./test-stage.service.js";
import { CheckoutStageService } from "./checkout-stage.service.js";
import { RunSandboxService, type OpenSandbox } from "./run-sandbox.service.js";

export interface StageResult {
  readonly status: "passed" | "failed";
  readonly summary?: string;
  readonly outcome?: RunOutcome;
  /** Set by the Policy stage; M4 needs it when the run is handed to approval. */
  readonly policyEvaluationId?: PolicyEvaluationId;
}

export interface RunStages {
  /** `log` is what the member reads on the run page; nothing secret is written unmasked. */
  run(name: StageName, log: StageLog): Promise<StageResult>;
  /** Removes the run container, if one is left. Safe to call again; never throws. */
  dispose(): Promise<void>;
}

@Injectable()
export class StageRunnerService {
  constructor(
    @Inject(m1.RUN_READ_SERVICE) private readonly runs: m1.RunReadService,
    @Inject(m4.STAGE_SERVICE) private readonly stages: m4.StageService,
    private readonly checkout: CheckoutStageService,
    private readonly build: BuildStageService,
    private readonly testStage: TestStageService,
    private readonly sandboxes: RunSandboxService,
  ) {}

  forRun(ctx: CallContext, runId: RunId): RunStages {
    let scanId: Awaited<ReturnType<m4.StageService["runSlither"]>>["scanId"] | undefined;
    let containerId: string | undefined;
    let sandbox: OpenSandbox | undefined;
    let startedAt = Date.now();
    const removeContainer = async (): Promise<boolean> => {
      if (containerId === undefined) return true;
      const removed = await this.checkout.remove(containerId, runId);
      containerId = undefined;
      return removed;
    };
    return {
      dispose: async () => {
        sandbox?.close();
        await removeContainer();
      },
      run: async (name, log) => {
        if (name === "cleanup") {
          sandbox?.close();
          if (containerId === undefined) {
            log.writeLine("No run container to remove.");
            return { status: "passed" };
          }
          if (!(await removeContainer())) {
            log.writeLine("The run container could not be removed.");
            return { status: "failed", summary: "Cleanup failed" };
          }
          log.writeLine("Run container removed.");
          return { status: "passed" };
        }
        if (name === "build") {
          const evidence = await this.runs.getEvidence(ctx, runId);
          if (!evidence.ok) {
            log.writeLine("Run evidence unavailable");
            return this.failed("Run evidence unavailable");
          }
          if (containerId === undefined) {
            log.writeLine("The run container is missing.");
            return this.failed("Run container missing");
          }
          const built = await this.build.build(
            { projectId: evidence.value.projectId, runId, containerId },
            log,
          );
          return built.status === "passed"
            ? { status: "passed" }
            : { status: "failed", summary: built.summary, outcome: built.outcome };
        }
        if (name === "test") {
          const evidence = await this.runs.getEvidence(ctx, runId);
          if (!evidence.ok) {
            log.writeLine("Run evidence unavailable");
            return this.failed("Run evidence unavailable");
          }
          if (containerId === undefined) {
            log.writeLine("The run container is missing.");
            return this.failed("Run container missing");
          }
          const tested = await this.testStage.test(
            { projectId: evidence.value.projectId, runId, containerId },
            log,
          );
          return tested.status === "passed"
            ? { status: "passed" }
            : { status: "failed", summary: tested.summary, outcome: tested.outcome };
        }
        if (name === "checkout") {
          const evidence = await this.runs.getEvidence(ctx, runId);
          if (!evidence.ok) {
            log.writeLine("Run evidence unavailable");
            return this.failed("Run evidence unavailable");
          }
          const { projectId, commitSha } = evidence.value;
          startedAt = Date.now();
          const result = await this.checkout.checkout({ projectId, runId, commitSha }, log);
          containerId = result.containerId;
          return result.status === "passed"
            ? { status: "passed" }
            : this.failed(result.summary ?? "Checkout failed");
        }
        const failed = (summary: string) => {
          log.writeLine(summary);
          return this.failed(summary);
        };
        const evidence = await this.runs.getEvidence(ctx, runId);
        if (!evidence.ok) return failed("Run evidence unavailable");
        if (name === "slither") {
          if (containerId === undefined) return failed("Run container missing");
          // C-008: the capability is passed as an argument, valid until this stage ends.
          sandbox = await this.sandboxes.open(
            { projectId: evidence.value.projectId, runId, containerId, startedAt },
            log,
          );
          if (sandbox === undefined) return failed("Pipeline settings unavailable");
          let scan: Awaited<ReturnType<m4.StageService["runSlither"]>>;
          try {
            scan = await this.stages.runSlither(ctx, sandbox.capability, evidence.value);
          } finally {
            sandbox.close();
          }
          if (scan.status === "failed") return failed("Slither failed");
          scanId = scan.scanId;
          log.writeLine("Slither finished.");
          return { status: "passed" };
        }
        if (scanId === undefined) return failed("Scan evidence unavailable");
        const policy = await this.stages.evaluatePolicy(ctx, { evidence: evidence.value, scanId });
        if (!policy.ok) return failed("Policy evaluation failed");
        log.writeLine(`Policy decision: ${policy.value.decision}`);
        return {
          status: "passed",
          outcome: policy.value.decision === "blocked" ? "policy_blocked" : "passed",
          policyEvaluationId: policy.value.policyEvaluationId,
        };
      },
    };
  }

  private failed(summary: string): StageResult {
    return { status: "failed", summary, outcome: "execution_error" };
  }
}
