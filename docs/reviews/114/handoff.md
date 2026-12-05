# Review Handoff - #114 test(m5): add stand-ins for permission, lifecycle, audit, notification

## 1. Phase
- Ticket: #114 / T-M5-001 - test(m5): add stand-ins for permission, lifecycle, audit, notification
- Module: M5 Platform & Access (plus one lead-path file in `apps/api/src/platform/errors/`)
- Developer: Dulmina03
- Development tool: Claude Code (Opus 5.5)
- Date: 2026-12-05

## 2. Objective
Publish in-memory stand-ins for every M5 facade with configurable answers and recorders, a contract-suite skeleton per facade run against the stand-ins, and temporary `TEMP-STAND-IN` DI bindings in `platform-access.module.ts`.

## 3. Implemented
- `test/support/stand-ins/m5/`: stand-ins for PermissionService, ProjectLifecycleService, MembersDirectory, CallContextFactory, AuditService, NotificationService, ProjectLifecycleCommands, MembershipCommands; re-exported from `index.ts`.
- Configurable answers: per-action allow/deny with reason, per-project lifecycle, fixed command results; recorders `audit.recorded(action)` / `actions()`, `notifications.publishedOf(type)` / `eventIds()`, `permissions.checkedActions()`, command `calls`.
- Command stand-ins share state with the lifecycle guard and the members directory (archive is seen by `getLifecycle`, removal by `filterCurrentProjectMembers`).
- Contract suites (`defineContractSuite`) in `m5-platform/public/*.int.spec.ts`, stand-in side only; real side added by each real-service ticket.
- `ForbiddenError` (reason + default code `M5_FORBIDDEN`) added to `platform.error.ts`, as declared in contracts.d.ts §3 — lead path, developer-approved in session.
- `application/temp-stand-in.providers.ts`: fail-closed TEMP-STAND-IN bindings for the 8 tokens (permission denies; every other method throws), exported from `PlatformAccessModule`.

## 4. Changed files
- A apps/api/src/modules/m5-platform/application/{temp-stand-in.providers.ts, temp-stand-in.providers.spec.ts}
- M apps/api/src/modules/m5-platform/platform-access.module.ts
- A apps/api/src/modules/m5-platform/public/{permission, project-lifecycle, members-directory, call-context-factory, audit, notification, project-lifecycle-commands, membership-commands}.int.spec.ts
- M apps/api/src/platform/errors/{platform.error.ts, problem-details.spec.ts}
- D apps/api/test/support/stand-ins/m5/.gitkeep
- A apps/api/test/support/stand-ins/m5/{index.ts, permission, project-lifecycle, members-directory, call-context-factory, audit, notification, project-lifecycle-commands, membership-commands}.stand-in.ts

## 5. Approved references
- docs/predev/04-Contracts/contracts.d.ts - §3 ForbiddenError / NonRetryableJobError, §5–7 and §16 M5 facades, §18 tokens (implemented in packages/contracts/src/m5/)
- docs/predev/04-Contracts/Contract-Catalogue.md - C-001…C-005, C-027, C-028, C-030 (errors, idempotency)
- docs/predev/04-Contracts/Error-Codes.md - M5_* codes and categories
- docs/predev/02-Platform/Testing-Conventions.md - TST-06, TST-10, TST-11
- docs/predev/01-Decisions/ADR/ADR-010-testing.md - rule 6 (contract suites)
- docs/predev/01-Decisions/ADR/ADR-020-authorization.md - rules 1.1, 1.6, 6.0 (default-deny, forJob)
- docs/predev/01-Decisions/ADR/ADR-024-project-and-org-lifecycle.md, ADR-028-audit-and-notification-catalogue.md
- docs/predev/06-AI-Dev-Kit/modules/M5/AGENTS.md
- apps/api/test/support/stand-ins/README.md - layout and suite pattern
- Not approved / open: C-030 "removing a non-member is a no-op success" is PROPOSED (used as written)

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Contract suites pass against the stand-ins | Met | `[C-001]`…`[C-005]`, `[C-027]`, `[C-028]`, `[C-030]` in `m5-platform/public/*.int.spec.ts`; `pnpm --filter @chainops/api test:int` (all 8 M5 files pass) |
| Another module's test can assert 'audit X recorded' and 'notification Y published' | Met | `[C-004] stand-in exposes recorded events by action` (audit.int.spec.ts); `[C-005] stand-in exposes published notifications by type` (notification.int.spec.ts) |
| `TEMP-STAND-IN` markers listed in the PR | Met | PR #330 body, "TEMP-STAND-IN markers"; `grep -rn TEMP-STAND-IN apps/api/src` |
| (scope) temporary DI binding so the app boots | Met | `temp-stand-in.providers.spec.ts` boots `PlatformAccessModule` and resolves all 8 tokens; fail-closed asserts |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm lint` (root) | all workspaces | PASS | also run by the pre-commit hook on each commit |
| `pnpm typecheck` (root) | all workspaces | PASS | each commit typechecked on its own (later files held aside) |
| `pnpm --filter @chainops/api test` | api unit, 18 files / 82 tests | PASS | |
| `pnpm --filter @chainops/api test:int` | api integration, 14 files / 85 tests | FAIL (2) | both in `src/platform/db/database.int.spec.ts` (#87 journal length); same 2 fail on clean `main` d24340e |
- Coverage: UNAVAILABLE - the runner is not set up for coverage
- Not run, and why: e2e (no UI change); real side of the contract suites (real M5 services do not exist yet)
- Test limitations: stand-ins ignore `tx`; suites pin only what the contracts state

## 8. Known limitations and unfinished items
- ASSUMPTIONs in code (M5 owner to confirm): repeated audit `(action, operationKey)` / notification `eventId` return the first ID and store nothing (not pinned in suites, OPEN); unknown project reads `deleted`; membership changes on an archived project → `M5_PROJECT_ARCHIVED`; non-member role change and archive/restore replays are no-op successes; command stand-ins skip permission (guard does it); email normalization = trim + lower-case; temp permission denial reason `ROLE_INSUFFICIENT`.
- Org-level commands (`removeOrgMember`, `leaveOrganization`, `deleteOrganization`, `transferOwnership`, `createProject`) only record calls and return configurable results.
- Local IDs (archived/deleted projects, run, correlation IDs) live in the suites/stand-ins until owners add them to shared fixtures.
- Diff ~1,700 lines, above the ~600 aim; mostly contract suites.
- Open questions for owners: none blocking.

## 9. Git
- Base branch: main
- Base commit SHA: d24340e8107398aa12f2955521fb3d8ca56212d5
- Implementation branch: 114-m5-stand-ins
- Reviewed implementation commit SHA: dd8de5fb9bad7f22931323aee116391201930cd0
- Pushed to origin: yes
- Working tree at handoff: clean
- PR: https://github.com/intelli-collective/ChainOps/pull/330

## 10. Instructions for Claude's review
- Review range: `d24340e8107398aa12f2955521fb3d8ca56212d5...dd8de5fb9bad7f22931323aee116391201930cd0`
- Focus first on: `temp-stand-in.providers.ts` (fail-closed, ships in the build), `ForbiddenError` in `platform.error.ts`, permission stand-in default-deny and `forJob`, stand-in fidelity vs contracts (error codes/categories).
- Security surfaces touched (A-K from the security invariants): permissions / authorization (temporary production binding of PERMISSION_SERVICE)
- Documentation consistency check needed: yes - names and error codes vs contracts.d.ts / Error-Codes.md
- Commands to re-run: `pnpm --filter @chainops/api test`, `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m5-platform/public`
- Out of scope, don't review: `src/platform/db/database.int.spec.ts` failures (pre-existing on main)

## Fix round 1
- Previous reviewed SHA: dd8de5fb9bad7f22931323aee116391201930cd0; new reviewed SHA: 097b21b (full: see `git rev-parse 097b21b`)
- Base unchanged: d24340e8107398aa12f2955521fb3d8ca56212d5. Fixups were autosquashed, so SHAs changed: `git range-diff d24340e..dd8de5f d24340e..097b21b` (old head dd8de5f is still on origin until the force-push)

| Finding | What changed | Files | Test evidence |
|---|---|---|---|
| R114-01 | `decide` denies `system.*` actions to non-system actors with `SYSTEM_ACTION_NOT_ALLOWED` before the allow list (K17) | apps/api/test/support/stand-ins/m5/permission.stand-in.ts, apps/api/src/modules/m5-platform/public/permission.int.spec.ts | `[C-001] stand-in never allows a system action to a user actor, even with allow all (K17)` |
| R114-02 | `notReady` stubs return rejected Promises; only `CallContextFactory.forSystem` (sync) throws | apps/api/src/modules/m5-platform/application/temp-stand-in.providers.{ts,spec.ts} | `rejects audit writes, so no unaudited change can commit (C-004)`, `throws synchronously from the synchronous forSystem` |

- Re-run: `pnpm --filter @chainops/api typecheck` PASS · `eslint` on changed folders PASS · `pnpm --filter @chainops/api test` PASS 83/83 · `vitest run --project integration src/modules/m5-platform/public` PASS 49/49
- Findings not fixed: none
