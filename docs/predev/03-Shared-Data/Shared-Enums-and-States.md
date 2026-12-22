# Shared Enums and States

Purpose: one catalogue of every enum and state name that crosses a module boundary (stored in a shared table, returned by a public interface, shown on another module's screen, or carried in a job/event), with the exact stored code, the exact S-REQ display label, the owner module and the source. Plus one state-machine table per lifecycle (from, to, trigger, actor, module).
Scope: values and transitions only. Table fields: `Shared-Tables.md`. TypeScript types: `04-Contracts/contracts.d.ts` (the contracts writer copies the codes from here, unchanged).
Read with: ADR-004 rule 12 / DB-19 (codes are `text` + CHECK), ADR-022, ADR-023, ADR-024, ADR-025, ADR-026, ADR-027, ADR-028; S-REQ `08-Diagrams/State-Machines/D-STATE-001…009`.
Accepts: IMP-D-001 (catalogue mechanism, option A) — accepted at Gate 1 routine; this file is its deliverable.

Status labels: **DECIDED** (owner answer / ADR / accepted IMP item) · **PROPOSED (default)** (chosen here; listed in "For Gate 2") · **ASSUMPTION** · **OPEN**.

---

## Rules for codes (read first)

**E-1. Three kinds of identifier, three spellings.** (DECIDED: DB-19, ADR-007 rule 7, ADR-008 rule 12, ADR-028 rule 2.1)

| Kind | Spelling | Example | Stored where |
|---|---|---|---|
| State / enum code | `lower_snake_case` | `pending_approval`, `local_network_reset` | DB `text` + CHECK, JSON values, API filters |
| Event / notification / audit action name | dotted, as in ADR-028 | `m4.run.approved`, `run.awaiting_approval` | `audit_events.action`, `notifications.type`, job/event names |
| Reason / denial / error code | `UPPER_SNAKE_CASE`, exactly as the ADR spells it | `POLICY_BLOCKED`, `SELF_APPROVAL_DISABLED` | result objects, Problem Details, `failure_detail_code` |

**E-2. Code = the S-REQ name made mechanical.** Lowercase, spaces and punctuation → `_`, drop "—"/"/" suffix text. "Pending Approval" → `pending_approval`; "Test only" → `test_only`; "Unknown / Reconciliation Needed" → `unknown`. The display label is always the exact S-REQ/ADR wording in the "Label" column. Never store or compare labels.
**E-3. The same word in two enums is two different codes in two different types.** `active` (WatcherState) ≠ `active` (RegistryStatus) ≠ `active` (WalletStatus). `error` (WatcherState) ≠ `error` (WatcherFailureStatus). TypeScript must use separate types; never a shared "Status" union.
**E-4. JSON uses the code** (ADR-005: wei/blocks as strings; codes as plain strings). Chain ID is the only number-like identifier sent as a JSON number.
**E-5. "Derived" values** are computed when read, never stored; the stored column holds only the listed stored codes. They do appear in API responses.
**E-6. Adding a code** = owner's migration (CHECK) + contract change with both owners' approval (ADR-011 contract rule). Removing or renaming a code on an evidence table needs an ADR (ADR-004 rule 7).

---

## Enum index

| # | Enum (TypeScript name) | Owner | Stored in |
|---|---|---|---|
| 1 | OrgRole | M5 | `organization_members.role`, `invitations.role` |
| 2 | ProjectRole | M5 | `project_members.role`, `invitations.role` |
| 3 | InvitationStatus | M5 | `invitations.status` (+ derived `expired`) |
| 4 | ProjectLifecycle | M5 | derived from `projects.archived_at`/`deleted_at` |
| 5 | OrganizationLifecycle | M5 | derived from `organizations.deleted_at` |
| 6 | ActorType | M5 | `audit_events.actor_type`, job envelopes |
| 7 | IdempotencyState | M5 | `idempotency_keys.state` |
| 8 | NotificationType | M5 (catalogue; producers M1–M4) | `notifications.type` |
| 9 | AuditAction | M5 (catalogue; producers M1–M5) | `audit_events.action` |
| 10 | AuditResourceType | M5 | `audit_events.resource_type`, `notifications.resource_type` |
| 11 | Framework | M5 | `projects.framework` |
| 12 | Network | M1 | `environments.network`, copies in M2 |
| 13 | RunStatus | M1 | `pipeline_runs.status` |
| 14 | RunOutcome | M1 | `pipeline_runs.outcome` |
| 15 | RunTrigger | M1 | `pipeline_runs.trigger` |
| 16 | StageName | M1 | `pipeline_stages.name` |
| 17 | StageStatus | M1 | `pipeline_stages.status` |
| 18 | ArtifactKind | M1 | `artifacts.kind` |
| 19 | RunnerNodeVersion | M1 | `pipeline_configs.node_version` |
| 20 | ConnectionStatus (GitHub) | M1 | `github_installations.status`, `repositories.status` |
| 21 | GithubRepoAccess | M1 | `github_installations.repo_access` |
| 22 | EnvironmentConnectionStatus | M1 | `environments.connection_status` |
| 23 | WebhookDeliveryResult | M1 | `webhook_deliveries.result` |
| 24 | WalletStatus | M1 | `deployer_wallets.status` |
| 25 | WalletKeySource | M1 | `deployer_wallets.key_source` |
| 26 | PolicyDecision | M4 | `policy_evaluations.decision` |
| 27 | PolicyEvaluationTrigger | M4 | `policy_evaluations.trigger` |
| 28 | ApprovalStatus | M4 | `run_governance.approval_status` |
| 29 | ApprovalSource | M4 | `run_governance.approval_source`, `run_approvals.source` |
| 30 | ApprovalDecision (+ command) | M4 | `run_approvals.decision` |
| 31 | ApprovalFilter | M4 | API filter only (derived) |
| 32 | GateDenialReason | M4 | gate result `denialReasons[]` |
| 33 | FindingSeverity | M4 | `findings.severity` |
| 34 | FindingConfidence | M4 | `findings.confidence` |
| 35 | FindingPresence | M4 | `findings.presence` |
| 36 | ScanStatus | M4 | `security_scans.status` |
| 37 | ScanFailureReason | M4 | `security_scans.failure_reason` |
| 38 | ScanTool | M4 | `security_scans.tool` |
| 39 | DeploymentStatus | M2 | `deployments.status` |
| 40 | DeploymentStage | M2 | `deployments.stage` |
| 41 | DeploymentFailureReason | M2 | `deployments.failure_reason` |
| 42 | ReceiptStatus | M2 | `transactions.receipt_status` |
| 43 | RegistryStatus | M2 | `registry_entries.status` |
| 44 | RegistrySyncStatus | M2 | `deployments.registry_sync_status` |
| 45 | WatcherState | M3 | `watchers.state` |
| 46 | WatcherPauseReason | M3 | `watchers.pause_reason` |
| 47 | WatcherFailureStatus | M3 | `watcher_failures.status` (M3-private table, shown cross-module) |
| 48 | AlertState | M3 | `alerts.status` (M3-private table, counts shared) |
| 49 | AlertSeverity | M3 | `alert_rules.severity`, `alerts.severity` |
| 50 | AlertRuleType | M3 | `alert_rules.type` |

---

## A. M5 — Platform and Access

### 1. OrgRole — DECIDED (ENT-004; ADR-020; BR-024)
| Code | Label | Notes |
|---|---|---|
| `owner` | Owner | exactly one per organization; not invitable |
| `admin` | Admin | |
| `member` | Member | |

### 2. ProjectRole — DECIDED (ENT-006; ADR-020)
| Code | Label | Notes |
|---|---|---|
| `pm` | PM | at least one per project (`SOLE_PM`) |
| `developer` | Developer | may be on the run-approver list |

Org roles never satisfy `run.approve`, `finding.acknowledge`, `run.start`, `deployment.request` (ADR-020 rule 2.4).

### 3. InvitationStatus — DECIDED (ADR-027 rule 2; OQ-36; DEC-M5-006)
| Code | Label | Stored? |
|---|---|---|
| `pending` | Pending | stored |
| `accepted` | Accepted | stored |
| `revoked` | Revoked | stored |
| `expired` | Expired | **derived**: stored `pending` and `expires_at` < now |

No "Declined". Scope (org vs project) is derived from `project_id` being null or set.

### 4. ProjectLifecycle — DECIDED (ADR-024 rule 1; ADR-020 rule 5.3 `getLifecycle`)
| Code | Label | Derived from |
|---|---|---|
| `active` | Active | `archived_at` null, `deleted_at` null |
| `archived` | Archived | `archived_at` set, `deleted_at` null |
| `deleted` | Deleted | `deleted_at` set (shown nowhere; reads return `PROJECT_NOT_FOUND`) |

### 5. OrganizationLifecycle — DECIDED (ADR-024 rule 4)
| Code | Label | Derived from |
|---|---|---|
| `active` | Active | `deleted_at` null |
| `deleted` | Deleted | `deleted_at` set |

### 6. ActorType — DECIDED (ADR-028 rule 2.1; see Conflict C-6 in Shared-Tables)
| Code | Label | Notes |
|---|---|---|
| `user` | User | with `actor_user_id` |
| `system` | System | with `actor_component`, e.g. `m4.auto-approval`, `m4.reevaluation`, `m1.github-webhook`, `m5.archive` |

### 7. IdempotencyState — DECIDED (ADR-007 rule 12)
`in_progress` (In progress), `completed` (Completed). Internal; never shown.

### 8. NotificationType — DECIDED (ADR-028 rule 7; OQ-23, OQ-28, OQ-39)
| Code | Producer | Trigger | Recipients (M5 rule) |
|---|---|---|---|
| `run.failed` | M1 | outcome `compile_failed`, `test_failed`, `execution_error` or `policy_blocked` (not `cancelled`) | matched pusher or manual starter, if a current project member |
| `run.awaiting_approval` | M4 | approval entry created `pending_approval` (not auto-approval, not after reevaluation) | PMs + listed Developers; excludes the starter unless self-approval is on (PROPOSED N1) |
| `run.approved` | M4 | human Approve committed | run's author (`triggered_by_user_id`) |
| `run.rejected` | M4 | human Reject committed | run's author |
| `wallet.balance_low` | M1 | Sepolia balance read < 0.02 ETH (20000000000000000 wei) and not flagged | project PMs |
| `deployment.confirmed` | M2 | status → `confirmed` | deployer + PMs (de-duplicated) |
| `deployment.failed` | M2 | status → `failed` | deployer + PMs |
| `alert.triggered` | M3 | alert created, or Reopened (never per occurrence) | rule-named members, else PMs + Developers |

Notification "category" for inbox filters = the part before the first dot (`run`, `wallet`, `deployment`, `alert`) — PROPOSED (default).

### 9. AuditAction — DECIDED catalogue (ADR-028 rule 4; OQ-38) — † = PROPOSED (default) N2
| Category (prefix) | Codes |
|---|---|
| `m1` Pipeline | `m1.github.connected`, `m1.github.disconnected`, `m1.pipeline_config.changed`, `m1.run.started_manually`, `m1.run.cancelled`, `m1.environment.created`, `m1.environment.changed`, `m1.wallet.key_replaced`, `m1.signer.transaction_signed`, `m1.signer.signing_refused` |
| `m2` Deployment | `m2.deployment.requested`, `m2.deployment.submitted`, `m2.deployment.confirmed`, `m2.deployment.failed` |
| `m3` Monitoring | `m3.watcher.added`, `m3.watcher.removed`, `m3.watcher.settings_changed` †, `m3.alert_rule.changed`, `m3.alert.acknowledged`, `m3.alert.resolved`, `m3.alert.reopened` † |
| `m4` Governance | `m4.policy.changed`, `m4.policy.human_approval_changed`, `m4.policy.pending_reevaluated`, `m4.run.approved`, `m4.run.rejected`, `m4.run.self_approval_used`, `m4.run.auto_approved`, `m4.run.approval_refused`, `m4.finding.acknowledged`, `m4.finding.unacknowledged` † |
| `m5` Platform | `m5.project.self_approval_changed`, `m5.project.approver_list_changed`, `m5.project.created`, `m5.project.deleted`, `m5.project.archived`, `m5.project.restored`, `m5.org.ownership_transferred`, `m5.org.deleted`, `m5.invitation.sent`, `m5.invitation.resent`, `m5.invitation.revoked`, `m5.invitation.accepted` †, `m5.member.role_changed`, `m5.member.removed`, `m5.member.left` |

Audited refusals (standalone transaction): only `m4.run.approval_refused` and `m1.signer.signing_refused`. **No deployment-approval events exist** (CONFLICT-1). Audit search "category" filter = module prefix (PROPOSED (default)). Payload fields: `04-Contracts/Jobs-and-Events.md`.

### 10. AuditResourceType — PROPOSED (default) (ADR-028 rule 2.1 `resource.type`)
`organization`, `project`, `member`, `invitation`, `github_installation`, `repository`, `pipeline_config`, `run`, `environment`, `wallet`, `deployment`, `registry_entry`, `watcher`, `alert_rule`, `alert`, `policy_version`, `finding`. (Approval decisions use `run`; auto-approval uses `run`.)

### 11. Framework — DECIDED (S-REQ projects.framework; MVP Hardhat only)
`hardhat` (Hardhat).

---

## B. M1 — Pipeline and Execution

### 12. Network — DECIDED (ADR-005 rule 20; BR-008; master prompt §1.3) — see Conflict C-2
| Code | Label | Chain ID | Confirmations |
|---|---|---|---|
| `local_hardhat` | Local Hardhat | 31337 | 1 |
| `sepolia` | Sepolia | 11155111 | 2 |

Also the value of `targetNetwork` in `m4.gate.checkRunForTarget` and `network` in `getDescriptor` (use `local_hardhat`, not `local-hardhat`).

### 13. RunStatus — DECIDED (ADR-026 rule 1.1; fills D-STATE-001 gap)
| Code | Label |
|---|---|
| `queued` | Queued |
| `running` | Running |
| `finished` | Finished |

Other modules never decide on `status` (ADR-026 rule 1.7).

### 14. RunOutcome — DECIDED (FR-M1-044/045; BR-003; ADR-026 rules 1–3; DEC-M1-003)
| Code | Label | Counts as "Run failed" notification |
|---|---|---|
| `passed` | Passed | no |
| `policy_blocked` | Policy blocked | yes |
| `compile_failed` | Compile failed | yes (also dependency-install failure) |
| `test_failed` | Test failed | yes |
| `cancelled` | Cancelled | no |
| `execution_error` | Execution error | yes |

Empty (null) until decided; written once. Policy "Review required" → `passed`.

### 15. RunTrigger — PROPOSED (default) codes (S-REQ ENT-014 "Automatic first, accepted webhook, manual or rerun"; ADR-024 rule 6.2) — see Conflict C-7
| Code | Label | Notes |
|---|---|---|
| `push` | Push | accepted webhook on `main` |
| `manual` | Manual | includes the project's first run (`run_number = 1`) |
| `rerun` | Re-run | `rerun_of_run_id` set; same commit, latest config |

### 16. StageName — DECIDED (FR-M1-032…046; ENT-015) — fixed order
| Position | Code | Label |
|---|---|---|
| 1 | `checkout` | Checkout |
| 2 | `build` | Build |
| 3 | `test` | Test |
| 4 | `slither` | Slither |
| 5 | `policy` | Policy |
| 6 | `cleanup` | Cleanup |

### 17. StageStatus — DECIDED (ADR-026 rule 1.2)
`pending` (Pending), `running` (Running), `passed` (Passed), `failed` (Failed), `skipped` (Skipped), `cancelled` (Cancelled).

### 18. ArtifactKind — DECIDED (FR-M1-052…056; BR-004; OQ-30)
| Code | Label | Rule |
|---|---|---|
| `deployable` | Deployable | everything not Test only |
| `test_only` | Test only | path under `test/`, `contracts/test/`, `contracts/mocks/`; name contains `Mock`; file ends `.t.sol` |

Artifacts have **no status** (no lifecycle).

### 19. RunnerNodeVersion — DECIDED (OQ-14; RCR-01)
`22` (Node 22), `24` (Node 24, **default**), `26` (Node 26). Stored as text codes.

### 20. ConnectionStatus (GitHub installation and repository) — DECIDED (ADR-026 rule 11.1; FR-M1-012)
| Code | Label |
|---|---|
| `connected` | Connected |
| `disconnected` | Disconnected |

The UI shows "Reconnect" for `disconnected` (FR-M1-012). Repository `last_error` explains why.

### 21. GithubRepoAccess — PROPOSED (default) (S-REQ `repo_access`; GitHub installation "all"/"selected")
`all` (All repositories), `selected` (Selected repositories).

### 22. EnvironmentConnectionStatus — DECIDED (ADR-026 rule 11.2)
| Code | Label |
|---|---|
| `not_checked` | Not checked |
| `reachable` | Reachable |
| `unreachable` | Unreachable |
| `wrong_chain` | Wrong chain |

### 23. WebhookDeliveryResult — DECIDED (Gate 2 G2-01 = B, 4 Dec; FR-M1-027; ADR-018 rules 3.3, 3.7; ADR-019 rule 8.2; ADR-024 L5)
| Code | Label | When |
|---|---|---|
| `accepted` | Accepted | run created, or a non-push event (`installation…`) processed |
| `not_trigger_branch` | Not a trigger branch | push to a branch other than `main` |
| `not_trigger_event` | Not a trigger event | event type that never starts runs |
| `unknown_repository` | Unknown repository | repository not linked to a project |
| `project_archived` | Project archived | BR-023 |
| `project_deleted` | Project deleted | PROPOSED L5 |
| `runs_disabled` | Runs disabled | kill switch `CHAINOPS_RUNS_ENABLED=false` |
| `quota_exceeded` | Quota exceeded | hosted quota (ADR-019 rule 8.3) |
| `invalid_signature` | Invalid signature | HMAC missing or wrong → 401; metadata-only row, capped 100/hour/install (ADR-018 r3.7) |
| `duplicate_ignored` | Duplicate ignored | **Display only, never stored in `result`.** Shown for a row whose `duplicate_count > 0` (ADR-018 r3.3) |

### 24. WalletStatus — DECIDED (ADR-025 rule 9.3; OQ-29)
`active` (Active), `retired` (Retired). "Generating" is a UI label for a Sepolia environment with no `active` wallet yet (derived).

### 25. WalletKeySource — PROPOSED (default) (IMP-D-013; DEC-M1-011)
`builtin` (Built-in test account, Local Hardhat #0), `generated` (Generated).

---

## C. M4 — Security and Governance

### 26. PolicyDecision — DECIDED (D-STATE-009; FR-M4-018…020; ADR-022 rule 5.2)
| Code | Label | Precedence |
|---|---|---|
| `blocked` | Blocked | 1 (wins) |
| `review_required` | Review required | 2 |
| `allowed` | Allowed | 3 |

### 27. PolicyEvaluationTrigger — DECIDED (IMP-D-017; ADR-022 rule 7)
`stage` (Policy stage), `reevaluation` (Reevaluation on policy save).

### 28. ApprovalStatus — DECIDED (ADR-022 rule 2; OQ-20; DEC-M4-008, DEC-M4-011)
| Code | Label | Notes |
|---|---|---|
| `pending_approval` | Pending Approval | |
| `approved` | Approved | with `approval_source` |
| `rejected` | Rejected | with `approval_source = human` |
| (no row) | — | run never entered approval; API returns `approvalStatus: null`, UI shows "—". Never "Not needed" |

Combined display labels (UI only, from two fields):
- `approved` + `system` → **"Auto-approved — Local only"**; on rows in that filter: "Auto-approved (Local only) · Awaiting human approval for Sepolia" (FR-M4-048).
- `approved` + `human` → "Approved".
- `pending_approval` + closed by reevaluation → approval shown "— (Blocked by policy vN)" (PROPOSED D1).

### 29. ApprovalSource — DECIDED (ADR-022 rule 2.2)
`human` (Human), `system` (System). `system` only with `approved`, Local Hardhat only.

### 30. ApprovalDecision — DECIDED (ADR-022 rules 1.3, 4.1)
Stored decision: `approved` (Approved), `rejected` (Rejected). Command input to `decideRun`: `approve` / `reject` (PROPOSED: lowercase codes in JSON; ADR-022 writes `'Approve'|'Reject'` as prose). Reject needs a reason (`REASON_REQUIRED`).

### 31. ApprovalFilter — DECIDED meaning (ADR-022 rule 2.4; OQ-20), codes PROPOSED (default)
| Code | Label | Meaning |
|---|---|---|
| `pending` | Pending | `pending_approval` and not closed by reevaluation |
| `auto_approved_local_only` | Auto-approved — Local only | `approved` + `system` (own filter, **not** in Pending) |
| `approved` | Approved | `approved` + `human` |
| `rejected` | Rejected | `rejected` |

### 32. GateDenialReason — DECIDED (ADR-022 rule 8.2) — UPPER codes, see Conflict C-10
`NO_APPROVAL_ENTRY`, `NOT_RELEASE_BRANCH`, `POLICY_BLOCKED`, `POLICY_EVALUATION_MISSING`, `APPROVAL_PENDING`, `APPROVAL_REJECTED`, `AUTO_APPROVAL_LOCAL_ONLY`. All applicable reasons are returned together. Eligibility: Local Hardhat = `approved` (any source); Sepolia = `approved` + `human`.

### 33. FindingSeverity — DECIDED (ADR-022 rule 6.1; OQ-22)
`high` (High), `medium` (Medium), `low` (Low), `informational` (Informational), `optimization` (Optimization). No "Critical" (that is AlertSeverity).

### 34. FindingConfidence — PROPOSED (default) (ADR-022 rule 6.1 "confidence stored separately"; Slither levels)
`high` (High), `medium` (Medium), `low` (Low). ASSUMPTION: Slither JSON gives these three; confirm in the Slither spike.

### 35. FindingPresence — DECIDED (D-STATE-008; ADR-027 rule 1; OQ-35)
`new` (New), `still_present` (Still present), `fixed` (Fixed). Acknowledgement is a **separate flag** (label "Acknowledged"), not a presence value. Figma "Open" = presence ≠ `fixed`.

### 36. ScanStatus — DECIDED (ADR-022 rule 6.3)
`running` (Running), `succeeded` (Succeeded), `failed` (Failed).

### 37. ScanFailureReason — DECIDED (ADR-022 rule 6.3)
`timeout` (Timeout), `tool_error` (Tool error), `unreadable_output` (Unreadable output). Any of them → run outcome `execution_error`, never "0 findings".

### 38. ScanTool — DECIDED (OQ-24: Slither only)
`slither` (Slither).

---

## D. M2 — Deployment and Registry

### 39. DeploymentStatus — DECIDED (ADR-025 rule 3.1; FR-M2-034; DEC-M2-001)
| Code | Label (list) | Notes |
|---|---|---|
| `pending` | Pending | has a `stage` |
| `confirmed` | Confirmed | final |
| `failed` | Failed | final; has a `failure_reason` |
| `unknown` | Unknown / Reconciliation Needed | **never shown as Failed**; not final |

**DEC-M2-001 resolved as ADR-025 decided:** "Submitted" is **not** a status; it is a `stage` inside `pending`. The D-STATE-003 label "Submitted / Pending" maps to `pending` + `submitted`; "Failed: reverted" maps to `failed` + `reverted`.

### 40. DeploymentStage — DECIDED (ADR-025 rule 3.2) — set only while `pending`
`queued` (Queued), `submitted` (Submitted), `confirming` (Confirming).
Detailed display (detail pages, FR-M2-034) = "Pending · Queued", "Pending · Submitted", "Pending · Confirming"; lists show the status label only. "Signed, not yet broadcast" is `queued` with stored signed bytes (Conflict C-3).

### 41. DeploymentFailureReason — DECIDED (ADR-025 rule 3.3; ADR-017 rule 3.4; OQ-32)
| Code | Label | When |
|---|---|---|
| `reverted` | Reverted | receipt status reverted |
| `blocked_before_signing` | Blocked before signing | M2 re-check or signer check refused; `failure_detail_code` holds the reason |
| `signing_failed` | Signing failed | technical failure only (decryption, signer unavailable) |
| `dropped_or_replaced` | Dropped or replaced | nonce used by another transaction |

### 42. ReceiptStatus — PROPOSED (default) (EVM receipt `status`)
`success` (Success), `reverted` (Reverted).

### 43. RegistryStatus (lifecycle) — DECIDED (D-STATE-004; ADR-025 rules 5.4, 7)
| Code | Label | Notes |
|---|---|---|
| `active` | Active | at most one per family (project, environment, contract name) |
| `superseded` | Superseded | |
| `local_network_reset` | Local network reset | overrides Active and Superseded; final. S-REQ ENT-028 short form "reset" = this code |

### 44. RegistrySyncStatus — DECIDED (ADR-025 rule 6.1; M2 agreed decision 2026-11-19)
`sync_pending` (Sync Pending), `registered` (Registered), `sync_failed` (Sync Failed). Empty until the attempt is `confirmed`.

Deployment status, Registry sync status, Registry status and watcher state are **independent dimensions** (BR-018).

---

## E. M3 — Monitoring, Events and Alerts

### 45. WatcherState — DECIDED (FR-M3-009; RC-12; ADR-023 rule 2; DEC-M2-013)
| Code | Label | Precedence when several apply |
|---|---|---|
| `paused` | Paused | 1 |
| `error` | Error | 2 |
| `disconnected` | Disconnected | 3 |
| `starting` | Starting | 4 |
| `lagging` | Lagging | 5 |
| `active` | Active | 6 |

Not stored: "Monitoring" (abstract group, D-STATE-005), "Healthy" (= `active`, aggregate only), "Failed" (stale M2 text, superseded). **DEC-M2-013 resolved (ADR-023 rule 10.2):** M2 screens, dashboard and report show M3's exact state label, plus the label **"Not monitored"** when there is no watcher (a label, not a code). A `paused` watcher also shows its reason.

### 46. WatcherPauseReason — DECIDED (ADR-023 rule 2.4; OQ-33)
| Code | Label | Resume |
|---|---|---|
| `user` | User | by user |
| `project_archived` | Project archived | automatically on restore |
| `superseded` | Superseded | by user |
| `local_network_reset` | Local network reset | not offered |

### 47. WatcherFailureStatus — DECIDED (D-STATE-006; ADR-023 rule 2.5)
`error` (Error), `retrying` (Retrying), `recovered` (Recovered). A different type from WatcherState (E-3). Failure `type` values: OPEN (M3 backlog).

### 48. AlertState — DECIDED (D-STATE-007; FR-M3-063/064; GAP-M3-002; ADR-023 rule 7)
`open` (Open), `acknowledged` (Acknowledged), `resolved` (Resolved). "Reopened" is a transition back to `open`, not a state.

### 49. AlertSeverity — DECIDED (M3 docs: "Critical, Warning or Info"; ADR-022 rule 6.2)
`critical` (Critical), `warning` (Warning), `info` (Info). Never mixed with FindingSeverity.

### 50. AlertRuleType — DECIDED (M3 docs: "Event/Transaction")
`event` (Event), `transaction` (Transaction). Transaction rules see direct transactions only (OQ-34).

---

## F. State machines

Columns: **From → To**, **Trigger**, **Actor** (user role or system), **Module** (who writes). `[*]` = row does not exist yet. Every transition is a compare-and-set on the expected "from" value unless noted.

### SM-1 Run (status + outcome) — M1 (ADR-026 rules 1, 2, 8; ADR-024 rule 2.1; D-STATE-001)
| From | To | Trigger | Actor | Module |
|---|---|---|---|---|
| [*] | `queued`, outcome null | accepted push on `main`; manual run; re-run; first run in createProject | GitHub webhook (system) / PM or Developer / creator | M1 |
| `queued` | `running` | worker claims the run; build-variable values read | system (worker) | M1 |
| `queued` | `finished` + `cancelled` (all stages `skipped`) | user cancel; project archive (in M5's transaction) | PM/Developer; system `m5.archive` | M1 |
| `running` | outcome set (first failing stage / policy result / limit / cancel), status stays `running` | rule-2 table: Checkout/platform fault → `execution_error`; Build → `compile_failed`; Test → `test_failed`; Slither/Policy error or any limit → `execution_error`; policy `blocked` → `policy_blocked`; `allowed`/`review_required` → `passed`; cancel → `cancelled` | system / user (cancel) | M1 (+ `onRunFinalizedInTx` to M4 in the same transaction) |
| `running` (outcome null, lease lost) | outcome `execution_error` (`worker_interrupted`) | worker crash | system | M1 |
| `running` (outcome set) | `finished` | Cleanup attempted (its result never changes outcome) | system | M1 |
| `finished` | — | final; never edited | — | — |

### SM-2 Stage status — M1 (ADR-026 rules 1.2–1.6)
| From | To | Trigger | Actor | Module |
|---|---|---|---|---|
| [*] | `pending` | run created (six rows) | system | M1 |
| `pending` | `running` | stage starts | system | M1 |
| `running` | `passed` / `failed` | stage result (Slither/Policy results returned by M4, persisted by M1) | system | M1 |
| `running` | `cancelled` | cancel or archive while this stage runs | user / system | M1 |
| `pending` | `skipped` | an earlier stage failed or was cancelled (Cleanup is never skipped while the run was Running) | system | M1 |
| `pending` (Cleanup) | `running` → `passed`/`failed` | always runs after outcome | system | M1 |

### SM-3 Run approval (approval_status + approval_source) — M4 (ADR-022 rules 3, 4, 7, 9; D-STATE-002)
| From | To | Trigger | Actor | Module |
|---|---|---|---|---|
| [*] | no entry ("—") | run finalized with outcome ≠ `passed`, branch ≠ `main`, or policy `blocked` | system | M4 (`onRunFinalizedInTx`) |
| [*] | `pending_approval` | finalized `passed` on `main`, policy `review_required` (any toggle) or `allowed` with human approval on; or project archived at that moment (PROPOSED D3) | system | M4 |
| [*] | `approved` + `system` | finalized `passed` on `main`, policy `allowed`, human approval off, project active | system `m4.auto-approval` | M4 |
| `pending_approval` | `approved` + `human` | Approve | PM or listed Developer (self only if option on) | M4 (`decideRun`) |
| `pending_approval` | `rejected` + `human` | Reject with reason | PM or listed Developer | M4 |
| `pending_approval` | `pending_approval` + closed by reevaluation (PROPOSED D1) | policy save with reevaluate = yes, new evaluation `blocked` | system `m4.reevaluation` (PM saved) | M4 |
| `pending_approval` | `pending_approval` (new evaluation) | reevaluation result `allowed`/`review_required` | system | M4 |
| `approved` + `system` | `approved` + `human` | later human Approve → Sepolia-eligible; both log rows kept | PM or listed Developer | M4 |
| `approved` + `system` | `rejected` + `human` | human Reject → loses Local eligibility | PM or listed Developer | M4 |
| `approved` + `human`, `rejected` | — | final; no revocation; no change while archived | — | — |

### SM-4 Policy evaluation — M4 (ADR-022 rules 5, 7)
No transitions: each evaluation row is immutable. A run's **current** evaluation changes only by reevaluation (new row + pointer move on `run_governance`), and only while `pending_approval` and not closed.

### SM-5 Finding presence + acknowledgement — M4 (ADR-027 rule 1; D-STATE-008)
| From | To | Trigger | Actor | Module |
|---|---|---|---|---|
| [*] | `new` | first seen in a successful complete `main` scan | system | M4 |
| `new` | `still_present` | seen again in the next successful `main` scan | system | M4 |
| `new` / `still_present` | `fixed` (acknowledgement cleared) | absent from a successful `main` scan | system | M4 |
| `fixed` | `new` (history "reappeared") | seen again | system | M4 |
| ack flag off | on | Acknowledge with note | PM | M4 (audit `m4.finding.acknowledged`) |
| ack flag on | off | Remove acknowledgement | PM | M4 (audit `m4.finding.unacknowledged` †) |

Non-`main` scans never change presence. Acknowledgement never changes the policy decision (BR-005).

### SM-6 Scan — M4 (ADR-022 rule 6.3)
| From | To | Trigger | Actor | Module |
|---|---|---|---|---|
| [*] | `running` | `runSlither` called by M1 run job | system | M4 |
| `running` | `succeeded` | valid Slither JSON read and stored | system | M4 |
| `running` | `failed` + `timeout`/`tool_error`/`unreadable_output` | timeout, non-zero/no output, invalid JSON | system | M4 |

### SM-7 Deployment attempt (status + stage) — M2 (ADR-025 rules 2–4; ADR-017; DEC-M2-001)
| From | To | Trigger | Actor | Module |
|---|---|---|---|---|
| [*] | `pending` · `queued` | "Deploy now" preflight passed (fail = nothing stored) | PM or Developer | M2 |
| `pending` · `queued` | `failed` · `blocked_before_signing` | submit-job re-check fails (permission, archive, gate, artifact, balance) or signer refuses | system (worker) | M2 (signer M1 audits refusal) |
| `pending` · `queued` | `failed` · `signing_failed` | technical signing failure | system | M2 |
| `pending` · `queued` | `pending` · `queued` (signed bytes stored) | signer returned `SignedTx`; nonce + raw tx + hash stored | system | M2 |
| `pending` · `queued` | `pending` · `submitted` | broadcast accepted (or rebroadcast of same bytes) | system | M2 |
| `pending` · `submitted` | `pending` · `confirming` | successful receipt, c < N | system | M2 |
| `pending` · `submitted` / `confirming` | `confirmed` | c ≥ N (Local 1, Sepolia 2) | system | M2 |
| `pending` · `submitted` / `confirming` | `failed` · `reverted` | reverted receipt | system | M2 |
| `pending` · `submitted` / `confirming` | `unknown` | outcome unclear (timing LATER-M2-001) | system | M2 |
| `unknown` | `confirmed` | reconciliation finds confirmed receipt | system | M2 |
| `unknown` | `failed` · `reverted` / `dropped_or_replaced` | reconciliation finds revert / nonce used by another tx | system | M2 |
| `confirmed`, `failed` | — | final; no edit, no cancel | — | — |

### SM-8 Registry sync (on the attempt) — M2 (ADR-025 rule 6)
| From | To | Trigger | Actor | Module |
|---|---|---|---|---|
| (empty) | `sync_pending` | attempt becomes `confirmed` | system | M2 |
| `sync_pending` | `registered` | Registry entry created (or found by `deployment_id`); M3 handoff enqueued in the same transaction if watcher auto-start on | system | M2 |
| `sync_pending` | `sync_failed` | Registry write failed | system | M2 |
| `sync_failed` | `registered` | sync-only retry succeeds (never a redeploy) | system | M2 |

### SM-9 Registry entry lifecycle — M2 (ADR-025 rules 5, 7; D-STATE-004)
| From | To | Trigger | Actor | Module |
|---|---|---|---|---|
| [*] | `active` (next version in family) | sync succeeded | system | M2 |
| `active` | `superseded` | newer entry registered in the same family (same transaction) | system | M2 (→ M3 pauses watcher `superseded`) |
| `active` / `superseded` | `local_network_reset` | Local reset detected (empty code, block-hash mismatch, height below deploy block) | system | M2 (→ M3 pauses watcher `local_network_reset`) |
| `local_network_reset` | — | final | — | — |

### SM-10 Watcher state — M3 (ADR-023 rules 2, 3, 9; D-STATE-005)
| From | To | Trigger | Actor | Module |
|---|---|---|---|---|
| [*] | `starting` | `m3.init-watcher` handoff or manual Add Contract | system / PM or Developer | M3 |
| [*] | `paused` · `project_archived` | handoff while project archived | system | M3 |
| `starting` | `active` / `lagging` | first successful poll | system | M3 |
| `active` | `lagging` | lag > threshold (Sepolia 10, Local 5) | system | M3 |
| `lagging` | `active` | lag ≤ half the threshold | system | M3 |
| `starting`/`active`/`lagging` | `disconnected` | 3 consecutive RPC failures | system | M3 |
| `disconnected` | `active` / `lagging` | RPC answers again | system | M3 |
| any running state | `error` | non-retryable fault (wrong chain ID, unreadable ABI) | system | M3 |
| any | `paused` · `user` | Disconnect | PM or Developer | M3 |
| any | `paused` · `project_archived` | project archived (`m3.pause-watchers-for-archive`) | system | M3 |
| any | `paused` · `superseded` | Registry entry superseded | system | M3 |
| any | `paused` · `local_network_reset` | Registry entry reset | system | M3 |
| `paused` · `user` / `superseded` | `starting` | Resume | PM or Developer | M3 |
| `paused` · `project_archived` | `starting` | project restored (`m3.resume-watchers-for-restore`) | system | M3 |
| `paused` · `local_network_reset` | — | no resume | — | — |

### SM-11 Watcher failure incident — M3 (D-STATE-006)
| From | To | Trigger | Actor | Module |
|---|---|---|---|---|
| [*] | `error` | failure detected | system | M3 |
| `error` | `retrying` | retryable recovery attempt | system | M3 |
| `retrying` | `recovered` | operation or reconciliation succeeds | system | M3 |

Recovery does not resolve alerts.

### SM-12 Alert — M3 (ADR-023 rule 7; D-STATE-007)
| From | To | Trigger | Actor | Module |
|---|---|---|---|---|
| [*] | `open` | enabled rule matches; no `open`/`acknowledged` alert for same rule + target (else occurrences +1) | system | M3 (notifies `alert.triggered`) |
| `open` | `acknowledged` | Acknowledge | PM or Developer | M3 |
| `open` | `resolved` | Resolve | PM or Developer | M3 |
| `acknowledged` | `resolved` | Resolve | PM or Developer | M3 |
| `resolved` | `open` | Reopen | PM or Developer | M3 (notifies `alert.triggered`) |

Archived project: no transitions, rules stop evaluating, alerts keep state.

### SM-13 Invitation — M5 (ADR-027 rule 2; ADR-024 rule 4.3)
| From | To | Trigger | Actor | Module |
|---|---|---|---|---|
| [*] | `pending` | invite | Owner/Admin (org); Owner/Admin/PM (project) | M5 |
| `pending` | `pending` (new token, new expiry) | Resend (old link stops, PROPOSED P1) | same | M5 |
| `pending` | `accepted` | signed-in user with matching email accepts before expiry | invitee | M5 |
| `pending` | `revoked` | Revoke; re-invite of same email + scope; org delete | inviter roles / system | M5 |
| `pending` | `expired` (derived) | `expires_at` passed (7 days) | time | M5 (read) |

### SM-14 Project lifecycle — M5 (ADR-024 rules 1–3)
| From | To | Trigger | Actor | Module |
|---|---|---|---|---|
| [*] | `active` | wizard `createProject` (with first run, config v1, policy v1) | Org Owner/Admin | M5 |
| `active` | `archived` | Archive; refused if any attempt `pending`/`unknown` | PM, Org Owner, Org Admin; system on org delete | M5 (hooks M1, jobs M1/M3) |
| `archived` | `active` | Restore | PM, Org Owner, Org Admin | M5 (job M3 resume) |
| `archived` | `deleted` | Delete with typed name; wallet keys destroyed | PM, Org Owner, Org Admin | M5 (hook M1) |
| `deleted` | — | no restore (PROPOSED L3) | — | — |

### SM-15 Organization lifecycle — M5 (ADR-024 rule 4)
| From | To | Trigger | Actor | Module |
|---|---|---|---|---|
| [*] | `active` | create organization | signed-in user (becomes Owner) | M5 |
| `active` | `deleted` | Delete with typed name; refused if any attempt `pending`/`unknown`; archives all projects, revokes invitations, unlinks GitHub | Owner | M5 (hooks M1) |

### SM-16 Deployer wallet — M1 (ADR-016 rule 4; ADR-025 rule 9; ADR-024 rule 3.4)
| From | To | Trigger | Actor | Module |
|---|---|---|---|---|
| [*] | `active` (generation 1) | Sepolia environment created → `m1.generate-wallet` job; Local → builtin row | system | M1 |
| `active` | `retired` (+ new `active`, generation + 1) | Replace key; refused while an attempt for that wallet is `pending`/`unknown` | PM | M1 |
| `active` / `retired` | same status, key destroyed | project/org delete (crypto-shred) | system | M1 |

### SM-17 GitHub connection (installation and repository) — M1 (ADR-026 rule 11; ADR-024 rule 4.4)
| From | To | Trigger | Actor | Module |
|---|---|---|---|---|
| [*] | `connected` | install callback verified / repository linked in wizard | Org Owner/Admin | M1 |
| `connected` | `disconnected` | App uninstalled or repo access removed (webhook); org delete | system `m1.github-webhook` / Owner | M1 |
| `disconnected` | `connected` | Reconnect (re-grant) | Org Owner/Admin | M1 |

### SM-18 Environment connection — M1 (ADR-026 rule 11)
`not_checked` → `reachable` / `unreachable` / `wrong_chain` on "Test connection" or deployment preflight (PM/Developer or system); any of these → any other on the next check. Nothing is signed for `wrong_chain`.

### SM-19 Notification read state — M5
Unread (`read_at` null) → read (`read_at` set) by the recipient ("Mark read", "Mark all read"); read → unread allowed (PROPOSED, FR-M5-076 All/Unread inbox).

### SM-20 Idempotency key — M5 (ADR-007 rule 12)
[*] → `in_progress` (first request) → `completed` (response stored) → deleted after 24 h. Same key + same fingerprint while `in_progress` → 409; different fingerprint → 422.

---

## G. Resolved S-REQ name questions (for traceability)

| S-REQ open item | Resolution | Source |
|---|---|---|
| DEC-M2-001 Submitted vs Pending | Status `pending`; Submitted = stage | ADR-025 rule 3 |
| DEC-M2-013 M2 summary of six watcher states | No collapse; exact M3 label + "Not monitored" | ADR-023 rule 10.2 |
| DEC-M4-011 auto-approval names | `approved` + `system`; label "Auto-approved — Local only" | ADR-022 rule 2.3; OQ-20 |
| DEC-M4-003 Acknowledged vs presence | separate flag | ADR-027 rule 1.4 |
| DEC-M1-003 install-failure outcome | `compile_failed` | ADR-026 rule 3 |
| D-STATE-001 terminal execution value | `finished` | ADR-026 rule 1.1 |
| DEC-M5-006 invitation states | `pending`/`accepted`/`revoked` + derived `expired` | ADR-027 rule 2 |
| ENT-028 "reset" vs "Local network reset" | one code `local_network_reset` | ADR-025 rule 5.4 |
| M2 Data-Contracts "Watcher: Starting, Active, Failed" | superseded by six states | ADR-023 rule 2; RC-12 |
| Scan status not enumerated | `running`/`succeeded`/`failed` | ADR-022 rule 6.3 |

---

## Conflicts for the lead

The full list (C-1…C-10) is in `Shared-Tables.md` §11. The ones that change enum codes: **C-2** (network code `local_hardhat` vs `'local-hardhat'` in ADR-016/ADR-022 TypeScript), **C-3** (ADR-017 "signed" state vs ADR-025 stages), **C-5** (webhook results "Duplicate ignored"/"Invalid signature" cannot exist under ADR-018), **C-6** (actor shape `kind`/`type`, `job`/`component`), **C-7** (first-run trigger), **C-10** (reason codes without module prefix vs ADR-007 rule 7).

---

## For Gate 2 — PROPOSED (default) names and values

From this file (new in Phase 3):
1. RunTrigger codes `push` / `manual` / `rerun`, first run = `manual` (C-7).
2. WebhookDeliveryResult codes — resolved at Gate 2 (G2-01 = B): 10 codes incl. `invalid_signature` and display-only `duplicate_ignored`.
3. GithubRepoAccess `all` / `selected`; WalletKeySource `builtin` / `generated`; ReceiptStatus `success` / `reverted`.
4. FindingConfidence `high` / `medium` / `low` (ASSUMPTION until Slither spike).
5. AuditResourceType list; audit and notification "category" = name prefix.
6. ApprovalFilter codes (`pending`, `auto_approved_local_only`, `approved`, `rejected`) and `decideRun` command codes `approve` / `reject`.
7. All six stage rows created `pending` when the run is created.
8. Notification read → unread allowed.
9. Network JSON value `local_hardhat` in every interface (C-2).

Carried from ADRs (already PROPOSED (default) there, repeated because they touch states):
10. ADR-022 D1 "closed by reevaluation" (stays `pending_approval`, shown "— (Blocked by policy vN)"); D2 toggle not retroactive; D3 no auto-approval while archived.
11. ADR-023 M3 auto-started watchers subscribe to all ABI events; RCR-09 setting removed from MVP (owner, 4 Dec).
12. ADR-024 L3 no restore of a deleted project; L5 webhook result `project_deleted`.
13. ADR-027 P1 Resend replaces link and expiry; P4 `m4.finding.unacknowledged`.
14. ADR-028 N1 starter excluded from `run.awaiting_approval` unless self-approval on; N2 events `m3.alert.reopened`, `m5.invitation.accepted`, `m4.finding.unacknowledged`.
