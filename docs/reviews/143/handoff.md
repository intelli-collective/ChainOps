# Review Handoff - #143 Project lifecycle guard and job permission re-checks

## 1. Phase
- Ticket: #143 / T-M5-008 - feat(m5): add project lifecycle guard and job permission re-checks
- Module: M5 Platform & Access
- Developer: Fazreen Fathima (local git author)
- Development tool: Claude Code (claude-sonnet-5-5)
- Date: 2026-12-06

## 2. Objective
Give every module the real C-002 guard that blocks writes on an archived project, and prove that `forJob` (the job re-check, ADR-020 rule 6) allows each of the 20 system actions only for its own component.

## 3. Implemented
- `ProjectLifecycleService.assertProjectActiveInTx`: takes `SELECT ... FOR SHARE` on the project row (not the organization row), then reads the project with the org-alive check. Deleted, other-org or deleted-org project gives `M5_PROJECT_NOT_FOUND` (notFound); archived gives `M5_PROJECT_ARCHIVED` (conflict).
- `ProjectLifecycleService.getLifecycle`: lock-free read, `active | archived | deleted`; a database failure throws `UnavailableError`, never "active".
- `ProjectLifecycleFacade` (no logic) bound to `PROJECT_LIFECYCLE_SERVICE`; the TEMP-STAND-IN binding for it is removed.
- `forJob` and the 20 system actions already existed (#131). No logic change; only its doc comment was corrected (it named the wrong ticket) and the unmet payload-ID check is marked OPEN.
- Tests: C-002 contract suite now runs against the real service; a table test over all 20 system actions x every component.

## 4. Changed files
A apps/api/src/modules/m5-platform/application/project-lifecycle.service.ts
A apps/api/src/modules/m5-platform/public/project-lifecycle.facade.ts
A apps/api/src/modules/m5-platform/application/for-job.int.spec.ts
A apps/api/test/support/m5/lifecycle-real.ts
M apps/api/src/modules/m5-platform/infra/projects.repository.ts (`findForShareInTx`)
M apps/api/src/modules/m5-platform/platform-access.module.ts
M apps/api/src/modules/m5-platform/application/temp-stand-in.providers.ts
M apps/api/src/modules/m5-platform/application/permission.service.ts (comment only)
M apps/api/src/modules/m5-platform/public/project-lifecycle.int.spec.ts

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-020-authorization.md - rules 5.1-5.3, 6.0-6.3, 7
- docs/predev/01-Decisions/ADR/ADR-024-project-and-org-lifecycle.md
- docs/predev/04-Contracts/contracts.d.ts and packages/contracts/src/m5/project-lifecycle.ts - C-002
- docs/predev/04-Contracts/Error-Codes.md - `M5_PROJECT_ARCHIVED`, `M5_PROJECT_NOT_FOUND`
- docs/predev/04-Contracts/Permission-Catalogue.md - section 5 (20 system actions, K17)
- Not approved / open: see section 8

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Archived project gives PROJECT_ARCHIVED | Met | `project-lifecycle.int.spec.ts` "[C-002] an archived project fails with M5_PROJECT_ARCHIVED (conflict)" on the real service; `permission.service.int.spec.ts` [K17] (`forJob` on an archived project, `system.run.execute`, message `PROJECT_ARCHIVED`) |
| System action allowed only for its component | Met | `for-job.int.spec.ts` [AC-T-M5-008-02]: 20 actions x all components; user actor refused every system action |
| Contract suite passes | Met | C-002 suite, stand-in and real side |
| Delivered twice (DoD) | Met | `for-job.int.spec.ts` [AC-T-M5-008-03] |
| ID-swap / tenant scope (DoD) | Met | `project-lifecycle.int.spec.ts` [AC-T-M5-008-01]: other-org project and missing project are not found |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm --filter @chainops/api test:int -- src/modules/m5-platform` | integration | PARTIAL | 341 passed, 18 skipped, 1 file failed: `src/platform/db/database.int.spec.ts` with `spawn pnpm ENOENT` (not touched here; not checked on `main`). The path filter did not narrow the run (50 files ran) |
| `pnpm --filter @chainops/api test` | unit | PASS | 331 tests, 39 files |
| `pnpm lint` | all packages | PASS | after `prettier --write` on 6 files (my edits had CRLF line endings) |
| `pnpm typecheck` | all packages | PASS | also ran in the commit hook |
- Coverage: UNAVAILABLE - not run.
- Not run: `pnpm test:e2e` (no web change); `pnpm openapi:generate` (no route added).
- Test limitations: the real side runs in one rolled-back transaction on one connection, so the archive-versus-write race (archive `FOR UPDATE` waiting for the guard's `FOR SHARE`) is NOT tested. The lock is only visible in the SQL. The first version of the lock query failed on PostgreSQL (`FOR SHARE OF "schema"."table"`); the int tests caught it and the fix is in the same commit.

## 8. Known limitations and unfinished items
- OPEN: ADR-020 rule 6.0 says `forJob` verifies that payload IDs belong to `payload.projectId`. `JobEnvelope` has only `orgId` and `projectId`, so there is nothing more to check without a contract change (R4). Handlers must check their own IDs. Owner decision needed.
- ASSUMPTION (in code): a missing, other-org or deleted-org project reads as `deleted` in `getLifecycle`. If callers must tell these apart, `ProjectLifecycle` needs a new value (contract change).
- ASSUMPTION (pre-existing, #131): job re-checks skip K2 (email verification) because the config key is api-only.
- The lock is taken by a first query on `projects` alone, then `findInTx` reads the row. Two queries per guard call; chosen because PostgreSQL rejects the qualified `FOR SHARE OF` that Drizzle emits with a join.
- The `m1.cancel-runs-for-archive`, `m3.pause-watchers-for-archive`, `m3.resume-watchers-for-restore` exemptions mentioned in the old comment are not part of this ticket (archive commands, C-027).

## 9. Git
- Base branch: main
- Base commit SHA: 9ca13bde82373e3b12c73bd4260604d7b0248c82
- Implementation branch: 143-lifecycle-guard-for-job
- Reviewed implementation commit SHA: 1d8b56e2e67c286b01bc1cb4bce7e2e9fede9a28
- Pushed to origin: yes
- Working tree at handoff: clean except this handoff file
- PR: https://github.com/intelli-collective/ChainOps/pull/360 (draft)

## 10. Instructions for Claude's review
- Review range: `9ca13bd...1d8b56e`
- Focus first on: `projects.repository.ts` `findForShareInTx` (lock plus scope), `project-lifecycle.service.ts` (fail-closed on errors, not-found uniformity), `for-job.int.spec.ts` (does it cover the catalogue section 5 table)
- Security surfaces touched (A-K from the security invariants): authorization / tenant isolation (permissions, project lifecycle)
- Documentation consistency check needed: yes - ADR-020 rule 6.0 vs `JobEnvelope`; Error-Codes messages for the two M5 project codes
- Commands to re-run: the int spec files above and `pnpm --filter @chainops/api test`
- Out of scope, don't review: `docs/reviews/144`, other modules

## Fix round 1
- New reviewed commit SHA: e187ff1 (the two `fixup!` commits were autosquashed into the feat and test commits; base unchanged, 9ca13bd). Previous reviewed SHA: 1d8b56e. Use `git range-diff 9ca13bd..1d8b56e 9ca13bd..e187ff1`.
| Finding | What changed | Files | Evidence |
|---|---|---|---|
| R143-01 | New int spec records the SQL of a rolled-back transaction: the guard sends `... for share` on `platform.projects` alone before it reads the row; other-org project gets the lock query only. Mutation check: with `.for("share")` removed the test fails. | `infra/projects.repository.int.spec.ts` | 3 tests PASS. LIMIT: it checks the statement, not that a second session blocks (uncommitted seed rows are invisible to a second connection); labelled ASSUMPTION in the file |
| R143-02 | `assertProjectActiveInTx` rethrows a read error as `UnavailableError`, like `getLifecycle`; header comment now true | `application/project-lifecycle.service.ts` | covered by the existing C-002 suite (no error path test) |
| R143-03 | `M5_PROJECT_NOT_FOUND` message is now the `PLATFORM_NOT_FOUND` text | `application/project-lifecycle.service.ts` | C-002 suite asserts code and category only |
- Not changed: the test stand-ins in `apps/api/test/support/stand-ins/m5/` still return "Project not found." for `M5_PROJECT_NOT_FOUND` (shared test code, outside this ticket).
- Commands re-run: `vitest run --project integration src/modules/m5-platform` PASS 20 files / 205 tests; `vitest run --project unit` PASS 331; `pnpm lint` and `pnpm typecheck` clean.
