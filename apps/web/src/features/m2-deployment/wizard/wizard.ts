// Pure state, formatting, and eligibility rules for the Deploy Wizard (F-08, #209, ADR-022 r8).
import type {
  Address,
  ApprovalSource,
  ApprovalStatus,
  ArtifactId,
  ArtifactKind,
  ChainId,
  CommitSha,
  EnvironmentConnectionStatus,
  EnvironmentId,
  GateDenialReason,
  IsoUtcString,
  Network,
  PolicyDecision,
  ProjectId,
  Reason,
  RunId,
  RunOutcome,
  RunStatus,
  Sha256Hex,
  WeiString,
} from "@chainops/contracts";
import type { ErrorMessageTable } from "#api/error-display";
import { formatEth } from "#format/eth-wei";

export type WizardStep = "choose_artifact" | "environment" | "parameters" | "review";

export const WIZARD_STEP_ORDER: ReadonlyArray<WizardStep> = [
  "choose_artifact",
  "environment",
  "parameters",
  "review",
];

export interface CandidateRun {
  readonly runId: RunId;
  readonly projectId: ProjectId;
  readonly runNumber: number;
  readonly status: RunStatus;
  readonly outcome: RunOutcome | null;
  readonly branch: string;
  readonly commitSha: CommitSha | null;
  readonly createdAt: IsoUtcString;
}

export interface TargetEligibility {
  readonly allowed: boolean;
  readonly denialReasons: ReadonlyArray<Reason<GateDenialReason>>;
}

export interface RunEligibility {
  readonly runId: RunId;
  readonly approvalStatus: ApprovalStatus | null;
  readonly approvalSource: ApprovalSource | null;
  readonly approvedAt: IsoUtcString | null;
  readonly policyDecision: PolicyDecision | null;
  readonly policyVersion: number | null;
  readonly targets: {
    readonly local_hardhat: TargetEligibility;
    readonly sepolia: TargetEligibility;
  };
}

export interface WizardArtifact {
  readonly artifactId: ArtifactId;
  readonly runId: RunId;
  readonly contractName: string;
  readonly sourcePath: string;
  readonly kind: ArtifactKind;
  readonly sha256: Sha256Hex;
}

export interface WizardEnvironment {
  readonly id: EnvironmentId;
  readonly projectId: ProjectId;
  readonly name: string;
  readonly network: Network;
  readonly chainId: ChainId;
  readonly confirmations: number;
  readonly walletAddress: Address | null;
  readonly connectionStatus: EnvironmentConnectionStatus;
  readonly balanceWei: WeiString | null;
}

export interface WizardOptions {
  readonly runId: RunId;
  readonly artifacts: ReadonlyArray<WizardArtifact>;
  readonly environments: ReadonlyArray<WizardEnvironment>;
}

export const GATE_REASON_LABELS: Readonly<Record<GateDenialReason, string>> = {
  NO_APPROVAL_ENTRY: "No approval entry",
  NOT_RELEASE_BRANCH: "Not a release branch",
  POLICY_BLOCKED: "Blocked by policy",
  POLICY_EVALUATION_MISSING: "Policy evaluation missing",
  APPROVAL_PENDING: "Approval pending",
  APPROVAL_REJECTED: "Approval rejected",
  AUTO_APPROVAL_LOCAL_ONLY: "Needs human approval",
};

/**
 * ASSUMPTION: static public Sepolia faucet URL since no faucet environment variable exists
 * (LATER-M2-006).
 */
export const SEPOLIA_FAUCET_URL =
  "https://cloud.google.com/application/web3/faucet/ethereum/sepolia";

export const WIZARD_ERROR_MESSAGES: ErrorMessageTable = {
  ROLE_INSUFFICIENT: "You do not have permission to request deployments.",
  PROJECT_ARCHIVED: "This project is archived and cannot be deployed.",
  M5_PROJECT_ARCHIVED: "This project is archived and cannot be deployed.",
  M2_PREFLIGHT_FAILED: "Deployment preflight failed.",
  M1_ARTIFACT_NOT_DEPLOYABLE: "Only deployable artifacts can be deployed.",
  M1_ARTIFACT_INTEGRITY_FAILED: "Artifact integrity check failed.",
  M1_RPC_ERROR: "Environment RPC is unavailable.",
};

export function isEligibilityCandidate(run: CandidateRun): boolean {
  return run.status === "finished" && run.outcome === "passed" && run.branch === "main";
}

export function formatDenialReasons(reasons: ReadonlyArray<Reason<GateDenialReason>>): string {
  if (reasons.length === 0) return "Blocked";
  return reasons
    .map((r) => {
      const label = GATE_REASON_LABELS[r.code] ?? r.message;
      return `${label} (${r.code})`;
    })
    .join(" · ");
}

export function runRowState(
  run: CandidateRun,
  eligibility: RunEligibility | undefined,
): { readonly selectable: boolean; readonly reason: string | null } {
  if (run.branch !== "main") {
    return {
      selectable: false,
      reason: `${GATE_REASON_LABELS.NOT_RELEASE_BRANCH} (NOT_RELEASE_BRANCH)`,
    };
  }
  if (run.status !== "finished") {
    return { selectable: false, reason: "Run not finished" };
  }
  if (run.outcome !== "passed") {
    return { selectable: false, reason: "Run not passed" };
  }
  if (!eligibility) {
    return { selectable: false, reason: "Checking eligibility…" };
  }
  const { local_hardhat: local, sepolia } = eligibility.targets;
  if (local.allowed || sepolia.allowed) {
    return { selectable: true, reason: null };
  }
  const combined = [...local.denialReasons, ...sepolia.denialReasons];
  const deduped = combined.filter((r, idx) => combined.findIndex((x) => x.code === r.code) === idx);
  return { selectable: false, reason: formatDenialReasons(deduped) };
}

export function artifactRowState(artifact: WizardArtifact): {
  readonly selectable: boolean;
  readonly reason: string | null;
} {
  if (artifact.kind !== "deployable") {
    return { selectable: false, reason: "Test only" };
  }
  return { selectable: true, reason: null };
}

export function environmentRowState(
  env: WizardEnvironment,
  eligibility: RunEligibility | undefined,
): { readonly selectable: boolean; readonly reason: string | null } {
  if (!eligibility) {
    return { selectable: false, reason: "Run eligibility unavailable" };
  }
  const target = eligibility.targets[env.network];
  if (!target.allowed) {
    return { selectable: false, reason: formatDenialReasons(target.denialReasons) };
  }
  if (env.connectionStatus !== "reachable" || !env.walletAddress) {
    return { selectable: false, reason: "Environment not ready" };
  }
  return { selectable: true, reason: null };
}

export function shortSha(sha: string | null, length = 7): string {
  if (!sha) return "—";
  return sha.slice(0, length);
}

export function shortDigest(sha256: string): string {
  if (sha256.length <= 12) return `0x${sha256}`;
  return `0x${sha256.slice(0, 6)}…${sha256.slice(-4)}`;
}

export function formatUtcTimestamp(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const m = months[d.getUTCMonth()];
  const day = d.getUTCDate();
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${m} ${day}, ${hh}:${mm}`;
}

export function formatEnvironmentBalance(balanceWei: WeiString | null, network: Network): string {
  if (balanceWei === null) return "Unavailable";
  const formatted = formatEth(balanceWei, 4);
  if (!formatted) return "Unavailable";
  const numeric = formatted.replace(/ ETH$/, "");
  return network === "sepolia" ? `${numeric} SepoliaETH` : `${numeric} ETH (test)`;
}

export function parseRunsPage(raw: unknown): {
  readonly items: ReadonlyArray<CandidateRun>;
  readonly nextCursor: string | null;
} {
  if (!raw || typeof raw !== "object") return { items: [], nextCursor: null };
  const obj = raw as { items?: unknown; nextCursor?: unknown };
  return {
    items: Array.isArray(obj.items) ? (obj.items as ReadonlyArray<CandidateRun>) : [],
    nextCursor: typeof obj.nextCursor === "string" ? obj.nextCursor : null,
  };
}

export function parseEligibility(raw: unknown): ReadonlyArray<RunEligibility> {
  if (!raw || typeof raw !== "object") return [];
  const runs = (raw as { runs?: unknown }).runs;
  return Array.isArray(runs) ? (runs as ReadonlyArray<RunEligibility>) : [];
}

export function parseOptions(raw: unknown): WizardOptions | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Partial<WizardOptions>;
  if (!obj.runId || !Array.isArray(obj.artifacts) || !Array.isArray(obj.environments)) {
    return null;
  }
  return obj as WizardOptions;
}
