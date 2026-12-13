# Permission Catalogue

**Purpose:** the complete list of actions that M5's permission service decides, with who may do each one, under which conditions, and which refusal reason is returned. Every HTTP handler carries exactly one `@Requires('<action code>')` or `@Public()` (ADR-002 rule 10, ADR-020 rule 1.4), and every job handler calls `permissions.forJob(payload, <action>)` (ADR-008 rule 24).
**Scope:** every row of S-REQ `01-Requirements/Permissions-and-RBAC.md` (including the Dec-2026 rows), the Gate 1 decisions (OQ-19 Yes* option C; governance settings PM-only; OQ-25 delete; OQ-31 build variables; OQ-36 invitations; OQ-37 report), and the system actions used by background jobs.
**Read with:** ADR-020 (rules of the service), ADR-022 (approval rules), ADR-024 (archive, delete, org rules), ADR-027 (member removal, hide vs disable), `contracts.d.ts` (`PermissionAction`, `SystemAction`, `PermissionDenyReason`, `PermissionService`), `Error-Codes.md` §3.1.

Terms used here:
- **Action code**: the stable string passed to `can()` and `@Requires()`. Closed list = the `PermissionAction` union.
- **Yes\* (option C)**: Org Owner and Admin may **read** every project in their organization and hold the explicit matrix rows below; they **write** project settings, environments, wallets and policy **only if they also hold the PM role** in that project (Gate1 OQ-19; ADR-020 rule 2).
- **Run-approver list**: per-project list of Developers who may approve or reject runs; edited by the PM only (ADR-020 rule 3).
- **mutatesProject**: the action changes project data, so it is refused on an archived project with `PROJECT_ARCHIVED` (ADR-020 rule 5.1).
- **Business check**: a state condition the **owning module** checks after `can()` allows (ADR-020 rule 1.6). M5 never reads M1–M4 tables.

Labels: **DECIDED** (S-REQ matrix, ADR, Gate 1) · **PROPOSED** (added here; Gate 2 confirms) · **ASSUMPTION** (what changes if wrong).

---

## 1. Conditions used in the tables

| ID | Condition | Checked by | Refusal |
|---|---|---|---|
| K1 | Actor is signed in (session valid) | M5 guard | `NOT_AUTHENTICATED` → 401 |
| K2 | E-mail verified when the install requires it | M5 `can()` | `EMAIL_NOT_VERIFIED` → 403 |
| K3 | Actor is a member of the organization | M5 `can()` | `NOT_ORG_MEMBER` → **404** |
| K4 | Actor has a project role, **or** is Org Owner/Admin and the action is a read or an explicit Owner/Admin row (Yes\* C) | M5 `can()` | `NOT_PROJECT_MEMBER` → **404** |
| K5 | Actor's role is in the allowed set for the action | M5 `can()` | `ROLE_INSUFFICIENT` → 403 |
| K6 | **Archived**: project not archived (for `mutatesProject` actions) | M5 `can()` + `assertProjectActiveInTx` in the writing transaction | `PROJECT_ARCHIVED` → 409 |
| K7 | **Tombstoned**: project/org not deleted | M5 `can()` and every project-scoped read | `PROJECT_NOT_FOUND` → **404** |
| K8 | **Approver list**: Developer must be on the project's run-approver list | M5 `can()` | `NOT_ON_APPROVER_LIST` → 403 |
| K9 | **Self-approval option**: if actor = run initiator (`attrs.runInitiatorUserId`), the project's self-approval option must be on | M5 `can()`; allowed result carries `isSelfApproval: true` | `SELF_APPROVAL_DISABLED` → 403 |
| K10 | **Sole PM**: the action must not leave any project without a PM (`attrs.targetUserId`) | M5 command, inside the transaction with a row lock; also `can()` | `SOLE_PM` → 409 |
| K11 | **Owner protected**: target is not the Org Owner | M5 `can()` | `OWNER_PROTECTED` → 403 |
| K12 | **Owner must transfer**: actor is not the Owner | M5 `can()` | `OWNER_MUST_TRANSFER` → 403 |
| K13 | **Release branch**: run branch is `main` | Owning module (M4 decision, M4 gate, M2 preflight, signer) | `M4_NOT_RELEASE_BRANCH` / gate `NOT_RELEASE_BRANCH` → 409 |
| K14 | **Archived required**: project must be archived | M5 delete command | `M5_PROJECT_NOT_ARCHIVED` → 409 |
| K15 | **No deployment in flight**: no attempt Pending or Unknown (project, or any project in the org) | M5 command asks M2 (`hasPendingOrUnknownAttemptsInTx`) | `M5_ARCHIVE_BLOCKED_DEPLOYMENT_IN_FLIGHT` / `M5_ORG_DELETE_BLOCKED_DEPLOYMENT_IN_FLIGHT` → 409 |
| K16 | **Typed confirmation** matches the name | M5 command | `M5_CONFIRMATION_TEXT_MISMATCH` → 400 |
| K17 | **System action list**: system component may perform this system action (§4) | M5 `can()` | `SYSTEM_ACTION_NOT_ALLOWED` (job fails, no retry) |

Order of evaluation in `can()`: K1 → K2 → K7 → K3 → K4 → K5 → K8 → K9 → K11/K12/K10 → K6. The first failing check is the reason returned. (PROPOSED order: membership before archive, so outsiders always get 404.)

Roles in the tables: **O** = Org Owner, **A** = Org Admin, **M** = Org Member (no project role), **PM** = project PM, **Dev** = project Developer, **LDev** = Developer on the run-approver list. "R" = read-only allowed (Yes\* C). Org roles and project roles add up: an Admin who is also PM of project P has both columns' rights in P.

---

## 2. User actions — organization scope

| # | Action code | What it covers | O | A | M | PM | Dev | mutatesProject | Conditions | Refusal reasons | Source |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `org.view` | See the organization, its member list and the project list (each user sees projects they may read) | ✔ | ✔ | ✔ | (via org membership) | (via org membership) | no | K1–K3 | `NOT_ORG_MEMBER` | PROPOSED (implied by FR-M5 org screens) |
| 2 | `org.manage` | Edit organization settings; invite org members; set org roles (Admin/Member); resend/revoke org invitations | ✔ | ✔ | ✘ | ✘ | ✘ | no | K1–K3, K5; Owner role only via transfer (#6); Admin can't change the Owner (K11) | `ROLE_INSUFFICIENT`, `OWNER_PROTECTED` | DECIDED matrix row "Manage organization/members/org roles"; ADR-027 r2 |
| 3 | `org.github.manage` | Connect, reconnect or manage the GitHub installation; see installation details | ✔ | ✔ | ✘ | ✘ | ✘ | no | K1–K3, K5 | `ROLE_INSUFFICIENT` | DECIDED matrix "Connect/manage GitHub" |
| 4 | `org.member.remove` | Remove a person from the organization (ends all their project memberships) | ✔ | ✔ (not the Owner) | ✘ | ✘ | ✘ | no | K5; K11 target ≠ Owner; K10 target not the sole PM of any project | `ROLE_INSUFFICIENT`, `OWNER_PROTECTED`, `SOLE_PM` | DECIDED matrix (OD-02), BR-024, ADR-020 r4.2/4.4, ADR-027 r4.3 |
| 5 | `org.leave` | Leave the organization oneself | ✘ (must transfer) | ✔ | ✔ | (via org role) | (via org role) | no | K12; K10 actor not the sole PM of any project | `OWNER_MUST_TRANSFER`, `SOLE_PM` | DECIDED BR-024, ADR-020 r4.3 |
| 6 | `org.transferOwnership` | Make another member the Owner; previous Owner becomes Admin | ✔ | ✘ | ✘ | ✘ | ✘ | no | K5; target is a current org member (ASSUMPTION) | `ROLE_INSUFFICIENT`, `M5_TRANSFER_TARGET_INVALID` | DECIDED matrix (OD-02), ADR-024 r4.7 |
| 7 | `org.delete` | Delete the organization (tombstone; auto-archives projects; revokes invitations; removes GitHub link) | ✔ | ✘ | ✘ | ✘ | ✘ | no | K5; K15 (no Pending/Unknown attempt in any project); K16 org name | `ROLE_INSUFFICIENT`, `M5_ORG_DELETE_BLOCKED_DEPLOYMENT_IN_FLIGHT`, `M5_CONFIRMATION_TEXT_MISMATCH` | DECIDED matrix (OD-02), Gate1 OQ-25, ADR-024 r4 |
| 8 | `project.create` | Run the project-creation wizard; creator becomes PM | ✔ | ✔ | ✘ | ✘ | ✘ | no | K5; GitHub connected; repo has `main` (business, M1) | `ROLE_INSUFFICIENT`, `M1_GITHUB_NOT_CONNECTED`, `M1_RELEASE_BRANCH_MISSING` | DECIDED matrix "Create projects"; Decision A 2026-11-19; Gate1 OQ-27 |
| 9 | `audit.view` | View audit entries (org-wide for O/A; one project for PM) | ✔ (org) | ✔ (org) | ✘ | ✔ (own project) | ✘ | no | K5; project scope for PM; deleted projects shown as "(deleted)" to O/A (ADR-024 r3.5) | `ROLE_INSUFFICIENT` | DECIDED matrix "View audit" |

## 3. User actions — project scope

| # | Action code | What it covers | O | A | M | PM | Dev | mutatesProject | Conditions | Refusal reasons | Source |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 10 | `project.view` | Read runs, stages, logs, artifacts, findings, scans, approvals, deployments, Registry, monitoring, events (incl. CSV export), alerts, settings (read-only view), dashboard, **release report view and HTML/JSON export** | R | R | only assigned projects (= has a project role) | ✔ | ✔ | no | K1–K4, K7 | `NOT_PROJECT_MEMBER` (404), `PROJECT_NOT_FOUND` (404) | DECIDED matrix "View runs/findings/deployments/monitoring" Yes\*; Gate1 OQ-19 C; OQ-37 "any project member" |
| 11 | `project.member.manage` | Invite project members; set project roles (PM/Developer); remove project members; resend/revoke project invitations | ✔ | ✔ | ✘ | ✔ | ✘ | yes | K5, K6; K10 on remove or PM→Developer of the last PM | `ROLE_INSUFFICIENT`, `PROJECT_ARCHIVED`, `SOLE_PM` | DECIDED matrix "Invite project members/set project roles"; removal = ASSUMPTION (same row); ADR-027 r4 |
| 12 | `project.settings.edit` | General project settings (name, description) | R (✘ write unless PM) | R (✘ unless PM) | ✘ | ✔ | ✘ | yes | K5, K6 | `ROLE_INSUFFICIENT`, `PROJECT_ARCHIVED` | DECIDED matrix "Project settings…" Yes\* + Gate1 OQ-19 C |
| 13 | `environment.edit` | Create/edit environments, Test connection, watcher auto-start setting, explorer URL, RPC URL (write-only) | R | R | ✘ | ✔ | ✘ | yes | K5, K6; SSRF/chain checks (business, M1) | `ROLE_INSUFFICIENT`, `PROJECT_ARCHIVED`, `M1_ENVIRONMENT_RPC_URL_REJECTED`, `M1_ENVIRONMENT_WRONG_CHAIN` | DECIDED matrix row; OQ-19 C |
| 14 | `wallet.manage` | Replace the Sepolia deployer key (balance view is `project.view`) | R | R | ✘ | ✔ | ✘ | yes | K5, K6; Sepolia only; no Pending/Unknown attempt on that wallet (business, M1 asks M2) | `ROLE_INSUFFICIENT`, `PROJECT_ARCHIVED`, `M1_KEY_REPLACEMENT_BLOCKED`, `M1_KEY_REPLACEMENT_NOT_AVAILABLE` | DECIDED matrix row; Gate1 OQ-29; ADR-025 r9 |
| 15 | `policy.edit` | Edit release-policy rules (saves a new version; optional reevaluation of pending runs) | R | R | ✘ | ✔ | ✘ | yes | K5, K6. If the save changes "Require human approval", `policy.requireHumanApproval.edit` is checked too | `ROLE_INSUFFICIENT`, `PROJECT_ARCHIVED`, `M4_POLICY_VERSION_CONFLICT` | DECIDED matrix row; OQ-19 C; ADR-022 r5 |
| 16 | `policy.requireHumanApproval.edit` | Toggle "Require human approval" (Local Hardhat only) — **governance setting** | R | R | ✘ | ✔ | ✘ (also not listed Developers) | yes | K5, K6 | `ROLE_INSUFFICIENT`, `PROJECT_ARCHIVED` | DECIDED matrix Dec-2026 row (RC-04); Gate1 governance PM-only (3 Dec) |
| 17 | `project.selfApproval.edit` | Toggle the project's "Allow self-approval" option (default off) — **governance setting** | R | R | ✘ | ✔ | ✘ (also not listed Developers) | yes | K5, K6 | `ROLE_INSUFFICIENT`, `PROJECT_ARCHIVED` | DECIDED matrix (RC-01); BR-021; Gate1 PM-only |
| 18 | `project.approverList.edit` | Add/remove Developers on the run-approver list — **governance setting** | R | R | ✘ | ✔ | ✘ (also not listed Developers) | yes | K5, K6; listed users must be current project Developers (business) | `ROLE_INSUFFICIENT`, `PROJECT_ARCHIVED`, `M5_APPROVER_NOT_DEVELOPER` | DECIDED matrix (RC-02); Gate1 PM-only |
| 19 | `pipeline.configure` | Edit pipeline configuration (saves a new version) | R | R | ✘ | ✔ | ✔ | yes | K5, K6 | `ROLE_INSUFFICIENT`, `PROJECT_ARCHIVED`, `M1_CONFIG_VERSION_CONFLICT` | DECIDED matrix "Pipeline configuration" (O/A = No → read-only via Yes\* C) |
| 20 | `buildVariable.manage` | Add/edit/delete build variables; secret values write-only, never revealed | R (names only) | R (names only) | ✘ | ✔ | ✔ | yes | K5, K6 | `ROLE_INSUFFICIENT`, `PROJECT_ARCHIVED` | DECIDED Gate1 OQ-31 (closes DEC-M1-015); ADR-026 r10 |
| 21 | `run.start` | Start a manual run (branch/commit chosen) | ✘ | ✘ | ✘ | ✔ | ✔ | yes | K5, K6; quota and kill switch (business, M1) | `ROLE_INSUFFICIENT`, `PROJECT_ARCHIVED`, `QUOTA_EXCEEDED`, `RUNS_DISABLED` | DECIDED matrix "Start/cancel/re-run"; ADR-020 r2.4; ADR-019 r8 |
| 22 | `run.cancel` | Cancel a Queued or Running run | ✘ | ✘ | ✘ | ✔ | ✔ | yes | K5, K6; run not Finished (business) | `ROLE_INSUFFICIENT`, `PROJECT_ARCHIVED`, `M1_RUN_NOT_CANCELLABLE` | DECIDED matrix |
| 23 | `run.rerun` | New run on the same commit with the latest config | ✘ | ✘ | ✘ | ✔ | ✔ | yes | as `run.start` | as `run.start` | DECIDED matrix; DEC-M1-012 |
| 24 | `run.approve` | Approve **or** reject a run (one human decision per run); also approve/reject an auto-approved run | ✘ (org roles never satisfy it) | ✘ | ✘ | ✔ | **LDev only** | yes | K5; K8 approver list; K9 self-approval option; K6. Business (M4): state Pending Approval or Approved + System; policy not Blocked; K13 `main`; reason required on reject | `ROLE_INSUFFICIENT`, `NOT_ON_APPROVER_LIST`, `SELF_APPROVAL_DISABLED`, `PROJECT_ARCHIVED` (all audited as `m4.run.approval_refused`); `M4_ALREADY_DECIDED`, `M4_POLICY_BLOCKED`, `M4_NOT_RELEASE_BRANCH`, `M4_REASON_REQUIRED` | DECIDED matrix (RC-02), BR-002/006/021, FR-M4-046, Gate1 OQ-20, ADR-022 r4 |
| 25 | `finding.acknowledge` | Set or remove a finding acknowledgement (reversible, never changes policy) | ✘ | ✘ | ✘ | ✔ | ✘ | yes | K5, K6; finding not Fixed (business) | `ROLE_INSUFFICIENT`, `PROJECT_ARCHIVED`, `M4_FINDING_NOT_ACKNOWLEDGEABLE` | DECIDED matrix "Acknowledge findings"; Gate1 OQ-35 |
| 26 | `deployment.request` | "Deploy now": preflight + create attempt. **Re-checked for the requester right before signing** | ✘ | ✘ | ✘ | ✔ | ✔ | yes | K5, K6; business (M2): Passed, `main` (K13), M4 gate allowed (Local: Approved any source; Sepolia: Approved + Human), Deployable artifact, balance, wallet not busy | `ROLE_INSUFFICIENT`, `PROJECT_ARCHIVED`; `M2_PREFLIGHT_FAILED` + `PreflightReason[]`; re-check → attempt Failed "Blocked before signing" (`PERMISSION_REVOKED`, …) | DECIDED matrix "Deploy eligible run"; BR-020; Gate1 OQ-32; ADR-020 r6.2; ADR-025 r2 |
| 27 | `deployment.retrySync` | Manually retry a Sync Failed Registry registration (never redeploys) | ✘ | ✘ | ✘ | ✔ | ✔ | yes | K5, K6; sync status Sync Failed (business) | `ROLE_INSUFFICIENT`, `PROJECT_ARCHIVED`, `M2_REGISTRY_SYNC_NOT_FAILED` | PROPOSED (BR-011 retry; mirrors "Deploy eligible run") |
| 28 | `watcher.manage` | Add contract to watch, remove, pause (Disconnect), resume, change event subscriptions | ✘ | ✘ | ✘ | ✔ | ✔ | yes | K5, K6; resume not allowed for reason Local network reset (business, M3) | `ROLE_INSUFFICIENT`, `PROJECT_ARCHIVED`, `M3_WATCHER_RESUME_NOT_ALLOWED` | DECIDED matrix "Watchers/alert rules" |
| 29 | `alertRule.manage` | Create, edit, enable, disable alert rules; set named recipients | ✘ | ✘ | ✘ | ✔ | ✔ | yes | K5, K6; recipients are current members (business) | `ROLE_INSUFFICIENT`, `PROJECT_ARCHIVED`, `M3_RULE_INVALID`, `M3_RULE_RECIPIENT_NOT_MEMBER` | DECIDED matrix |
| 30 | `alert.handle` | Acknowledge, resolve, reopen alerts; add notes | ✘ | ✘ | ✘ | ✔ | ✔ | yes | K5, K6; allowed transition (business) | `ROLE_INSUFFICIENT`, `PROJECT_ARCHIVED`, `M3_ALERT_TRANSITION_NOT_ALLOWED`, `M3_ALERT_STALE` | DECIDED matrix "Acknowledge/resolve alerts"; reopen/notes assigned to PM+Dev by ADR-023 r7.2 |
| 31 | `project.archive` | Archive (read-only; cancels runs, pauses watchers, stops rules) | ✔ | ✔ | ✘ | ✔ | ✘ | **no** (it is the archive itself) | K5; project Active; K15 | `ROLE_INSUFFICIENT`, `M5_ARCHIVE_BLOCKED_DEPLOYMENT_IN_FLIGHT` | DECIDED matrix (OD-01), BR-023, ADR-024 r2 |
| 32 | `project.restore` | Restore an archived project | ✔ | ✔ | ✘ | ✔ | ✘ | **no** (allowed while archived) | K5; project Archived, not Deleted | `ROLE_INSUFFICIENT`, `PROJECT_NOT_FOUND` | DECIDED matrix (OD-01), ADR-024 r2.5 |
| 33 | `project.delete` | Delete (tombstone) an archived project; destroys wallet keys; history kept | ✔ | ✔ | ✘ | ✔ | ✘ | **no** (requires archived) | K5; K14 archived; K16 project name | `ROLE_INSUFFICIENT`, `M5_PROJECT_NOT_ARCHIVED`, `M5_CONFIRMATION_TEXT_MISMATCH` | DECIDED Gate1 OQ-25, RCR-08, ADR-024 r3 |

## 4. User actions — own account

| # | Action code | What it covers | Who | Conditions | Refusal | Source |
|---|---|---|---|---|---|---|
| 34 | `account.self` | Own profile, password change, own sessions, own notifications (list, mark read) | any signed-in user | K1; unverified accounts only resend verification / sign out (K2) | `NOT_AUTHENTICATED`, `EMAIL_NOT_VERIFIED` | DECIDED ADR-019; FR-M5 profile/notification rows |
| 35 | `invitation.accept` | Accept an invitation with the link token | signed-in user whose normalized e-mail = invitation e-mail | K1; invitation Pending and < 7 days | `M5_INVITATION_EMAIL_MISMATCH`, `M5_INVITATION_EXPIRED`, `M5_INVITATION_REVOKED`, `M5_INVITATION_ALREADY_ACCEPTED` | DECIDED Gate1 OQ-36, ADR-027 r2.4 |

`@Public()` routes (no action code): sign-up, sign-in, sign-out, password reset request/complete, e-mail verification, invitation preview (shows inviter and scope only), GitHub webhook (HMAC, ADR-018), GitHub App setup (one-time setup token, ADR-016 r6), health endpoints (ADR-009). Each `@Public(reason)` states why.

---

## 5. System actions (actor `{ kind: 'system', component }`)

`can()` allows a system actor only the actions on its component's list (K17). System actions check project lifecycle where relevant, not a user's role (ADR-020 r6.3). When a job carries `actorUserId` and leads to a protected effect, the **user** action is re-checked immediately before the effect (ADR-020 r6.1) — today only `deployment.request` before signing.

| System action | Allowed components | Used by queue / call | Lifecycle rule | Source |
|---|---|---|---|---|
| `system.github.syncStatus` | `m1.github-webhook` | webhook ingress, `m1.process-github-event` | org not deleted | ADR-026 r11.4 |
| `system.run.execute` | `m1.run-executor` | `m1.execute-run` | refuse if archived/deleted (run → Cancelled) | ADR-020 r6.3 |
| `system.run.cancelForArchive` | `m5.archive`, `m1.run-executor` | archive hook, `m1.cancel-runs-for-archive`, `m1.cancel-run` (reason archive) | **allowed while archived** | ADR-024 r2.1 |
| `system.containers.sweep` | `m1.orphan-sweeper` | `m1.sweep-orphan-containers` | none | ADR-015 r10.3 |
| `system.wallet.generate` | `m1.wallet-generator` | `m1.generate-wallet` | refuse if archived/deleted | ADR-016 r1.4 |
| `system.deployment.submit` | `m2.deployment-submitter` | `m2.submit-deployment` (+ user re-check of `deployment.request`) | refuse if archived → Failed "Blocked before signing" | ADR-020 r6.2 |
| `system.deployment.confirm` | `m2.deployment-confirmer` | `m2.confirm-deployment` | **allowed while archived** (finishing an in-flight attempt) | ADR-024 (archive refused only *before* Pending) — ASSUMPTION: an attempt can't be in flight at archive time, but confirmation must still finish after a race |
| `system.deployment.reconcile` | `m2.reconciler` | `m2.reconcile-deployment`, `m2.check-local-reset` | allowed while archived | BR-019 |
| `system.registry.sync` | `m2.registry-sync` | `m2.sync-registry` | allowed while archived (history), watcher handoff creates Paused watcher | ADR-023 r9.4 |
| `system.watcher.lifecycle` | `m3.watcher-recovery`, `m3.watcher`, `m5.archive` | `m3.init-watcher`, `m3.start-watcher`, `m3.stop-watcher`, `m3.recover-watchers`, `m3.pause-watchers-for-archive`, `m3.resume-watchers-for-restore`; C-026 `getReleaseEvidence` only for `m3.watcher` with matching explicit project and C-002 organization/deletion verification (#205) | pause allowed while archived; start/resume refused while archived; archived release evidence remains readable for paused handoffs | ADR-023, ADR-024; #205 developer authorization, 17 Dec 2026 |
| `system.watcher.run` | `m3.watcher` | watcher loop | loop skips archived/deleted projects | ADR-023 r1.5 |
| `system.alert.evaluate` | `m3.alert-evaluator` | alert evaluation (inside the watcher loop) | skip archived | ADR-023 r7.6 |
| `system.run.autoApprove` | `m4.auto-approval` | `onRunFinalizedInTx` | never while archived (Pending instead, ADR-022 D3) | ADR-022 r3.4, r3.6 |
| `system.policy.reevaluate` | `m4.reevaluation` | reevaluation inside policy save (`onBehalfOfUserId` = the PM) | runs inside a PM action, so project is Active | ADR-022 r7 |
| `system.project.archiveEffects` | `m5.archive` | archive/restore orchestration hooks | — | ADR-024 r2 |
| `system.org.deleteEffects` | `m5.org-delete` | org delete hooks (unlink GitHub, destroy keys) | — | ADR-024 r4 |
| `system.member.removalEffects` | `m5.member-removal` | approver-list and rule-recipient clean-up | — | ADR-027 r4.2 |
| `system.notification.deliver` | `m5.notification-delivery` | `m5.deliver-notification` | deliver even if archived (event happened before) | ADR-028 r5 |
| `system.email.send` | `m5.email` | `m5.send-email` | — | ADR-019 r7 |
| `system.maintenance.cleanup` | `platform.maintenance` | `m5.cleanup-idempotency-keys`, `m5.cleanup-sessions` | — | ADR-008 r7 |

---

## 6. Coverage of the S-REQ matrix (every row → action codes)

| S-REQ Permissions-and-RBAC row | Action code(s) | Note |
|---|---|---|
| Manage organization/members/org roles | `org.manage`, `org.member.remove`, `org.view` | |
| Connect/manage GitHub | `org.github.manage` | |
| Create projects | `project.create` | creator becomes PM |
| Invite project members/set project roles | `project.member.manage` | O, A, PM |
| Project settings/environments/wallets/release policy (Yes\*) | `project.settings.edit`, `environment.edit`, `wallet.manage`, `policy.edit` | Yes\* resolved as option C: O/A read-only unless PM (Gate1 OQ-19); closes DEC-M5-001 for these rows |
| Pipeline configuration | `pipeline.configure` | |
| Build variables (add/edit) | `buildVariable.manage` | PROPOSED row now DECIDED (Gate1 OQ-31) |
| Start/cancel/re-run | `run.start`, `run.cancel`, `run.rerun` | |
| View runs/findings/deployments/monitoring (Yes\*, "Assigned projects") | `project.view` | O/A read all org projects; M only where they hold a project role |
| Acknowledge findings | `finding.acknowledge` | PM only |
| Approve/reject runs | `run.approve` | PM + LDev; self-approval option |
| Deploy eligible run | `deployment.request` (+ `deployment.retrySync` PROPOSED) | re-checked before signing |
| Watchers/alert rules | `watcher.manage`, `alertRule.manage` | |
| Acknowledge/resolve alerts | `alert.handle` | includes reopen/notes (ADR-023 r7.2) |
| Toggle the project's self-approval option | `project.selfApproval.edit` | PM only |
| Edit the project's run-approver list | `project.approverList.edit` | PM only |
| Change "Require human approval" | `policy.requireHumanApproval.edit` | PM only |
| Archive / restore a project | `project.archive`, `project.restore` | O, A, PM |
| Delete the organization; transfer ownership | `org.delete`, `org.transferOwnership` | Owner only |
| Remove organization members | `org.member.remove` | Admin can't remove Owner |
| View audit | `audit.view` | O, A, PM |
| (Gate1 OQ-25) Delete project | `project.delete` | O, A, PM; archived only |
| (BR-024) Owner can't leave before transfer | `org.leave` | |
| (OQ-36) Invitations | `org.manage` (org scope), `project.member.manage` (project scope), `invitation.accept` | |
| (OQ-37) Release report view/export | `project.view` | any project member + O/A read |

**Counts:** 35 user actions (9 organization, 24 project, 2 own-account) + 20 system actions = **55 action codes**. All 35 user actions equal the `PermissionAction` union and all 20 system actions equal the `SystemAction` union in `contracts.d.ts` (checked by script).

---

## 7. Hide vs disable (ADR-027 rule 5) — quick reference

- **Hide** when the role can never perform the action in this context: `ROLE_INSUFFICIENT` (except O/A on governance/settings screens they can see), `NOT_ON_APPROVER_LIST`, `OWNER_PROTECTED`.
- **Disable with the reason message** when the refusal is temporary or state-based: `SELF_APPROVAL_DISABLED`, `PROJECT_ARCHIVED`, `SOLE_PM`, `OWNER_MUST_TRANSFER`, gate reasons, preflight reasons, `M1_KEY_REPLACEMENT_BLOCKED`, `M2_DEPLOYMENT_OUTCOME_UNKNOWN`; and O/A read-only settings ("Only the project PM can change this.").
- The UI gets these answers from `PermissionService.evaluateMany()` (C-001) through an HTTP "allowed actions" field on the resource, never from client-side role guesses.

## 8. Verification (from ADR-020)

A table-driven unit test walks every row of §2–§5 for each role (O, A, M, PM, Dev, LDev, outsider) and each condition K1–K17, asserting the decision and the reason. The route-enumeration test fails if a route's `@Requires` action is not in this catalogue.
