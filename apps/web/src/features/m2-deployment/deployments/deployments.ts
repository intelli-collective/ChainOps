// Pure rules for the deployment list and detail screens (M2.2.F02, M2.3.F01). No React, no network.
import type {
  DeploymentFailureReason,
  DeploymentStage,
  DeploymentStatus,
  Network,
  ReceiptStatus,
  RegistrySyncStatus,
} from "@chainops/contracts";

/**
 * ASSUMPTION: these shapes mirror `DeploymentSummary` / `DeploymentDetail` in
 * apps/api/src/modules/m2-deployment/application/deployments-query.service.ts. The generated
 * api-client has no response types for these routes, so the web parses them here. If the API shape
 * changes, the parser throws `UnreadableDeploymentError` and the screen shows its error state.
 */
export type DeploymentSummary = {
  readonly id: string;
  readonly contractName: string;
  readonly network: Network;
  readonly status: DeploymentStatus;
  readonly stage: DeploymentStage | null;
  readonly failureReason: DeploymentFailureReason | null;
  readonly failureDetailCode: string | null;
  readonly errorMessage: string | null;
  readonly txHash: string | null;
  readonly registrySyncStatus: RegistrySyncStatus | null;
  readonly createdAt: string;
};

export type DeploymentTransaction = {
  readonly signerAddress: string;
  readonly blockNumber: string | null;
  readonly confirmations: string | null;
  readonly receiptStatus: ReceiptStatus | null;
  readonly gasUsed: string | null;
  readonly effectiveGasPriceWei: string | null;
  readonly feeWei: string | null;
  readonly receiptAt: string | null;
};

export type DeploymentDetail = DeploymentSummary & {
  readonly valueWei: string;
  readonly maxCostWei: string;
  readonly signedAt: string | null;
  readonly submittedAt: string | null;
  readonly confirmedAt: string | null;
  readonly failedAt: string | null;
  readonly unknownAt: string | null;
  readonly registrySyncError: string | null;
  readonly transaction: DeploymentTransaction | null;
};

export type DeploymentPage = {
  readonly items: readonly DeploymentSummary[];
  readonly nextCursor: string | null;
};

export class UnreadableDeploymentError extends Error {
  constructor() {
    super("Unreadable deployment response");
    this.name = "UnreadableDeploymentError";
  }
}

type Fields = Record<string, unknown>;

function record(value: unknown): Fields {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new UnreadableDeploymentError();
  }
  return value as Fields;
}

function text(fields: Fields, key: string): string {
  const value = fields[key];
  if (typeof value !== "string") throw new UnreadableDeploymentError();
  return value;
}

const optionalText = (fields: Fields, key: string): string | null =>
  fields[key] === null ? null : text(fields, key);

/** Unsigned decimal string (ADR-005): safe to pass to BigInt. */
function digits(fields: Fields, key: string): string {
  const value = text(fields, key);
  if (!/^\d{1,78}$/.test(value)) throw new UnreadableDeploymentError();
  return value;
}

const optionalDigits = (fields: Fields, key: string): string | null =>
  fields[key] === null ? null : digits(fields, key);

function code<T extends string>(fields: Fields, key: string, allowed: readonly T[]): T {
  const value = text(fields, key) as T;
  if (!allowed.includes(value)) throw new UnreadableDeploymentError();
  return value;
}

const optionalCode = <T extends string>(
  fields: Fields,
  key: string,
  allowed: readonly T[],
): T | null => (fields[key] === null ? null : code(fields, key, allowed));

// Shared-Enums codes. `satisfies` makes a misspelt code a type error.
const networks = ["local_hardhat", "sepolia"] as const satisfies readonly Network[];
const statuses = [
  "pending",
  "confirmed",
  "failed",
  "unknown",
] as const satisfies readonly DeploymentStatus[];
const stages = ["queued", "submitted", "confirming"] as const satisfies readonly DeploymentStage[];
const failureReasons = [
  "reverted",
  "blocked_before_signing",
  "signing_failed",
  "dropped_or_replaced",
] as const satisfies readonly DeploymentFailureReason[];
const receiptStatuses = ["success", "reverted"] as const satisfies readonly ReceiptStatus[];
const syncStatuses = [
  "sync_pending",
  "registered",
  "sync_failed",
] as const satisfies readonly RegistrySyncStatus[];

export function parseSummary(value: unknown): DeploymentSummary {
  const fields = record(value);
  return {
    id: text(fields, "id"),
    contractName: text(fields, "contractName"),
    network: code(fields, "network", networks),
    status: code(fields, "status", statuses),
    stage: optionalCode(fields, "stage", stages),
    failureReason: optionalCode(fields, "failureReason", failureReasons),
    failureDetailCode: optionalText(fields, "failureDetailCode"),
    errorMessage: optionalText(fields, "errorMessage"),
    txHash: optionalText(fields, "txHash"),
    registrySyncStatus: optionalCode(fields, "registrySyncStatus", syncStatuses),
    createdAt: text(fields, "createdAt"),
  };
}

export function parsePage(value: unknown): DeploymentPage {
  const fields = record(value);
  const items = fields["items"];
  if (!Array.isArray(items)) throw new UnreadableDeploymentError();
  return { items: items.map(parseSummary), nextCursor: optionalText(fields, "nextCursor") };
}

function parseTransaction(value: unknown): DeploymentTransaction {
  const fields = record(value);
  return {
    signerAddress: text(fields, "signerAddress"),
    blockNumber: optionalDigits(fields, "blockNumber"),
    confirmations: optionalDigits(fields, "confirmations"),
    receiptStatus: optionalCode(fields, "receiptStatus", receiptStatuses),
    gasUsed: optionalDigits(fields, "gasUsed"),
    effectiveGasPriceWei: optionalDigits(fields, "effectiveGasPriceWei"),
    feeWei: optionalDigits(fields, "feeWei"),
    receiptAt: optionalText(fields, "receiptAt"),
  };
}

export function parseDetail(value: unknown): DeploymentDetail {
  const fields = record(value);
  return {
    ...parseSummary(fields),
    valueWei: digits(fields, "valueWei"),
    maxCostWei: digits(fields, "maxCostWei"),
    signedAt: optionalText(fields, "signedAt"),
    submittedAt: optionalText(fields, "submittedAt"),
    confirmedAt: optionalText(fields, "confirmedAt"),
    failedAt: optionalText(fields, "failedAt"),
    unknownAt: optionalText(fields, "unknownAt"),
    registrySyncError: optionalText(fields, "registrySyncError"),
    transaction: fields["transaction"] === null ? null : parseTransaction(fields["transaction"]),
  };
}

/**
 * Nothing left to poll for. `unknown` is not final: reconciliation can still move it to confirmed
 * or failed (ADR-025 rule 3).
 */
export function isFinal(deployment: DeploymentSummary): boolean {
  if (deployment.status === "failed") return true;
  return deployment.status === "confirmed" && deployment.registrySyncStatus !== "sync_pending";
}

/** M2.2.F02: Local waits for one confirmation, Sepolia for two. */
export const requiredConfirmations: Record<Network, number> = { local_hardhat: 1, sepolia: 2 };

export const networkNames: Record<Network, string> = {
  local_hardhat: "Local Hardhat",
  sepolia: "Sepolia Testnet",
};

export function shortHex(value: string): string {
  return value.length > 12 ? `${value.slice(0, 6)}…${value.slice(-4)}` : value;
}

export function formatUtc(timestamp: string): string {
  const time = Date.parse(timestamp);
  if (!Number.isFinite(time)) return "—";
  const formatted = new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "medium",
    hourCycle: "h23",
    timeZone: "UTC",
  }).format(time);
  return `${formatted} UTC`;
}

/** List rows show the date only (Figma 6290:41811). */
export function formatDate(timestamp: string): string {
  const time = Date.parse(timestamp);
  if (!Number.isFinite(time)) return "—";
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(time);
}

export function formatGwei(wei: string): string {
  const value = BigInt(wei);
  const fraction = (value % 1_000_000_000n).toString().padStart(9, "0").replace(/0+$/, "");
  const whole = value / 1_000_000_000n;
  return `${fraction ? `${whole}.${fraction}` : whole} gwei`;
}

export type StepState = "done" | "current" | "failed" | "todo";
export type Step = { readonly label: string; readonly state: StepState };

const step = (label: string, state: StepState): Step => ({ label, state });

/** The four-step tracker on Figma frames 54–57. */
export function progressSteps(deployment: DeploymentSummary): readonly Step[] {
  const passed = step("Checks passed", "done");
  const submitted = step("Submitted", "done");
  const notRegistered = step("Not registered", "todo");
  switch (deployment.status) {
    case "pending":
      return [
        passed,
        deployment.stage === "queued" ? step("Submitting", "current") : submitted,
        step("Waiting for network", deployment.stage === "queued" ? "todo" : "current"),
        step("Add to registry", "todo"),
      ];
    case "confirmed":
      return [
        passed,
        submitted,
        step("Confirmed", "done"),
        deployment.registrySyncStatus === "registered"
          ? step("Added to registry", "done")
          : deployment.registrySyncStatus === "sync_failed"
            ? step("Registry sync failed", "failed")
            : step("Add to registry", "current"),
      ];
    case "unknown":
      return [passed, submitted, step("Outcome unknown", "current"), notRegistered];
    case "failed":
      if (deployment.failureReason === "blocked_before_signing") {
        return [
          step("Checks failed", "failed"),
          step("Not submitted", "todo"),
          step("Not confirmed", "todo"),
          notRegistered,
        ];
      }
      if (deployment.failureReason === "signing_failed") {
        return [
          passed,
          step("Signing failed", "failed"),
          step("Not confirmed", "todo"),
          notRegistered,
        ];
      }
      return [passed, submitted, step("Transaction failed", "failed"), notRegistered];
  }
}

export type Outcome = {
  readonly title: string;
  readonly intro: string;
  readonly heading: string;
  readonly lines: readonly string[];
  /** Pending only: what has happened so far (Figma 6290:41983). */
  readonly checklist?: readonly { readonly label: string; readonly done: boolean }[];
};

const resultIntro = "Deployment result and next actions.";

const failures: Record<DeploymentFailureReason, Pick<Outcome, "heading" | "lines">> = {
  reverted: {
    heading: "Transaction reverted",
    lines: [
      "The submitted transaction reverted.",
      "No successful contract registry entry was created.",
      "Review the revert reason and constructor values before another attempt.",
    ],
  },
  blocked_before_signing: {
    heading: "Blocked before signing",
    lines: ["A check failed before signing.", "No transaction was sent."],
  },
  signing_failed: {
    heading: "Signing failed",
    lines: ["The transaction could not be signed.", "No transaction was sent."],
  },
  dropped_or_replaced: {
    heading: "Transaction dropped or replaced",
    lines: [
      "Another transaction used this nonce, so this one cannot be mined.",
      "No successful contract registry entry was created.",
    ],
  },
};

/** Page title, intro and state card text (Figma 6290:41983, 42019, 42053, 42087). */
export function outcome(deployment: DeploymentSummary): Outcome {
  const network = networkNames[deployment.network];
  const done = (label: string) => ({ label, done: true });
  const waiting = (label: string) => ({ label, done: false });
  switch (deployment.status) {
    case "pending":
      if (deployment.stage === "queued") {
        return {
          title: "Deployment queued",
          intro: "Nothing has been sent to the network yet.",
          heading: "Waiting for the deployment worker",
          lines: [],
          checklist: [done("Transaction prepared"), waiting("Waiting to be signed and sent")],
        };
      }
      return {
        title: "Deployment submitted",
        intro:
          deployment.stage === "confirming"
            ? `The transaction is in a ${network} block and is waiting for confirmations.`
            : `The transaction was sent to ${network} and is waiting to be included in a block. This usually takes under a minute.`,
        heading: "Waiting for the network to confirm",
        lines: [],
        checklist: [
          done("Transaction prepared"),
          done("Signed by the deployment worker"),
          done(`Sent to ${network}`),
          waiting(
            deployment.stage === "confirming"
              ? "Waiting for confirmations"
              : "Waiting to be included in a block",
          ),
        ],
      };
    case "confirmed":
      return {
        title: "Deployment confirmed",
        intro: resultIntro,
        heading: `${deployment.contractName} deployed successfully`,
        lines: [`Network: ${network}`],
      };
    case "unknown":
      return {
        title: "Deployment outcome unknown",
        intro: resultIntro,
        heading: "Transaction outcome uncertain",
        lines: [
          "The submission may have reached the network, but no confirmed result is available.",
          "Reconcile the transaction hash and receipt before starting another deployment.",
        ],
      };
    case "failed":
      return {
        title: "Deployment failed",
        intro: resultIntro,
        ...(deployment.failureReason
          ? failures[deployment.failureReason]
          : { heading: "Deployment failed", lines: [] }),
      };
  }
}

/** Filters and sort sent to the list API (LATER-M2-007). `undefined` means "all". */
export type DeploymentFilters = {
  readonly status?: DeploymentStatus;
  readonly network?: Network;
  readonly sort: "newest" | "oldest";
};

export const defaultFilters: DeploymentFilters = { sort: "newest" };

export const statusOptions: ReadonlyArray<{ value: DeploymentStatus; label: string }> = [
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "failed", label: "Failed" },
  { value: "unknown", label: "Unknown / Reconciliation Needed" },
];

export const hasActiveFilters = (filters: DeploymentFilters): boolean =>
  filters.status !== undefined || filters.network !== undefined;

export type HistoryEntry = { readonly id: string; readonly label: string; readonly at: string };

/**
 * ASSUMPTION (LATER-M2-008): the status history is derived from the timestamps already stored on
 * the attempt and its transaction; there is no events table. Only moments that happened are listed,
 * oldest first. A moment the data does not hold (for example a missed "Mined" time) is left out
 * rather than guessed. If a separate events table is approved later, this reads from it instead.
 */
export function statusHistory(deployment: DeploymentDetail): readonly HistoryEntry[] {
  const entries: Array<HistoryEntry | null> = [
    { id: "created", label: "Prepared", at: deployment.createdAt },
    deployment.signedAt ? { id: "signed", label: "Signed", at: deployment.signedAt } : null,
    deployment.submittedAt
      ? { id: "submitted", label: "Submitted", at: deployment.submittedAt }
      : null,
    deployment.transaction?.receiptAt
      ? { id: "mined", label: "Mined", at: deployment.transaction.receiptAt }
      : null,
    deployment.confirmedAt
      ? { id: "confirmed", label: "Confirmed", at: deployment.confirmedAt }
      : null,
    deployment.failedAt ? { id: "failed", label: "Failed", at: deployment.failedAt } : null,
    deployment.unknownAt
      ? { id: "unknown", label: "Outcome unknown", at: deployment.unknownAt }
      : null,
  ];
  const known = entries.filter((entry): entry is HistoryEntry => entry !== null);
  // Stable sort: equal times keep the lifecycle order above.
  return known
    .map((entry, index) => ({ entry, index, time: Date.parse(entry.at) }))
    .filter(({ time }) => Number.isFinite(time))
    .sort((a, b) => a.time - b.time || a.index - b.index)
    .map(({ entry }) => entry);
}

/** A cursor belongs to one filter and sort, so any filter change starts again on page 1. */
export function firstPageOf(filters: DeploymentFilters): {
  readonly filters: DeploymentFilters;
  readonly cursors: readonly string[];
} {
  return { filters, cursors: [] };
}

/** One control changed: keep the other filters, drop a cleared one (`""` = all). */
export function withFilter(
  filters: DeploymentFilters,
  change: { status: string } | { network: string } | { sort: string },
): DeploymentFilters {
  const status = "status" in change ? change.status : filters.status;
  const network = "network" in change ? change.network : filters.network;
  const sort = "sort" in change ? change.sort : filters.sort;
  return {
    sort: sort === "oldest" ? "oldest" : "newest",
    ...(statusOptions.some((option) => option.value === status)
      ? { status: status as DeploymentStatus }
      : {}),
    ...(network === "local_hardhat" || network === "sepolia" ? { network } : {}),
  };
}
