import { Inject, Injectable } from "@nestjs/common";
import {
  m1,
  m4,
  type CallContext,
  type RunId,
  type RunOutcome,
  type StageName,
  type PolicyDecision,
  type PolicyEvaluationId,
} from "@chainops/contracts";
import { UnavailableError } from "../../../platform/errors/platform.error.js";

export interface StageResult {
  readonly status: "passed" | "failed";
  readonly summary?: string;
  readonly outcome?: RunOutcome;
  readonly policyDecision?: PolicyDecision;
  readonly policyEvaluationId?: PolicyEvaluationId;
}

export interface RunStages {
  run(name: StageName): Promise<StageResult>;
}

function unavailableSandbox(runId: RunId): m1.RunSandbox {
  const unavailable = (): Promise<never> => Promise.reject(new UnavailableError("docker"));
  return { runId, runTool: unavailable, readWorkspaceFile: unavailable, toolVersions: unavailable };
}

@Injectable()
export class StageRunnerService {
  constructor(
    @Inject(m1.RUN_READ_SERVICE) private readonly runs: m1.RunReadService,
    @Inject(m4.STAGE_SERVICE) private readonly stages: m4.StageService,
  ) {}

  forRun(ctx: CallContext, runId: RunId): RunStages {
    let scanId: Awaited<ReturnType<m4.StageService["runSlither"]>>["scanId"] | undefined;
    return {
      run: async (name) => {
        if (name !== "slither" && name !== "policy") {
          return { status: "passed", summary: "Stub stage" };
        }
        const evidence = await this.runs.getEvidence(ctx, runId);
        if (!evidence.ok) return this.failed("Run evidence unavailable");
        if (name === "slither") {
          // #226 supplies the real capability. This stub exposes no execution or filesystem access.
          const scan = await this.stages.runSlither(ctx, unavailableSandbox(runId), evidence.value);
          if (scan.status === "failed") return this.failed("Slither failed");
          scanId = scan.scanId;
          return { status: "passed" };
        }
        if (scanId === undefined) return this.failed("Scan evidence unavailable");
        const policy = await this.stages.evaluatePolicy(ctx, { evidence: evidence.value, scanId });
        if (!policy.ok) return this.failed("Policy evaluation failed");
        return {
          status: "passed",
          policyDecision: policy.value.decision,
          policyEvaluationId: policy.value.policyEvaluationId,
        };
      },
    };
  }

  private failed(summary: string): StageResult {
    return { status: "failed", summary, outcome: "execution_error" };
  }
}
