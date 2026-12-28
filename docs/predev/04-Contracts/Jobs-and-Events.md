# Jobs and Events

**Purpose:** the binding list of every pg-boss queue, every audit event type and every notification type, with producers, consumers, payload fields, idempotency and retry rules.
**Scope:** all background work and all events in the MVP. A "domain event" in ChainOps is simply a named queue with a documented payload, enqueued in the same transaction as the business change (ADR-002 rule 6, ADR-008 rule 20). There is no separate event bus and no outbox table.
**Read with:** ADR-008 (queue mechanics, defaults, polling budget), ADR-028 (audit and notification rules), ADR-023 (watcher queues), ADR-024 (archive/restore jobs), ADR-025 (deployment jobs), ADR-017 (submit serialization), ADR-019 (e-mail job), `02-Platform/Jobs-Queue-and-Outbox.md` (JOB-01…20), `contracts.d.ts` (`QueuePayloads`, `AuditDetailsByAction`, `NotificationDataByType`).

Terms used here:
- **Queue**: a named pg-boss queue. Name = `<module>.<verb-noun>` (ADR-008 rule 12). Dead-letter queue = `<name>.dead`.
- **Handler module**: the module that owns the queue's payload schema and handler. M1 owns the queue *mechanism* (QueueService); each module owns its own queues (ADR-008 rule 5).
- **singletonKey**: pg-boss option that stops a second job with the same key while one is waiting/active. **Idempotency key**: the business key the handler uses so that running a job twice gives one effect (ADR-008 rule 23).
- **Envelope**: `{ v: 1, correlationId, actor, orgId, projectId? }`, present in every payload (ADR-008 rule 13). Payload tables below list only the fields **after** the envelope.
- **Periodic**: registered with `QueueService.every(...)` (ADR-008 rule 7), after the owning module supplies one payload per organization with `providePeriodicPayloads(...)` (C-006, lead 2026-12-05, #99). On `DB_PROFILE=neon` every periodic task runs in the aligned hourly sweep instead of its own interval (ADR-008 rule 10).

Labels: **DECIDED** (ADR / Gate 1) · **PROPOSED** (this pack; Gate 2 confirms) · **ASSUMPTION** · **OPEN**.

---

## 1. Default retry rule (ADR-008 rule 14) — "D" in the tables

`retryLimit 3`, `retryBackoff true`, `retryDelay 5 s`, `retryDelayMax 300 s`, `expireInSeconds 900`, `deleteAfterSeconds 7 days`, `deadLetter <name>.dead`. Non-retryable failures (validation, permission, archived, not found in scope) throw `NonRetryableJobError` → failed at once, no retry. **Exception (ADR-008 rule 17 as amended):** an expected domain refusal that is already recorded as a business outcome (e.g. M2 attempt Failed "Blocked before signing") **completes** the job instead of failing it, so it never blocks a `key_strict_fifo` key. Dead-letter queues have **no handler**; `pnpm jobs:dead` lists them; the worker logs `job.dead_lettered` at `warn` (ADR-008 rule 18). Every handler starts with `permissions.forJob(payload, <action>)` (column "Job action").

---

## 2. Queue catalogue (22 queues; M4 owns none)

M4 has no queue on purpose: stage calls are direct (ADR-026 r13.1), approval-entry creation is in M1's outcome transaction (ADR-022 r3.1) and reevaluation is synchronous (Gate1 OQ-21).

### 2.1 M1 — Pipeline & Execution

| Queue | Handler | Producer(s) → when (same transaction as) | Payload fields (after envelope) | Actor in envelope · Job action | singletonKey · idempotency | Retry rule (one line) | Dead letter | Status |
|---|---|---|---|---|---|---|---|---|
| `m1.execute-run` | M1 run executor (worker) | M1 webhook ingress (push on `main` / trigger branch → run row); M1 manual start / re-run; M5 `createProject` via `createFirstRunInTx` | `projectId`, `runId` | `system: m1.run-executor`, `onBehalfOfUserId` = starter (or none for push) · `system.run.execute` | `runId` · claim = compare-and-set status Queued → Running; stale result dropped | Up to 3 retries **only before** the run is Running; none once Running; `expireInSeconds` = run limit + 10 min (hosted 30 min, local 40 min); `heartbeatSeconds` 30 (PROPOSED) | `m1.execute-run.dead` — OPEN (M1): a run whose job dead-letters while still Queued is marked Execution error by the orphan sweeper (PROPOSED) | DECIDED ADR-008 r15, ADR-026 r5/r8 |
| `m1.cancel-run` | M1 | M1 API "Cancel" on a **Running** run (Queued runs are cancelled in the request transaction) | `projectId`, `runId`, `reason` (`user` \| `project_archived`) | user (canceller) · `run.cancel` | `cancel:<runId>` · kill + remove container by label (ignore "not found"); outcome compare-and-set | D | `.dead` | PROPOSED (kill path of ADR-015 r10.2 needs a worker-side job) |
| `m1.cancel-runs-for-archive` | M1 | M5 archive command (ADR-024 r2.1 step 7) | `projectId`, `archiveOperationId` | `system: m5.archive` · `system.run.cancelForArchive` (allowed while archived) | `archive:<projectId>:<archiveOperationId>` · cancels every still-Running run of the project with the same kill path; outcome Cancelled, audit `m1.run.cancelled` reason `project_archived` | D | `.dead` | DECIDED ADR-024 r2.1/2.4 |
| `m1.sweep-orphan-containers` | M1 | Periodic: every 600 s + once at worker start | `sweepAt` | `system: m1.orphan-sweeper` · `system.containers.sweep` | periodic · removes `chainops.managed=true` containers whose run is terminal or past deadline + 5 min; marks such Running runs Execution error | `retryLimit 0` — reason: the next tick retries | `.dead` | DECIDED ADR-015 r10.3 |
| `m1.generate-wallet` | M1 wallet generator (worker only: has `CHAINOPS_WALLET_KEY`) | M1 environment create (Sepolia); M1 key replacement | `projectId`, `environmentId`, `walletGeneration`, `cause` (`environment_created` \| `key_replaced`) | user (PM) · `system.wallet.generate` | `<environmentId>:<walletGeneration>` · unique (environment, generation): an existing row = done | D | `.dead` (environment shows "wallet not ready") | DECIDED ADR-016 r1.4, Gate1 OQ-15 |
| `m1.process-github-event` | M1 | M1 webhook route, for non-push events (`installation`, `installation_repositories`) after storing the delivery row | `webhookDeliveryId` | `system: m1.github-webhook` · `system.github.syncStatus` | `webhookDeliveryId` · unique delivery ID (ADR-018 r3.1) | D | `.dead` | PROPOSED (ADR-018 r2.6 "all work happens in jobs") |

### 2.2 M2 — Deployment & Registry

| Queue | Handler | Producer(s) → when | Payload fields | Actor · Job action | singletonKey · idempotency | Retry rule | Dead letter | Status |
|---|---|---|---|---|---|---|---|---|
| `m2.submit-deployment` | M2 submit handler (the only importer of the signer) | M2 "Deploy now" after preflight, in the attempt-creation transaction (with `m2.deployment.requested` audit) | `projectId`, `deploymentAttemptId`, `requestedByUserId` | system `m2.deployment-submitter` (`onBehalfOfUserId` = requester) · `system.deployment.submit` + **user re-check `deployment.request` right before signing** (#213) | Queue policy **`key_strict_fifo`**, `singletonKey` = `<chainId>:<walletAddress lowercase>` (serializes per wallet; Local account #0 shared by all projects) · anchor = attempt ID; stored raw tx is rebroadcast, never re-signed | **`retryLimit 0`** — reason: never blind-retry a possible broadcast (BR-019); M2 reconciles instead | `.dead` only for **unexpected** errors or a dead worker (heartbeat 30 s). M2 handles it (actor `m2.reconciler`): a stored signed tx is rebroadcast (Unknown if the node does not take it), otherwise Failed "Signing failed"; then it deletes the failed job to free the wallet key (#213). Expected refusals (re-check or signer → Failed "Blocked before signing") **complete** the job, so the wallet key is never blocked by them (ADR-008 r17 as amended) | DECIDED ADR-008 r16, ADR-017 r4.3, ADR-025 r4 |
| `m2.confirm-deployment` | M2 | M2 submit handler in the "Submitted" transaction; re-enqueued by itself with `startAfterSeconds` until final (interval LATER-M2-001) | `projectId`, `deploymentAttemptId` | `system: m2.deployment-confirmer` · `system.deployment.confirm` | `deploymentAttemptId` · status compare-and-set; uses shared `isConfirmed()` (Local 1, Sepolia 2) | D; when retries end without a final receipt → attempt Unknown + `m2.reconcile-deployment` | `.dead` | DECIDED ADR-008 r12 example, ADR-025 r3–4 |
| `m2.sync-registry` | M2 | M2 confirm handler in the "Confirmed" transaction (sets Sync Pending); M2 API `deployment.retrySync` | `projectId`, `deploymentAttemptId` | `system: m2.registry-sync` (or user for manual retry) · `system.registry.sync` | `deploymentAttemptId` · Registry entry unique per attempt; replay returns the existing entry; version (family) unique | D; after the last retry the handler sets **Sync Failed** (never redeploys, BR-011) | `.dead` | PROPOSED queue for DECIDED ADR-025 r6 |
| `m2.reconcile-deployment` | M2 | M2 confirm handler (Unknown), submit dead-letter path, crash recovery at worker start | `projectId`, `deploymentAttemptId` | `system: m2.reconciler` · `system.deployment.reconcile` | `deploymentAttemptId` · reconcile **by stored hash** only; never sends a different creation tx | D with `retryDelayMax` 3600 s (PROPOSED; budget LATER-M2-001) | `.dead` (attempt stays Unknown, blocks the wallet — intended) | PROPOSED (ADR-025 r4.3–4.5) |
| `m2.check-local-reset` | M2 | M3 watcher loop when it sees chain height below its checkpoint on Local; M2 before a Local deployment (sync path, no job) | `projectId`, `environmentId`, `observedHead` | `system: m3.watcher` · `system.deployment.reconcile` | `environmentId` · marking "Local network reset" is idempotent and final | D | `.dead` | PROPOSED (ADR-025 r5.3 "when M3 reports a chain regression") |

### 2.3 M3 — Monitoring & Alerts

| Queue | Handler | Producer(s) → when | Payload fields | Actor · Job action | singletonKey · idempotency | Retry rule | Dead letter | Status |
|---|---|---|---|---|---|---|---|---|
| `m3.init-watcher` | M3 | **M2** `m2.sync-registry` handler in the transaction that sets **Registered**, only if the environment's watcher setting is on (read via `getDescriptor`) | `projectId`, `registryEntryId`, `deploymentAttemptId`, `environmentId`, `chainId`, `contractAddress`, `artifactId`, `deployBlockNumber` | `system: m2.registry-sync` · `system.watcher.lifecycle` | `registryEntryId` · unique watcher per Registry entry; archived project → watcher created **Paused** ("Project archived") | D; failure never changes M2 statuses (BR-018) | `.dead` | DECIDED ADR-023 r9 |
| `m3.start-watcher` | M3 | M3 API: Resume (`watcher.manage`) or manual Add Contract | `projectId`, `watcherId`, `cause` (`user_resume` \| `manual_add`) | user · `watcher.manage` (refused while archived) | `start:<watcherId>` · state compare-and-set Paused → Starting | D | `.dead` | DECIDED ADR-023 r1.4 |
| `m3.stop-watcher` | M3 | M3 API Disconnect (reason `user`); **M2** `m2.sync-registry` when the previous Active entry becomes Superseded (reason `superseded`); **M2** reset detection (reason `local_network_reset`) | `projectId`, `watcherId?` or `registryEntryId?`, `reason` (`user` \| `superseded` \| `local_network_reset`) | user, or `system: m2.registry-sync` / `m2.reconciler` · `watcher.manage` / `system.watcher.lifecycle` | `stop:<watcherId or registryEntryId>:<reason>` · pause is idempotent; precedence keeps Paused | D | `.dead` | DECIDED name ADR-023 r1.4; M2 producers PROPOSED (ADR-023 r3.3–3.4) |
| `m3.recover-watchers` | M3 | Periodic: at worker start + every 300 s (`standard`); hourly aligned sweep on `neon` | `sweepAt` | `system: m3.watcher-recovery` · `system.watcher.lifecycle` | periodic · reconcile "should run" vs "has loop" | `retryLimit 0` — reason: next tick | `.dead` | DECIDED ADR-023 r1.5 (PROPOSED default interval) |
| `m3.pause-watchers-for-archive` | M3 | M5 archive command (same transaction) | `projectId`, `archiveOperationId` | `system: m5.archive` · `system.watcher.lifecycle` (allowed while archived) | `archive:<projectId>:<archiveOperationId>` · pause all non-Paused watchers with reason "Project archived" | D | `.dead` | DECIDED ADR-024 r2.1/2.4 |
| `m3.resume-watchers-for-restore` | M3 | M5 restore command (same transaction) | `projectId`, `restoreOperationId` | `system: m5.archive` · `system.watcher.lifecycle` | `restore:<projectId>:<restoreOperationId>` · resumes **only** watchers paused with reason "Project archived", from checkpoints | D | `.dead` | DECIDED ADR-024 r2.5, ADR-023 r3.5 |
| `m3.backfill-subscription` | M3 | M3 API: a subscription is enabled, or a new subscription is added (`watcher.manage`) | `projectId`, `watcherId`, `eventSignature` | user · `watcher.manage` | `backfill:<watcherId>:<eventSignature>` · re-scans `[startBlock, lastIndexedBlock]` for this one signature only; inserts are `onConflictDoNothing`, so a repeat run is a no-op; never touches the main checkpoint | `retryLimit 3` (default) | `.dead` | PROPOSED (LATER-M3-007; a new/re-enabled subscription backfills from the deployment block) |

Not a queue (by decision): the watcher poll itself (a loop in the worker, Gate1 OQ-05; the draft `m3.watcher.poll` is dropped, ADR-023 r1.4). Alert-rule evaluation runs inside the watcher loop after events are written (ASSUMPTION; cadence LATER-M3-015). If M3 later needs it as a job, it becomes `m3.evaluate-alert-rules` through the contract-change rule.

### 2.4 M5 — Platform & Access

| Queue | Handler | Producer(s) → when | Payload fields | Actor · Job action | singletonKey · idempotency | Retry rule | Dead letter | Status |
|---|---|---|---|---|---|---|---|---|
| `m5.deliver-notification` | M5 | M1, M2, M3, M4 via `NotificationService.publishInTx` inside their business transaction | `projectId`, `eventId`, `type`, `resource {type,id}`, `hints {actorUserId?, authorUserId?, deployerUserId?, namedRecipientUserIds?}`, `display {title, body}`, `link`, `data` | `system: m5.notification-delivery` · `system.notification.deliver` | `eventId` · unique `(eventId, recipientUserId)` row; recipients resolved at delivery; only current project members | D | `m5.deliver-notification.dead` | DECIDED ADR-028 r5 |
| `m5.send-email` | M5 (`EmailSender`: `console` local / `smtp` hosted) | M5: invitation create/resend (when e-mail configured), password reset request, verification resend/sign-up | `emailKind` (`invitation` \| `password_reset` \| `email_verification`), `subjectId` (InvitationId or UserId), `requestId` | `system: m5.email` · `system.email.send` | `requestId` · the **job** creates the token, stores only its hash; a retry makes a fresh token and voids the previous one | D | `.dead` | DECIDED ADR-019 r7.2, Gate1 OQ-18 safe default |
| `m5.cleanup-idempotency-keys` | M5 | Periodic: every 3600 s | `sweepAt` | `system: platform.maintenance` · `system.maintenance.cleanup` | periodic · delete `idempotency_keys` rows older than 24 h | `retryLimit 0` — reason: next tick | `.dead` | DECIDED ADR-008 r7, ADR-007 r12 |
| `m5.cleanup-sessions` | M5 | Periodic: every 86 400 s | `sweepAt` | `system: platform.maintenance` · `system.maintenance.cleanup` | periodic · delete expired sessions and used/expired reset & verification tokens | `retryLimit 0` — reason: next tick | `.dead` | PROPOSED (ADR-019 r1, r6) |

**Totals:** M1 6, M2 5, M3 6, M4 0, M5 4 = **21 queues** (+ 21 dead-letter queues). Names match `QueuePayloads` in `contracts.d.ts` (checked by script). Spike item (ADR-008 r12): create and work these names (with `.` and `-`) on PostgreSQL 18 before the first module PR; fallback separator `_`.

---

## 3. Audit event catalogue (45 actions)

Rules (ADR-028): written with `AuditService.recordInTx(tx, ctx, …)` inside the business transaction, except the three **standalone** ones (own short transaction). Actor = `ctx.actor` (user or system component); `correlationId` from `ctx`. `operationKey` is set by job-driven writes so retries can't duplicate. **Never** in `details`: keys, RPC URLs, tokens, build-variable values, passwords, raw webhook bodies, invitation tokens (ADR-028 r2.3). Field types are in `AuditDetailsByAction` in `contracts.d.ts`.

Source: **§10.3** = spec baseline · **OQ-38** = Gate 1 addition · **R** = routine discovery item (IMP-C-013) · **†** = PROPOSED default (ADR-028 N2).

| # | Action | Producer | Trigger | Actor | Resource | Write | `details` fields | Source |
|---|---|---|---|---|---|---|---|---|
| 1 | `m1.github.connected` | M1 | Install callback verified and linked, or repository access granted again (webhook) | user (O/A) / system `m1.github-webhook` | github_installation | InTx | installationId, accountLogin, repositoryIds | §10.3 |
| 2 | `m1.github.disconnected` | M1 | Uninstall / repo access removed (webhook), or org delete | system `m1.github-webhook` / `m5.org-delete` | github_installation | InTx | installationId, cause (`uninstalled`/`repository_access_removed`/`org_deleted`), repositoryIds | §10.3 |
| 3 | `m1.pipeline_config.changed` | M1 | Config save; build-variable add/edit/delete | user | pipeline_config | InTx | configVersionId, configVersion, changedFields, buildVariableNamesChanged (names only) | §10.3, OQ-31 |
| 4 | `m1.run.started_manually` | M1 | Manual run, re-run, first run | user | run | InTx | runId, runNumber, branch, commitSha (null for first run until checkout), kind (`manual`/`rerun`/`first_run`), rerunOfRunId? | §10.3 |
| 5 | `m1.run.cancelled` | M1 | User cancel, or archive | user / system `m5.archive` | run | InTx | runId, runNumber, reason (`user`/`project_archived`), statusAtCancel | §10.3 |
| 6 | `m1.environment.created` | M1 | Environment saved first time | user (PM) | environment | InTx | environmentId, name, network, chainId (never RPC URL) | §10.3 |
| 7 | `m1.environment.changed` | M1 | Environment edit | user (PM) | environment | InTx | environmentId, changedFields (field names only) | §10.3 |
| 8 | `m1.wallet.key_replaced` | M1 | Sepolia key replaced | user (PM) | wallet | InTx | environmentId, oldAddress, newAddress, newWalletGeneration | §10.3, OQ-38 |
| 9 | `m1.signer.transaction_signed` | M1 | Signer returns a signature | system `m2.deployment-submitter` (onBehalfOf requester) | deployment | **Standalone** (before returning bytes; ADR-028 N3 — see Conflict X-18) | deploymentAttemptId, environmentId, chainId, txHash, from, nonce | OQ-38 |
| 10 | `m1.signer.signing_refused` | M1 | Signer refused a check | system `m2.deployment-submitter` | deployment | **Standalone** | deploymentAttemptId, environmentId, reason (SignerRefusalCode), gateDenialReasons | OQ-38 |
| 11 | `m2.deployment.requested` | M2 | Preflight passed, attempt created | user (requester) | deployment | InTx | deploymentAttemptId, runId, artifactId, artifactSha256, environmentId, network, contractName, valueWei | §10.3 |
| 12 | `m2.deployment.submitted` | M2 | Signed tx stored and broadcast | system `m2.deployment-submitter` | deployment | InTx | deploymentAttemptId, txHash, nonce, network | §10.3 |
| 13 | `m2.deployment.confirmed` | M2 | Required confirmations reached | system `m2.deployment-confirmer` | deployment | InTx | deploymentAttemptId, txHash, contractAddress, blockNumber, confirmations | §10.3 |
| 14 | `m2.deployment.failed` | M2 | Final status Failed (any reason) | system (`m2.deployment-submitter` / `m2.deployment-confirmer` / `m2.reconciler`) | deployment | InTx | deploymentAttemptId, failureReason, detailCode?, txHash? | §10.3 |
| 15 | `m3.watcher.added` | M3 | Manual Add Contract, or handoff | user / system `m2.registry-sync` | watcher | InTx | watcherId, registryEntryId, network, contractAddress, source (`manual`/`deployment_handoff`) | §10.3 |
| 16 | `m3.watcher.removed` | M3 | User removes watcher | user | watcher | InTx | watcherId, registryEntryId | §10.3 |
| 17 | `m3.alert_rule.changed` | M3 | Create, edit, enable, disable | user | alert_rule | InTx | ruleId, change, ruleVersion, changedFields | §10.3 |
| 18 | `m3.alert.acknowledged` | M3 | User acknowledges | user | alert | InTx | alertId, ruleId | §10.3 |
| 19 | `m3.alert.resolved` | M3 | User resolves | user | alert | InTx | alertId, ruleId | §10.3 |
| 20 | `m3.alert.reopened` † | M3 | User reopens | user | alert | InTx | alertId, ruleId | N2 |
| 21 | `m4.policy.changed` | M4 | Policy save (new version) | user (PM) | policy_version | InTx | policyVersionId, policyVersion, previousVersion, changedRules | §10.3 |
| 22 | `m4.policy.human_approval_changed` | M4 | "Require human approval" toggled (governance setting) | user (PM) | policy_version | InTx | policyVersionId, policyVersion, from, to | OQ-38 |
| 23 | `m4.policy.pending_reevaluated` | M4 | Save with "reevaluate pending" = yes | user (PM) (component `m4.reevaluation` on behalf) | policy_version | InTx | policyVersionId, policyVersion, reevaluatedRunIds, newlyBlockedRunIds | R (FR-M4-049) |
| 24 | `m4.run.approved` | M4 | Human approval committed | user (PM / LDev) | run | InTx | runId, runNumber, source `human`, isSelfApproval, previousState (`pending_approval`/`approved_system`), policyVersion, note? | §10.3 |
| 25 | `m4.run.rejected` | M4 | Human rejection committed | user | run | InTx | runId, runNumber, source `human`, isSelfApproval, previousState, policyVersion, reason | §10.3 |
| 26 | `m4.run.self_approval_used` | M4 | Approver = run initiator (option on) | user | run | InTx | runId, runNumber, decision | §10.3, OQ-38 |
| 27 | `m4.run.auto_approved` | M4 | Approved + System (Local only) | system `m4.auto-approval` | run | InTx (M1 outcome tx) | runId, runNumber, policyVersionId, policyVersion, text "automatic approval — human approval disabled by policy version N" | OQ-38, FR-M4-048 |
| 28 | `m4.run.approval_refused` | M4 | Decision refused by `can()` | user | run | **Standalone** | runId, runNumber, attemptedDecision, reason (`ROLE_INSUFFICIENT`/`NOT_ON_APPROVER_LIST`/`SELF_APPROVAL_DISABLED`/`PROJECT_ARCHIVED`) | R (FR-M4-035) |
| 29 | `m4.finding.acknowledged` | M4 | PM acknowledges | user (PM) | finding | InTx | findingId, severity, note? | §10.3 |
| 30 | `m4.finding.unacknowledged` † | M4 | PM removes acknowledgement | user (PM) | finding | InTx | findingId | N2 |
| 31 | `m5.project.self_approval_changed` | M5 | PM changes the self-approval option (governance setting) | user (PM) | project | InTx | from, to | OQ-38 (FR-M4-034; prefix follows data owner) |
| 32 | `m5.project.approver_list_changed` | M5 | PM edits list; member removal; role change | user / system `m5.member-removal` | project | InTx | addedUserIds, removedUserIds, cause (`edit`/`member_removed`/`role_changed`) | OQ-38 |
| 33 | `m5.project.created` | M5 | Wizard committed | user (O/A) | project | InTx | name, repositoryId, repositoryFullName, firstRunId | §10.3 |
| 34 | `m5.project.deleted` | M5 | Tombstone of an archived project | user | project | InTx | name, walletKeysDestroyed | §10.3, OQ-25 |
| 35 | `m5.project.archived` | M5 | Archive (user or org delete) | user | project | InTx | cancelledQueuedRunIds, cause (`user`/`org_deleted`) | OQ-38 |
| 36 | `m5.project.restored` | M5 | Restore | user | project | InTx | (none) | OQ-38 |
| 37 | `m5.org.ownership_transferred` | M5 | Owner transfers | user (Owner) | organization | InTx | fromUserId, toUserId | OQ-38 |
| 38 | `m5.org.deleted` | M5 | Owner deletes org | user (Owner) | organization | InTx | name, archivedProjectIds, revokedInvitationCount | R (FR-M5-092) |
| 39 | `m5.invitation.sent` | M5 | Invitation created (= §10.3 "member invited") | user | invitation | InTx | invitationId, scope, email, role, replacedInvitationId? | §10.3, OQ-38 |
| 40 | `m5.invitation.resent` | M5 | Resend (new link, new 7-day expiry) | user | invitation | InTx | invitationId, newExpiresAt | OQ-38 |
| 41 | `m5.invitation.revoked` | M5 | Revoke, replaced by re-invite, or org delete | user | invitation | InTx | invitationId, cause (`user`/`replaced`/`org_deleted`) | OQ-38 |
| 42 | `m5.invitation.accepted` † | M5 | Invitee accepts | user (invitee) | invitation | InTx | invitationId, scope, role | N2 |
| 43 | `m5.member.role_changed` | M5 | Org or project role change | user | member | InTx | targetUserId, scope, from, to | §10.3 |
| 44 | `m5.member.removed` | M5 | Removal (org or project) | user | member | InTx | targetUserId, scope, projectIds | R (FR-M5-093) |
| 45 | `m5.member.left` | M5 | Member leaves org | user | member | InTx | userId, projectIds | R (FR-M5-093) |
| 46 | `m3.watcher.settings_changed` † | M3 | Confirmations/poll interval edit; subscription enabled/disabled/added | user | watcher | InTx | watcherId, change, changedFields | N2 |

Counts by module: M1 10, M2 4, M3 7, M4 10, M5 15. Gate 1 OQ-38 additions are all present: self-approval used (#26), governance settings changed (#22, #31, #32), auto-approval (#27), archive/restore (#35, #36), ownership transfer (#37), signing refused (#10), transaction signed (#9), key replaced (#8), invitation sent/resent/revoked (#39–#41).

Not audited in MVP (ADR-028 r4.3): alert notes, watcher pause/resume (LATER-M3-009), Unknown/reconciliation steps (LATER-M2-014), login and password reset (security log, ADR-019), generic "forbidden" answers (logged, ADR-028 r3.2), Registry sync status changes (PROPOSED: not audited; visible on the attempt).

---

## 4. Notification catalogue (8 types)

Rules (ADR-028 r5–7): producers call `NotificationService.publishInTx(tx, ctx, input)` inside the business transaction; it enqueues `m5.deliver-notification` (singletonKey = `eventId`). M5 resolves recipients **at delivery time**, keeps only **current project members**, de-duplicates one row per `(eventId, recipientUserId)`. In-app only in MVP. `display` text has no secrets. Data fields are typed in `NotificationDataByType`.

`eventId` rule (PROPOSED): deterministic UUID v5 of `<type>:<resource id>[:<occurrence>]`, so a retried producer transaction can't create two events. Occurrence suffix: `wallet.balance_low` → the time the low flag was set; `alert.triggered` → `created` or `reopen:<n>`.

| Type | Producer | Trigger point (inside which transaction) | Recipients (M5 rule) | Hints passed | `data` fields | Not sent when | Source |
|---|---|---|---|---|---|---|---|
| `run.failed` | M1 | Outcome written as Compile failed, Test failed, Execution error or Policy blocked (outcome transaction; announced once) | The run's author (`triggered_by_user_id`): matched pusher or manual starter, if still a project member; nobody if unmatched | `authorUserId` | runId, runNumber, outcome, branch, commitSha, trigger | Outcome Passed or Cancelled; unmatched pusher | DECIDED Gate1 OQ-28, ADR-026 r12 |
| `run.awaiting_approval` | M4 | Approval entry created as **Pending Approval** (inside M1's outcome transaction via `onRunFinalizedInTx`) | Project PMs **+** Developers on the run-approver list; minus the run's starter unless self-approval is on (N1, PROPOSED) | `authorUserId` | runId, runNumber, policyDecision, policyVersion, reviewReasons | Auto-approval; after reevaluation; Blocked runs | DECIDED Gate1 OQ-23 / RCR-06, ADR-028 r6 |
| `run.approved` | M4 | Human approval committed (`decideRun` transaction) | The run's author | `authorUserId`, `actorUserId` | runId, runNumber, decidedByUserId, note? | Author null or removed | DECIDED §10.4, ADR-028 r7 |
| `run.rejected` | M4 | Human rejection committed | The run's author | `authorUserId`, `actorUserId` | runId, runNumber, decidedByUserId, reason | as above | DECIDED §10.4 |
| `wallet.balance_low` | M1 | A Sepolia balance read is **below 0.02 ETH** (`20000000000000000` wei) and the wallet is not already flagged → set flag + publish (own transaction inside `getBalance`). A later read ≥ 0.02 ETH clears the flag. Reads happen on environment page refresh, wizard funding step and after a confirmed Sepolia deployment — **no timer poller** | Project PMs | — | environmentId, environmentName, walletAddress, balanceWei, thresholdWei | Local Hardhat; already flagged | DECIDED Gate1 OQ-39, ADR-028 r7.1 |
| `deployment.confirmed` | M2 | Attempt status becomes **Confirmed** (confirm transaction) | Deployer (requester) + project PMs, de-duplicated | `deployerUserId` | deploymentAttemptId, runId, environmentId, network, contractName, contractAddress, txHash | — | DECIDED Gate1 OQ-39 |
| `deployment.failed` | M2 | Attempt status becomes **Failed** (any failure reason, incl. Blocked before signing) | Deployer + project PMs, de-duplicated | `deployerUserId` | deploymentAttemptId, runId, environmentId, network, contractName, failureReason, detailCode?, txHash? | **Unknown** (not final) | DECIDED Gate1 OQ-39 |
| `alert.triggered` | M3 | New alert created, or alert Reopened (alert transaction) — never per occurrence | Rule-named members (re-validated), else project PMs + Developers | `namedRecipientUserIds` | alertId, ruleId, ruleName, severity, registryEntryId, reopened | Grouped occurrence on an Open/Acknowledged alert | DECIDED ADR-028 r7, ADR-023 r7.5 |

No notification for (ADR-028 r7.3): auto-approval, a run newly blocked by reevaluation, archive/restore, Unknown deployments, invitations (delivered by link / e-mail job), Registry sync failures (PROPOSED: shown on the attempt only).

---

## 5. Deployment approval: no events (DECIDED)

There is exactly **one approval, on the run** (Gate1 OQ-20; CONFLICT-1 resolved 3 Dec 2026). There is no Deployment Request approval, no deployment self-approval and no per-environment approval. Therefore **no** audit actions, notification types or queues exist for "deployment approval requested / approved / rejected / self-approved" (ADR-028 r4.1, ADR-025 r1). Any such name in older S-REQ text is superseded. A contract test fails if any queue, audit action or notification type contains `deployment` together with `approv`.

---

## 6. End-to-end chains (who enqueues what, in which transaction)

1. **Push → run:** webhook route (signature, dedup) → *tx:* delivery row + run row + `m1.execute-run`.
2. **Run → approval:** `m1.execute-run` handler → M4 `runSlither` / `evaluatePolicy` (direct) → *tx:* outcome CAS + `onRunFinalizedInTx` (approval entry, `m4.run.auto_approved` or `run.awaiting_approval`) + `run.failed` when applicable.
3. **Approve:** `decideRun` *tx:* decision row + `m4.run.approved` (+ `self_approval_used`) + `run.approved`.
4. **Deploy:** "Deploy now" *tx:* attempt (Pending/Queued) + `m2.deployment.requested` + `m2.submit-deployment` → submit handler (re-check, sign → standalone `transaction_signed`, store raw tx, broadcast) *tx:* Submitted + `m2.deployment.submitted` + `m2.confirm-deployment` → *tx:* Confirmed + `m2.deployment.confirmed` + `deployment.confirmed` + `m2.sync-registry` → *tx:* Registered + entry vN + previous Active → Superseded + `m3.stop-watcher(superseded)` + `m3.init-watcher` (if watcher setting on).
5. **Archive:** *tx:* lock, M2 in-flight check, `archived_at`, cancel Queued runs (+ `m1.run.cancelled`), `m5.project.archived`, `m1.cancel-runs-for-archive`, `m3.pause-watchers-for-archive`. **Restore:** *tx:* clear, `m5.project.restored`, `m3.resume-watchers-for-restore`.
