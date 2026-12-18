# Cross-Module Contract Catalogue

**Purpose:** one entry per contract between ChainOps modules (and between the web app and the API), so that the AI agents of two module owners build matching sides without guessing (master prompt §2.2, §3.3).
**Scope:** in-process facade calls, jobs (pg-boss queues used as domain events), audit/notification events and the HTTP error contract. Per-feature HTTP endpoints are **not** designed here (no OpenAPI now; API-Conventions apply).
**Read with:** `contracts.d.ts` (the TypeScript declarations each entry links to), `Jobs-and-Events.md`, `Error-Codes.md`, `Permission-Catalogue.md`; ADR-002 (facades, `Result`, `CallContext`), ADR-007, ADR-008, ADR-011 (change rule), ADR-016/017 (keys, signer, RPC), ADR-020 (permissions), ADR-022…028 (product rules).

Terms used here:
- **Contract**: an agreed interface between a **provider** module (implements it) and **consumer** modules (call or handle it).
- **Kind**: `in-process` = a facade method called directly in the same process (ADR-002 rule 6, tier 1); `job` = a pg-boss queue enqueued in the caller's transaction (tier 2); `event` = an audit or notification event published through M5; `HTTP` = browser ↔ API.
- **Facade**: the exported interface in a module's `public/` folder; the only thing other modules may import (ADR-002 rule 5).
- **`…InTx`**: a method that joins the caller's database transaction; it takes `(tx, ctx, input)` (ADR-008 rule 19).
- **Owner reviewer pair**: the module owners who must both approve a change (provider owner + every consumer owner).

Labels: **DECIDED** (ADR / Gate 1, cited) · **PROPOSED** (added in this pack; Gate 2 confirms) · **ASSUMPTION** · **OPEN**.

Module owners (ADR-002 rule 2): M1 Pipeline & Execution · M2 Deployment & Registry · M3 Monitoring & Alerts · M4 Security & Governance · M5 Platform & Access. GitHub usernames are placeholders `<GITHUB_USER_M1>` … `<GITHUB_USER_M5>` in `.github/module-owners.yml` (ADR-011 rule 8).

---

## 1. Change rule (DECIDED — ADR-011 rules 8–9, ADR-001 rule 12, Gate1 OQ-40)

1. Every contract lives in `packages/contracts/src/<provider>/<contract>.ts`; each file starts with `// @provider mX` and `// @consumers mY, mZ`. Shared enums, error codes and job payload schemas also live in `packages/contracts/src/` (`errors/`, `jobs/`).
2. **CODEOWNERS** routes `/packages/contracts/` to the **lead** (required Code Owner review, ADR-030 rule 5.3). The PR body tags the provider and every consumer owner (habit, rule 5.4).
3. ~~The required CI check `module-owner-approved` passes only when **every** module owner named in the changed files' headers has an `APPROVED` review on the current head commit (PR author counts for their own module). A file without a valid header fails the check. CODEOWNERS alone is not enough (GitHub accepts any one owner).~~ Removed 2026-12-04 (ADR-030 r5.5).
4. **Additive change** (new optional field, new method, new queue, new code): lead approves; provider + consumer owners tagged.
5. **Breaking change** (rename, removed field, changed meaning, changed error code): lead approves after provider + consumer owners agree in the PR, **and** either a new method name (old one kept) or one sprint of deprecation. Job payloads: bump `v` and handle both versions, or create a new queue (ADR-008 rule 13, JOB-05). Audit `details`: bump `detailsSchemaVersion`. Error codes: never reuse a code with a new meaning.
6. A change to this catalogue's markdown without a matching change in `packages/contracts` (or the reverse) is a review blocker.

Default for each entry's "Versioning/change rule" line: **"Rule 1–5"**. Only differences are written out.

---

## 2. Summary

| ID | Name | Provider | Consumers | Kind | Owner reviewer pair | Status |
|---|---|---|---|---|---|---|
| C-001 | Permission service (`can`, `assertCan`, `forJob`, `evaluateMany`) | M5 | M1, M2, M3, M4, M5 (guard, jobs) | in-process | M5 + M1, M2, M3, M4 | DECIDED (ADR-020) |
| C-002 | Project lifecycle guard (`assertProjectActiveInTx`, `getLifecycle`) | M5 | M1, M2, M3, M4 | in-process | M5 + M1, M2, M3, M4 | DECIDED (ADR-020 r5, ADR-024) |
| C-003 | Call context and members directory | M5 | M1, M2, M3, M4 | in-process | M5 + all | DECIDED (ADR-002 r8) + PROPOSED methods |
| C-004 | Audit service | M5 | M1, M2, M3, M4, M5 | in-process + event | M5 + all | DECIDED (ADR-028, ADR-021) |
| C-005 | Notification API (`publishInTx` → `m5.deliver-notification`) | M5 | M1, M2, M3, M4 | in-process + job | M5 + M1, M2, M3, M4 | DECIDED (ADR-028) |
| C-006 | Queue service and job envelope | M1 | M1, M2, M3, M5 | in-process + job | M1 + M2, M3, M5 | DECIDED (ADR-008) |
| C-007 | Run reads and run evidence | M1 | M2, M4, M5 | in-process | M1 + M2, M4, M5 | DECIDED (ADR-026 r13.3) |
| C-008 | RunSandbox capability object | M1 | M4 | in-process | M1 + M4 | DECIDED (ADR-026 r13.2) |
| C-009 | Slither and Policy stage calls | M4 | M1 | in-process | M4 + M1 | DECIDED (ADR-026 r13, DEC-M1-004) |
| C-010 | Run finalization → approval entry (`onRunFinalizedInTx`) | M4 | M1 | in-process | M4 + M1 | DECIDED (ADR-022 r3) |
| C-011 | Governance read (`getRunGovernance`) | M4 | M1, M2, M5 | in-process | M4 + M1, M2, M5 | DECIDED (ADR-022 r1.2) |
| C-012 | Approval decision command (`decideRun`) | M4 | web (HTTP); M5 (audit, notification) | in-process + HTTP | M4 + M5 | DECIDED (ADR-022 r4) |
| C-013 | Deployment-gate query (`checkRunForTarget`) | M4 | M2, M1 (signer) | in-process | M4 + M2, M1 | DECIDED (ADR-022 r8) |
| C-014 | Policy save and pending-run reevaluation | M4 | web; reads M1 (C-007) | in-process + HTTP | M4 + M1 | DECIDED (ADR-022 r5, r7; Gate1 OQ-21) |
| C-015 | Default policy at project creation (`createDefaultInTx`) | M4 | M5 | in-process | M4 + M5 | DECIDED (ADR-022 r5.3, ADR-024 r6) |
| C-016 | Scan reads (`getForRun`) | M4 | M1, M5 | in-process | M4 + M1, M5 | DECIDED (ADR-027 r3.6) |
| C-017 | Artifact read API | M1 | M2, M3, M4, M5 | in-process | M1 + M2, M3, M4, M5 | DECIDED (ADR-026 r9) |
| C-018 | Environment and wallet reads (incl. balance-low) | M1 | M2, M3, M5 | in-process | M1 + M2, M3, M5 | DECIDED (ADR-016 r5.1, ADR-028 r7) |
| C-019 | RPC client factory (no secrets) | M1 | M2, M3 | in-process | M1 + M2, M3 | DECIDED (ADR-016 r5.2, ADR-021 r6) |
| C-020 | Signer `signTransaction` | M1 | M2 (submit job only) | in-process | M1 + M2 | DECIDED (ADR-017) |
| C-021 | Deployment submit job and nonce serialization | M2 | M2 (handler), M1 (signer) | job | M2 + M1 | DECIDED (ADR-017 r4, ADR-025 r4) |
| C-022 | Attempt read port for M1 | M2 | M1 | in-process | M2 + M1 | DECIDED (ADR-017 r1.4, r4.7; ADR-025 r9.2) |
| C-023 | Registered-deployment handoff (`m3.init-watcher`) | M3 (handler) | M2 (producer) | job | M3 + M2 | DECIDED (ADR-023 r9) |
| C-024 | Supersession / Local-reset watcher pause and chain-regression report | M3 / M2 | M2 / M3 | job | M2 + M3 | PROPOSED mechanism for DECIDED rules (ADR-023 r3.3–3.4, ADR-025 r5.3) |
| C-025 | Watcher state reads + DEC-M2-013 display mapping | M3 | M2, M5 | in-process | M3 + M2, M5 | DECIDED (ADR-023 r10) |
| C-026 | Registry reads and release evidence | M2 | M5, M3 | in-process | M2 + M5, M3 | DECIDED (ADR-027 r3.6) |
| C-027 | Archive and restore orchestration | M5 | M1, M2, M3, M4 | in-process + job | M5 + M1, M2, M3, M4 | DECIDED (ADR-024 r2) |
| C-028 | Project delete (tombstone + key destruction) | M5 | M1 | in-process | M5 + M1 | DECIDED (ADR-024 r3, Gate1 OQ-25) |
| C-029 | Organization delete and ownership transfer | M5 | M1, M2 (and C-027 consumers) | in-process + job | M5 + M1, M2, M3 | DECIDED (ADR-024 r4) |
| C-030 | Member removal, role change, run-approver list | M5 | M3 (hook), M2 (re-check), M4 (reads via `can`) | in-process | M5 + M3, M2, M4 | DECIDED (ADR-027 r4, ADR-020 r3.5) |
| C-031 | Project-creation wizard | M5 (command) / M1 (steps) | M1, M4 | in-process | M5 + M1, M4 | DECIDED (ADR-024 r6) |
| C-032 | GitHub connection status reads | M1 | M5 | in-process | M1 + M5 | DECIDED (ADR-026 r11.5) |
| C-033 | Webhook ingress: lifecycle check and pusher matching | M5 | M1 | in-process | M5 + M1 | DECIDED (ADR-018 r3.5, ADR-026 r12.2) |
| C-034 | Dashboard summary reads | M1, M2, M3, M4 | M5 | in-process | M5 + M1, M2, M3, M4 | DECIDED (ADR-027 r6) |
| C-035 | Release report composition | M5 | web; reads M1, M2, M3, M4 | in-process + HTTP | M5 + M1, M2, M3, M4 | DECIDED (ADR-027 r3, Gate1 OQ-37) |
| C-036 | Shared pure helpers (fingerprint, confirmations, Kind, watcher display) | contracts package (lead) | M1, M2, M3, M5 | in-process | lead + M1, M2, M3 | DECIDED (ADR-026 r6.1, ADR-023 r4.2) |
| C-037 | Frontend ↔ backend API client and error display | M5/lead (API) | web | HTTP | lead + all | DECIDED (ADR-007 r9, r15; IMP-C-043) |
| C-038 | Typed results and error-code catalogue | contracts package (lead) | all | in-process + HTTP | lead + all | DECIDED (ADR-002 r7, ADR-007 r7) |

**38 contracts.** Queues: 21 (Jobs-and-Events §2). Audit actions: 45. Notification types: 8. Error codes: 95. Permission actions: 35 user + 20 system.

---

## 3. Contract entries

### Contract C-001 — Permission service
**Provider:** M5 **Consumers:** M1, M2, M3, M4, M5 (HTTP `PermissionGuard`, every job handler) **Kind:** in-process
**Interface:** `PermissionService` (`can`, `assertCan`, `forJob`, `evaluateMany`); types `PermissionAction`, `SystemAction`, `Resource`, `PermissionAttrs`, `PermissionDecision`, `PermissionDenyReason`; token `PERMISSION_SERVICE`.
**Authorization:** callable by any module; it *is* the authorization point. Default-deny; roles read live on every call; a failure to decide is a denial (ADR-020 r1.2, r1.5).
**Idempotency:** pure read, no side effects.
**Sync/async:** sync. `forJob(payload, action)` is the first call of every job handler (ADR-008 r24).
**Errors:** denial is a value `{ allowed: false, reason }`; `assertCan` throws `ForbiddenError(reason)`; DB failure throws `UnavailableError`. HTTP mapping: outsider → 404, member → 403 + reason, `PROJECT_ARCHIVED` → 409 (ADR-020 r1.7).
**Failure behaviour:** any exception = denied (fail closed). In jobs, a denial throws `NonRetryableJobError`.
**Rules inside:** identity, membership, fixed roles, Yes\* option C, run-approver list, self-approval option (returns `isSelfApproval`), archived state (for `mutatesProject` actions), org Owner rules, sole PM, system-action list. Business state (run Pending Approval, branch `main`, policy, deployments) is checked by the owning module (ADR-020 r1.6). Full matrix: `Permission-Catalogue.md`.
**Versioning/change rule:** Rule 1–5. A new action code is an additive change (and a new catalogue row).
**Serves:** NFR-001, NFR-002, BR-001, BR-002, BR-006, BR-020…024, INT-001, XMOD-010, FR-M4-046, FR-M5-010, FR-M5-012, FR-M5-089, DEC-M5-001, DEC-M5-009, DEC-M4-009…011; ADR-020; Gate1 OQ-19.

### Contract C-002 — Project lifecycle guard
**Provider:** M5 **Consumers:** M1 (run start, webhook ingress, signer), M2 (attempt creation, pre-sign), M3 (watcher resume, rule enable), M4 (`decideRun`) **Kind:** in-process
**Interface:** `ProjectLifecycleService.assertProjectActiveInTx(tx, ctx, projectId)` (takes `SELECT … FOR SHARE`), `getLifecycle(ctx, projectId) → ProjectLifecycle`; token `PROJECT_LIFECYCLE_SERVICE`.
**Authorization:** any module, inside its own already-authorized operation.
**Idempotency:** read + shared lock.
**Sync/async:** sync, inside the caller's transaction. Archive takes `FOR UPDATE` on the same row, so archive and a new attempt/run/decision can't race (lock order organization → project → module rows, ADR-024 security notes).
**Errors:** `M5_PROJECT_ARCHIVED` (conflict), `M5_PROJECT_NOT_FOUND` (notFound, tombstoned).
**Failure behaviour:** caller's transaction is refused; nothing is written.
**Versioning/change rule:** Rule 1–5.
**Serves:** BR-023, FR-M5-090, FR-M5-091, DEC-M5-013, ADR-020 r5, ADR-024 r2.2.

### Contract C-003 — Call context and members directory
**Provider:** M5 **Consumers:** all modules **Kind:** in-process
**Interface:** `CallContext`, `Actor`, `SystemComponent`, `CallContextFactory` (`fromRequest`, `forSystem`), `MembersDirectory` (`findProjectMemberByEmail`, `findProjectMemberByEmailInTx`, `filterCurrentProjectMembers`, `getUserSummaries`); tokens `CALL_CONTEXT_FACTORY`, `MEMBERS_DIRECTORY`.
**Authorization:** `ctx` is built **only** by the M5 guard (from the server-side session and path) or by `forJob()` (from the job envelope) — never from request bodies (ADR-002 r8, BE-20). `ctx` carries no roles. System actors use the closed `SystemComponent` list. Directory reads are scoped to a project the caller is already working in.
**Idempotency:** reads.
**Sync/async:** sync.
**Errors:** directory reads return empty/`null`, never throw for "not found".
**Failure behaviour:** `UnavailableError` on DB failure.
**Versioning/change rule:** Rule 1–5. Adding a `SystemComponent` needs M5 + the component's module owner and a Permission-Catalogue §5 row.
**Serves:** P-CONTRACT-001, INT-001, FR-M5-069, ADR-002 r8 (IMP-C-004).

### Contract C-004 — Audit service
**Provider:** M5 **Consumers:** M1, M2, M3, M4, M5 **Kind:** in-process + event
**Interface:** `AuditService.recordInTx(tx, ctx, event)`, `recordStandalone(ctx, event)` (only `m4.run.approval_refused`, `m1.signer.signing_refused`, `m1.signer.transaction_signed`), `listRecentForProject`; `AuditEventInput<A>`, `AuditDetailsByAction`, `AuditAction` (45 actions); token `AUDIT_SERVICE`. Catalogue: `Jobs-and-Events.md` §3.
**Authorization:** any module, for its own actions only (the action name prefix = producer module, except where ADR-028 r4.2 says the data owner produces). Actor and correlation ID come from `ctx`, never from the input.
**Idempotency:** optional `operationKey`, unique with `action` — job-driven writes always set it (ADR-028 r2.1).
**Sync/async:** sync, inside the business transaction (spec name `recordAudit(actor, action, resource, project, details)` is the logical form; ADR-028 r1.2).
**Errors:** insert failure throws (`M5_AUDIT_WRITE_FAILED`, 500) and **rolls back the business change** (ADR-008 r21, ADR-028 r1.1). Schema-invalid `details` fails validation (bug).
**Failure behaviour:** no unaudited change can commit. Table is append-only at the DB level (ADR-021 r1).
**Versioning/change rule:** Rule 1–5; a `details` shape change bumps `detailsSchemaVersion`; old rows are never rewritten.
**Serves:** BR-017, INT-002, XMOD-008, FR-M5-079…081, FR-M4-032/034/035/048/049, FR-M5-090…093, DEC-M5-011; Gate1 OQ-38.

### Contract C-005 — Notification API
**Provider:** M5 **Consumers:** M1 (`run.failed`, `wallet.balance_low`), M2 (`deployment.*`), M3 (`alert.triggered`), M4 (`run.awaiting_approval`, `run.approved`, `run.rejected`) **Kind:** in-process + job
**Interface:** `NotificationService.publishInTx(tx, ctx, NotificationPublishInput<T>)`; `NotificationDataByType`, `RecipientHints`; queue `m5.deliver-notification` (`DeliverNotificationPayload`); token `NOTIFICATION_SERVICE`.
**Authorization:** producers pass **hints**, never final recipient lists (except M3 rule-named members, re-validated). M5 applies the rule per type and keeps only current project members (ADR-028 r5.2–5.3).
**Idempotency:** `eventId` (deterministic, PROPOSED UUID v5 of `<type>:<resource id>[:<occurrence>]`) = singletonKey; one row per `(eventId, recipientUserId)`.
**Sync/async:** publish is sync inside the business transaction; delivery is the job.
**Errors:** publish fails only if the enqueue fails (rolls back the business change, like audit).
**Failure behaviour:** delivery retries with defaults, then `m5.deliver-notification.dead`; the business change is not affected.
**Versioning/change rule:** Rule 1–5. A new type needs M5 (recipient rule) + producer.
**Serves:** INT-003, XMOD-009, FR-M5-068…074, FR-M5-078, FR-M4-041…043, FR-M3-059, FR-M3-068, FR-M1-067, DEC-M1-017, DEC-M4-012; Gate1 OQ-23, OQ-28, OQ-39.

### Contract C-006 — Queue service and job envelope
**Provider:** M1 (mechanism; only `QueueService` imports pg-boss) **Consumers:** M1, M2, M3, M5 (producers and handlers) **Kind:** in-process + job
**Interface:** `QueueService` (`sendInTx`, `register`, `onDeadLetter`, `deleteJob`, `providePeriodicPayloads`, `every`), `DeadLetterContext`, `PeriodicQueueName`, `PeriodicPayloadProvider`, `JobEnvelope`, `QueuePayloads`, `QueueName`, `QueueDefinition`, `SendOptions`; token `QUEUE_SERVICE`. Binding list: `Jobs-and-Events.md` §2.
**Authorization:** any module may send to a queue listed in the registry; only the queue's owner registers its handler. The API only sends; only the worker works (JOB-15). Handlers re-authorize with C-001 `forJob`.
**Idempotency:** per queue (singletonKey + business key), see Jobs-and-Events.
**Sync/async:** `sendInTx` is sync inside the caller's transaction (pg-boss as outbox, ADR-008 r20); the API then nudges the worker (speed-up only).
**Errors:** enqueue failure throws and rolls back the caller's transaction. Handler errors follow the retry rule; `NonRetryableJobError` stops retries.
**Failure behaviour:** at-least-once delivery; consumers are idempotent (ADR-008 r23). Dead letters are inspected with `pnpm jobs:dead`; an owner that must recover uses `onDeadLetter`, then `deleteJob` on the source job to release its key (#213).
**Versioning/change rule:** Rule 1–5; payload change → `v` bump or new queue (JOB-05).
**Serves:** INT-004, XMOD-001, FR-M1-072…076, NFR-008, NFR-018, BR-011, BR-019, DEC-M1-001, DEC-M1-014, DEC-M5-009.

### Contract C-007 — Run reads and run evidence
**Provider:** M1 **Consumers:** M4 (stage time, reevaluation, review screen), M2 (preflight: outcome, branch), M5 (dashboard, report) **Kind:** in-process
**Interface:** `RunReadService.getEvidence(ctx, runId) → Result<RunEvidence>`, `getRunSummaries(ctx, runIds)` (batched); `RunEvidence`, `RunSummary`; token `RUN_READ_SERVICE`.
**Authorization:** caller has `project.view` (HTTP) or is a system component working on that run's project; scope enforced on every read (404 across tenants).
**Idempotency:** read-only; evidence is immutable after the run finishes (BR-003).
**Sync/async:** sync.
**Errors:** `PLATFORM_NOT_FOUND` (not in scope).
**Failure behaviour:** `UnavailableError` → caller retries (job) or 503 (HTTP).
**Versioning/change rule:** Rule 1–5. Never add approval or policy fields (ADR-022 r1.2).
**Serves:** INT-009, XMOD-005, FR-M1-044…049, FR-M4-049, BR-003, DEC-M1-004; ADR-026 r13.3.

### Contract C-008 — RunSandbox capability object
**Provider:** M1 **Consumers:** M4 (Slither stage only) **Kind:** in-process (passed as an argument, never injected)
**Interface:** `RunSandbox` (`runTool('slither', SlitherArgs, {timeoutMs})`, `readWorkspaceFile(relPath)`, `toolVersions()`), `SlitherArgs`, `ToolRunResult`.
**Authorization:** possession = capability, valid for one run until Cleanup. Only typed arguments, no shell strings; M1 builds argv and rejects anything outside the schema. M4 never gets Docker access; no network during Slither (Gate1 OQ-12).
**Idempotency:** a second `runTool` re-runs Slither in the same container; M4 avoids it by keying the scan by `runId` (C-009).
**Sync/async:** sync, awaited inside M1's run job (one lease, one container lifetime, one timeout budget).
**Errors:** `M1_SANDBOX_ARGS_REJECTED`, `M1_SANDBOX_PATH_REJECTED` (`..`, absolute, symlink), `M1_SANDBOX_FILE_TOO_LARGE` (> 20 MB), `M1_SANDBOX_CLOSED` (after Cleanup); timeouts reported in `ToolRunResult.timedOut`.
**Failure behaviour:** any sandbox error → M4 records scan Failed → M1 outcome Execution error (never "clean", ADR-021 r4.3).
**Versioning/change rule:** Rule 1–5. Adding a second tool to `runTool` is a security review item (ADR-015).
**Serves:** INT-013, XMOD-005, FR-M1-037, FR-M4-001…006, DEC-M1-004, DEC-M4-001; ADR-026 r13.2, ADR-015 r4.3.

### Contract C-009 — Slither and Policy stage calls
**Provider:** M4 **Consumers:** M1 (run job) **Kind:** in-process
**Interface:** `StageService.runSlither(ctx, sandbox, evidence) → SlitherStageResult`; `evaluatePolicy(ctx, {evidence, scanId}) → Result<PolicyStageResult>`; token `STAGE_SERVICE`.
**Authorization:** called only by M1's run job as `system: m1.run-executor` (`system.run.execute`).
**Idempotency:** M4 keys the scan and the stage evaluation by `runId` (unique); a second call returns the stored result (ADR-026 r13.5).
**Sync/async:** sync **direct call** (DEC-M1-004 = DEC-M4-001 decided), then Cleanup in `finally`. Policy binds to the version current at Policy-stage start (ADR-022 r5.1).
**Errors:** `M4_POLICY_EVIDENCE_MISSING` (ineligible); thrown `UnavailableError`. Scan failure is a value (`status: 'failed'`, reason Timeout / Tool error / Unreadable output).
**Failure behaviour:** M1 maps with the ADR-026 r2 table: scan failed / evaluator error → Execution error; Blocked → Policy blocked; Allowed / Review required → Passed. M4 persists its own records; neither module writes the other's tables. Records of an interrupted run are kept and never change the outcome (ADR-026 r8.6).
**Versioning/change rule:** Rule 1–5.
**Serves:** INT-013, INT-014, XMOD-005, FR-M1-037/038, FR-M4-001…020, BR-003, BR-005, DEC-M1-004, DEC-M4-001; Gate1 OQ-22.

### Contract C-010 — Run finalization → approval entry
**Provider:** M4 **Consumers:** M1 **Kind:** in-process
**Interface:** `GovernanceService.onRunFinalizedInTx(tx, ctx, RunFinalizedSummary) → RunFinalizedResult`; token `GOVERNANCE_SERVICE`.
**Authorization:** M1 only, in the transaction that writes the outcome (compare-and-set). Auto-approval acts as `system: m4.auto-approval` (`system.run.autoApprove`).
**Idempotency:** one approval entry per run (primary key = run ID); a second call returns the existing entry.
**Sync/async:** sync inside M1's outcome transaction — outcome and approval entry commit together or not at all (ADR-022 r3.1, IMP-C-022 option B).
**Errors:** none expected; failures throw and roll back the outcome write (the run is re-finalized by the retry/sweeper path).
**Behaviour:** ADR-022 r3.2 table — not Passed / not `main` / Blocked → no entry ("—"); Review required → Pending Approval; Allowed + human approval on → Pending Approval; Allowed + off → Approved + System (Local only), audit `m4.run.auto_approved`, no notification; archived at that moment → Pending Approval (D3). Pending → `run.awaiting_approval` (C-005).
**Versioning/change rule:** Rule 1–5.
**Serves:** BR-005, BR-006, BR-022, FR-M4-028, FR-M4-041, FR-M4-048, DEC-M4-006, DEC-M4-011, D-STATE-002; Gate1 OQ-20, OQ-22.

### Contract C-011 — Governance read
**Provider:** M4 **Consumers:** M1 (run lists and run page), M2 (attempt screens), M5 (dashboard, report) **Kind:** in-process
**Interface:** `GovernanceService.getRunGovernance(ctx, runIds) → ReadonlyMap<RunId, RunGovernanceView>`.
**Authorization:** caller already has `project.view` on the runs' project.
**Idempotency:** read.
**Sync/async:** sync, batched (no per-row calls, BE-11).
**Errors:** unknown run IDs are absent from the map.
**Failure behaviour:** `UnavailableError`; screens show the section as unavailable.
**Rules:** this is the **only** place other modules read approval and policy state; there is no copy on `pipeline_runs` (ADR-022 r1.2). `approvalStatus: null` means "—". Approvals list filters: Pending, Auto-approved — Local only, Approved, Rejected (ADR-022 r2.4).
**Versioning/change rule:** Rule 1–5.
**Serves:** FR-M1-049, FR-M4-028, DEC-M4-008, BR-003; Gate1 OQ-20; IMP-C-021.

### Contract C-012 — Approval decision command
**Provider:** M4 **Consumers:** web (HTTP `POST /api/v1/projects/{projectId}/runs/{runId}/approvals`, shape per feature); M5 (receives audit + notification) **Kind:** in-process + HTTP
**Interface:** `ApprovalService.decideRun(ctx, DecideRunInput) → Result<ApprovalDecisionRecord, PermissionDenyReason>`; token `APPROVAL_SERVICE`.
**Authorization:** `can(ctx, 'run.approve', run, { runInitiatorUserId })` — PM or listed Developer; self-approval only if the option is on; org roles never (FR-M4-046). Refusals are audited standalone as `m4.run.approval_refused`.
**Idempotency:** `requestKey` (Idempotency-Key header) returns the original success; business uniqueness = one Human decision row per run (partial unique key, IMP-D-018). **C-012 owns its key** for the HTTP route and the facade alike through C-039, inside the decision transaction: claim under the T-26 lock, store the success with the decision, audit and notification (amended 15 Dec 2026, #208 comment 7725067372; owner-reported authorization of M5 owner and lead). Same actor + key + operation + scope + payload replays the stored `ApprovalDecisionRecord` and writes nothing; another operation, run or payload under the key is `PLATFORM_IDEMPOTENCY_KEY_REUSED` (422); another user's key is independent. A replay still needs `run.approve` now. Any refusal rolls the transaction back, so it leaves no claim. The route is marked `@IdempotencyDelegated()` so the global interceptor does not claim the key.
**Sync/async:** sync, one transaction: lifecycle check → lock entry → state check → policy/branch check → permission → reason check → write decision log + `run_governance` + audit + notification (ADR-022 r4.1).
**Errors:** `M5_PROJECT_ARCHIVED`, `M4_ALREADY_DECIDED` (with current state), `M4_NO_APPROVAL_ENTRY`, `M4_POLICY_BLOCKED`, `M4_NOT_RELEASE_BRANCH`, `M4_APPROVAL_NOT_ALLOWED` (+ `ROLE_INSUFFICIENT` / `NOT_ON_APPROVER_LIST` / `SELF_APPROVAL_DISABLED`), `M4_REASON_REQUIRED`.
**Failure behaviour:** first valid decision wins under concurrency (row lock); loser gets `M4_ALREADY_DECIDED`. Approved + System → Human approve (Sepolia-eligible) or Human reject (loses Local too); both log rows kept. Approved + Human and Rejected are final.
**Versioning/change rule:** Rule 1–5.
**Serves:** BR-002, BR-006, BR-007, BR-021, BR-022, FR-M4-028…035, FR-M4-046, AC-M4.4.F02-01…05, DEC-M4-006, DEC-M4-009, DEC-M4-010; Gate1 OQ-20.

### Contract C-013 — Deployment-gate query
**Provider:** M4 **Consumers:** M2 (wizard preflight and pre-sign re-check), M1 signer (check 3.2-3) **Kind:** in-process
**Interface:** `DeploymentGate.checkRunForTarget(ctx, { runId, targetNetwork }) → Result<GateAnswer>`; `GateDenialReason`; token `DEPLOYMENT_GATE`.
**Authorization:** callers act inside an already-authorized deployment (`deployment.request` or `system.deployment.submit`).
**Idempotency:** read; persisted rows only, **never cached** (ADR-022 r8.3).
**Sync/async:** sync. Called twice per attempt: preflight and immediately before signing.
**Errors:** `allowed: false` with **all** applicable reasons: `NO_APPROVAL_ENTRY`, `NOT_RELEASE_BRANCH`, `POLICY_BLOCKED`, `POLICY_EVALUATION_MISSING`, `APPROVAL_PENDING`, `APPROVAL_REJECTED`, `AUTO_APPROVAL_LOCAL_ONLY`. An ordinary governance denial is a **successful** result `ok({ allowed: false, denialReasons })`; C-013 does **not** return `M4_RUN_NOT_APPROVED` for it (decided 15 Dec 2026, #457 R457-01). M2 surfaces the reasons inside `M2_PREFLIGHT_FAILED`. `PLATFORM_NOT_FOUND` if the run is out of scope. Contradictory or unreadable evidence, or a database failure, throws `UnavailableError` (fail closed). Callers must pass the project in `ctx`, and never deploy on an error.
**Failure behaviour:** any error or `UnavailableError` = do not deploy / do not sign.
**Rules:** Local Hardhat needs Approved (Human or System); Sepolia needs Approved + Human (ADR-022 r2.5). Governance only: outcome, artifact, balance and permission are M2's checks (r8.4).
**Versioning/change rule:** Rule 1–5. A new denial reason is additive but needs the signer owner (M1) too.
**Serves:** INT-016, XMOD-006, BR-005…007, BR-022, FR-M2-006, FR-M2-022, RC-08, F7-010, DEC-M4-005; Gate1 OQ-20, OQ-27.

### Contract C-014 — Policy save and pending-run reevaluation
**Provider:** M4 **Consumers:** web (policy page); M1 via C-007 (evidence read) **Kind:** in-process + HTTP
**Interface:** `PolicyService.save(ctx, PolicySaveInput) → Result<PolicySaveResult, PermissionDenyReason>`; `ReleasePolicyDraft`; token `POLICY_SERVICE`.
**Authorization:** `policy.edit` (PM); if `requireHumanApproval` changes, also `policy.requireHumanApproval.edit` (PM only; Owner/Admin read-only; listed Developers never).
**Idempotency:** `requestKey`; optimistic check on `basePolicyVersionId` (`M4_POLICY_VERSION_CONFLICT`).
**Sync/async:** sync. With `reevaluatePending = true`, reevaluation runs **inside the same transaction** (Gate1 OQ-21): every Pending Approval entry not closed by reevaluation is locked and re-evaluated against the new version; a new evaluation record is inserted each time.
**Errors:** `M5_PROJECT_ARCHIVED`, `M5_FORBIDDEN` (`ROLE_INSUFFICIENT`), `M4_POLICY_INVALID`, `M4_POLICY_VERSION_CONFLICT`.
**Failure behaviour:** all-or-nothing. Newly Blocked runs leave the queue ("closed by reevaluation", PROPOSED default D1); M1 outcome stays Passed; approved/rejected runs are never touched. Audit `m4.policy.changed`, `m4.policy.human_approval_changed` (if toggled), `m4.policy.pending_reevaluated`. No notifications.
**Versioning/change rule:** Rule 1–5.
**Serves:** FR-M4-016…020, FR-M4-048, FR-M4-049, BR-003, BR-005, BR-022, DEC-M4-011; Gate1 OQ-19, OQ-21, OQ-22.

### Contract C-015 — Default policy at project creation
**Provider:** M4 **Consumers:** M5 (`createProject`) **Kind:** in-process
**Interface:** `PolicyService.createDefaultInTx(tx, ctx, projectId)`.
**Authorization:** M5 only, inside the authorized `project.create` transaction.
**Idempotency:** one v1 per project (unique `(project, version)`).
**Sync/async:** sync inside M5's transaction.
**Errors:** throws on failure → the whole project creation rolls back.
**Behaviour:** v1 = block High, Review required on Medium, "Require human approval" on (ADR-022 r5.3).
**Versioning/change rule:** Rule 1–5; changing the default values needs M4 + M5 and a Gate decision (Gate1 OQ-22).
**Serves:** FR-M4-016, FR-M4-048, DEC-M4-011; Gate1 OQ-22.

### Contract C-016 — Scan reads
**Provider:** M4 **Consumers:** M5 (report, dashboard), M1 (run page) **Kind:** in-process
**Interface:** `ScanReadService.getForRun(ctx, runId) → ScanSummary | null`; token `SCAN_READ_SERVICE`.
**Authorization:** `project.view`. **Idempotency:** read. **Sync/async:** sync.
**Errors:** `null` = run never reached Slither (no scan record).
**Failure behaviour:** `UnavailableError` → section unavailable.
**Versioning/change rule:** Rule 1–5. Finding severity stays the Slither enum; never mixed with alert severity (ADR-022 r6.2).
**Serves:** FR-M4-001…015, FR-M5-085…088, IMP-C-042; Gate1 OQ-22, OQ-24, OQ-35.

### Contract C-017 — Artifact read API
**Provider:** M1 **Consumers:** M2 (all methods), M3 (ABI for decoding), M4 (list + ABI), M5 (report) **Kind:** in-process
**Interface:** `ArtifactReadService.listForRun`, `get`, `getDeployableArtifact`; `ArtifactRef`, `ArtifactDetail`, `DeployableArtifact`, `AbiItem`; token `ARTIFACT_READ_SERVICE`; helper `sha256OfStoredBytes` (C-036).
**Authorization:** `project.view` scope for `listForRun`/`get`; `getDeployableArtifact` **only M2** (and M1's own signer) — enforced by a lint rule on the import, PROPOSED.
**Idempotency:** artifacts are immutable; consumers may cache by `artifactId` (ADR-026 r9.4).
**Sync/async:** sync. `getDeployableArtifact` re-hashes the stored file before returning bytes.
**Errors:** `PLATFORM_NOT_FOUND`, `M1_ARTIFACT_INTEGRITY_FAILED`, `M1_ARTIFACT_NOT_DEPLOYABLE`.
**Failure behaviour:** storage failure → `UnavailableError`; never fake evidence (XMOD-003). Missing artifact in the report is shown as missing.
**Versioning/change rule:** Rule 1–5.
**Serves:** INT-010, XMOD-003, BR-004, FR-M1-052…056, FR-M2-006, FR-M3 ABI decoding, DEC-M2-009; Gate1 OQ-30.

### Contract C-018 — Environment and wallet reads
**Provider:** M1 **Consumers:** M2 (preflight, submit, confirm), M3 (handoff, watcher), M5 (dashboard, wizard funding step) **Kind:** in-process
**Interface:** `EnvironmentReadService.getDescriptor`, `listForProject`, `getBalance`; `EnvironmentDescriptor` (includes `walletId`, null until the wallet is ready), `WalletBalance`; token `ENVIRONMENT_READ_SERVICE`.
**Authorization:** `project.view` scope. Never returns the RPC URL, keys or build secrets (ADR-016 r5.1, r3.4).
**Idempotency:** reads; `getBalance` has one side effect (see below) that is idempotent by the "already flagged" marker.
**Sync/async:** sync. `getBalance` calls the RPC **outside** any open DB transaction (BE-12); for Sepolia it sets/clears the low-balance flag and publishes `wallet.balance_low` in its own short transaction (Gate1 OQ-39). No timer poller.
**Errors:** `PLATFORM_NOT_FOUND`; `M1_WALLET_NOT_READY` (generation pending); RPC failures thrown as `UnavailableError` (`M1_RPC_*`).
**Failure behaviour:** consumers treat RPC unavailability as "unknown balance" → preflight reason `RPC_UNAVAILABLE`.
**Versioning/change rule:** Rule 1–5. Adding any secret-bearing field is forbidden (security review).
**Serves:** INT-011, FR-M1-059…067, FR-M2-010…015, FR-M3-001, BR-008, BR-009, DEC-M1-011, DEC-M2-013; Gate1 OQ-39; IMP-C-033.

### Contract C-019 — RPC client factory (no secrets)
**Provider:** M1 **Consumers:** M2 (`'deploy'`), M3 (`'monitor'`); M1 itself for Test connection **Kind:** in-process
**Interface:** `m1.rpc.clientFor(ctx, environmentId, purpose)` = `RpcClientFactory.clientFor(…) → Result<DeployRpcClient | MonitorRpcClient>` (name aligned across ADR-014/016/017); token `RPC_CLIENT_FACTORY`.
**Authorization:** worker for deploy/monitor; api only for M1's own Test connection. Each purpose exposes only its allow-listed JSON-RPC methods (ADR-016 r5.2). The URL stays in M1's closure; the shared safe transport enforces SSRF rules at every connection (ADR-021 r6).
**Idempotency:** reads are idempotent; `sendRawTransaction` of the **same stored bytes** is safe to repeat (same hash).
**Sync/async:** sync. Clients may be cached per worker process.
**Errors:** `M1_RPC_TIMEOUT`, `M1_RPC_RATE_LIMITED`, `M1_RPC_UNREACHABLE`, `M1_RPC_ERROR` (URL masked), `M1_RPC_METHOD_NOT_ALLOWED` (bug).
**Failure behaviour:** M2 confirm → retries / Unknown; M3 → Disconnected after 3 consecutive failures (ADR-023 r2.2).
**Versioning/change rule:** Rule 1–5. Adding a method (e.g. traces, DEC-M3-006 OPEN) needs M1 + the consumer + security review.
**Serves:** NFR-007, NFR-010, FR-M2-031…039, FR-M3-018…024, DEC-M3-006; IMP-C-034.

### Contract C-020 — Signer `signTransaction`
**Provider:** M1 **Consumers:** M2 (deployment submit job **only**) **Kind:** in-process
**Interface:** `Signer.signTransaction(environmentId, UnsignedCreationTx, SignerCallContext) → SignedTx` (the context carries `organizationId` and `projectId`); `SignerError` (`reason: SignerRefusalCode`); token `SIGNER`, exported only from `@chainops/m1/signer-internal`.
**Authorization:** worker-only registration; ESLint `no-restricted-imports` allows the entry point only from M2's submit handler; runtime check `isAwaitingSignature` (C-022). The signer re-reads persisted state and refuses unless all ten checks pass (ADR-017 r3.2): attempt waiting, project active, gate allowed (Sepolia needs Human), `main`, chain match, contract creation only, artifact bytes/fingerprint/Kind, value/gas cap, journaled nonce, wallet address + current generation.
**Idempotency:** M2 never calls it twice for the same attempt once signed bytes are stored (ADR-025 r4.3); the signer refuses (`ATTEMPT_NOT_AWAITING_SIGNATURE`) if it is.
**Sync/async:** sync, inside the submit job, outside any DB transaction.
**Errors:** throws `SignerError` (`M1_SIGNING_REFUSED` + reason; `M1_SIGNER_UNAVAILABLE` for `DECRYPTION_FAILED` / `SIGNER_UNAVAILABLE`). Writes `m1.signer.signing_refused` or `m1.signer.transaction_signed` standalone.
**Failure behaviour:** refusal → M2 ends the attempt Failed "Blocked before signing" (detail = reason); technical → Failed "Signing failed". Key material is never returned, logged or audited; the key buffer is zeroed.
**Versioning/change rule:** Rule 1–5 **plus** security review; the name and the first two parameters are spec-confirmed (§5.6) and must not change.
**Serves:** INT-012, XMOD-002, BR-004, BR-006, BR-007, BR-010, BR-019, BR-020, BR-022, BR-023, FR-M1-070, FR-M1-071, FR-M2-022…031, NFR-014, DEC-M1-005, DEC-M1-006, DEC-M1-013, DEC-M2-007; Gate1 OQ-20, OQ-32.

### Contract C-021 — Deployment submit job and nonce serialization
**Provider:** M2 (queue owner and handler) **Consumers:** M1 (signer is called by it); M2 "Deploy now" (producer) **Kind:** job
**Interface:** queue `m2.submit-deployment`, payload `SubmitDeploymentPayload` (`projectId`, `deploymentAttemptId`, `requestedByUserId`).
**Authorization:** the producer queues the job as system `m2.deployment-submitter` with `onBehalfOfUserId` = requester (#213). Handler runs `forJob(payload, 'system.deployment.submit')` **and** re-checks `can(requester, 'deployment.request', environment)` + `assertProjectActiveInTx` immediately before signing (ADR-020 r6.2). Then the full preflight again, including the gate (C-013).
**Idempotency:** queue policy `key_strict_fifo`, `singletonKey = <chainId>:<walletAddress>` — one submission at a time per wallet (Local account #0 is shared across projects, so never the environment ID). Anchor = attempt ID. **M2 allocates the nonce** (pending transaction count), journals it, signs, stores raw tx + hash, **then** broadcasts (ADR-017 r4.4).
**Sync/async:** async job. **`retryLimit 0`** (BR-019).
**Errors:** re-check failure → attempt Failed "Blocked before signing" + `PreflightReason` detail (e.g. `PERMISSION_REVOKED`, `APPROVAL_REJECTED`); signer refusal → same with `SignerRefusalCode`.
**Failure behaviour:** crash after storing raw tx → rebroadcast the same bytes; never re-sign; "already known"/"nonce too low" → reconcile by hash (ADR-025 r4.3–4.4). Expected refusals end the attempt Failed "Blocked before signing" and **complete** the job, so they never block the wallet's `key_strict_fifo` key (ADR-008 r17 as amended). Unexpected errors and a dead worker (heartbeat 30 s) dead-letter; M2 then rebroadcasts the stored bytes (Unknown if the node does not take them), or ends Failed `signing_failed` if nothing was signed, and deletes the failed job to free the wallet key (#213). `m2.reconcile-deployment` is queued once reconciliation exists. The DB-level `WALLET_BUSY` preflight check is the guarantee that an unresolved (Pending/Unknown) attempt blocks its wallet.
**Versioning/change rule:** Rule 1–5 + security review.
**Serves:** INT-018, FR-M2-022…039, BR-019, BR-020, NFR-008, DEC-M2-003; Gate1 OQ-32; IMP-C-029.

### Contract C-022 — Attempt read port for M1
**Provider:** M2 **Consumers:** M1 (signer, key replacement) **Kind:** in-process (read-only reverse dependency)
**Interface:** `DeploymentAttemptPort.isAwaitingSignature(ctx, attemptId)`, `getJournaledNonce(ctx, environmentId, attemptId)`, `hasUnresolvedForWallet(ctx, chainId, address)`; token `DEPLOYMENT_ATTEMPT_PORT`.
**Authorization:** M1 only. **Idempotency:** read. **Sync/async:** sync.
**Errors:** none (booleans; `getJournaledNonce` returns `null` for another environment or project, or no nonce); `UnavailableError` on DB failure.
**Failure behaviour:** fail closed — on error the signer refuses and key replacement is refused (`M1_KEY_REPLACEMENT_BLOCKED`).
**Rules:** "Unresolved" = any attempt Pending (any stage, including Queued) or Unknown on that (chain, wallet).
**Versioning/change rule:** Rule 1–5.
**Serves:** BR-019, FR-M1-064…066, DEC-M1-011; Gate1 OQ-29; ADR-017 r1.4, r4.7.

### Contract C-023 — Registered-deployment handoff
**Provider:** M3 (queue owner and handler) **Consumers:** M2 (producer) **Kind:** job
**Interface:** queue `m3.init-watcher`, payload `InitWatcherPayload` (`registryEntryId`, `deploymentAttemptId`, `projectId`, `environmentId`, `chainId`, `contractAddress`, `artifactId`, `deployBlockNumber`).
**Authorization:** enqueued by M2 inside the transaction that sets Registry sync **Registered**, only if the environment's watcher setting is on at that moment (read through C-018). Handler: `system.watcher.lifecycle`.
**Idempotency:** singletonKey and unique key = `registryEntryId` (at most one watcher per entry, ADR-023 r3.1).
**Sync/async:** async.
**Errors:** handler resolves ABI (C-017) and RPC (C-019) from references — never from copied strings.
**Failure behaviour:** retries D, then dead letter; M2's deployment and Registry statuses are **not** affected (BR-018). Archived project → watcher created Paused ("Project archived"). Start block = deployment block. Auto-started watchers subscribe to all ABI events (PROPOSED default).
**Versioning/change rule:** Rule 1–5; payload `v` bump rule.
**Serves:** INT-020, INT-021, XMOD-007, BR-018, FR-M2-047, FR-M3-001…009, FR-M1-059, DEC-M2-013, C-04; RCR-02; IMP-C-031.

### Contract C-024 — Supersession / Local-reset watcher pause and chain-regression report
**Provider:** M3 (`m3.stop-watcher` handler) and M2 (`m2.check-local-reset` handler) **Consumers:** M2 (producer of stop), M3 (producer of check) **Kind:** job
**Interface:** `m3.stop-watcher` with `StopWatcherPayload { registryEntryId, reason: 'superseded' | 'local_network_reset' }`; `m2.check-local-reset` with `CheckLocalResetPayload { environmentId, observedHead }`.
**Authorization:** system components `m2.registry-sync` / `m2.reconciler` / `m3.watcher`.
**Idempotency:** pausing is idempotent; "Local network reset" is final per entry.
**Sync/async:** async; M2 enqueues stop in the same transaction that marks the previous entry Superseded (registration) or marks Local network reset.
**Errors / failure behaviour:** retries D; a missed pause leaves an extra watcher running until `m3.recover-watchers` (which reads M2 lifecycle via C-026 — PROPOSED).
**Status:** **PROPOSED mechanism**. The rules are DECIDED (ADR-023 r3.3–3.4, ADR-025 r5.3–5.4) but no ADR names the call path.
**Versioning/change rule:** Rule 1–5.
**Serves:** BR-012, BR-013, FR-M3-008, DEC-M2-006; Gate1 OQ-33.

### Contract C-025 — Watcher state reads and DEC-M2-013 display mapping
**Provider:** M3 **Consumers:** M2 (contract page, Registry list), M5 (dashboard, release report) **Kind:** in-process
**Interface:** `WatcherReadService.getStatusForRegistryEntries(ctx, ids) → Map<id, WatcherStatusView | null>`; helper `toWatcherDisplay()` and type `WatcherDisplay`; token `WATCHER_READ_SERVICE`.
**Authorization:** `project.view` scope. **Idempotency:** read. **Sync/async:** sync, batched.
**Errors:** `null` = no watcher.
**Failure behaviour:** `UnavailableError` → section unavailable (never shown as a deployment failure, BR-018).
**Rules (DEC-M2-013 mapping):** show M3's **exact** state name (Starting, Active, Lagging, Paused, Disconnected, Error) plus the pause reason; show the label **"Not monitored"** when there is no watcher. No "Healthy/Degraded" collapse (ADR-023 r10.2). Only non-invalidated events are counted anywhere (ADR-023 r5.4).
**Versioning/change rule:** Rule 1–5.
**Serves:** BR-014, BR-018, FR-M2-044…046, FR-M5-085…088, DEC-M2-013, DS-07, DS-08; IMP-C-032, IMP-M2-006.

### Contract C-026 — Registry reads and release evidence
**Provider:** M2 **Consumers:** M5 (dashboard, release report), M3 (Add Contract entry lookup; watcher recovery) **Kind:** in-process
**Interface:** `RegistryReadService.getReleaseEvidence`, `listLatestReleases`, `listActiveReleases`, `getLatestDeployments`; `ReleaseEvidence`, `LatestRelease`, `DeploymentSummary`; token `REGISTRY_READ_SERVICE`.
**#206 extension (developer authorized 18 Dec 2026):** `listActiveReleases` returns all Active entries across contract families and environments, newest confirmed first (ties: version descending, entry ID descending), under existing user `project.view` checks. Unauthorized reads return an empty list; Superseded and Local network reset entries are excluded. It does not collapse entries per environment or broaden system-actor access. M2/lead review remains required.
**Authorization:** `project.view` scope for user reads and all list/dashboard methods. For `getReleaseEvidence` only, `system: m3.watcher` may read under `system.watcher.lifecycle` with an explicit project context matching the entry and C-002 verifying that the actual project belongs to the context organization and is not deleted. Archived evidence remains readable for paused handoffs. Other system components and unscoped or cross-tenant watcher reads are refused. This narrow #205 integration extension was authorized by the developer on 17 Dec 2026; M2/lead review of the implementation remains required. **Idempotency:** read. **Sync/async:** sync.
**Errors:** `PLATFORM_NOT_FOUND`.
**Rules:** one release = one Registry entry; version vN per family (project, environment, contract name), system-assigned; "latest release" = newest **Active** entry per environment (Superseded and Local network reset never) (Gate1 OQ-26, OQ-37).
**Failure behaviour:** `UnavailableError` → section unavailable.
**Versioning/change rule:** Rule 1–5.
**Serves:** INT-020, XMOD-007, BR-011, BR-012, FR-M2-047…059, FR-M5-015, FR-M5-020, FR-M5-064, DEC-M2-005, DEC-M5-010; IMP-C-042.

### Contract C-027 — Archive and restore orchestration
**Provider:** M5 (`ProjectLifecycleCommands.archiveProject` / `restoreProject`) **Consumers / hook providers:** M2 `DeploymentLifecycleHooks.hasPendingOrUnknownAttemptsInTx`; M1 `PipelineLifecycleHooks.cancelQueuedForArchiveInTx`; jobs `m1.cancel-runs-for-archive`, `m3.pause-watchers-for-archive`, `m3.resume-watchers-for-restore`; M4 and M3 enforce through C-001/C-002 **Kind:** in-process + job
**Interface:** see symbols above; payloads `CancelRunsForArchivePayload`, `PauseWatchersForArchivePayload`, `ResumeWatchersForRestorePayload`.
**Authorization:** `project.archive` / `project.restore` (PM, Org Owner, Org Admin). Hooks run as `system: m5.archive`.
**Idempotency:** `requestKey`; jobs keyed by `archiveOperationId` / `restoreOperationId`; Queued-run cancel is a compare-and-set.
**Sync/async:** **one M5 transaction**: lock project `FOR UPDATE` → M2 in-flight check → set `archived_at` → M1 cancels Queued runs (+ `m1.run.cancelled` reason `project_archived`) → audit `m5.project.archived` → enqueue the two jobs. Docker and watcher-loop work happen **after commit** in the jobs (ADR-024 r2.3).
**Errors:** `M5_FORBIDDEN`, `M5_ARCHIVE_BLOCKED_DEPLOYMENT_IN_FLIGHT` (lists attempts; nothing changes), `M5_PROJECT_NOT_FOUND`.
**Who enforces what (ADR-024 r2.4):** Running runs cancelled — M1 job; pushes start no runs — M1 ingress via C-002 `assertProjectActiveInTx` (delivery stored "Project archived"); manual runs/settings/environments/wallets/policy/build variables read-only — C-001 `PROJECT_ARCHIVED`; watchers paused "Project archived" — M3 job; alert rules stop evaluating, existing alerts keep state — M3 loop skips archived; pending approvals can't be decided — M4 `decideRun` lifecycle check; no deployments start — M2 `can()` + C-002 + pre-sign re-check; restore resumes **only** "Project archived" watchers from checkpoints; cancelled runs stay Cancelled.
**Failure behaviour:** a job failure retries; the archive itself is already committed and every module's checks already block new work.
**Versioning/change rule:** Rule 1–5. Adding an effect = new hook or queue, approved by M5 + that module.
**Serves:** BR-023, FR-M5-090, FR-M5-091, DEC-M5-013, OD-01; Gate1 (2 Dec archive rules); IMP-C-036.

### Contract C-028 — Project delete (tombstone + key destruction)
**Provider:** M5 (`deleteProject`) **Consumers / hook providers:** M1 `PipelineLifecycleHooks.destroyKeysForProjectInTx` **Kind:** in-process
**Authorization:** `project.delete` (PM, Org Owner, Org Admin); project must be Archived; typed confirmation = project name.
**Idempotency:** a second delete → `M5_PROJECT_NOT_FOUND` (already tombstoned).
**Sync/async:** one transaction: lock → check Archived → set `deleted_at`/`deleted_by_user_id` → M1 destroys all wallet key ciphertexts (active and retired; addresses kept) → audit `m5.project.deleted`.
**Errors:** `M5_PROJECT_NOT_ARCHIVED`, `M5_CONFIRMATION_TEXT_MISMATCH`, `M5_FORBIDDEN`.
**Failure behaviour:** all-or-nothing. After delete every project read and `can()` returns `PROJECT_NOT_FOUND` (404); runs, artifacts, attempts, Registry, events, alerts and audit stay; watchers stay Paused. No in-app restore (PROPOSED L3).
**Versioning/change rule:** Rule 1–5 + security review (key destruction).
**Serves:** FR-M5-011, FR-M5-049, FR-M5-050, RCR-08, BR-003, BR-011, BR-012; Gate1 OQ-25; AC-M5.4.F03-A1…A4.

### Contract C-029 — Organization delete and ownership transfer
**Provider:** M5 (`deleteOrganization`, `transferOwnership`) **Consumers / hook providers:** M2 `hasPendingOrUnknownAttemptsInTx` (per project), M1 `unlinkOrgInstallationInTx` and `destroyKeysForProjectInTx`, C-027 archive steps for each project **Kind:** in-process + job
**Authorization:** `org.delete` and `org.transferOwnership` — Owner only; typed confirmation = org name.
**Idempotency:** second delete → not found; transfer to the current Owner → `M5_TRANSFER_TARGET_INVALID`.
**Sync/async:** delete = one transaction: lock org + all projects → refuse if any attempt is Pending/Unknown → archive every active project (C-027 steps 4–7, cause `org_deleted`) → org tombstone → end all memberships (rows kept per ADR-024; see Conflict X-11) → Pending invitations → Revoked → M1 unlinks GitHub (no GitHub API call; UI tells the Owner to uninstall, PROPOSED L2) → destroy keys (PROPOSED L1) → audit `m5.org.deleted`. Transfer = one M5-internal transaction (new Owner, previous Owner → Admin, audit `m5.org.ownership_transferred`); one-Owner DB backstop.
**Errors:** `M5_ORG_DELETE_BLOCKED_DEPLOYMENT_IN_FLIGHT`, `M5_CONFIRMATION_TEXT_MISMATCH`, `M5_FORBIDDEN` (`ROLE_INSUFFICIENT`), `M5_TRANSFER_TARGET_INVALID`.
**Failure behaviour:** all-or-nothing; follow-up archive jobs as in C-027.
**Versioning/change rule:** Rule 1–5.
**Serves:** BR-024, FR-M5-092, FR-M5-093, DEC-M5-014, OD-02, RCR-07; Gate1 OQ-25; AC-M5.3.F03-A1.

### Contract C-030 — Member removal, role change and the run-approver list
**Provider:** M5 (`MembershipCommands`) **Consumers / hook providers:** M3 `MonitoringMemberHooks.removeRecipientInTx`; M2 (pre-sign re-check catches removed requesters); M4 (approval rights come from C-001 live) **Kind:** in-process
**Authorization:** `org.member.remove` (Owner/Admin; not the Owner), `org.leave` (not the Owner), `project.member.manage` (O/A/PM), `project.approverList.edit` and `project.selfApproval.edit` (PM only).
**Idempotency:** removing a non-member is a no-op success (PROPOSED).
**Sync/async:** one M5 transaction per change, with the sole-PM check under a row lock (`SOLE_PM`). Removal also: drops the user from the run-approver list (audit `m5.project.approver_list_changed`, cause `member_removed`) and from M3 rule recipients (hook). PM → Developer: not on the list until a PM adds them; Developer → PM: list entry removed as redundant.
**Errors:** `M5_SOLE_PM`, `M5_FORBIDDEN` (`OWNER_PROTECTED`, `OWNER_MUST_TRANSFER`, `ROLE_INSUFFICIENT`), `M5_APPROVER_NOT_DEVELOPER`, `M5_PROJECT_ARCHIVED`.
**Failure behaviour:** access ends immediately (roles read live). Their Queued/Running runs continue; their requested attempts fail at the pre-sign re-check (`PERMISSION_REVOKED`). Notifications are resolved at delivery, so they get nothing new. History is kept.
**Versioning/change rule:** Rule 1–5.
**Serves:** BR-002, BR-021, BR-024, FR-M4-033, FR-M5-089, FR-M5-093, DEC-M4-009, DEC-M4-010, DEC-M5-014; IMP-C-038.

### Contract C-031 — Project-creation wizard
**Provider:** M5 (`createProject` command) using M1 `ProjectSetupService` and M4 C-015 **Consumers:** web **Kind:** in-process (+ job `m1.execute-run`)
**Interface:** `ProjectLifecycleCommands.createProject(ctx, CreateProjectInput)`; M1 `ProjectSetupService` (`listGrantedRepositories`, `checkReleaseBranch`, `validatePipelineConfig` — no writes; `linkRepositoryInTx`, `createInitialConfigInTx`, `createFirstRunInTx`); M4 `createDefaultInTx`.
**Authorization:** `project.create` (Org Owner/Admin); creator becomes PM.
**Idempotency:** `requestKey` unique per user (ADR-024 r6.4).
**Sync/async:** browser collects all steps; step validation uses the M1 reads; then **one transaction**: project → creator PM → link repo → config v1 → policy v1 → invitations → first run (branch `main`, Manual, by creator) → enqueue `m1.execute-run` → audits `m5.project.created`, `m1.run.started_manually`. First run's commit is resolved at checkout (PROPOSED L4).
**Errors:** `M1_GITHUB_NOT_CONNECTED`, `M1_REPOSITORY_NOT_GRANTED`, `M1_REPOSITORY_ALREADY_LINKED`, `M1_RELEASE_BRANCH_MISSING`, `M1_PIPELINE_CONFIG_INVALID`, `M1_RUNS_DISABLED`, `M1_QUOTA_EXCEEDED`, `M5_PROJECT_NAME_TAKEN`, `M5_FORBIDDEN`.
**Failure behaviour:** any failure leaves no project row. GitHub failure at checkout → the run ends Execution error; the project still exists.
**Versioning/change rule:** Rule 1–5.
**Serves:** INT-006, XMOD-004, FR-M5-009, FR-M5-040…045, FR-M1-001…022, DEC-M5-002, DEC-M5-007; Gate1 OQ-22, OQ-27; IMP-C-039.

### Contract C-032 — GitHub connection status reads
**Provider:** M1 **Consumers:** M5 (org Integrations card, project settings, dashboard) **Kind:** in-process
**Interface:** `GitHubStatusService.getProjectSourceStatus`, `getOrgInstallation`; `ProjectSourceStatus`, `OrgInstallationStatus`; token `GITHUB_STATUS_SERVICE`.
**Authorization:** `project.view` / `org.view`. **Idempotency:** read. **Sync/async:** sync; M5 never reads M1 tables.
**Rules:** installation and repository status = Connected | Disconnected (+ `lastError`); status changes only by M1 (webhooks, test, preflight), audited `m1.github.disconnected` with a system actor when caused by GitHub. Release branch is always `main`; the GitHub default branch is shown read-only.
**Errors / failure:** `PLATFORM_NOT_FOUND`; `UnavailableError`.
**Versioning/change rule:** Rule 1–5.
**Serves:** INT-005, FR-M1-001…009, FR-M5-008, FR-M5-039, FR-M5-046; Gate1 OQ-27; IMP-C-040.

### Contract C-033 — Webhook ingress: lifecycle check and pusher matching
**Provider:** M5 (`assertProjectActiveInTx`, `findProjectMemberByEmailInTx`) **Consumers:** M1 (webhook ingress, run creation) **Kind:** in-process
**Authorization:** system component `m1.github-webhook` after HMAC verification and delivery dedup (ADR-018).
**Idempotency:** delivery ID unique; one run per delivery.
**Sync/async:** sync, inside the ingress transaction (delivery row + run row + `m1.execute-run`), well under GitHub's 10 s.
**Rules:** archived → delivery stored as ignored "Project archived"; deleted → "Project deleted" (PROPOSED L5); non-`main` pushes ignored; runs disabled / quota → ignored with reason. Pusher e-mail (case-insensitive, normalized) matched only against **current members of that project**; match → `triggered_by_user_id`; no match → no personal notification (Gate1 OQ-28).
**Errors:** none returned to GitHub except 401 on bad signature; results are stored as `WebhookDeliveryResult` (Shared-Enums #23: `accepted`, `not_trigger_branch`, `not_trigger_event`, `unknown_repository`, `project_archived`, `project_deleted`, `runs_disabled`, `quota_exceeded`; invalid signatures and duplicates are not stored).
**Failure behaviour:** A DB failure returns 5xx and rolls back admission. Redelivery requires an explicit request through GitHub’s UI or API and uses the same delivery ID for deduplication. [GitHub redelivery documentation](https://docs.github.com/en/webhooks/testing-and-troubleshooting-webhooks/redelivering-webhooks).
**Versioning/change rule:** Rule 1–5.
**Serves:** INT-007, FR-M1-009…021, FR-M5-070/072, BR-023, DEC-M1-017; Gate1 OQ-27, OQ-28; IMP-C-016.

### Contract C-034 — Dashboard summary reads
**Provider:** M1, M2, M3, M4 (one `getDashboardSummary(ctx, projectId)` each) + M5 audit (recent activity) **Consumers:** M5 dashboard **Kind:** in-process
**Interface:** `DashboardSummaryProvider<S>` with `PipelineDashboardSummary`, `GovernanceDashboardSummary`, `DeploymentDashboardSummary`, `MonitoringDashboardSummary`; composed into `ProjectDashboard` with `DashboardSection<S>`; tokens `PIPELINE_DASHBOARD`, `GOVERNANCE_DASHBOARD`, `DEPLOYMENT_DASHBOARD`, `MONITORING_DASHBOARD`.
**Authorization:** checked **once** by M5 (`project.view`) before the parallel calls (ADR-027 r6.2).
**Idempotency:** reads. **Sync/async:** sync, called in parallel; no cross-module SQL, no views.
**Content:** M1 ≤ 5 latest runs + source status; M4 pending count (Pending filter only), auto-approved count, latest scan, finding counts; M2 latest deployment and latest release per environment; M3 watcher counts by state, open alerts; M5 recent audit activity.
**Failure behaviour:** each section fails alone ("unavailable" with code and correlation ID); the page never fails as a whole (ADR-027 r6.3).
**Versioning/change rule:** Rule 1–5.
**Serves:** INT-030, FR-M5-015, FR-M5-064, FR-M5-067, GAP-M5-009, DEC-M5-010; IMP-C-041.

### Contract C-035 — Release report composition
**Provider:** M5 **Consumers:** web (HTML printable page + JSON export) **Kind:** in-process + HTTP
**Interface:** `ReleaseReport` built from C-026 `getReleaseEvidence` → C-007 `getEvidence` + C-017 `get` → C-011 `getRunGovernance` + C-016 `getForRun` → C-025 `getStatusForRegistryEntries`.
**Authorization:** `project.view` (any project member; Org Owner/Admin read).
**Idempotency:** live read with `generatedAt`; no stored snapshot (Gate1 OQ-37).
**Sync/async:** sync.
**Errors:** `PLATFORM_NOT_FOUND` for the Registry entry; other missing pieces are listed in `missing[]` and shown as missing, never hidden (ADR-027 r3.7).
**Failure behaviour:** a failing provider marks its part missing/unavailable. Exports contain no secrets and escape contract data (ADR-021).
**Versioning/change rule:** Rule 1–5; JSON export shape is versioned with a `schemaVersion` field (PROPOSED).
**Serves:** INT-030, FR-M5-085…088, FR-M2-057, DEC-M5-010, GAP-M5-009; Gate1 OQ-37; IMP-C-042.

### Contract C-036 — Shared pure helpers
**Provider:** `packages/contracts` (lead) **Consumers:** M1 (fingerprint at storage, signer re-check, Kind), M2 (fingerprint re-check, confirmations), M3 (confirmations), M2/M5 (watcher display) **Kind:** in-process (pure functions)
**Interface:** `sha256OfStoredBytes`, `confirmationsOf`, `isConfirmed`, `classifyArtifactKind`, `toWatcherDisplay`.
**Rules:** SHA-256 of the exact stored bytes, lowercase hex (Gate1 OQ-30); c = head − b + 1 ≥ N, N = Local 1 / Sepolia 2, a watcher may raise N, never lower (ADR-023 r4); Kind = Test only for `test/`, `contracts/test/`, `contracts/mocks/`, `*Mock*`, `*.t.sol`.
**Authorization / idempotency:** pure, deterministic. **Errors:** none (invalid input is a programmer error).
**Versioning/change rule:** Rule 1–5; any change needs M1 + M2 + M3 owners because both sides of a check must use the same function.
**Serves:** BR-004, BR-008, BR-011, FR-M1-052…056, FR-M2-037…039, FR-M3-010…018; Gate1 OQ-30.

### Contract C-037 — Frontend ↔ backend API client and error display
**Provider:** API (lead + each module's controllers) **Consumers:** web (`apps/web` only through `packages/api-client`) **Kind:** HTTP
**Interface:** `ProblemDetails`, `Page<T>`, `ErrorMessageTable`, `ErrorDisplay`, `toErrorDisplay()`, `ActionAvailability`. Typed client generated from the committed `apps/api/openapi.json` (`openapi-typescript` + `openapi-fetch`), CI check `openapi-drift` (ADR-007 r15).
**Authorization:** same-origin `/api/v1`, session cookie; CSRF guard on state changes (ADR-019 r3).
**Idempotency:** the client always sends `Idempotency-Key` on manual run, re-run, cancel, approve/reject, "Deploy now", archive/restore, invitation create/resend (ADR-007 r12).
**Sync/async:** sync HTTP; live views poll visible tabs with `ETag` → 304 (ADR-003 r9).
**Errors (display contract):** map `code` (and each `denialReasons[].code`) through the owning module's message table; unknown codes show `detail` + `correlationId`; `errors[].path` attaches to form fields; 429/503 use `Retry-After`; disabled buttons use the same reason codes (ADR-007 r9, API-23/24, ADR-027 r5).
**Failure behaviour:** 401 → sign-in redirect; 404 is shown as "not found or no access".
**Versioning/change rule:** `/api/v1`; breaking route change → `/api/v2` for that route only (ADR-007 r1); message tables change with their module.
**Serves:** NFR-001, NFR-002, DEC-M5-012, FR-M5-055, FR-M1-031, FR-M4-037, AC-M4.4.F02-02, G-13; IMP-C-043.

### Contract C-038 — Typed results and error-code catalogue
**Provider:** `packages/contracts/src/errors/` (lead) **Consumers:** all modules and the web app **Kind:** in-process + HTTP
**Interface:** `Result<T, R>`, `Failure<R>`, `FailureCategory`, `ErrorCode` (95), reason families (`PermissionDenyReason`, `GateDenialReason`, `SignerRefusalCode`, `PreflightReason`, `RunAdmissionReason`), `PlatformError`, `UnavailableError`, `ForbiddenError`, `NonRetryableJobError`, `SignerError`. Catalogue: `Error-Codes.md`.
**Rules:** expected outcomes are returned; infrastructure failures are thrown (ADR-002 r7); controllers convert with the shared `toProblem()` helper (BE-17); codes are never invented inline (BE-16).
**Versioning/change rule:** Rule 1–5; a code is never reused with a different meaning.
**Serves:** ADR-002 r7, ADR-007 r6–9, P-CONTRACT-002; IMP-C-003, IMP-C-043.

### Contract C-039 — Idempotency store (transaction-aware)
**Provider:** M5 **Consumers:** M4 (C-012) **Kind:** in-process
**Interface:** `IdempotencyStore.claimInTx(tx, ctx, IdempotentCommand) → IdempotencyClaim` and `completeInTx(tx, ctx, requestKey, response) → boolean`; token `IDEMPOTENCY_STORE` (`packages/contracts/src/m5/idempotency.ts`; contracts.d.ts §7a). `IdempotencyClaim` is `claimed | replay{response} | reused | in_progress`. PROPOSED (#208): the signature was derived from the existing T-12 service and `…InTx` conventions; owners confirm it in review.
**Authorization:** none of its own; the caller authorizes. Needs a signed-in user actor (T-12 `actor_user_id`); a system actor is a programmer error.
**Idempotency:** unique `(actor_user_id, key)` in T-12. Fingerprint = SHA-256 of the canonical JSON (sorted keys) of operation, organization, project, resource and payload. A concurrent claim of the same key waits for the first transaction, then replays or, after a rollback, claims afresh. The row is stored with `method = COMMAND` and `path = <operation>`; a row not completed in its own transaction does not exist.
**Sync/async:** sync, in the caller's transaction (ADR-008 r19). The row, its response and the caller's business effects commit or roll back together.
**Errors:** none thrown for conflicts: the caller maps `reused` → `PLATFORM_IDEMPOTENCY_KEY_REUSED`, `in_progress` → `PLATFORM_IDEMPOTENCY_IN_PROGRESS`.
**Failure behaviour:** a response over the T-12 cap (64 KiB, UTF-8 JSON) is not stored and the claim is released; `completeInTx` returns false and a retry runs again.
**Rules:** the 24-hour retention and the cleanup job (T-12, `m5.cleanup-idempotency-keys`) are unchanged. A route that uses this contract carries `@IdempotencyDelegated()` and validates the header itself; the global interceptor (ADR-007 r12) stays in charge of every other POST.
**Versioning/change rule:** Rule 1–5.
**Serves:** ADR-007 r12, API-19, T-12, C-012; #208.

---

## 4. Gaps filled by this pack (PROPOSED, for Gate 2)

| Item | Why it was needed | Where |
|---|---|---|
| Queues `m1.cancel-run`, `m1.process-github-event`, `m2.sync-registry`, `m2.reconcile-deployment`, `m2.check-local-reset`, `m5.cleanup-sessions` | Decided behaviour with no named queue (user cancel kill path, non-push webhooks, BR-011 sync retry, BR-019 reconciliation, ADR-025 r5.3 regression report, session expiry) | Jobs-and-Events §2 |
| C-024 call path for supersession / reset pause | ADR-023 r3.3–3.4 decide the effect, not the trigger | C-024 |
| `SystemAction` list and `SystemComponent` list | ADR-002/020 require closed lists; none existed | Permission-Catalogue §5, contracts.d.ts §4–5 |
| Action `deployment.retrySync` | BR-011 manual sync retry | Permission-Catalogue #27 |
| `PreflightReason` names | ADR-025 r2.1 lists checks, not codes | Error-Codes §3.4, contracts.d.ts §2 |
| Notification `eventId` rule (UUID v5) and typed `data` | Dedup across producer retries; typed payload fields | Jobs-and-Events §4 |
| `PermissionService.evaluateMany` | Hide/disable must come from the server (ADR-027 r5.3) | C-001 |

---

## 5. Conflicts for the lead

Contradictions found between ADRs and platform documents. **Not fixed** in the ADRs; this pack used the choice in the last column. Each needs one line of errata.

| # | Conflict | Sources | Choice used here |
|---|---|---|---|
| X-1 | **System actor shape** differs three ways: `{kind:'system', component, onBehalfOfUserId?}` vs `{kind:'system'; job: string}` vs audit actor `{type:'user'\|'system', …}` | ADR-002 r8 (and BE-21, ADR-008 r13) vs ADR-020 r1.1 vs ADR-028 r2.1 | ADR-002 shape everywhere, including the audit envelope (`AuditActor = Actor`) |
| X-2 | **Network code**: `local_hardhat \| sepolia` vs `'local-hardhat' \| 'sepolia'` | ADR-005 r20 vs ADR-016 r5.1, ADR-022 r8.1 | `local_hardhat` (stored code style); also the gate's `targetNetwork` |
| X-3 | **In-process number types**: "native `bigint`, never JS `number` for wei, gas, nonces" vs `UnsignedCreationTx { nonce: number; value: WeiString; gas: string }` and `getBalance → { balanceWei: string }` | ADR-005 r12–13 vs ADR-017 r2, ADR-016 r5.1 | `bigint` in-process; decimal strings only in JSON (HTTP, job payloads, audit details) |
| X-4 | **`can()` signature**: `can(actor, action, resource, attrs)` vs facade rule "ctx first" and BE-22 example `can(ctx, …)` | ADR-020 r1.1 vs ADR-002 r8, BE-19, BE-22 | `can(ctx, action, resource, attrs)` |
| X-5 | **Job re-check action name**: `permissions.forJob(job.data, 'deployment.submit')` vs ADR-020 r6.2 re-check `deployment.request`; `forJob(payload)` takes one argument in ADR-008 r24 | JOB-10 vs ADR-020 r6.2, ADR-008 r24 | `forJob(payload, action)`; handler action `system.deployment.submit` **plus** user re-check `deployment.request` before signing |
| X-6 | **Signer import path** `apps/worker/src/m2/deployment-submit/**` — but the worker is a second entry point of `apps/api` (no `apps/worker`) | ADR-017 r1.3 vs ADR-001, ADR-002 r9 (Progress Log says summaries were corrected; ADR-017 still has the old path) | `apps/api/src/modules/m2-deployment/jobs/**` (scaffold to confirm) |
| X-7 | **Contracts package path**: `packages/contracts/<mX>/**` vs `packages/contracts/src/<mX>/` (and `src/errors/`, `src/jobs/`) | ADR-001 r12 vs ADR-011 r8, ADR-002 r7, ADR-008 r3 | `packages/contracts/src/<mX>/` |
| X-8 | **Hook signatures without `ctx` / without `InTx` suffix**: `hasPendingOrUnknownAttempts(tx, projectId)`, `cancelQueuedForArchiveInTx(tx, projectId)`, `isAwaitingSignature(id)`, `hasUnresolvedForWallet(chainId, address)` | ADR-024 r2.1, ADR-017 r1.4/r4.7, ADR-025 r9.2 vs ADR-008 r19, BE-19, BE-35 | Added `ctx`; renamed to `hasPendingOrUnknownAttemptsInTx(tx, ctx, projectId)` |
| X-9 | **Gate denial top-level code** example `M2_RUN_NOT_APPROVED` vs `M4_RUN_NOT_APPROVED` | ADR-007 r7 vs BE-13 | Superseded for C-013 by #457 R457-01: the gate returns `allowed: false` + reasons, no top-level code. M2 surfaces `M2_PREFLIGHT_FAILED` + reasons over HTTP |
| X-10 | **System component name** for webhook: `'m1.webhook'` vs `m1.github-webhook` | ADR-002 r8 vs ADR-028 r2.2 | `m1.github-webhook` |
| X-11 | **Membership removal storage**: "Removing a membership deletes the membership row" vs org delete "end all memberships (marked removed; rows kept for history)" | ADR-005 r25 vs ADR-024 r4.3 | Contracts are neutral; Shared-Data writer must pick one (affects `filterCurrentProjectMembers`) |
| X-12 | **Per-wallet blocking** — RESOLVED by the lead's ADR-008 r17 amendment (expected refusals complete the job). Residual: ADR-017 r4.3 still says a failed job blocking its key is "intended"; with the amendment only unexpected errors fail | ADR-017 r4.3 vs ADR-008 r16–17 | `WALLET_BUSY` DB check is the guarantee; suggest one errata line in ADR-017 r4.3 |
| X-13 | **Job envelope org field** `orgId` vs `CallContext.organizationId` | ADR-008 r13 vs ADR-002 r8 | Kept both as written; suggest renaming the envelope field to `organizationId` |
| X-14 | **`getBalance` is a read with a write** (sets/clears the low-balance flag and publishes `wallet.balance_low`) | ADR-016 r5.1 (read name) vs ADR-028 r7 / r7.1 (flag + notification on read) | Kept the name; documented the side effect (own short transaction); suggest `refreshBalance` |
| X-15 | **Sweeper scheduling** — RESOLVED by the lead (ADR-015 now uses `QueueService.every`) | ADR-015 r10.3, ADR-008 r7 | `QueueService.every('m1.sweep-orphan-containers', 600, …)`; hourly aligned sweep on `neon` |
| X-16 | **`m3.recover-watchers` every 5 min** vs neon profile "periodic work runs from the hourly sweep" | ADR-023 r1.5 vs ADR-008 r7, r10 | 5 min on `standard`; hourly on `neon` (dev/demo only) — note for M3 |
| X-17 | **Resource types**: Shared-Enums `AuditResourceType` (17 codes: `member`, `deployment`, `policy_version`, …) vs this pack's first draft (`user`, `deployment_attempt`, `policy`); permission checks also need `build_variable`, `artifact`, `audit_event`, which are not audit resources | Shared-Enums #10 vs contracts.d.ts §5 | Followed Shared-Enums for `AuditResourceType` (used by `ResourceRef`, audit, notifications); `ResourceType` (permission only) = `AuditResourceType` + the three extras — Shared-Enums owner to confirm or add them |
| X-18 | **Standalone audit writes**: Shared-Enums #9 says only `m4.run.approval_refused` and `m1.signer.signing_refused` are standalone; ADR-028 N3 (PROPOSED default) also writes `m1.signer.transaction_signed` standalone | Shared-Enums #9 vs ADR-028 r3.3 | Kept ADR-028 N3 (`recordStandalone` allows three actions); Shared-Enums text to add N3 or Gate 2 to drop it |
| X-19 | **Enum alignment with Shared-Enums (fixed here, no ADR change)**: `RunTrigger` gained `rerun` (was `push`/`manual` with re-runs as `manual`, following ADR-024 r6.2 wording); webhook result type renamed `WebhookDeliveryResult` with Shared-Enums' 8 codes (draft had `ignored_*` names, `processed`, `rejected_signature`); type names `ConnectionStatus`, `AlertState`, `RegistryStatus` adopted; pipeline Node version is the text code `RunnerNodeVersion` (`'22'|'24'|'26'`) | Shared-Enums #15, #19, #20, #23, #43, #48 vs this pack's draft (and Shared-Enums C-7 vs ADR-024 r6.2 for `rerun`) | Shared-Enums codes used everywhere; `m1.run.started_manually.kind` keeps `manual`/`rerun`/`first_run` as an audit detail |
