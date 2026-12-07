# Review Handoff - #134 feat(m5): add members directory, context factory and pusher matching

## 1. Phase
- Ticket: #134 / T-M5-011 - feat(m5): add members directory, context factory and pusher matching
- Module: M5 Platform & Access
- Developer: Fazreen Fathima
- Development tool: Claude Code (claude-sonnet-5-5)
- Date: 2026-12-06

## 2. Objective
Give other modules the real C-003 `MembersDirectory` and `CallContextFactory`, and the pusher matching of C-033 (`findProjectMemberByEmail`). Replace the two matching TEMP-STAND-IN bindings.

## 3. Implemented
- `MembersDirectory` (real): case-insensitive e-mail match against current members of one live project in `ctx.organizationId`; member filter; batched user summaries (removed users still resolve; no hash or backoff columns).
- `CallContextFactory.fromRequest`: user from the verified session, org from `:slug`, project from `:projectId`, correlation ID from the platform CLS factory. Non-member, unknown, deleted, cross-org and malformed IDs all give `PLATFORM_NOT_FOUND` (API-06). No roles in `ctx`.
- `CallContextFactory.forSystem`: pure builder.
- `MEMBERS_DIRECTORY` and `CALL_CONTEXT_FACTORY` bound in `platform-access.module.ts`; both TEMP-STAND-IN entries removed.
- Contract suites for both now run on the stand-in and the real side, plus real-only tests.

## 4. Changed files
Run `git diff --name-status 9ca13bd...356c2d2`. 12 files, all under `apps/api/` (11 in `src/modules/m5-platform/`, 1 in `test/support/m5/`). No `packages/contracts`, migration, shared table or enum change.

## 5. Approved references
- docs/predev/04-Contracts/contracts.d.ts (`MembersDirectory`, `CallContextFactory`), Contract-Catalogue.md C-003, C-033
- ADR-002 r8, BE-20/22 (ctx from session or envelope only, no roles); ADR-026 r12.2, ADR-018 r3.5 (pusher matching); API-06 (404 for other tenants)
- Not approved / open: see section 8.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Contract suites pass | Met | `members-directory.int.spec.ts`, `call-context-factory.int.spec.ts`: 30 tests, stand-in and real |
| Unmatched pusher gives no user (run author null) | Met | `[AC-T-M5-011-02]` tests in `members-directory.int.spec.ts` (stranger, blank, former member) |
| Archived project: ingress refused with the documented result | Partially met | Directory matches an archived project (`[C-033] an archived project still matches`). The refusal itself (`project_archived` / `project_deleted`) is M1 ingress using `getLifecycle`, still a TEMP-STAND-IN here until #143 merges. Not built in this ticket. |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm exec vitest run --project integration src/modules/m5-platform/public/members-directory.int.spec.ts src/modules/m5-platform/public/call-context-factory.int.spec.ts` (apps/api) | the two contract suites | PASS | 30 tests |
| `pnpm exec vitest run --project integration src/modules/m5-platform` (apps/api) | all M5 integration | PASS | 214 tests |
| `pnpm test` (apps/api) | unit | PASS | 331 tests |
| `pnpm lint` / `pnpm typecheck` (root) | repo | PASS | also run by the commit hook |
- Coverage: UNAVAILABLE - not run.
- Not run, and why: `pnpm test:e2e` (no UI or route change); other modules' integration suites (untouched).
- Test limitations: `fromRequest` is tested through the real `SessionGuard` with a stubbed `SessionService` and a fixed correlation ID, not through a full Nest HTTP app. Real database via Testcontainers, rolled back per test.

## 8. Known limitations and unfinished items
- ASSUMPTION: routes address orgs by `:slug` and projects by `:projectId` (`http/request-scope.ts`). If another shape is decided, only that file changes.
- ASSUMPTION: `getUserSummaries` is not limited to the caller's org, because removed users must still resolve and M5 keeps no membership history. It returns ID, name and e-mail only.
- ASSUMPTION: `findProjectMemberByEmail` is scoped to `ctx.organizationId`; a project of another org has no match.
- Lifecycle result for ingress (AC 3): left to #143 / M1 ingress, as agreed in the plan.
- `src/cross-module-wiring.module.ts` still has `INSTALL_SESSION_RESOLVER`, which its comment says to delete after this ticket. It touches M1's controller, so it is left for a follow-up.
- `notReady`'s `syncMethods` parameter in `temp-stand-in.providers.ts` is now unused; left to avoid a drive-by change.
- Open questions for owners: should `GET`-style routes without an org (e.g. `/orgs`, `/auth/me`) keep using `@CurrentSession()`? `fromRequest` refuses them (no org to put in `ctx`).

## 9. Git
- Base branch: main
- Base commit SHA: 9ca13bde82373e3b12c73bd4260604d7b0248c82
- Implementation branch: 134-members-directory-context-factory
- Reviewed implementation commit SHA: 356c2d2dcd8e33ca64c4d4df2346d751b4a91752
- Pushed to origin: no at handoff; yes after fix round 1
- Working tree at handoff: clean (before this file)
- PR: https://github.com/intelli-collective/ChainOps/pull/363 (draft; opened after fix round 1, pushed to origin)

## 10. Instructions for Claude's review
- Review range: `9ca13bd...356c2d2`
- Focus first on: `application/call-context.service.ts` and `http/request-scope.ts` (ctx from session and path only; same 404 for every miss); `infra/members.repository.ts` (tenant scope, deleted projects, no secret columns).
- Security surfaces touched: authentication/session and tenant scoping (letters UNAVAILABLE - not looked up in this session).
- Documentation consistency check needed: yes, C-033 lifecycle result vs the catalogue (see section 8).
- Commands to re-run: the first two rows of section 7.
- Out of scope, don't review: `cross-module-wiring.module.ts`, M1 ingress, `packages/contracts`.

## Fix round 1
- Previous reviewed SHA: 356c2d2dcd8e33ca64c4d4df2346d751b4a91752. New reviewed SHA: f67911e (fixups autosquashed; base unchanged, 9ca13bd, so the old SHAs no longer exist on the branch).
- Range to re-review: `9ca13bd...f67911e`; delta against the old revision: `git range-diff 9ca13bd..356c2d2 9ca13bd..f67911e`.

| Finding | What changed | Files | Evidence |
|---|---|---|---|
| R134-01 | NOT FIXED. Needs an owner decision. Recommended: split AC 3 and the lifecycle scope item to #143 and the M1 ingress ticket, record it on #134, and re-scope. #143 is still open, so option (b) is not possible yet. | none | - |
| R134-02 | Assumption pinned by a test; the semantics are unchanged and still need an owner decision. | `public/members-directory.int.spec.ts` | "ASSUMPTION: getUserSummaries resolves a user for a context of any organization" |
| R134-03 | Unit tests: a database failure gives `UnavailableError` for every directory method and for `forUser`; a malformed project ID is a 404 before any read. | `application/members-directory.service.spec.ts`, `application/call-context.service.spec.ts` | 7 unit tests pass |
| R134-04 | Assumption pinned by a test; the semantics are unchanged and still need an owner decision. | `public/members-directory.int.spec.ts` | "ASSUMPTION: matching is scoped to the organization, not to ctx.projectId" |
| R134-05 | Test tags renamed to `[AC-T-M5-011.2]`. | `public/members-directory.int.spec.ts` | - |
| R134-06 | `RequestScope` moved into the application layer; `http/request-scope.ts` now imports it from there. | `application/call-context.service.ts`, `http/request-scope.ts` | typecheck and lint pass |

- Commands re-run: both contract specs (32 tests pass), the two new unit specs (7 pass), `pnpm lint`, `pnpm typecheck`. The full M5 integration and unit suites were not re-run after the fixes.
- Not fixed: R134-01 (owner decision, above). R134-02 and R134-04 are pinned, not decided.

## Fix round 2

- Rebased PR #363 onto `55c1023ec73f4df9b097f15b7cd40ca3d520d5a2`. Previous PR head was `b695b8b6da9dd6d484b3251cb8eb6b93e07ceace` and the new code SHA is `967b77bcfbd251737f368477a424f6668f12e233`.
- The previous PR head incorporated the same `main` revision through a merge commit. Compare the replayed commits with `git range-diff 55c1023..b695b8b 55c1023..967b77b`.
- Kept the real bindings from #134 and #143 and removed the temporary members directory, call context factory, and project lifecycle service bindings.
- The focused M5 unit run passed all 9 tests across the stand-in providers, members directory, and call context suites.
