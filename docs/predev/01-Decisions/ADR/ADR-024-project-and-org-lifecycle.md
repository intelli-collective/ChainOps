# ADR-024 — Project and organization lifecycle: archive orchestration, delete tombstones

## Status
Accepted (owner, 2026-12-03, Gate 1), with PROPOSED (default) parts for Gate 2:
- L1. Organization delete also destroys the wallet keys of every project in it (rule 4.5).
- L2. ChainOps does not call GitHub to uninstall the App on organization delete; it removes its own link and tells the Owner to uninstall (rule 4.4).
- L3. A deleted project can't be restored in the app (rule 3.6).
- L4. The first run's commit is resolved by the run job at checkout start, not before the creation transaction (rule 6.3).
- L5. Webhook deliveries for a deleted project are logged "Project deleted" (rule 2.4 table).

## Context
Terms used here:
- **Archive**: make a project read-only without deleting anything (BR-023).
- **Restore**: undo archive.
- **Tombstone**: a "deleted" marker (`deleted_at`) on a row. The row and its history stay in the database, but every normal read hides it.
- **Crypto-shred**: destroy encrypted key material so it can never be decrypted again.
- **Lifecycle check**: `assertProjectActiveInTx(tx, projectId)` from M5 (ADR-020) — takes a shared row lock on the project and refuses if archived or deleted.

Requirements and decisions:
- Archive/restore by PM, Org Owner or Org Admin; refused while any deployment attempt is Pending or Unknown; watchers pause ("Project archived"), alert rules stop, queued/running runs cancelled, pushes start no runs, pending approvals can't be decided, no deployments start, existing alerts keep their state; restore resumes watchers from checkpoints (BR-023, FR-M5-090, FR-M5-091, DEC-M5-013, OD-01; master prompt §1.3 "2 Dec 2026").
- Organization: one Owner; only the Owner transfers ownership or deletes the organization (typed confirmation); the previous Owner stays Admin; the Owner can't leave before transferring (BR-024, FR-M5-092, DEC-M5-014, OD-02).
- Runs, artifacts, attempts, Registry and audit are kept (BR-003, BR-011, BR-012; invariant "Runs/artifacts/attempt history retained").
- Owner decisions: [Gate1 OQ-25, 2026-12-03] project delete = tombstone of an archived project; org delete refused while any deployment is Pending/Unknown, otherwise auto-archives every project, then tombstones the org and removes the GitHub link. RCR-07 and RCR-08 accepted (FR-M5-092 and FR-M5-011/049/050 wording changes).
- Project creation: creator becomes PM (DEC-M5-002/007); release branch `main` must exist [Gate1 OQ-27]; default policy v1 [Gate1 OQ-22].

## Decision

### 1. Project lifecycle values
1.1. A project is **Active**, **Archived** (`archived_at` set) or **Deleted** (`deleted_at` set; only possible when Archived). Storage follows ADR-005 rules 21–23: `archived_at`/`archived_by_user_id` on the project; tombstone fields only on the project and organization rows; no generic soft-delete column anywhere.
1.2. Allowed moves: Active → Archived (archive); Archived → Active (restore); Archived → Deleted (delete). Nothing leaves Deleted (L3).

### 2. Archive and restore orchestration (routine, [Gate1 routine, IMP-C-036])
2.1. **Archive is one M5 command in one transaction**:
1. Permission `project.archive` (PM, Org Owner, Org Admin) (ADR-020).
2. Lock the project row (`SELECT … FOR UPDATE`).
3. Ask M2: `m2.deployments.hasPendingOrUnknownAttempts(tx, projectId)`. If true → refuse with `ARCHIVE_BLOCKED_DEPLOYMENT_IN_FLIGHT` and the list of attempts. Nothing changes.
4. Set `archived_at`, `archived_by_user_id` (ADR-005 rule 22).
5. M1 in-transaction hook `m1.runs.cancelQueuedForArchiveInTx(tx, projectId)`: every Queued run gets outcome **Cancelled** (compare-and-set on status Queued), audit `m1.run.cancelled` with reason `project_archived`.
6. Audit `m5.project.archived`.
7. Enqueue, inside the same transaction, one job per consumer (a domain event is a named queue, ADR-002 Tier 2): `m1.cancel-runs-for-archive` and `m3.pause-watchers-for-archive` (names per ADR-008 style; binding list in Phase 3).
2.2. The race with a new deployment is closed because M2's attempt creation calls the lifecycle check (shared lock) in its own transaction (ADR-025 rule 2). Archive's exclusive lock waits for it, then sees the new Pending attempt and refuses.
2.3. Side effects that call Docker or change long-running loops run **after commit** in job handlers, so the archive transaction never waits on Docker.
2.4. **Who enforces what** (archive orchestration table):

| Rule (BR-023 / FR-M5-090/091) | Enforced by | How |
|---|---|---|
| Refuse archive while any attempt is Pending or Unknown | M5 (asks M2) | Rule 2.1 step 3, inside the locked transaction |
| Refuse organization delete while any attempt in the org is Pending or Unknown | M5 (asks M2) | Same check per project, rule 4.2 |
| Queued runs cancelled | M1 | In-transaction hook, rule 2.1 step 5 |
| Running runs cancelled | M1 | `m1.cancel-runs-for-archive` handler: same kill path as a user cancel; Cleanup always runs; outcome Cancelled (ADR-026) |
| Pushes start no runs | M1 | Webhook ingress calls `assertProjectActiveInTx(tx, ctx, projectId)` through M5 C-002; delivery logged "Project archived" (or "Project deleted", L5); no run created |
| Manual runs and re-runs refused | M5 permission guard | `can()` refuses mutating actions with `PROJECT_ARCHIVED` (ADR-020) |
| Watchers pause with reason "Project archived" | M3 | `m3.pause-watchers-for-archive` handler; loops also skip archived projects (ADR-023) |
| Alert rules stop evaluating | M3 | Evaluator skips archived projects; `enabled` flags untouched; existing alerts keep their state |
| Pending approvals can't be decided | M4 | `decideRun` lifecycle check → `PROJECT_ARCHIVED`; state unchanged (ADR-022) |
| No deployments start | M2 | `can()` + lifecycle check on "Deploy now"; pre-sign re-check in the submit job (ADR-025) |
| Settings, environments, wallets, policy, build variables read-only | M5 permission guard | `can()` refuses mutating actions (ADR-020) |
| Restore resumes watchers from checkpoints | M3 | `m3.resume-watchers-for-restore` handler resumes **only** watchers paused with reason "Project archived" |
| Restore re-enables rules, runs and deployments | All, automatically | The archived flag is cleared; the same checks now pass. Cancelled runs stay Cancelled |
| Project delete hides everything | M5 project context | Every project-scoped read and `can()` treat a Deleted project as not found (`PROJECT_NOT_FOUND`) |
| Project delete destroys wallet keys | M1 | In-transaction hook, rule 3.4 |
| Org delete removes GitHub link | M1 | In-transaction hook, rule 4.4 |

2.5. **Restore** is one M5 command: permission `project.restore` (PM, Org Owner, Org Admin) → lock → clear `archived_at` → audit `m5.project.restored` → enqueue `m3.resume-watchers-for-restore` in the same transaction.

### 3. Project delete (DECIDED [Gate1 OQ-25], RCR-08)
3.1. Only an **Archived** project can be deleted. Who: PM, Org Owner or Org Admin. Typed confirmation: the user types the project name.
3.2. One M5 transaction: lock → check Archived (else `PROJECT_NOT_ARCHIVED`) → set the tombstone fields `deleted_at`, `deleted_by_user_id` on the project row only (ADR-005 rule 23) → M1 key hook (rule 3.4) → audit `m5.project.deleted`.
3.3. After delete, the project disappears from every list and read (rule 2.4). **Nothing else is removed**: runs, artifacts and their files, attempts, Registry entries, events, alerts and audit stay in the database. Watchers stay Paused.
3.4. **Wallet keys are destroyed** (crypto-shred): `m1.wallets.destroyKeysForProjectInTx(tx, projectId)` deletes the encrypted private-key material of every wallet of the project (active and retired). Wallet addresses stay for history.
3.5. The audit trail keeps referring to the project. PROPOSED (default): org Owner/Admin see those audit entries with the project name marked "(deleted)".
3.6. PROPOSED (default, L3): no in-app restore of a deleted project.

### 4. Organization delete and ownership transfer (DECIDED [Gate1 OQ-25], RCR-07)
4.1. Only the **Owner** can delete the organization, with typed confirmation (organization name).
4.2. One M5 transaction: lock the organization and all its project rows → for each project ask M2 `hasPendingOrUnknownAttempts`; **if any is true, refuse** (`ORG_DELETE_BLOCKED_DEPLOYMENT_IN_FLIGHT`, with the projects listed) and change nothing.
4.3. Otherwise, in the same transaction: **archive every project** that is not yet archived (rule 2.1 steps 4–7, audit actor = Owner, cause `org_deleted`) → set the organization's tombstone fields (`deleted_at`, `deleted_by_user_id`) → leave org and project membership rows unchanged — the org tombstone makes them unusable, because `can()` treats a deleted organization as not found (ADR-029 R-01) and set every Pending invitation to Revoked → audit `m5.org.deleted`.
4.4. M1 in-transaction hook removes the organization's GitHub installation link (installation and repository records marked Disconnected and unlinked). PROPOSED (default, L2): ChainOps does not call GitHub to uninstall the App; the confirmation screen tells the Owner to uninstall it on GitHub.
4.5. PROPOSED (default, L1): wallet keys of every project in the organization are destroyed, as in rule 3.4.
4.6. Result: the organization and its projects are unreachable in the app; their history is kept (RCR-07).
4.7. **Ownership transfer** is M5-internal: one transaction, new Owner gets role Owner, previous Owner becomes Admin, audit `m5.org.ownership_transferred`. A database backstop allows exactly one Owner per organization (ADR-020). No other module is affected.

### 5. Organization rules that touch other modules
5.1. The Owner can't leave before transferring ownership (`OWNER_MUST_TRANSFER`); an Admin can't remove the Owner (`OWNER_PROTECTED`); the sole PM of a project can't be removed (`SOLE_PM`). Enforcement is in M5 commands and `can()` (ADR-020). Member-removal effects on approver lists and recipients are in ADR-027.

### 6. Project creation atomicity (routine, [Gate1 routine, IMP-C-039])
6.1. The wizard collects all steps in the browser. Step validation uses M1 read/validate calls with no writes (`m1.repositories.listGranted`, `m1.pipelineConfigs.validate`, and the `main`-exists check [Gate1 OQ-27]). Amended by the lead, 13 Dec 2026 (#156): listing granted repositories also refreshes M1's private `pipeline.granted_repositories` table, which gives a repository its `repositoryId` before a project exists. It stores no project data.
6.2. One M5 command `createProject(ctx, {details, repository, pipelineConfig, invitations[], requestKey})` runs **one transaction**: create project → creator becomes PM → `m1.repositories.linkInTx` → `m1.pipelineConfigs.createInitialInTx` (config v1) → `m4.policies.createDefaultInTx` (policy v1, ADR-022 rule 5.3) → invitations (ADR-027) → `m1.runs.createFirstRunInTx` (branch `main`, trigger Manual, triggered by the creator) → enqueue the run-execution job (`m1.execute-run`, ADR-008) → audit `m5.project.created` and `m1.run.started_manually`. Either the whole project exists with its first run queued, or nothing exists.
6.3. PROPOSED (default, L4): the first run's commit SHA is resolved by the run job at checkout start ("latest `main` at start") and recorded then. If GitHub fails at that point the run ends Execution error; the project still exists.
6.4. Idempotency: `requestKey` unique per user (ADR-007 Idempotency-Key).

## Accepts
IMP-M5-002, IMP-M5-003, IMP-C-036, IMP-C-037, IMP-C-039

## Options considered
- Archive as one synchronous transaction that also stops containers: holds a database transaction open during Docker calls. Not chosen.
- Archive as a flag plus purely asynchronous reactions: a window where queued runs could start. Not chosen.
- Each module checks `archived_at` itself: will be forgotten somewhere. Not chosen; `can()` + lifecycle check centralise it.
- Hard delete with cascade (project or organization): contradicts immutable history and breaks audit links. Rejected (OQ-25).
- Remove Delete from MVP: needs an RCR and leaves M5.4.F03 blocked. Not chosen.
- Keep keys after delete: leaves usable keys for an unreachable project. Not chosen.
- Separate wizard calls that persist per step: half-created projects. Not chosen.

## Consequences
- Positive: one place decides archive; every module's work stops through checks it already makes; history is never lost.
- Negative: storage is never freed in MVP (artifact files, events). The archive refusal can block an organization delete until reconciliation finishes.
- FR-M5-092 wording changes (RCR-07): "removes its projects" becomes "archives its projects and makes them unreachable". GAP-M5-008 copy ("records may disappear") must change.
- Follow-ups (LATER): LATER-M5-011 audit retention; operator-only purge procedure (not in MVP); LATER-M5-007 integration screens.

## Security notes
- Key destruction is permanent and in the same transaction as the tombstone. Residual risk: encrypted key material remains in database backups until those backups expire (ADR-012 backup retention). Accepted: the backups are encrypted and access-controlled, and keys are for test networks only.
- Deleted projects return `PROJECT_NOT_FOUND`, not "forbidden", so their existence isn't revealed.
- Lock order is always organization → project → module rows, to avoid deadlocks between archive, org delete and attempt creation.

## Verification
- Integration test: archive with a Pending attempt → refused, nothing changes; archive racing with "Deploy now" → exactly one wins.
- Test: archive cancels a Queued run in the same transaction and a Running run through the handler; Cleanup runs.
- Test: watchers paused by a user stay Paused after restore; "Project archived" ones resume.
- Test: delete of an Active project → `PROJECT_NOT_ARCHIVED`; after delete every project read returns not found and the key ciphertext is gone.
- Test: org delete with one project holding an Unknown attempt → refused; otherwise all projects archived, memberships removed, invitations Revoked, GitHub link removed.
- Test: wizard failure in any step leaves no project row.
- AC mapping: AC-M5.4.F03-A1…A4, AC-M5.3.F03-A1.

## Sources
- No new library facts. PostgreSQL row locks (`FOR UPDATE`, `FOR SHARE`) per ADR-004/ADR-006.
- Discovery: `discovery/P1-Modules.md` IMP-M5-002, IMP-M5-003; `discovery/P1-Contracts.md` IMP-C-007, IMP-C-036, IMP-C-037, IMP-C-039.
