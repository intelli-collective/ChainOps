import type {
  AlertSeverity,
  AlertState,
  ApprovalDecision,
  ApprovalSource,
  ApprovalStatus,
  ConnectionStatus,
  DeploymentStage,
  DeploymentStatus,
  EnvironmentConnectionStatus,
  FindingPresence,
  FindingSeverity,
  InvitationStatus,
  OrganizationLifecycle,
  PolicyDecision,
  ProjectLifecycle,
  ReceiptStatus,
  RegistryStatus,
  RegistrySyncStatus,
  RunOutcome,
  RunStatus,
  ScanStatus,
  StageStatus,
  WalletStatus,
  WatcherFailureStatus,
  WatcherState,
  WebhookDeliveryResult,
} from "@chainops/contracts";

type ValuesByDomain = {
  alertSeverity: AlertSeverity;
  alertState: AlertState;
  approvalDecision: ApprovalDecision;
  approvalSource: ApprovalSource;
  approvalStatus: ApprovalStatus;
  connectionStatus: ConnectionStatus;
  deploymentStage: DeploymentStage;
  deploymentStatus: DeploymentStatus;
  environmentConnectionStatus: EnvironmentConnectionStatus;
  findingPresence: FindingPresence;
  findingSeverity: FindingSeverity;
  invitationStatus: InvitationStatus;
  organizationLifecycle: OrganizationLifecycle;
  policyDecision: PolicyDecision;
  projectLifecycle: ProjectLifecycle;
  receiptStatus: ReceiptStatus;
  registryStatus: RegistryStatus;
  registrySyncStatus: RegistrySyncStatus;
  runOutcome: RunOutcome;
  runStatus: RunStatus;
  scanStatus: ScanStatus;
  stageStatus: StageStatus;
  walletStatus: WalletStatus;
  watcherFailureStatus: WatcherFailureStatus;
  watcherState: WatcherState;
  webhookDeliveryResult: WebhookDeliveryResult;
};

export type BadgeDomain = keyof ValuesByDomain;
type Tone = "neutral" | "info" | "success" | "warning" | "error";
type Presentation = readonly [label: string, tone: Tone];

export const statusBadges: {
  [Domain in BadgeDomain]: Record<ValuesByDomain[Domain], Presentation>;
} = {
  alertSeverity: {
    critical: ["Critical", "error"],
    warning: ["Warning", "warning"],
    info: ["Info", "info"],
  },
  alertState: {
    open: ["Open", "error"],
    acknowledged: ["Acknowledged", "warning"],
    resolved: ["Resolved", "info"],
  },
  approvalDecision: { approved: ["Approved", "success"], rejected: ["Rejected", "error"] },
  approvalSource: { human: ["Human", "neutral"], system: ["System", "neutral"] },
  approvalStatus: {
    pending_approval: ["Pending Approval", "warning"],
    approved: ["Approved", "success"],
    rejected: ["Rejected", "error"],
  },
  connectionStatus: {
    connected: ["Connected", "success"],
    disconnected: ["Disconnected", "warning"],
  },
  deploymentStage: {
    queued: ["Queued", "warning"],
    submitted: ["Submitted", "warning"],
    confirming: ["Confirming", "warning"],
  },
  deploymentStatus: {
    pending: ["Pending", "warning"],
    confirmed: ["Confirmed", "success"],
    failed: ["Failed", "error"],
    unknown: ["Unknown / Reconciliation Needed", "warning"],
  },
  environmentConnectionStatus: {
    not_checked: ["Not checked", "neutral"],
    reachable: ["Reachable", "success"],
    unreachable: ["Unreachable", "error"],
    wrong_chain: ["Wrong chain", "error"],
  },
  findingPresence: {
    new: ["New", "info"],
    still_present: ["Still present", "info"],
    fixed: ["Fixed", "success"],
  },
  findingSeverity: {
    high: ["High", "error"],
    medium: ["Medium", "warning"],
    low: ["Low", "info"],
    informational: ["Informational", "info"],
    optimization: ["Optimization", "neutral"],
  },
  invitationStatus: {
    pending: ["Pending", "warning"],
    accepted: ["Accepted", "success"],
    revoked: ["Revoked", "neutral"],
    expired: ["Expired", "warning"],
  },
  organizationLifecycle: { active: ["Active", "info"], deleted: ["Deleted", "neutral"] },
  policyDecision: {
    blocked: ["Blocked", "error"],
    review_required: ["Review required", "warning"],
    allowed: ["Allowed", "success"],
  },
  projectLifecycle: {
    active: ["Active", "info"],
    archived: ["Archived", "warning"],
    deleted: ["Deleted", "neutral"],
  },
  receiptStatus: { success: ["Success", "success"], reverted: ["Reverted", "error"] },
  registryStatus: {
    active: ["Active", "info"],
    superseded: ["Superseded", "neutral"],
    local_network_reset: ["Local network reset", "warning"],
  },
  registrySyncStatus: {
    sync_pending: ["Sync Pending", "warning"],
    registered: ["Registered", "success"],
    sync_failed: ["Sync Failed", "error"],
  },
  runOutcome: {
    passed: ["Passed", "success"],
    policy_blocked: ["Policy blocked", "error"],
    compile_failed: ["Compile failed", "error"],
    test_failed: ["Test failed", "error"],
    cancelled: ["Cancelled", "neutral"],
    execution_error: ["Execution error", "error"],
  },
  runStatus: {
    queued: ["Queued", "neutral"],
    running: ["Running", "warning"],
    finished: ["Finished", "neutral"],
  },
  scanStatus: {
    running: ["Running", "warning"],
    succeeded: ["Succeeded", "success"],
    failed: ["Failed", "error"],
  },
  stageStatus: {
    pending: ["Pending", "warning"],
    running: ["Running", "warning"],
    passed: ["Passed", "success"],
    failed: ["Failed", "error"],
    skipped: ["Skipped", "neutral"],
    cancelled: ["Cancelled", "neutral"],
  },
  walletStatus: { active: ["Active", "success"], retired: ["Retired", "neutral"] },
  watcherFailureStatus: {
    error: ["Error", "error"],
    retrying: ["Retrying", "warning"],
    recovered: ["Recovered", "success"],
  },
  watcherState: {
    paused: ["Paused", "neutral"],
    error: ["Error", "error"],
    disconnected: ["Disconnected", "warning"],
    starting: ["Starting", "info"],
    lagging: ["Lagging", "warning"],
    active: ["Active", "success"],
  },
  webhookDeliveryResult: {
    accepted: ["Accepted", "success"],
    not_trigger_branch: ["Not a trigger branch", "neutral"],
    not_trigger_event: ["Not a trigger event", "neutral"],
    unknown_repository: ["Unknown repository", "neutral"],
    project_archived: ["Project archived", "warning"],
    project_deleted: ["Project deleted", "neutral"],
    runs_disabled: ["Runs disabled", "warning"],
    quota_exceeded: ["Quota exceeded", "warning"],
    invalid_signature: ["Invalid signature", "error"],
    duplicate_ignored: ["Duplicate ignored", "neutral"],
  },
};

export type BadgeStatus = {
  [Domain in BadgeDomain]: {
    domain: Domain;
    value: ValuesByDomain[Domain] | null | undefined;
  } & (Domain extends "approvalStatus"
    ? { approvalSource?: ApprovalSource | null }
    : { approvalSource?: never });
}[BadgeDomain];

export function getStatusPresentation(domain: BadgeDomain, value: unknown): Presentation {
  const mapping: Partial<Record<string, Presentation>> = Object.hasOwn(statusBadges, domain)
    ? statusBadges[domain]
    : {};
  if (typeof value === "string" && Object.hasOwn(mapping, value)) {
    const presentation = mapping[value];
    if (presentation) return presentation;
  }
  return ["Unknown status", "neutral"];
}
