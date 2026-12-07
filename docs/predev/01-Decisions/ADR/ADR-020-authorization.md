# ADR-020 — Authorization: permission service, Yes* scope, governance settings PM-only, archive blocking, job re-checks

Status: Accepted (owner, 2026-12-03, Gate 1). No OPEN parts. The full action × role table is written in Phase 3 (`04-Contracts/Permission-Catalogue.md`) under these rules.

Terms used here:
- **Actor**: who is acting — a signed-in user, or the system (a background job acting on its own).
- **Action**: a named operation from one closed list, e.g. `run.approve`.
- **Resource**: what the action is on (organization, project, run, environment…), with its owning project and organization.
- **Default-deny**: anything not explicitly allowed is refused.
- **Refusal reason**: a typed code saying why access was refused.
- **Run-approver list**: the per-project list, edited by the PM, of Developers who may approve or reject runs.
- **Scope**: the `(organizationId, projectId)` a request is allowed to touch.

## Context

- Requirements: NFR-001, NFR-002; BR-001, BR-002, BR-006, BR-020, BR-021, BR-022, BR-023, BR-024; FR-M1-031, FR-M2-001, FR-M2-022/023, FR-M4-016, FR-M4-030…033, FR-M4-046…048, FR-M5-010, FR-M5-012, FR-M5-019, FR-M5-053/054, FR-M5-084, FR-M5-090…093; DEC-M5-001, DEC-M5-009, DEC-M5-013, DEC-M5-014, DEC-M4-009…011; INT-001, XMOD-010; Permissions-and-RBAC; Shared-Services ("job must not bypass current permission").
- Fixed constraints (§1.3): fixed roles Org Owner/Admin/Member, project PM/Developer, plus the PM-managed run-approver list, no other per-person permissions; self-approval is a per-project option, PM only, off by default; "Require human approval" default on, PM only, Local Hardhat only; archive rules; organization rules.
- Security-Architecture: "Cross-tenant ID traversal — scope resource resolution at every API and worker boundary".
- Gate 1: **OQ-19 = option C** (Org Owner/Admin read-only on all org projects + explicit matrix rows; writes to settings/environments/wallets/policy need the PM role); **governance settings PM-only** — self-approval option, run-approver list, "Require human approval"; listed Developers approve/reject runs only (confirmed 3 Dec; S-DEC2 §2); one run approval only (OQ-20); deployment re-check failure → Failed "Blocked before signing" (OQ-32); delete = tombstone of an archived project (OQ-25) [Gate1, 2026-12-03].

## Decision

### 1. One permission service, default-deny (IMP-S-037, IMP-C-005)
1.1 M5 provides one service used by the API guard **and** by workers:
```ts
type Actor = { kind: 'user'; userId: string } | { kind: 'system'; job: string }
type Resource = { type: ResourceType; id: string; organizationId: string; projectId?: string }
type DenyReason = 'NOT_AUTHENTICATED' | 'EMAIL_NOT_VERIFIED' | 'NOT_ORG_MEMBER' | 'NOT_PROJECT_MEMBER'
  | 'ROLE_INSUFFICIENT' | 'NOT_ON_APPROVER_LIST' | 'SELF_APPROVAL_DISABLED' | 'PROJECT_ARCHIVED'
  | 'OWNER_PROTECTED' | 'OWNER_MUST_TRANSFER' | 'SOLE_PM' | 'SYSTEM_ACTION_NOT_ALLOWED'
  | 'PROJECT_NOT_FOUND'   // tombstoned (deleted) project, or not visible to the actor → 404
type Decision = { allowed: true; isSelfApproval?: boolean } | { allowed: false; reason: DenyReason }

can(actor: Actor, action: PermissionAction, resource: Resource,
    attrs?: { runInitiatorUserId?: string | null; targetUserId?: string }): Promise<Decision>
assertCan(...same): Promise<{ isSelfApproval?: boolean }>   // throws ForbiddenError(reason)
```
1.2 "Denied" is a value, not an exception, in `can()`. Infrastructure failures throw. **A failure to decide is a denial.**
1.3 `PermissionAction` is a closed string union in `packages/contracts`, one entry per Permissions-and-RBAC row plus the Dec-2026 rows, each with a flag `mutatesProject: boolean`. Examples: `org.manage`, `org.github.manage`, `org.member.remove`, `org.transferOwnership`, `org.delete`, `org.leave`, `project.create`, `project.view`, `project.member.manage`, `project.settings.edit`, `environment.edit`, `wallet.manage`, `policy.edit`, `policy.requireHumanApproval.edit`, `project.selfApproval.edit`, `project.approverList.edit`, `pipeline.configure`, `buildVariable.manage`, `run.start`, `run.cancel`, `run.rerun`, `run.approve`, `finding.acknowledge`, `deployment.request`, `watcher.manage`, `alertRule.manage`, `alert.handle`, `project.archive`, `project.restore`, `project.delete`, `audit.view`.
1.4 A global Nest guard **refuses every route that has neither `@Requires(action, resourceResolver)` nor `@Public(reason)`**. A test lists all routes and fails on an unmarked one.
1.5 **Roles are read live** on every check (never from the session or a cache), so removal and role changes take effect on the next request.
1.6 Split of rules: `can()` checks identity, membership, fixed role, the approver list, self-approval, archived state and organization-ownership rules. The **owning module** checks business state (run is Pending Approval, branch is `main`, policy not Blocked, deployment Pending/Unknown) and passes facts M5 cannot know as `attrs`. M5 never imports M1–M4 data, so there is no circular dependency.
1.7 HTTP mapping (details in ADR-007 and Error-Codes.md): if the resource is in an organization/project the actor does not belong to → **404** (existence not revealed); member with a deny reason → **403** with the reason code; `PROJECT_ARCHIVED` → 409.

### 2. Org Owner/Admin scope — "Yes*" option C (IMP-S-039, IMP-C-008 part)
2.1 Org Owner and Admin may **read** every project in their organization (runs, findings, deployments, monitoring, settings shown read-only), without a project role.
2.2 They also hold the explicit matrix rows: manage organization/members/org roles, connect/manage GitHub, create projects, invite project members and set project roles, archive/restore, view audit.
2.3 **Writes** to project settings, environments, wallets and release policy need the **PM role** in that project. An Owner/Admin can give themselves PM through "set project roles"; that role change is audited. The Owner/Admin who creates a project becomes its PM (Decision A, 2026-11-19).
2.4 Org roles **never** satisfy `run.approve` (FR-M4-046), `finding.acknowledge`, `run.start` or `deployment.request`.
2.5 Org Member: only projects where they hold a project role.

### 3. Governance settings and approval (IMP-C-006)
3.1 `project.selfApproval.edit`, `project.approverList.edit` and `policy.requireHumanApproval.edit` → **PM only**. Not Owner/Admin (unless they are PM), not listed Developers.
3.2 Storage: the run-approver list (`project_run_approvers`) and the self-approval option (`projects.allow_self_approval`, default off) are **M5 data**. "Require human approval" lives in **M4's versioned release policy** (so evidence can say "policy version N", FR-M4-048); M4 asks `can()` before saving a change to it.
3.3 `run.approve` (covers approve **and** reject — one decision per run): allowed if the actor is the project's PM, or a Developer on the run-approver list (`NOT_ON_APPROVER_LIST` otherwise). If `attrs.runInitiatorUserId` equals the actor and self-approval is off → `SELF_APPROVAL_DISABLED`. If allowed and it is the initiator, the decision returns `isSelfApproval: true`, which M4 records and audits as "self-approval used" (BR-021, OQ-38).
3.4 Run initiator (PROPOSED interpretation): manual run → the user who started it; push run → the ChainOps user matched by the pusher's email (OQ-28 matching); no match → `null` (no self-approval case).
3.5 Removing a Developer from the project removes them from the approver list in the same M5 transaction (ADR-027 / IMP-C-038).
3.6 System approval (Approved + System, Local only) is set by M4 under its own rules (ADR-022), as `{kind:'system'}`; `can()` allows only listed system actions for the system actor (`SYSTEM_ACTION_NOT_ALLOWED` otherwise).

### 4. Organization rules — BR-024 (IMP-C-008)
4.1 `org.delete`, `org.transferOwnership` → Owner only.
4.2 `org.member.remove` → Owner/Admin; target is the Owner → `OWNER_PROTECTED`.
4.3 `org.leave` by the Owner → `OWNER_MUST_TRANSFER`.
4.4 Removing a person who is the **only PM** of any project → `SOLE_PM`. This is an M5 command invariant checked inside the removal transaction (it needs a row lock), and also returned by `can()` when `attrs.targetUserId` is given.
4.5 Database backstop: a partial unique index allowing at most one Owner membership per organization (ADR-004 conventions).
4.6 Business refusals (org delete while a deployment is Pending/Unknown) are in ADR-024.

### 5. Archived projects are read-only (IMP-C-007)
5.1 `can()` refuses every action with `mutatesProject: true` on an archived project with `PROJECT_ARCHIVED`. Exceptions: reads, `project.restore`, `project.delete` (which requires the archived state, OQ-25), and listed system cleanup actions.
5.2 M5 exports `assertProjectActiveInTx(tx, projectId)`, which takes `SELECT … FOR SHARE` on the project row. Writes that start long work call it **inside their transaction**: run start, deployment attempt creation, approval decision, alert-rule enable, watcher resume, and the signer (ADR-017). Archive takes `FOR UPDATE` on the same row, so archive and a new deployment cannot race.
5.3 M5 exports `projects.getLifecycle(ctx, projectId) → 'active' | 'archived' | 'deleted'` for lifecycle reads. Webhook push admission calls `assertProjectActiveInTx(tx, ctx, projectId)` in its write transaction, so it holds the project row lock through run creation. An archived push is stored as ignored "Project archived" (ADR-018).

### 6. Job re-checks (IMP-C-009)
6.0 Mechanics: every handler starts with `permissions.forJob(payload)` (ADR-008 rule 24), a thin wrapper over `can()` that reloads memberships, re-checks the job's action for its actor (a user, or the documented system action for `kind: 'system'`), checks project lifecycle and verifies payload IDs belong to `payload.projectId`. The rules below say **which actor and when**.
6.1 Rule: a job whose payload carries `actorUserId` and that leads to a **protected effect** must call `can()` for that actor **again immediately before the effect** (not only at handler start).
6.2 Mandatory now: M2 deployment submit → `can(user, 'deployment.request', environment)` plus `assertProjectActiveInTx`, before `signTransaction`. Failure ends the attempt as **Failed "Blocked before signing"** (OQ-32).
6.3 Not re-checked against a user: run execution runs as `{kind:'system', job:'run.execute'}` (the starter was checked when the run was accepted; archive cancels it, BR-023); other system jobs (polling, alert evaluation, notification delivery, sweeper, wallet generation) run as `{kind:'system'}` and check only project lifecycle where relevant.
6.4 Job payloads carry IDs and `actorUserId`, never roles or decisions (ADR-008 owns payload mechanics).

### 7. Project scoping on every query (IMP-S-038)
7.1 The guard resolves a `ProjectScope { organizationId, projectId }` (or `OrgScope`) from the route and the actor. Every repository function of every module takes the scope and includes it in every `WHERE`.
7.2 Linked IDs in a request are checked to belong to the same project (artifact → run → project; environment → project; wallet → environment). A mismatch is treated as not found (404).
7.3 Workers build the scope from the job's IDs and the same rules.
7.4 PostgreSQL row-level security is LATER (trigger: a cross-tenant bug found in review, or hosted sign-up opening to `open`).

## Accepts
IMP-S-037, IMP-S-038, IMP-S-039, IMP-C-005, IMP-C-006, IMP-C-007, IMP-C-008, IMP-C-009

## Options considered
- `can()` knows all business state (M5 reads M1/M4 tables → circular dependency); per-module role checks (five drifting copies of the matrix).
- Yes* A (literal matrix: Owner/Admin write wallets and policy in every project — widens access to deployer wallets, contradicts "org roles do not grant PM rights"); Yes* B (no oversight reads) [Gate1 OQ-19 chose C].
- All governance settings in M5 (breaks policy-version evidence) or all in M4 (M4 must track membership changes).
- Archive check in each module (forgotten somewhere); DB triggers (logic hidden from app and AI agents).
- Re-check in every job (wasted queries for system polling); never re-check (violates FR-M2-022).
- RLS now (session variables + pooled connections add complexity); controller-only checks (forgotten in workers).

## Consequences
- Positive: one source of truth; missing checks fail a test; every write by an Owner/Admin in a project is an attributable PM action.
- Negative: one membership lookup per request; every repository function carries a scope parameter.
- Follow-ups: Permission-Catalogue.md (Phase 3) with every action × role × condition; RLS (LATER).

## Security notes
- Residual: a new query that forgets the scope until review or the ID-swap test catches it; a push-run initiator matched by email could differ from the real pusher (only matters with self-approval on).
- Refused approval attempts are audited (IMP-C-012, ADR-028).

## Verification
- Route-enumeration test (no unmarked route).
- Table-driven test of `can()` for every action × role × condition in the catalogue, including: Developer not on list → `NOT_ON_APPROVER_LIST`; initiator with self-approval off → `SELF_APPROVAL_DISABLED`; Owner/Admin edit environment without PM → `ROLE_INSUFFICIENT`; Owner/Admin toggle "Require human approval" → refused; Admin removes Owner → `OWNER_PROTECTED`; archived project write → `PROJECT_ARCHIVED`.
- "ID swap" test per endpoint: swap an ID for one from another org/project → 404, no effect (Security-Architecture verification).
- Race test: archive and deployment start at the same time → exactly one wins.
- Job test: actor removed from project after "Deploy now" → attempt Failed "Blocked before signing", signer never called.

## Sources
No library facts beyond those in ADR-002 (NestJS guards and DI). Requirement sources: S-REQ `01-Requirements/Permissions-and-RBAC.md`, `Business-Rules.md` (BR-021…024), `04-Architecture/Security-Architecture.md` (read 2026-12-03).
