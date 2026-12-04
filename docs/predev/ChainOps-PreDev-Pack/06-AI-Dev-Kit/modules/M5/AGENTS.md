<!-- Repo path: apps/api/src/modules/m5-platform/AGENTS.md -->
# M5 Platform & Access — agent instructions

Owner: Member 5 `<GITHUB_USER_M5>` · Backup: `<GITHUB_USER_BACKUP_M5>` · Nest module `PlatformAccessModule` · DB schema `platform`.
UI code: `apps/web/src/features/m5-platform/` and the shell `apps/web/src/shell/` (sidebar, header, switchers, notification bell). Root rules in `/AGENTS.md` always apply. Paths are from the repo root.
**Name warning:** this is the M5 business module. `apps/api/src/platform/` is shared infrastructure owned by the lead (BE-4).

## Scope
Sign-up, sign-in, sessions, password reset, email verification; organizations (create, roles, ownership transfer, delete); projects (wizard, settings, archive, restore, delete); members and invitations; the permission service `can()`; audit log; notifications (inbox + delivery); dashboard; release report; idempotency keys.

## Owned shared tables (Shared-Tables §4)
`platform.users` (T-01), `platform.sessions` (T-02), `platform.password_reset_tokens` (T-03), `platform.organizations` (T-04), `platform.organization_members` (T-05), `platform.invitations` (T-06), `platform.projects` (T-07), `platform.project_members` (T-08), `platform.project_run_approvers` (T-09), `platform.audit_events` (T-10, append-only), `platform.notifications` (T-11), `platform.idempotency_keys` (T-12).

## Interfaces (Contract-Catalogue §2; types in `packages/contracts/src/m5/`)
Provides (almost every module depends on you — build stand-ins early):
- C-001 Permission service (`can`, `assertCan`, `forJob`, `evaluateMany`) · C-002 Project lifecycle guard (`assertProjectActiveInTx`, `getLifecycle`) · C-003 Call context and members directory.
- C-004 Audit service (`recordInTx`) · C-005 Notification API (`publishInTx` → `m5.deliver-notification`).
- C-027 Archive and restore orchestration · C-028 Project delete · C-029 Organization delete and ownership transfer · C-030 Member removal, role change, run-approver list.
- C-031 Project-creation wizard (command) · C-033 Webhook ingress lifecycle check and pusher matching · C-035 Release report composition · C-037 API client and error display (with the lead).
Consumes:
- M1: C-006 queue, C-007 run reads, C-018 environment/wallet reads, C-032 GitHub connection status, C-031 wizard steps.
- M4: C-011 governance read, C-015 `createDefaultInTx`, C-016 scan reads. M3: C-025 watcher reads. M2: C-026 Registry reads.
- All: C-034 dashboard summary reads. C-036 helpers.

## Queues and events it produces (Jobs-and-Events — exact names)
- Queues (M5 handles): `m5.deliver-notification`, `m5.send-email`, `m5.cleanup-idempotency-keys`, `m5.cleanup-sessions`.
- Queues M5 sends: `m1.cancel-runs-for-archive`, `m3.pause-watchers-for-archive`, `m3.resume-watchers-for-restore` (same transaction as archive/restore); first run via M1's `createFirstRunInTx`.
- Audit (15): `m5.project.self_approval_changed`, `m5.project.approver_list_changed`, `m5.project.created`, `m5.project.deleted`, `m5.project.archived`, `m5.project.restored`, `m5.org.ownership_transferred`, `m5.org.deleted`, `m5.invitation.sent`, `m5.invitation.resent`, `m5.invitation.revoked`, `m5.invitation.accepted`, `m5.member.role_changed`, `m5.member.removed`, `m5.member.left`.
- Notifications: M5 **delivers** all 8 types (recipients resolved by M5 rules); it produces none of its own.

## Requirements (S-REQ, `docs/requirements/`)
- FR-M5-001 … FR-M5-093. BR-001, BR-017, BR-021, BR-023, BR-024.
- Features: M5.1.F01 · M5.2.F01–F04 identity · M5.3.F01–F03 organizations · M5.4.F01–F03 projects · M5.5.F01–F03 roles, invitations, members · M5.6.F01 dashboard · M5.7.F01–F02 notifications · M5.8.F01–F02 audit · M5.9.F01 release report.
- ACs: 20 feature sections + AC-M5.3.F03-A1, AC-M5.4.F03-A1…A4, AC-M5.5.F03-A1. Folder: `docs/requirements/02-Modules/M5-Platform-and-Access/`; also `docs/requirements/01-Requirements/Permissions-and-RBAC.md`.
- Main ADRs: 019 (auth, sessions), 020 (authorization), 021 (audit integrity), 024 (project/org lifecycle), 027, 028 (audit and notification catalogue).

## State machines and enums (names only — Shared-Enums-and-States)
SM-13 Invitation, SM-14 Project lifecycle. Enums: `OrgRole`, `ProjectRole`, `InvitationStatus`, `ProjectLifecycle`, `OrganizationLifecycle`, `ActorType`, `IdempotencyState`, `NotificationType`, `AuditAction`, `AuditResourceType`, `Framework`.

## Permission actions you enforce
`org.view`, `org.manage`, `org.member.remove`, `org.leave`, `org.transferOwnership`, `org.delete`, `project.create`, `audit.view`, `project.view`, `project.member.manage`, `project.settings.edit`, `project.selfApproval.edit`, `project.approverList.edit`, `project.archive`, `project.restore`, `project.delete`, `account.self`, `invitation.accept`. And you implement `can()` for **all** 35 user + 20 system actions.

## Deferred decisions
`docs/predev/07-Development-Plan/Deferred-Decisions/M5.md`.

## Tests expected
- `can()` table test: one row per action × role × condition in Permission-Catalogue (ADR-020). Route-enumeration test: no route without `@Requires`/`@Public` (R-21).
- ID-swap test per endpoint: another tenant's ID → 404 (API-06).
- Audit table: app role cannot UPDATE/DELETE (DB role test, ADR-021). Lockout, reset and invite-mismatch tests (ADR-019). Cross-site POST refused (R-19).
- Every handler: delivered twice → one effect (TST-08). Contract suites for C-001…C-005 against real + stand-in `apps/api/test/support/stand-ins/m5/` (TST-11) — other modules depend on these stand-ins from Sprint 1.

## Module rules and pitfalls
1. `ctx` is built only from the server-side session or job envelope, never from client input (BE-20). `ctx` carries no roles; `can()` reads current data every time (BE-22).
2. Password hashing: argon2id with ADR-019 parameters; tokens hashed, single-use, expiring; reset revokes all sessions. Session cookie `__Host-`, HttpOnly, Secure (except plain local http), SameSite=Lax.
3. Tokens for invitation/verification/reset are created **inside** the `m5.send-email` job; payloads carry IDs only (ADR-019 rule 9, JOB-04).
4. Archive: lock the project row `FOR UPDATE`, enqueue the archive jobs in the same transaction; other modules ask `getLifecycle`/`assertProjectActiveInTx`, never join `platform.projects` (DB-23).
5. `deleted_at` tombstones exist only on `projects` and `organizations` (ADR-029 R-08). Removing a member deletes the membership row (R-01).
6. Hosted sign-up is invite-only until an email provider is chosen (ADR-029 R-24, G2-03).
7. Audit `details` are typed per action and pass central redaction; never put secrets or tokens in them.

## Stop and ask (in addition to root §8)
- Any change to `can()` semantics, a role, a condition (K-codes) or hide-vs-disable rules.
- Any change to sessions, cookies, password or token handling, sign-up mode or email verification.
- A new audit action or notification type, or a change of recipients (ADR-028).
- Any change to archive/restore/delete cascades (touches all modules).
