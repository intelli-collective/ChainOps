# P1 — Cross-module contracts (IMP-C) — Phase 1 discovery

Sub-agent: contracts. Scope: master prompt §3.3. Date: 2 Dec 2026. Status of everything below: PROPOSED unless marked DECIDED.
Before Gate 1: no ADRs, no schemas, no contracts are written here. One-line signatures only make the options concrete; they are not the Phase 3 TypeScript.

Terms used (defined once):
- **In-process call**: one module calls an exported service function of another module inside the same Node process (API or worker). No network hop.
- **pg-boss job**: a row in PostgreSQL's pg-boss queue tables that a worker picks up later. "Enqueued in the same transaction" means the job row is inserted with the business write, so both commit or both roll back.
- **Outbox**: a table written in the same transaction as a business change, read later by a worker to publish the change. Here a pg-boss job row inserted in the same transaction plays this role.
- **Domain event**: a named fact ("project.archived") that other modules react to.
- **Idempotency key**: a value that makes a repeated request or job produce the same result instead of a second effect.
- **Capability object**: an object that grants a narrow power (for example "run Slither in run R's container"); only code that is handed the object can use the power.
- **DI token**: the name under which NestJS dependency injection provides a service.
- **Advisory lock**: a PostgreSQL lock on an application-chosen number, not on a table row.

## Summary

**Already DECIDED (constraints, not items):** modules are slices of one codebase, not services (S-CTX/S-DEC2); queue = PostgreSQL + pg-boss, owned by M1 (CF-03); signing is server-side through M1 only, called only by M2's deployment worker (BR-010, FR-M1-070/071); exactly one decision per run, by the PM or a Developer on the run-approver list (BR-006, RC-02/RC-03); self-approval is a per-project PM option, off by default (BR-021, DEC-M4-009); "Require human approval" is PM-only, Local only; auto-approved runs deploy to Local only (BR-022, FR-M4-048, DEC-M4-011); policy save asks to reevaluate pending runs, approved runs excluded (FR-M4-049); only `main` runs are approved or deployed (DEC-M4-005); the signer and M2 trust only persisted approval state and its source (RC-08); M2→M3 watcher start follows the environment setting, default on, asynchronous (BR-018, DEC-M1-007); M5 owns one audit table/function `recordAudit(actor, action, resource, project, details)` and recipient resolution + read state (BR-017, FR-M5-068/079/080); notification work uses M1's queue (FR-M5-069); archive rules (BR-023, FR-M5-090/091, DEC-M5-013); organization rules (BR-024, FR-M5-092/093, DEC-M5-014); only these two function names are spec-confirmed: `signTransaction(environmentId, tx)` and `recordAudit(...)`.

**Main proposals:** (1) one interaction rule: synchronous in-process calls for reads and for work that must be atomic with the caller's write; pg-boss jobs enqueued in the same transaction for everything asynchronous or external; no separate event bus (IMP-C-001). (2) A single M5 permission service `can()` used by API and workers, which also blocks writes on archived projects (IMP-C-005/007). (3) M4 runs Slither through a narrow M1 "run sandbox" capability object, directly inside the M1 run job — DEC-M1-004 = direct call (IMP-C-017/018). (4) The signer signs only contract-creation transactions whose data starts with a Deployable artifact's bytecode, and submissions are serialized per (chain ID, address) — Local account #0 is shared by every project (IMP-C-028/029). (5) RPC URLs never leave M1: M1 hands M2/M3 an RPC client object, not the URL (IMP-C-034). (6) Archive = one M5 transaction that sets the flag (every module already checks it) plus after-commit jobs for side effects (IMP-C-036).

**Assumed:** S-CTX and S-DEC2 could not be opened from this workspace (no Projects tool); I relied on the master prompt §1.3 summary, S-REQ's Reconciliation-Log and the Progress Log. If S-DEC2 holds contract-level details not in §1.3, items may need a re-check. ORM choice is open (IMP-X); items that need a shared transaction handle depend on it.

**Couldn't do:** read S-DEC2/S-CTX directly; verify pg-boss docs against a pinned version (docs site is not version-stamped; latest release seen is 12.38.0).

**Top 5 needing the owner:**
1. IMP-C-016 — how a GitHub pusher / run author is matched to a ChainOps user for "Run failed" and "Run approved/rejected" notifications (DEC-M1-017).
2. IMP-C-013/015 — catalogue gaps: new audit events required by 30 Nov–2 Dec decisions but missing from §10.3; which run outcomes notify; DEC-M4-012; when "Deployer balance low" fires.
3. IMP-C-025 + IMP-C-022 — a pending run newly Blocked by reevaluation keeps its immutable outcome "Passed" (BR-003) while M4 shows Blocked; and whether "Review required" runs can be auto-approved for Local (FR-M4-048 says "policy allows").
4. IMP-C-037 — organization deletion "removes its projects" (FR-M5-092) versus "runs/attempts/Registry never deleted" (DEC-M5-003).
5. IMP-C-044 — "both owners approve contract changes" cannot be enforced by CODEOWNERS alone (any one owner suffices); choose CI check vs team rule.

Counts: 45 items, all NOW (module-internal follow-ups such as the DEC-M2-013 display mapping, the DEC-M2-003 journal fields and the report export format are named inside items as LATER backlog entries). 9 need an owner decision: IMP-C-008, -013, -015, -016, -022, -023, -025, -037, -044.

## Items

### IMP-C-001 — What is the default way one module talks to another: in-process call, pg-boss job, or domain event?
Serves: XMOD-001…010, INT-004, FR-M1-074, FR-M5-069, DEC-M5-009
Options: A) In-process calls only (async work started by the provider). B) Generic domain-event bus (in-memory emitter or outbox table + dispatcher) that modules subscribe to. C) Two-tier rule: (1) synchronous in-process call for reads and for writes that must commit with the caller's transaction; (2) pg-boss job enqueued in the same transaction for anything asynchronous, slow, external (Docker, RPC, GitHub) or retryable; no separate event bus. A "domain event" is simply a named job queue with documented payload.
Trade-offs: A loses work on crash between commit and enqueue. B adds a dispatcher, ordering and retry machinery the team must build and test. C reuses pg-boss's durability, retries and dead-letter queues; the job row is the outbox, so no extra table; but needs pg-boss to insert inside the caller's transaction (it supports a custom `db` adapter) and every async consumer must be idempotent.
Recommendation: C, because it gives crash-safe hand-offs with tools already decided, and is simple enough for five AI-assisted developers. Rule for agents: "If the consumer must see the change atomically → in-process call with the same transaction. If it can happen later or touches the outside world → enqueue a job in the same transaction. Never fire-and-forget after commit."
Cross-module impact: All modules. Defines how IMP-C-010, -014, -022, -031, -036 are built.
Scope: NOW (rule #1, #4)
Needs owner decision: No — proceeding with recommendation unless the owner objects.
Status: Proposed
Labels: pg-boss `send()` accepts a custom `db` object; "with a custom db, the insert commits or rolls back with your transaction" (stated for `insert()`; send() takes the same `db` option) [https://pgboss.io/api/jobs, pg-boss 12.x docs (latest release 12.38.0 per https://github.com/timgit/pg-boss/releases), checked 2026-12-02]. ASSUMPTION: the chosen ORM can expose its transaction to pg-boss through that adapter (verify in the pg-boss spike); if not, fall back to a small outbox table + relay job.

### IMP-C-002 — How is one database transaction shared across module boundaries?
Serves: INT-002, INT-003, FR-M5-018, DEC-M5-009, DEC-M5-011
Options: A) Every cross-module write function takes an explicit `tx` parameter of a shared `Tx` type. B) Implicit transaction via async-local storage (e.g. a CLS library or ORM transactional decorator). C) No shared transactions; each module commits on its own and compensates.
Trade-offs: A is explicit and readable by AI agents; signatures are slightly longer. B hides which calls are inside a transaction, a common source of bugs. C breaks atomic audit and approval creation.
Recommendation: A. Shape: `type Tx = <ORM transaction handle>` exported from `packages/contracts` (or a db package); functions that must join the caller's transaction are named and typed `fooInTx(tx, ...)`. Reads may take an optional `tx`.
Cross-module impact: All modules; depends on ORM choice (IMP-X).
Scope: NOW (rule #4, #6)
Needs owner decision: No — follows the ORM ADR.
Status: Proposed
Labels: OPEN until ORM ADR.

### IMP-C-003 — What do in-process cross-module calls return on failure: thrown typed errors or result objects?
Serves: P-CONTRACT-002, INT-001…030 "Errors / recovery" rows, DEC-M2-009
Options: A) Throw typed error classes (`DomainError` with `code`) from a shared package. B) Return discriminated results (`{ok:true,value}|{ok:false,reason}`) for expected refusals, throw only for bugs/infrastructure. C) Mix freely per module.
Trade-offs: A is idiomatic in NestJS (exception filters map to HTTP). B forces callers to handle expected denials (gate refusals, ineligible approval) and carries `denialReasons[]` naturally. C guarantees mismatches at integration.
Recommendation: B for "expected business outcomes" that callers must branch on (permission denied, gate ineligible, stale input, conflict, not found in scope); A for unexpected/infrastructure errors (`UnavailableError`, programmer errors). Error codes come from one shared catalogue (`04-Contracts/Error-Codes.md`), namespaced by module (`M2.GATE.APPROVAL_PENDING`). Map S-REQ's proposed categories: completed, accepted, invalidInput, denied, staleContext, ineligible, unavailable, outcomeUnknown.
Cross-module impact: All contracts; frontend error display (IMP-C-043).
Scope: NOW (rule #4)
Needs owner decision: No
Status: Proposed

### IMP-C-004 — How does the current user / org / project context and the actor travel through calls and jobs?
Serves: INT-001, FLOW-M5-007/012, IF-M5-007, P-CONTRACT-001 (actor from server, not client)
Options: A) Explicit `ctx: CallContext` first parameter on every cross-module function. B) Async-local storage (request-scoped). C) NestJS request-scoped providers.
Trade-offs: A works identically in API and worker and is visible in tests. B is convenient but invisible to workers unless re-created per job. C does not exist inside workers and hurts performance.
Recommendation: A. Sketch: `CallContext = { actor: {kind:'user', userId} | {kind:'system', component: 'm4.auto-approval'|'m1.webhook'|…, onBehalfOfUserId?}, organizationId, projectId?, correlationId }`. The API builds it from the session after authentication; a job rebuilds it from its payload (`actorUserId`, `correlationId`) — never from client input. Async-local storage is used only for logging the correlation ID.
Cross-module impact: All modules; audit actor (IMP-C-011); worker re-authorization (IMP-C-009).
Scope: NOW (rule #1, #3, #4)
Needs owner decision: No
Status: Proposed

### IMP-C-005 — What is the shape of the M5 permission service, and where do domain conditions live?
Serves: INT-001, BR-001, BR-020, FR-M5-012/053/054, FR-M4-033/046/047, XMOD-010, Permissions-and-RBAC
Options: A) M5 `can()` knows every rule, including run state, initiator, branch (M5 would read M1/M4 data → circular dependency). B) M5 `can()` checks identity, membership, fixed role, run-approver list, archived state and org-ownership rules; owning modules check business state (run Pending, policy not Blocked, branch main) themselves. Callers pass facts M5 cannot know as attributes (e.g. run initiator). C) Each module writes its own role checks.
Trade-offs: A couples M5 to every module. C duplicates the role matrix five times (drift risk). B keeps one permission catalogue and no circular imports.
Recommendation: B. Sketch: `can(ctx, action: PermissionAction, resource: {type, id, projectId?, organizationId}, attrs?: {runInitiatorUserId?…}): Promise<Decision>` where `Decision = {allowed:true} | {allowed:false, reason: 'NOT_AUTHENTICATED'|'NOT_ORG_MEMBER'|'NOT_PROJECT_MEMBER'|'ROLE_INSUFFICIENT'|'NOT_ON_APPROVER_LIST'|'SELF_APPROVAL_DISABLED'|'PROJECT_ARCHIVED'|'OWNER_PROTECTED'|'SOLE_PM'}`, plus `assertCan(...)` that throws. A NestJS guard is a thin wrapper for HTTP routes; workers call the service directly. `PermissionAction` is a closed string union in `packages/contracts` mirroring Permissions-and-RBAC rows (e.g. `run.start`, `run.cancel`, `run.approve`, `deployment.request`, `policy.edit`, `policy.requireHumanApproval.edit`, `project.selfApproval.edit`, `project.approverList.edit`, `project.archive`, `org.delete`, `org.transferOwnership`, `org.member.remove`, `audit.view`). Who may call: any module, API or worker. Errors: none thrown for "denied" (it is a value); infrastructure errors throw.
Cross-module impact: All modules; Permission-Catalogue.md in Phase 3.
Scope: NOW (rule #1, #3)
Needs owner decision: No
Status: Proposed

### IMP-C-006 — Who stores and who evaluates the run-approver list, self-approval option and "Require human approval"?
Serves: BR-021, BR-022, FR-M4-030/031/033/048, DEC-M4-009, DEC-M4-010, DEC-M4-011, FR-M5-010
Options: A) All three stored by M5 (project settings), evaluated in `can()`. B) All three stored by M4. C) Run-approver list and self-approval stored by M5 (they are per-person/per-project permission data, edited in Project Settings › Governance, an M5 screen) and evaluated by `can(…'run.approve'…, {runInitiatorUserId})`; "Require human approval" stored inside M4's versioned release policy (FR-M4-048 audits "by policy version N").
Trade-offs: A puts a policy field outside the versioned policy, breaking "policy version N" evidence. B makes M4 depend on M5 membership changes to clean the approver list (removed users). C matches the data each field belongs to and lets M5 clean the approver list in the same transaction as member removal (IMP-C-038).
Recommendation: C. M4's decision command calls `can(ctx,'run.approve',{type:'run',id,projectId},{runInitiatorUserId})`; M5 returns `NOT_ON_APPROVER_LIST` or `SELF_APPROVAL_DISABLED`. The resulting `isSelfApproval` flag is returned in the Decision so M4 records it (FR-M4-032). Edits of list/option are audited by M5 (event names in IMP-C-013).
Cross-module impact: M4, M5; shared tables (IMP-D: projects, project_run_approvers).
Scope: NOW (rule #1, #2, #3)
Needs owner decision: No — DEC-M4-009/010 left storage open; this is the routine resolution unless the owner objects.
Status: Proposed

### IMP-C-007 — How is "archived project = read-only" enforced in every module without five copies of the check?
Serves: BR-023, FR-M5-090/091, DEC-M5-013
Options: A) Each module checks `project.archivedAt` itself. B) `can()` denies every mutating action on an archived project with `PROJECT_ARCHIVED` (reads, `project.restore` and system cleanup actions excepted), and M5 exports `assertProjectActiveInTx(tx, projectId)` that takes a shared row lock on the project. C) Database triggers.
Trade-offs: A will be forgotten somewhere. C hides logic from the app and from AI agents. B centralizes the rule; the row lock closes the archive-vs-new-deployment race (IMP-C-036).
Recommendation: B. Every action in the permission catalogue carries a flag `mutatesProject: true|false`; `can()` refuses mutating actions when archived. Writes that start long work (run start, deployment request, approval decision, rule enable, watcher resume) also call `assertProjectActiveInTx` inside their transaction (`SELECT … FOR SHARE` on the project row); archive takes `FOR UPDATE`. Webhook pushes on archived projects are recorded as ignored with reason "Project archived" (FR-M5-090) — M1's ingress asks `m5.projects.getLifecycle(projectId)`.
Cross-module impact: All modules.
Scope: NOW (rule #1, #3)
Needs owner decision: No
Status: Proposed

### IMP-C-008 — Where are the organization rules (BR-024) and the Owner/Admin "Yes*" scope enforced?
Serves: BR-024, FR-M5-092/093, DEC-M5-001, DEC-M5-014, FR-M5-054, FR-M4-046
Options: A) In M5 membership commands only. B) In `can()` plus M5 commands (for invariants like "one Owner", "sole PM"). C) Database constraints only.
Trade-offs: Invariants such as "exactly one Owner" need a transaction-level check (C helps as a backstop: partial unique index on owner role). Role scope for other modules must be in `can()`.
Recommendation: B with a DB backstop. `can()` encodes: only Owner → `org.delete`, `org.transferOwnership`; Owner/Admin → `org.member.remove` except target Owner (`OWNER_PROTECTED`); Owner cannot `org.leave` (`OWNER_MUST_TRANSFER`). Sole-PM check is an M5 command invariant (`SOLE_PM`). For DEC-M5-001 ("Yes*"), PROPOSED safe default encoded in one place: Org Owner/Admin get **read** access to all projects in their org and the actions explicitly granted in the matrix rows without asterisk (create project, archive/restore); project settings/environments/wallets/release-policy **writes** require a project PM role until the owner decides. Org roles never satisfy `run.approve` (FR-M4-046).
Cross-module impact: All modules (read scope); M1 environments, M4 policy (write scope).
Scope: NOW (rule #3)
Needs owner decision: Yes — DEC-M5-001 is a product/security choice; the safe default needs approval (security sub-agent also covers it).
Status: Open

### IMP-C-009 — When must a background job re-check permission, and against which actor?
Serves: BR-020, FR-M2-022/023, Shared-Services ("job must not bypass current permission"), DEC-M5-009
Options: A) Re-check in every job. B) Re-check only in jobs that act for a user and have security effect (deployment submit before signing; manual run start if delayed?). C) Never; trust API-time check.
Trade-offs: A wastes queries for system jobs (watcher polls every 2 s). C violates FR-M2-022.
Recommendation: B. Rule: a job payload that carries `actorUserId` and leads to a protected effect must call `can()` with that actor immediately before the effect. Mandatory list: M2 deploy submit (before `signTransaction`). System jobs (polling, alert evaluation, notification delivery, cleanup) run as `{kind:'system'}` and check only project lifecycle (archived) where relevant. Run execution does not re-check the starter (the run is already accepted, and BR-023 cancellation handles archive).
Cross-module impact: M2, M3, M5, M1.
Scope: NOW (rule #3)
Needs owner decision: No
Status: Proposed

### IMP-C-010 — Is the audit write part of the business transaction?
Serves: INT-002, FR-M5-018/079/080/081, BR-017, DEC-M5-009, DEC-M5-011
Options: A) Synchronous insert into `audit_events` inside the caller's transaction (`recordAuditInTx(tx, event)`). B) pg-boss job enqueued in the same transaction, written later by an M5 worker. C) After-commit async write (may be lost).
Trade-offs: A is atomic and cheap (same database, no polling cost on Neon), and the audit row is visible immediately; a failing audit insert fails the business action (desired: no unaudited change). B adds latency and polling for no benefit. C can lose evidence.
Recommendation: A. Keep the spec name: `recordAudit(actor, action, resource, project, details)` is the logical signature; the implemented form is `recordAuditInTx(tx, {actor, action, resource, projectId, details, ...envelope})` (IMP-C-011). Refused actions are the exception (IMP-C-012).
Cross-module impact: All modules.
Scope: NOW (rule #1, #3)
Needs owner decision: No
Status: Proposed

### IMP-C-011 — What is the audit event envelope?
Serves: INT-002, FR-M5-079…084, DEC-M5-009, DEC-M5-011, FR-M4-032/048
Options: A) Spec's five arguments only, `details` free JSON. B) Fixed envelope + per-action typed `details` schema with a version, redaction rules and an optional operation key. C) Separate tables per module (forbidden by FR-M5-080).
Trade-offs: A lets each module put anything (including secrets) in `details`. B costs a small schema per action but enables search, report links and redaction tests.
Recommendation: B. Fields: `id`; `occurredAt` (UTC); `actor` = `{type:'user', userId} | {type:'system', component}` (system actor for auto-approval, webhook-driven Disconnected, archive-driven cancellations); `onBehalfOfUserId?`; `action` from a closed catalogue named `<module>.<resource>.<verb>` (e.g. `m4.run.approved`); `resource` = `{type, id}`; `organizationId`; `projectId?`; `details` (typed per action, `schemaVersion`); `correlationId`; `operationKey?` (unique with `action` to drop duplicates from retried jobs). Never in `details`: private keys, RPC URLs, tokens, build-secret values, passwords, raw webhook bodies. Append-only (no update/delete from application code).
Cross-module impact: All modules; M5 audit explorer and report.
Scope: NOW (rule #2, #3)
Needs owner decision: No
Status: Proposed

### IMP-C-012 — How are refused actions audited (unauthorized approval, self-approval denied)?
Serves: FR-M4-035, §8.5 "refused and recorded", Events-and-Jobs M4 row "self-approval denied while option off"
Options: A) Audit inside the business transaction (rolled back with the refusal → lost). B) Write the refusal audit in its own short transaction, then return the denial. C) Log only to application logs.
Trade-offs: A loses the record by design. C is not the audit trail.
Recommendation: B. `recordAuditStandalone(event)` (own transaction) for a fixed list of "refusal" actions: `m4.run.approval_refused` (reason `NOT_ON_APPROVER_LIST` / `ROLE_INSUFFICIENT` / `SELF_APPROVAL_DISABLED` / `PROJECT_ARCHIVED`). Other generic 403s are not audited (log only), to avoid flooding.
Cross-module impact: M4, M5.
Scope: NOW (rule #3)
Needs owner decision: No
Status: Proposed

### IMP-C-013 — Audit event catalogue (producer, trigger, payload) and gaps
Serves: FR-M5-081, §10.3, FR-M1-080, FR-M3-004/049/067/069, FR-M4-032/034/035/048/049, FR-M5-050/063/090…093, DEC-M5-011, DEC-M5-014
Options: A) Only the §10.3 list. B) §10.3 plus the events the 30 Nov–2 Dec decisions say are "audited". C) B plus auth/security events (login, password reset).
Trade-offs: A misses events required by FR-M5-090…093 and FR-M4-048/049. C adds scope not in requirements.
Recommendation: B. Catalogue (action · producer · trigger · key details):

| Action | Producer | Trigger | Key `details` | Source |
|---|---|---|---|---|
| m1.github.connected / m1.github.disconnected | M1 | install callback / uninstall or repo grant removed (system actor) | installationId, account, repoIds | §10.3 |
| m1.pipeline_config.changed | M1 | config save | configVersion, changedFields | §10.3 |
| m1.run.started_manually | M1 | manual start (incl. first run by creator) | runNumber, branch, commitSha | §10.3, FR-M1-022 |
| m1.run.cancelled | M1 | user cancel, or system cancel by archive | runNumber, reason (`user`/`project_archived`) | §10.3, FR-M1-080, BR-023 |
| m1.environment.created / .changed | M1 | env save | network, chainId, changedFields (never RPC URL) | §10.3 |
| m1.wallet.key_replaced | M1 | replace key | environmentId, oldAddress, newAddress | §10.3 |
| m2.deployment.requested / .submitted / .confirmed / .failed | M2 | request accepted / tx sent / confirmations reached / failure | deploymentId, runId, artifactSha256, network, txHash?, address?, reason? | §10.3 |
| m3.watcher.added / .removed | M3 | manual add or auto handoff (system) / remove | registryEntryId, network, address | §10.3 |
| m3.alert_rule.changed | M3 | create/edit/enable/disable | ruleId, changedFields | §10.3 |
| m3.alert.acknowledged / .resolved | M3 | user action | alertId | §10.3 |
| m4.policy.changed | M4 | policy save (incl. "Require human approval" toggle) | policyVersion, changedRules | §10.3, FR-M4-048 |
| m4.policy.pending_reevaluated | M4 | "Yes" on save | policyVersion, runIds, newlyBlockedRunIds | FR-M4-049, Events-and-Jobs |
| m4.run.approved / m4.run.rejected | M4 | human decision | runId, source `human`, isSelfApproval, note/reason | §10.3, FR-M4-032 |
| m4.run.auto_approved | M4 (system) | eligible run when human approval off | runId, policyVersion, "Local only" | FR-M4-048 |
| m4.run.self_approval_used | M4 | approval where approver = initiator | runId | §10.3 |
| m4.run.approval_refused | M4 | unauthorized / self-approval while off | runId, reason | FR-M4-035 |
| m4.finding.acknowledged | M4 | PM acknowledges | findingId | §10.3 |
| m5.project.self_approval_changed / m5.project.approver_list_changed | M5 | PM edits Governance | from/to, userIds added/removed, cause (`edit`/`member_removed`) | FR-M4-034 (listed as M4 events), DEC-M4-009/010 |
| m5.member.invited / m5.member.role_changed | M5 | invite / role change | scope org/project, role | §10.3 |
| m5.project.created / .deleted | M5 | wizard / delete | name, repo | §10.3 |
| m5.project.archived / .restored | M5 | archive / restore | cancelledRunIds, pausedWatcherIds | FR-M5-090/091 |
| m5.org.ownership_transferred / m5.org.deleted / m5.member.removed / m5.member.left | M5 | BR-024 actions | fromUserId, toUserId | FR-M5-092/093 |

Gaps flagged (not in §10.3; PROPOSED, need confirmation): self-approval-setting and approver-list changes are listed by FR-M4-034 as M4 events but the data is edited in an M5 screen — produced by M5 here (IMP-C-006); `m4.run.auto_approved`, `m4.policy.pending_reevaluated`, archive/restore, ownership transfer, org delete, member remove/leave (required "audited" by 2 Dec decisions but absent from §10.3); not covered by any requirement and left out: alert reopen, alert notes, watcher pause/resume, build-variable changes (DEC-M1-015), invitation accepted, login/password reset.
Cross-module impact: All modules.
Scope: NOW (rule #1, #2)
Needs owner decision: Yes — confirm the added events (especially whether alert reopen and build-variable changes must be audited).
Status: Open

### IMP-C-014 — Notification API: how do producers publish, and who resolves recipients?
Serves: INT-003, FR-M5-016/068/069/078, FR-M4-041/042/043, FR-M3-059/068, XMOD-009, DEC-M5-009
Options: A) Producer computes recipient user IDs and calls M5 to store rows. B) Producer publishes an event with *recipient hints* (actor/author/deployer IDs, rule-named member IDs); M5 resolves the final list at delivery time inside a pg-boss job. C) M5 polls module tables for changes.
Trade-offs: A spreads recipient rules across modules (§9.7 says M5 decides). C couples M5 to every table. B keeps §10.4 rules in M5 and lets M5 drop people who lost access.
Recommendation: B. `publishNotificationInTx(tx, {eventId, type, organizationId, projectId, resource:{type,id}, hints:{actorUserId?, authorUserId?, deployerUserId?, namedRecipientUserIds?}, display:{title, body}, link})` enqueues pg-boss job `m5.notification.deliver` in the producer's transaction (singletonKey = `eventId`). The M5 handler applies the §10.4 rule for `type`, keeps only current project members, de-duplicates (one row per `(eventId, recipientUserId)`), and inserts `notifications`. Producers never pass arbitrary user lists except M3 rule-named members, which M5 re-validates. `display` text must not contain secrets. Retry: pg-boss default retries, then dead-letter queue `m5.notification.deliver.dead`.
Cross-module impact: M1, M2, M3, M4 produce; M5 consumes.
Scope: NOW (rule #1, #2)
Needs owner decision: No
Status: Proposed
Labels: pg-boss queues support `deadLetter`; failed jobs are copied to the named queue after retries [https://pgboss.io/api/queues, 12.x docs, checked 2026-12-02]; default `retryLimit` is 2 [https://pgboss.io/api/jobs, checked 2026-12-02].

### IMP-C-015 — Notification event catalogue (producer, trigger, recipients, payload) and gaps
Serves: §10.4, FR-M5-070…074, FR-M1-067, FR-M4-041/042, FR-M3-050/059/068, DEC-M1-017, DEC-M4-012
Options: A) §10.4 only, literal. B) §10.4 plus decided/proposed additions, with explicit trigger points.
Recommendation: B. Catalogue:

| Type | Producer | Trigger point (PROPOSED) | Recipients (M5 rule) | Hints / payload |
|---|---|---|---|---|
| run.failed | M1 | run finalized with outcome in {Compile failed, Test failed, Execution error, Policy blocked} — OPEN which | pusher (if matched, IMP-C-016) or manual starter | runId, runNumber, outcome, branch, commitSha |
| wallet.balance_low | M1 | balance read (environment page refresh, wizard funding step, after a confirmed Sepolia deployment) returns < 0.02 ETH and the previous known balance was ≥ 0.02 ETH (edge-triggered, once per crossing) | project PMs | environmentId, address, balanceWei (string) |
| run.awaiting_approval | M4 | approval entry created as Pending Approval (IMP-C-022) | project PMs; + listed Developers if DEC-M4-012 = yes | runId, policyDecision, reviewReason? |
| run.approved / run.rejected | M4 | human decision committed | run's author (IMP-C-016) | runId, decision, reason? |
| deployment.confirmed / deployment.failed | M2 | Registry registration committed / attempt terminal Failed | requester + project PMs (deduplicated) | deploymentId, network, address?, reason? |
| alert.triggered | M3 | new Open alert committed | rule-named members, else project PMs + Developers | alertId, ruleId, severity |

Gaps flagged: (1) which outcomes count as "Run failed" (Cancelled and Policy blocked unclear; DEC-M1-017). (2) DEC-M4-012 (listed Developers) PROPOSED yes. (3) "Deployer balance low" has no defined trigger; a timed balance poller would cost RPC calls and keep Neon awake, so the edge-triggered rule above is PROPOSED. (4) No notification for auto-approval, for a run newly blocked by reevaluation, for archive/restore, for Unknown deployments, or for invitations — none required; left out. (5) Recipient changes after the event: resolved at delivery time (removed members get nothing).
Cross-module impact: M1–M5.
Scope: NOW (rule #1, #2)
Needs owner decision: Yes — points (1), (2), (3) are product choices.
Status: Open

### IMP-C-016 — How is "the person who pushed" / "the run's author" mapped to a ChainOps user?
Serves: §10.4, FR-M5-070/072, FR-M4-042, DEC-M1-017
Options: A) No mapping: push-triggered runs notify nobody for Run failed / approval results; only manual runs notify the starter. B) Match the GitHub push payload's pusher email to a project member's ChainOps account email. C) Add a "GitHub username" field to the ChainOps profile, verified through a GitHub OAuth step (new feature → RCR).
Trade-offs: A silently drops a required notification for the most common trigger. B is cheap; GitHub emails can be private/noreply so some pushes won't match; matching only within project members keeps run data from leaking. C is reliable but adds an OAuth flow not in scope.
Recommendation: B with fallback to "no notification" when no match, and record `triggeredByUserId` (nullable) plus `githubPusherLogin` on the run. M1 does the matching at run creation (it owns the run), using `m5.members.findProjectMemberByEmail(projectId, email)`. "Run's author" for approval notifications = `triggeredByUserId`.
Cross-module impact: M1, M4, M5.
Scope: NOW (rule #1, #2)
Needs owner decision: Yes — product behaviour for unmatched pushers (DEC-M1-017).
Status: Open

### IMP-C-017 — DEC-M1-004: is the M4 Slither/Policy stage a direct call or an awaited job?
Serves: DEC-M1-004 (alias DEC-M4-001), INT-013, INT-014, XMOD-005, FR-M1-038, IF-M1-4-F01, IF-M4-001/003
Options: A) Direct in-process call from inside M1's run job (same worker process, same container lifetime). B) M1 enqueues an M4 job and waits for completion (awaited job). C) M4 job runs independently and M1 polls state.
Trade-offs: B/C need the run container to stay alive across two jobs and two leases, plus a wait/timeout protocol; a crash between them leaves a container orphaned. A keeps one lease, one container lifetime and one timeout budget; M4 code runs in the worker process anyway.
Recommendation: A. The M1 run job calls `m4.stages.runSlither(ctx, sandbox, input)` then `m4.stages.evaluatePolicy(ctx, input)` in sequence, then Cleanup in `finally`. Stage time limits are enforced by M1's sandbox (DEC-M1-002 values).
Cross-module impact: M1, M4.
Scope: NOW (rule #1, #5)
Needs owner decision: No — engineering choice; recommend recording in the M1/M4 ADR.
Status: Proposed

### IMP-C-018 — How does M4 code get Slither executed inside the run's container without M4 controlling Docker?
Serves: INT-013, FLOW-M4-001, FR-M1-039, §5.4/§8.1, S-CTX "fresh container", security (untrusted code)
Options: A) M4 receives Docker access (container ID + Docker client). B) M4 provides pure functions only (`buildSlitherArgs`, `parseSlitherOutput`) and M1 runs the tool and passes raw output back. C) M1 passes M4 a narrow capability object `RunSandbox` that can only run allow-listed tools with typed arguments inside *this* run's container and read files from its workspace.
Trade-offs: A gives M4 code a host-root-equivalent power (Docker socket) — rejected. B is safe but splits Slither stage logic (timeouts, compile reuse, error classification) across two owners. C keeps Docker inside M1, keeps Slither logic in M4, and is testable with a fake sandbox.
Recommendation: C. Sketch: `interface RunSandbox { runTool(tool: 'slither', args: SlitherArgs, opts:{timeoutMs}): Promise<{exitCode, timedOut, stdoutRef, stderrRef, durationMs}>; readWorkspaceFile(relPath): Promise<Buffer>; toolVersions(): Promise<Record<string,string>> }`. `SlitherArgs` is a typed object (target dir, `--json` output path, filter/exclude options) — no shell strings; M1 builds the argv and rejects anything outside the schema. The object is created by M1 per run and is invalid after Cleanup. Slither writes JSON to a workspace file (`--json <file>`), M4 reads it via `readWorkspaceFile`. Network: none during Slither (security sub-agent decides policy).
Cross-module impact: M1 (sandbox owner), M4 (consumer); security pack (IMP-S sandbox).
Scope: NOW (rule #1, #3)
Needs owner decision: No
Status: Proposed
Labels: Slither: "To export the result to a json file: `--json file.json`"; `-` writes to stdout [https://github.com/crytic/slither/wiki/Usage, wiki (unversioned), checked 2026-12-02]. ASSUMPTION: Slither can reuse the Hardhat compile output in the container without network; to verify in the sandbox spike (crytic-compile options).

### IMP-C-019 — What run evidence does M1 give M4 for the Slither and Policy stages, and how does M4 read it later?
Serves: INT-009, INT-013, INT-014, P-CMD-002, FR-M4-049, DEC-M4-004, BR-003
Options: A) Pass a full evidence object at stage time only. B) Pass identifiers only; M4 reads everything through an M1 read API. C) Pass the evidence object at stage time (fast path) and provide the same shape through an M1 read API (for reevaluation, review screen, report).
Trade-offs: A leaves reevaluation (FR-M4-049) without a source. B adds reads during the stage. C uses one shape twice.
Recommendation: C. `RunEvidence = { runId, projectId, runNumber, branch, commitSha, trigger, triggeredByUserId?, configVersionId, build:{status, compilerVersions}, tests:{status, passed, failed}, artifacts: ArtifactRef[] /* id, contractName, kind, sha256 */, toolVersions }`. Stage input = `RunEvidence + {scanId}` for Policy. Read API: `m1.runs.getEvidence(ctx, runId): Promise<RunEvidence>` (Read-only, project-scoped, available after finalization).
Cross-module impact: M1 provider; M4, M5 (report), M2 (eligibility) consumers.
Scope: NOW (rule #1, #2)
Needs owner decision: No
Status: Proposed

### IMP-C-020 — What do the stages return to M1, how does M1 map them to run outcomes, and what happens if a stage is called twice?
Serves: FR-M1-038/044, FLOW-M1-004, D-STATE-001, D-STATE-009, BR-003, BR-005, DEC-M1-014
Options: A) M4 returns only a pass/fail flag. B) M4 persists its own records and returns a typed summary; M1 maps it with a fixed table. C) M4 writes directly into M1's run tables.
Trade-offs: C breaks ownership. A loses Review required/Blocked distinction.
Recommendation: B. `runSlither → {scanId, status:'Succeeded'|'Failed'|'TimedOut', findingCounts:{high,medium,low,informational}}`; `evaluatePolicy → {policyEvaluationId, decision:'Allowed'|'ReviewRequired'|'Blocked', policyVersion, reasons[]}` or a thrown `UnavailableError`. M1 mapping (fixed, documented): Slither Failed/TimedOut → stage failed → outcome **Execution error** (never "clean"); evaluator error → Execution error; Blocked → outcome **Policy blocked**; Allowed or ReviewRequired → outcome **Passed** (approval status is M4's, separate). Idempotency: M4 keys scans and stage evaluations by `runId` (unique); a second call for the same run returns the existing result. Recovery: if the worker dies mid-run, M1 does not resume in a new container; it finalizes the run as Execution error (new evidence needs a re-run, BR-003).
Cross-module impact: M1, M4.
Scope: NOW (rule #1, #2)
Needs owner decision: No
Status: Proposed

### IMP-C-021 — Does M1's run record store `policy_result` and `approval_status` copies?
Serves: M1 Data-Contracts ("M4 remains the source of truth… synchronization UNRESOLVED"), §11 `pipeline_runs` fields, FR-M4-049, BR-022
Options: A) M1 stores copies updated by M4 through an M1 function. B) No copies: M1 stores only outcome; run lists/details read approval and current policy state from M4 read APIs. C) Database view joining both modules' tables.
Trade-offs: A creates a second truth that must be updated on reevaluation, auto-approval, later human approval for Sepolia — easy to drift. B adds one batched read for run lists. C is a cross-module table read.
Recommendation: B. M4 exposes `m4.governance.getRunGovernance(ctx, runIds[]) → Map<runId, {policyDecision, policyVersion, approvalState, approvalSource, sepoliaEligible}>` (batched). The preliminary §11 `pipeline_runs.policy_result/approval_status` fields are dropped from M1 (flag to the shared-data sub-agent).
Cross-module impact: M1, M4, M5 dashboard; IMP-D pipeline_runs.
Scope: NOW (rule #2, #6)
Needs owner decision: No
Status: Proposed

### IMP-C-022 — When and by whom is the run's approval entry created, including automatic Local approval?
Serves: BR-022, FR-M4-048, DEC-M4-005, DEC-M4-011, FR-M4-041, D-STATE-002
Options: A) M4 creates it inside `evaluatePolicy` (before the run is finalized). B) M1, when finalizing the run (outcome written), calls `m4.governance.onRunFinalizedInTx(tx, summary)` in the same transaction. C) M1 enqueues a `run.finalized` job; M4 handles it later.
Trade-offs: A can create a "Pending Approval" entry for a run whose Cleanup or finalization later fails. C leaves a window where a Passed run has no approval entry (UI and gate must handle "missing"). B is atomic: outcome and approval entry appear together.
Recommendation: B. M4 rule inside the call: if outcome = Passed and branch = `main` and policy ∈ {Allowed, ReviewRequired} → if policy's "Require human approval" is on → state **Pending Approval** and publish `run.awaiting_approval`; if off and policy = Allowed (see question below) → state **Approved automatically (Local only)**, source `system`, audit `m4.run.auto_approved`, no notification. Non-main or non-Passed → no entry (not approvable). Exact state names stay OPEN (DEC-M4-011); the contract carries `approvalState` + `approvalSource:'human'|'system'` + `humanApprovalRequiredForSepolia:boolean`.
Cross-module impact: M1, M4, M5 (notification).
Scope: NOW (rule #1, #2)
Needs owner decision: Yes — FR-M4-048 says "policy allows"; is a "Review required" run auto-approved when human approval is off? Recommended: no (Review required always waits for a human).
Status: Open

### IMP-C-023 — Approval decision command: rules, concurrency, idempotency, errors
Serves: INT-016, P-CMD-003, BR-002, BR-021, FR-M4-030…035, DEC-M4-006 (F7-D), DEC-M4-011, BR-023
Options: A) Insert-only approvals table with uniqueness per run. B) Single row per run with a state machine and row lock (`SELECT … FOR UPDATE`), first valid decision wins. C) Optimistic concurrency with a revision number.
Trade-offs: A needs care for the "auto then human for Sepolia" second entry. B matches "exactly one decision" and RECOMMENDED F7-023 "atomic first-valid decisive transition". C needs client revision handling.
Recommendation: B, with history rows. `decideRun(ctx, {runId, decision:'Approve'|'Reject', note?, reason?, requestKey}) → Result<{approvalState, decidedAt, isSelfApproval}>`. Order inside one transaction: `assertProjectActiveInTx` → lock approval row → state must be Pending Approval (or Auto-approved for a human Approve that adds Sepolia eligibility) → policy current evaluation not Blocked → `can(…'run.approve'…)` (refusal audited, IMP-C-012) → write decision + history + audit + notification job. Errors: `NOT_PENDING` (already decided — returns current state; same `requestKey` returns the original success), `POLICY_BLOCKED`, `REASON_REQUIRED`, `NOT_RELEASE_BRANCH`, `PROJECT_ARCHIVED`, permission reasons. Rejecting an auto-approved run: OPEN (DEC-M4-011) — PROPOSED: allowed, sets Rejected and removes Local eligibility (rejected runs never deploy, BR-007).
Cross-module impact: M4, M5; M2 reads result.
Scope: NOW (rule #1, #3)
Needs owner decision: Yes — effect of rejecting an auto-approved run (DEC-M4-011).
Status: Open

### IMP-C-024 — Deployment-gate query: "is run R approved, by which source, deployable to environment E?"
Serves: INT-016…018, XMOD-006, BR-005/006/007/020/022, FR-M2-006/022…026, FR-M4-038, DEC-M2-002, RC-08
Options: A) M4 answers the whole deployability question (needs M1 artifacts, M2 balance, M5 membership). B) M2 owns the full predicate and composes: M5 `can`, M1 run outcome + artifact + fingerprint + environment, M4 governance gate, M2 balance and in-flight checks. M4's gate answers only governance, given the target network kind.
Trade-offs: A centralizes in the wrong owner. B keeps each fact with its owner; M2 is the single place for the conjunction (DEC-M2-002 explicit rejection veto included).
Recommendation: B. `m4.gate.checkRunForTarget(ctx, {runId, targetNetwork:'local-hardhat'|'sepolia'}) → {allowed:boolean, approvalState, approvalSource:'human'|'system'|null, approvedAt?, approverUserId?, policyDecision, policyVersion, denialReasons: GateDenial[]}` with `GateDenial ∈ {NO_APPROVAL_ENTRY, NOT_RELEASE_BRANCH, POLICY_BLOCKED, POLICY_EVALUATION_MISSING, APPROVAL_PENDING, APPROVAL_REJECTED, AUTO_APPROVAL_LOCAL_ONLY}`. Reads persisted rows only (never caches). M2 full predicate (wizard and again in the submit job before signing): `can(deployment.request)` ∧ project not archived ∧ M1 run outcome Passed ∧ artifact belongs to run and Kind = Deployable ∧ fingerprint re-verified (IMP-C-028) ∧ environment belongs to project, network supported ∧ M4 gate allowed ∧ balance ≥ max cost ∧ no Pending/Unknown attempt blocking (BR-019). All denial reasons are returned together for the UI.
Cross-module impact: M1, M2, M4, M5; UI error display (IMP-C-043).
Scope: NOW (rule #1, #3)
Needs owner decision: No
Status: Proposed

### IMP-C-025 — Pending-run reevaluation on policy save: sync or job, and what happens to the run outcome?
Serves: FR-M4-049, DEC-M4-004, BR-003, BR-005
Options: A) Synchronous inside the policy-save transaction (locks pending approval rows). B) pg-boss job `m4.policy.reevaluate-pending` enqueued in the save transaction (singletonKey = policyVersionId). C) Lazy: reevaluate when an approver opens the run.
Trade-offs: B leaves a short window where an approver can approve a run the new policy would block. A has no window; the number of pending main-branch runs per project is small. C breaks "every pending run is reevaluated".
Recommendation: A. Each reevaluation creates a **new** policy evaluation record (old one kept); the approval entry points to the current evaluation. Newly Blocked → approval entry leaves the queue (state stays Pending Approval but gate returns `POLICY_BLOCKED`; or a distinct "Blocked after reevaluation" state — name OPEN). The M1 run **outcome stays Passed** because outcomes are immutable (BR-003); run views show M4's current policy decision next to it.
Cross-module impact: M1 (display), M4, M2 (gate), M5 (audit).
Scope: NOW (rule #1, #2)
Needs owner decision: Yes — confirm that the run outcome stays "Passed" while M4 shows the new Blocked decision (vs an RCR to allow "Policy blocked" after the fact).
Status: Open

### IMP-C-026 — `signTransaction(environmentId, tx)`: exact parameters, result and errors
Serves: INT-012, P-CMD-005, BR-010, FR-M1-070/071, FR-M2-027/028, XMOD-002, DEC-M1-006
Options: A) Exactly two parameters. B) Two named parameters plus a third trusted context parameter. C) A deployment-specific function name (`signDeployment(...)`).
Trade-offs: A cannot carry attempt ID, artifact ID, wallet generation for checks and journaling. C renames a spec-confirmed function. B keeps the confirmed name and parameters (P-CMD-005 allows context "through a reviewed trusted internal context").
Recommendation: B. `signTransaction(environmentId: string, tx: UnsignedCreationTx, ctx: SignerCallContext): Promise<SignedTx>`; `UnsignedCreationTx = {chainId, nonce, data (hex), value (wei string), gas, maxFeePerGas, maxPriorityFeePerGas}` (no `to`); `SignerCallContext = {deploymentAttemptId, artifactId, expectedWalletAddress, walletGeneration, correlationId}`; `SignedTx = {rawTransaction (hex), txHash, from}` — never key material. Errors (thrown typed): `ENVIRONMENT_NOT_FOUND`, `WALLET_MISMATCH` (address/generation changed), `CHAIN_MISMATCH`, `NOT_CONTRACT_CREATION`, `ARTIFACT_MISMATCH`, `DECRYPTION_FAILED`, `SIGNER_UNAVAILABLE`. Synchronous in-process call from the M2 submit job; idempotent by `deploymentAttemptId` + `nonce` (same input → same signature; ECDSA libraries usually use deterministic RFC 6979 nonces — ASSUMPTION until the chain-client library is chosen).
Cross-module impact: M1, M2; security pack.
Scope: NOW (rule #1, #3)
Needs owner decision: No — keeps the confirmed name; third parameter is routine.
Status: Proposed

### IMP-C-027 — In one codebase, how do we make sure only M2's deployment worker can call the signer?
Serves: BR-010, FR-M1-070, FR-M2-028, Confirmed-Cross-Module-Invariants ("Only M2 worker requests M1 signing")
Options: A) Convention only. B) NestJS module encapsulation: the signer provider lives in an M1 `SignerModule` that is imported **only** by the worker app's M2 `DeploymentSubmitModule`; the API app never registers it, so injection fails at boot. C) B + ESLint `no-restricted-imports` rule allowing the signer import path only from `apps/worker/src/m2/deployment-submit/**`. D) C + runtime check: signer requires a `SignerCallContext` whose `deploymentAttemptId` refers to an M2 attempt in state "signing" (M1 asks `m2.attempts.isAwaitingSignature(id)`).
Trade-offs: A fails silently. B blocks the API process but not other worker modules. C catches misuse at lint/CI time. D adds a defence if someone bypasses lint, at the cost of an M1→M2 call (reverse dependency) — acceptable as a read-only port.
Recommendation: D (B + C + runtime check). The DI token for the signer is not exported from M1's public index; it is exported from a separate entry point `@chainops/m1/signer-internal` that the lint rule fences. CI runs the lint rule as a required check.
Cross-module impact: M1, M2; repository scaffold (IMP-A), CI.
Scope: NOW (rule #3, #4)
Needs owner decision: No
Status: Proposed
Labels: NestJS: "A module encapsulates its providers by default"; "you can inject only providers that are part of the current module or that are explicitly exported by an imported module" [https://docs.nestjs.com/modules, NestJS 11 docs, checked 2026-12-02]. ESLint `no-restricted-imports` supports `paths`/`patterns` with custom messages [https://eslint.org/docs/latest/rules/no-restricted-imports, ESLint v10.16.0 docs, checked 2026-12-02].

### IMP-C-028 — Which artifact and fingerprint checks happen in M2 and which in the M1 signer?
Serves: BR-004, FR-M2-024, FR-M1-053/056, INT-010, DEC-M1-013, Failure-and-Recovery "Tampered artifact"
Options: A) M2 only compares the stored SHA-256 column. B) M1 provides `getDeployableArtifact(artifactId)` which re-hashes the stored file and compares with the recorded SHA-256 before returning bytes; M2 checks kind/run/project. C) B + the signer itself refuses anything that is not a contract creation (`to` empty) whose `data` starts with that Deployable artifact's creation bytecode, on the environment's chain ID.
Trade-offs: A misses on-disk tampering. B catches tampering. C also makes the signer useless for arbitrary transactions (fund transfers, calls) even if a bug reaches it.
Recommendation: C. M1: `artifacts.getDeployableArtifact(ctx, artifactId) → {artifactId, runId, projectId, kind, sha256, creationBytecode, abi}` or `ARTIFACT_INTEGRITY_FAILED` / `NOT_DEPLOYABLE`. Signer repeats the bytecode-prefix check using `ctx.artifactId`. Exact hash input (DEC-M1-013) is M1-internal but must be one documented function both checks use.
Cross-module impact: M1, M2.
Scope: NOW (rule #3)
Needs owner decision: No
Status: Proposed

### IMP-C-029 — Nonce: who allocates it, and how are submissions serialized per wallet (DEC-M2-003 boundary)?
Serves: DEC-M2-003, DEC-M1-018, DEC-M1-011, BR-019, FR-M2-027/037/038, Atomicity-and-Recovery-Review
Options: A) M1 signer allocates nonces (it owns the wallet). B) M2 allocates the nonce in its submit job, under per-wallet serialization, and journals it before signing; M1 only signs. C) No serialization; rely on RPC "pending" nonce.
Trade-offs: A mixes M2's crash/reconciliation protocol into M1. C produces nonce collisions with two concurrent deployments. B keeps the crash protocol in one owner (M2).
Recommendation: B. Serialization key = `${chainId}:${walletAddress}` (not environment ID): **Local Hardhat uses account #0 for every project on the same hardhat-node**, so two projects' Local deployments share one nonce sequence. Mechanism: M2 submit jobs go to a pg-boss queue with policy `key_strict_fifo`, `singletonKey = chainId:address`; M2 writes the attempt's nonce and intent before calling the signer, and `rawTransaction`/`txHash` after, before broadcast. Key replacement (M1): refused while `m2.attempts.hasUnresolvedForWallet(chainId, address)` is true (Pending/Unknown/queued); signer refuses if `ctx.walletGeneration` is stale. Local has no key replacement (DEC-M1-011).
Cross-module impact: M1, M2; queue naming (IMP-C-030).
Scope: NOW (rule #1, #3, #6)
Needs owner decision: No — DEC-M2-003 details (journal fields, Unknown timing) remain M2-internal LATER items under this boundary.
Status: Proposed
Labels: pg-boss `key_strict_fifo`: "Processes jobs in FIFO order for each `singletonKey`… A key's later jobs wait while an earlier job for that key is active, in retry, or failed. Other keys are not blocked." [https://pgboss.io/api/queues, 12.x docs, checked 2026-12-02]. ASSUMPTION: a failed job blocking its key is desired here (an unresolved attempt must block the wallet); confirm in the pg-boss spike.

### IMP-C-030 — Queue ownership: who creates queues, how are cross-module jobs named, and who handles them?
Serves: INT-004, FR-M1-074, IF-M1-7-F01, XMOD-001, CF-03
Options: A) Each module creates its own pg-boss instance. B) M1 owns one pg-boss instance per process and a `JobsModule`; modules register queues and handlers through it; queue names follow `<module>.<purpose>` and are listed in `04-Contracts/Jobs-and-Events.md`. C) M1 owns all handlers.
Trade-offs: A multiplies connections (Neon limits) and maintenance. C puts domain logic in M1.
Recommendation: B. Queue list (initial): `m1.run.execute` (singletonKey runId; per-project serialization via `key_strict_fifo` keyed by projectId), `m1.run.cleanup-orphans`, `m2.deployment.submit` (key chainId:address), `m2.deployment.confirm` (singletonKey attemptId), `m2.registry.sync`, `m3.watcher.init` (singletonKey registryEntryId), `m3.watcher.poll`, `m3.alert.evaluate`, `m5.notification.deliver`, `m5.project.archived`, `m5.project.restored`, each with a dead-letter queue. A queue's payload type lives in `packages/contracts` and is owned by the handler's module. Every payload carries `correlationId` and, when user-initiated, `actorUserId`.
Cross-module impact: All modules; platform pg-boss setup (IMP-X).
Scope: NOW (rule #1, #4)
Needs owner decision: No
Status: Proposed

### IMP-C-031 — M2 → M3 registered-deployment handoff: payload, idempotency, environment setting
Serves: BR-018, DEC-M1-007, FR-M2-058, FR-M3-002, CAP-M3-01, P-CMD-006, XMOD-007
Options: A) M2 calls M3 synchronously to create the watcher. B) M2 enqueues `m3.watcher.init` in the Registry-registration transaction, only when the environment's watcher setting is on. C) M3 polls the Registry for new entries.
Trade-offs: A makes M2 wait (against BR-018). C costs polling and couples M3 to M2 tables. B is atomic with registration and asynchronous.
Recommendation: B. M2 reads the setting from M1's environment descriptor (IMP-C-033) at registration time. Payload: `{registryEntryId, deploymentId, projectId, environmentId, chainId, contractAddress, artifactId, deployBlockNumber, correlationId}` (deploy block helps the initial cursor, DEC-M3-003). M3 resolves ABI/RPC itself from references (not from copied strings). Idempotency: one active watcher per `registryEntryId` (manual Add Contract for an already-watched entry returns the existing watcher — PROPOSED; S-REQ leaves this open). Default subscriptions for auto-start: all ABI events (ASSUMPTION — S-REQ does not say which events an automatic watcher subscribes to; flag to M3). If the project is archived when the job runs, M3 creates the watcher in Paused ("Project archived"). Failure: M3 retries; M2 status is unaffected.
Cross-module impact: M1, M2, M3.
Scope: NOW (rule #1)
Needs owner decision: No
Status: Proposed

### IMP-C-032 — Watcher-state reads for M2 screens, dashboard and release report
Serves: DEC-M2-013, FR-M2-055, CAP-M3-10, FR-M5-085, RC-12
Options: A) M2 reads M3 tables. B) M3 read API returning the raw six states; each consumer maps for display. C) M3 returns a pre-summarized "Healthy/Unhealthy" value.
Trade-offs: C hides Lagging vs Paused, which DEC-M2-013 says must be mapped jointly. B keeps one source and leaves the mapping to the UI owner.
Recommendation: B. `m3.watchers.getStatusForRegistryEntries(ctx, registryEntryIds[]) → Map<id, {watcherId, state:'Starting'|'Active'|'Lagging'|'Paused'|'Disconnected'|'Error'|null /*not monitored*/, pausedReason?, lastIndexedBlock?, lagBlocks?|null, updatedAt}>`. DEC-M2-013's display mapping is a joint M2/M3 LATER item using this interface.
Cross-module impact: M2, M3, M5.
Scope: NOW (rule #1, #2)
Needs owner decision: No
Status: Proposed

### IMP-C-033 — Environment and wallet reads for M2/M3 (never secrets to the browser)
Serves: INT-011, IF-M1-6-F01/F02, FR-M1-059/061/067, RC-10, DEC-M1-020
Options: A) Consumers read `environments` table directly. B) M1 read API returning a safe descriptor; secrets never included.
Recommendation: B. `m1.environments.getDescriptor(ctx, environmentId) → {id, projectId, name, network:'local-hardhat'|'sepolia', chainId, confirmations, explorerUrl?, watcherAutoStart:boolean, walletAddress, walletGeneration, deploymentRulesSummary}`; `listForProject(ctx, projectId)`; `m1.wallets.getBalance(ctx, environmentId) → {balanceWei: string, readAt}` (also the hook for the low-balance notification, IMP-C-015). No `rpcUrl`, no key, no build secrets. Wei and block numbers travel as decimal strings in JSON (IMP-X convention).
Cross-module impact: M1, M2, M3, M5.
Scope: NOW (rule #1, #3)
Needs owner decision: No
Status: Proposed

### IMP-C-034 — Who decrypts the RPC URL when M2/M3 make RPC calls?
Serves: DEC-M1-006, INT-011, INT-022, External-Integrations (RPC secret), security (secrets)
Options: A) M1 returns the decrypted URL to M2/M3 in-process. B) M1 provides an RPC client factory: `m1.rpc.clientFor(ctx, environmentId, purpose:'deploy'|'monitor')` returns an object with allow-listed JSON-RPC methods; the URL stays inside M1's closure. C) A separate RPC proxy service.
Trade-offs: A spreads the secret (logs, error messages, stack traces). C is a new service. B keeps decryption in one place, gives one spot for timeouts, rate limits, log masking and error normalization, and caches decrypted clients per worker.
Recommendation: B. Allow-lists: `deploy` — chainId, blockNumber, getBalance, getTransactionCount, estimateGas, feeHistory/gasPrice, sendRawTransaction, getTransactionReceipt, getTransactionByHash, getCode; `monitor` — chainId, blockNumber, getBlockByNumber, getLogs, getTransactionByHash, getTransactionReceipt (traces OPEN, DEC-M3-006). Errors normalized: `RPC_TIMEOUT`, `RPC_RATE_LIMITED`, `RPC_UNREACHABLE`, `RPC_ERROR(code)` with the URL masked. The underlying client library (viem or other) is OPEN; the factory hides it.
Cross-module impact: M1, M2, M3.
Scope: NOW (rule #1, #3)
Needs owner decision: No
Status: Proposed

### IMP-C-035 — Artifact read API for M2, M3, M4, M5
Serves: INT-010, IF-M1-5-F01/F02, FR-M1-053/056, BR-004
Options: A) Shared table reads. B) M1 read API with two levels: metadata (no bytes) and deployable bytes (M2 only, integrity-checked).
Recommendation: B. `m1.artifacts.listForRun(ctx, runId) → ArtifactRef[]`; `get(ctx, artifactId) → {ref, abi, compilerVersion, sizeBytes}` (ABI for M3 decoding, M4 review, M2 constructor form); `getDeployableArtifact` (IMP-C-028) for M2. Artifacts are immutable, so consumers may cache by `artifactId`.
Cross-module impact: M1 provider; M2, M3, M4, M5.
Scope: NOW (rule #1)
Needs owner decision: No
Status: Proposed

### IMP-C-036 — Archive and restore orchestration, and which module enforces what
Serves: BR-023, FR-M5-090/091, DEC-M5-013, OD-01
Options: A) One M5 command that calls each module's archive hook synchronously in one transaction (including stopping containers). B) M5 sets the archived flag; each module reacts to a domain event `project.archived` (pg-boss job) for side effects. C) Hybrid: one M5 transaction (lock project `FOR UPDATE` → ask M2 `hasPendingOrUnknownAttempts(projectId)` → refuse or set `archivedAt` → mark queued runs Cancelled via M1 in-tx hook → audit → enqueue `m5.project.archived`); external side effects (kill running containers, pause watchers with reason) run in the M1/M3 handlers of that job. Most rules need no hook at all because `can()` and `assertProjectActiveInTx` already refuse writes (IMP-C-007).
Trade-offs: A holds a DB transaction open while Docker calls run, and fails the archive if Docker is slow. B leaves a window where queued runs could start. C is atomic for the decision and the DB-visible effects, and async for external effects.
Recommendation: C. Responsibility matrix:

| Rule (BR-023) | Enforced by | How |
|---|---|---|
| Refuse archive while a deployment attempt is Pending or Unknown | M5 asks M2 inside the locked transaction | `m2.deployments.hasPendingOrUnknownAttempts(tx, projectId)`; M2's request creation takes `FOR SHARE` on the project row, so no new attempt can slip in (race closed) |
| Queued runs cancelled | M1 in-tx hook `m1.runs.cancelQueuedForArchiveInTx(tx, projectId)` | outcome Cancelled, audit reason `project_archived` |
| Running runs cancelled | M1 handler of `m5.project.archived` | same kill path as user cancel; Cleanup always runs |
| Pushes start no runs | M1 webhook ingress | checks lifecycle; delivery logged "Project archived" |
| Watchers pause (reason "Project archived") | M3 handler | sets Paused + reason; poll jobs also skip archived projects |
| Alert rules stop evaluating | M3 evaluator | skips archived projects; rule `enabled` flags untouched; existing alerts unchanged |
| Pending approvals can't be decided | M4 via `can()` → `PROJECT_ARCHIVED` | no state change |
| No deployments start | M2 via `can()` + gate (pre-sign recheck) | |
| Restore | M5 clears flag in one transaction, enqueues `m5.project.restored`; M3 resumes watchers from checkpoints (only those paused with reason "Project archived"; user-paused stay Paused); rules evaluate again automatically | |

Cross-module impact: M1, M2, M3, M4, M5.
Scope: NOW (rule #1, #3)
Needs owner decision: No — behaviour is decided; mechanism is routine.
Status: Proposed

### IMP-C-037 — Organization deletion and ownership transfer: cross-module effects
Serves: BR-024, FR-M5-092, DEC-M5-014, DEC-M5-003, BR-003, BR-012
Options: A) Hard delete everything (projects, runs, artifacts, deployments, audit) — matches "removes its projects" literally. B) Tombstone: organization and its projects marked deleted, all access removed, GitHub installation record removed (and the App installation uninstalled through GitHub's API, ASSUMPTION), watchers stopped, history retained but unreachable. C) Refuse org deletion while any project has Pending/Unknown deployments or running runs, then B.
Trade-offs: A contradicts "runs never deleted" and Registry/audit retention, and is DEC-M5-003's open question. B keeps evidence but needs a retention rule. C adds the same safety rule as archive.
Recommendation: C (archive every project first using IMP-C-036, then tombstone the org). Ownership transfer is M5-internal (no cross-module effect except audit). Cross-module hooks: M1 removes the GitHub installation link; M3 stops watchers (via archive).
Cross-module impact: All modules.
Scope: NOW (rule #1, #6)
Needs owner decision: Yes — FR-M5-092 "removes its projects" vs DEC-M5-003 retention; physical deletion is a product/legal choice.
Status: Open

### IMP-C-038 — Member removal, role change and the run-approver list
Serves: FR-M5-093, BR-024, DEC-M4-010, BR-020, FR-M2-022
Options: A) Remove membership only; stale approver-list entries ignored at check time. B) Remove membership and, in the same M5 transaction, remove the user from every run-approver list in the org's projects; refuse if sole PM of any project. C) B + cancel the user's queued runs and deployments.
Trade-offs: A leaves confusing UI and audit gaps. C goes beyond the requirement ("past runs, approvals and audit records are kept"). B is clean.
Recommendation: B. Rules: sole-PM check (`SOLE_PM`) inside the locked transaction; approver-list entries removed with audit `m5.project.approver_list_changed` (cause `member_removed`); role change PM→Developer leaves the user off the list (PM is implicit approver); Developer→PM: list entry removed as redundant. In-flight effects: a deployment job requested by the removed user is refused at the pre-sign permission recheck (IMP-C-009) → attempt Failed with reason "permission revoked"; runs already queued continue (they are project work, not personal). Notifications: delivery-time resolution drops removed users (IMP-C-014).
Cross-module impact: M2, M4, M5.
Scope: NOW (rule #1, #3)
Needs owner decision: No
Status: Proposed

### IMP-C-039 — Project creation wizard atomicity (M5 shell → M1 repo link/pipeline config → first run)
Serves: IF-M5-009, FLOW-M5-009, INT-006, IF-M1-1-F02, IF-M1-2-F01, IF-M1-3-F01, FR-M1-021/022, FR-M5-040/045, DEC-M5-002/007
Options: A) Separate HTTP calls per step that each persist (partial projects possible). B) Browser collects all steps; one backend command creates project + PM membership + repository link + config v1 + invitations + first run in one transaction, enqueuing `m1.run.execute` in it. C) B but the first run is enqueued by a follow-up job after commit.
Trade-offs: A leaves half-created projects (FLOW-M5-009 failure case). B is atomic: either the project exists with its first run queued, or nothing exists. Resolving "latest main commit" needs a GitHub API call — do it before the transaction (if GitHub fails, nothing is created) or inside the run job.
Recommendation: B. M5 command `createProject(ctx, {details, repository:{githubRepoId}, pipelineConfig, invitations[], requestKey})` calls in one transaction: `m1.repositories.linkInTx`, `m1.pipelineConfigs.createInitialInTx`, `m1.runs.createFirstRunInTx(tx, {projectId, triggeredByUserId})` (records branch `main`, trigger Manual; the exact commit SHA is resolved by the run job at checkout start and recorded then — ASSUMPTION acceptable because the run is "latest main at start"; alternative: resolve before the transaction). Wizard step validation uses M1 read/validate calls (`m1.repositories.listGranted`, `m1.pipelineConfigs.validate`) with no persistence. Idempotency: `requestKey` unique per user.
Cross-module impact: M1, M5.
Scope: NOW (rule #1, #5)
Needs owner decision: No
Status: Proposed

### IMP-C-040 — GitHub installation/repository status (Disconnected) for M5 settings and dashboard
Serves: FR-M1-012, INT-005, IF-M1-1-F01, FLOW-M1-001
Options: A) M5 reads M1's `github_installations`/`repositories` tables. B) M1 read API.
Recommendation: B. `m1.github.getProjectSourceStatus(ctx, projectId) → {repoFullName, defaultBranch, status:'Connected'|'Disconnected', lastError?, installationStatus}`; `getOrgInstallation(ctx, orgId)` for the Integrations card. Status changes come only from M1 (webhook `installation`/`installation_repositories` events), audited as `m1.github.disconnected` with system actor. No push notifications to M5 needed (M5 reads on demand).
Cross-module impact: M1, M5.
Scope: NOW (rule #1)
Needs owner decision: No
Status: Proposed

### IMP-C-041 — Dashboard (M5.6) aggregate reads
Serves: FR-M5-015/067, INT-030, IF-M5-016, FLOW-M5-015
Options: A) M5 queries other modules' tables directly. B) Each module exposes one `getDashboardSummary(ctx, projectId)` read function; M5 composes in parallel. C) Per-module SQL views M5 may select from.
Trade-offs: A breaks the "no cross-module table access" rule. C is a hidden contract that changes with migrations. B is explicit and testable with stand-ins.
Recommendation: B. Summaries: M1 `{latestRuns[≤5]: {runId, number, outcome|status, branch, durationMs, finishedAt}, sourceStatus}`; M4 `{pendingApprovals:count, latestScan:{status, findingCounts}}`; M2 `{latestDeployment, latestRelease}`; M3 `{watchersHealthy, watchersTotal, openAlerts}`; M5 recent activity from audit. Partial failure: each section independently shows "unavailable" (no whole-page failure). All reads project-scoped through `can(ctx,'project.view',…)` once at the top.
Cross-module impact: All modules.
Scope: NOW (rule #1)
Needs owner decision: No
Status: Proposed

### IMP-C-042 — Release report (M5.9) evidence reads and release identity
Serves: FR-M5-020/085/086, INT-030, IF-M5-021, DEC-M5-010
Options: A) Report keyed by Registry entry. B) Report keyed by confirmed deployment attempt. C) A new "release" entity (rejected: no Release Candidate lifecycle).
Recommendation: B (one confirmed deployment = one release report; Registry entry is 1:1 with it, BR-011). Chain of reads: `m2.deployments.getReleaseEvidence(id) → {runId, artifactId, environmentId, txHash, address, confirmedAt, registryEntryId, requestedBy}` → `m1.runs.getEvidence(runId)` + `m1.artifacts.get` → `m4.governance.getRunGovernance([runId])` + `m4.scans.getForRun(runId)` → `m3.watchers.getStatusForRegistryEntries([registryEntryId])` (live, not snapshot — PROPOSED). Missing evidence is shown as missing, never hidden. Export format LATER (M5).
Cross-module impact: All modules.
Scope: NOW (rule #1)
Needs owner decision: No — DEC-M5-010 report permission stays with M5 backlog; PROPOSED default "anyone who can view the project".
Status: Proposed

### IMP-C-043 — Frontend ↔ backend: shared API client, types and error display contract
Serves: DEC-M5-012, P-CONTRACT-002, FR-M2-026, gap G-13 (API prefix; platform sub-agent)
Options: A) Hand-written fetch calls per screen. B) Typed client generated from the API's OpenAPI document. C) Shared schema package (e.g. zod) used by both API validation and a typed client.
Trade-offs: A drifts. B and C both give one source of truth; the choice depends on the backend ADR and DTO validation choice (IMP-X).
Recommendation: one typed client package `packages/api-client` used by `apps/web`, generated or derived from the backend's schemas (B or C, decided in IMP-X). Error display contract (shared): every error response has `code` (catalogue), `title`, `detail`, optional `fieldErrors[{path, code}]`, optional `denialReasons[]` (gate and permission reasons from IMP-C-005/024), `correlationId`. The UI maps `code` → message table owned by the module that defines the code; unknown codes show `detail` + correlation ID. Disabled-with-reason UI uses the same reason codes as the backend (DEC-M5-012 PROPOSED policy).
Cross-module impact: All modules (frontend and backend).
Scope: NOW (rule #4)
Needs owner decision: No
Status: Proposed

### IMP-C-044 — Contract package and the "both owners approve" change rule
Serves: Master prompt §3.5 (contracts location and change rule), S-CTX Git workflow ("cross-module changes reviewed by both owners"), Module-Boundaries "Cross-module change review"
Options: A) CODEOWNERS listing both owners per contract file + "Require review from Code Owners". B) A required CI check that reads PR reviews and fails unless every module owner named for each changed file under `packages/contracts/` has approved. C) Team rule only (PR template checkbox).
Trade-offs: A does not enforce "both": GitHub accepts approval from any one listed owner; CODEOWNERS also needs a public repo or a paid plan for private repos. B enforces it but is a small custom workflow to maintain. C relies on discipline.
Recommendation: B + A (A routes review requests; B enforces both). Layout: `packages/contracts/src/<provider-module>/<contract>.ts`, each file starting with a header naming provider and consumers; the CI check uses that header. Contract versioning: additive changes allowed with both approvals; breaking changes need a new function name or a deprecation period of one sprint.
Cross-module impact: All modules; CI (IMP-X), AI kit (IMP-A).
Scope: NOW (rule #4, #5)
Needs owner decision: Yes — choose B (CI enforcement) vs C (team rule); and repository visibility affects A.
Status: Open
Labels: "When reviews from code owners are required, an approval from any of the owners is sufficient"; CODEOWNERS works in public repos on GitHub Free and in private repos only on paid plans [https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners, GitHub docs (current), checked 2026-12-02].

### IMP-C-045 — S-REQ proposed contracts that conflict with the 30 Nov–2 Dec decisions (must be marked superseded before agents read them)
Serves: RC-01…RC-12, CF-03, OD-01, OD-02, BR-021…024, DEC-M4-005/006/011
Options: A) Leave S-REQ as is; rely on agents reading the invariants file. B) List every conflict in the pack's Decision List and tell agents (root CLAUDE.md) that our contracts override `06-Interfaces/Proposed-Command-and-Result-Contracts.md` and the listed passages. C) RCR to edit S-REQ.
Recommendation: B now; C optional later. Conflicts found:

| Location | Stale text | Conflicts with |
|---|---|---|
| Proposed-Command…, preamble | "No proposed contract resolves … default approval count, non-main review eligibility" | RC-03/F7-D one decision per run; DEC-M4-005 (F7-E) main only |
| P-CMD-003 | "current configured approval count", "Serialize decision aggregation", "aggregate approval state/count information" | RC-03 (one decision, no count) |
| P-CMD-003 | "Reject when the reviewer is the run initiator" (first paragraph; contradicts its own later sentence) | BR-021 self-approval option |
| P-CMD-003 | "resolve PM identity" as the reviewer | RC-02 PM or listed Developer |
| P-CMD-003 / P-CMD-001 / P-CMD-004 | no archived-project refusal | BR-023 |
| P-CMD-004 | "Every target requires … PM approval" | BR-022 (human PM/listed Developer, or system for Local only); auto-approved runs are Local-only |
| P-CMD-008 | invitation/membership with no Owner/sole-PM rules | BR-024, FR-M5-093 |
| P-CMD-002 | "Direct call versus awaited job remains DEC-M4-001" | alias of canonical DEC-M1-004 (naming only) |
| API-Capability-Catalog INT-004; Events-and-Jobs; M1 FLOW-M1-007; M1 Data-Contracts `jobs (if not pg-boss)` | "pg-boss conditional on Node backend otherwise jobs table" | CF-03 (pg-boss decided) |
| INT-016 | "initiator-separation rule and required approval count" | RC-01, RC-03 |
| INT-021; CAP-M3-01 | "mandatory automatic initialization after every successful Registry registration" | RC-11 / C-04 (setting, default on) |
| Atomicity-and-Recovery-Review | "Run-level PM approval required"; "Mandatory asynchronous watcher initialization"; "counted-review check, aggregate projection" | RC-02/RC-04, RC-11, RC-03 |
| CAP-M2-001; FR-M2-006; FR-M2-023; 07-Workflows/Deployment-and-Registry ("already PM-approved") | "PM approval" | RC-02, BR-022 |
| FLOW-M2-001 | "approved by an authorized PM other than the run initiator" | BR-021 (self-approval option), RC-02 |
| M5.4.F02 acceptance criteria; IF-M5-010; FLOW-M5-010 failure text | "Self-approval is prohibited; no project setting can enable it"; "Configured required approvals are supplied to M4"; "invalid approval count" | RC-01, RC-03 |
| M4 Data-Contracts `approvals` | "Authorized PM decision"; no approval source (human/system) field | RC-02, BR-022 |
| M1 Workflows state table | approval values "Not needed, Pending, Approved, Rejected" | D-STATE-002 / DEC-M4-008 ("do not use Not needed") |
| Spec §10.1 compact formula (page 19) | "environment accepts any passed run, or the run is Approved"; "Who can deploy" column | BR-022, DEC-M2-002, RC-10/DEC-M1-020 |
| All M1–M4 Interface-Contracts | no archive behaviour at all | BR-023 (hooks in IMP-C-036) |

Cross-module impact: All modules; AI kit.
Scope: NOW (rule #4)
Needs owner decision: No — these follow from decisions already made; listing them is routine.
Status: Proposed

## Questions for the lead

1. S-CTX and S-DEC2 were not readable from this sub-agent (no Projects tool). Please check whether S-DEC2 states anything about contracts, outbox/events, or signer restriction that differs from §1.3; items IMP-C-001, -026, -027 would be affected.
2. IMP-C-002 and IMP-C-001 depend on the ORM ADR (shared `Tx` handle that pg-boss can use via its `db` adapter). If the platform sub-agent picks an ORM that cannot expose the transaction, we need a small outbox table instead.
3. IMP-C-021 drops `policy_result`/`approval_status` from `pipeline_runs` (spec §11 lists them as preliminary). Please reconcile with the shared-data sub-agent.
4. IMP-C-029: Local Hardhat account #0 is shared by all projects on one `hardhat-node`. Is that the intended model (S-CTX §1.3 says "account #0")? If each project should have its own Local account, the serialization key could become per-environment.
5. IMP-C-031: which events does an automatically started watcher subscribe to (all ABI events?) — not stated in S-REQ; needs the M3 owner.
6. IMP-C-025: should the gate's "newly Blocked after reevaluation" have its own approval state name (DEC-M4-011 already leaves state names open)?
7. IMP-C-013 places "self-approval setting changed" and "run-approver list changed" audit events in M5 (data owner), while FR-M4-034 lists them as M4 events. Acceptable, or should M4 own the Governance settings write path?
8. IMP-C-039: resolve "latest main commit" before the creation transaction (GitHub failure blocks creation) or inside the first run job (creation always succeeds; run may end Execution error)? I proposed inside the job.
