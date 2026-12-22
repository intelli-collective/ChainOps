# Review Handoff - #288 feat(m3): watch a contract by hand and stop watching

## 1. Phase
- Ticket: #288 / P-31 - feat(m3): watch a contract by hand and stop watching
- Module: M3 Monitoring & Alerts
- Developer: Achintha (ACHINTHA JAYAWICKARAMA)
- Development tool: Claude Code (Sonnet 5)
- Date: 2026-12-22

## 2. Objective
Let a project member choose which registered contracts are watched: add a watcher for an
already-registered Registry entry by hand, and remove (hide) a watcher without deleting its
history, while keeping ADR-023 r3.1's "at most one watcher per Registry entry" invariant.

## 3. Implemented
- `POST /projects/:projectId/watchers` (Add Contract): creates a watcher for an active Registry
  entry, or resumes the same row if it was previously Removed (ADR-023 r3.1); a no-op (returns the
  existing watcher) if it is already being watched; refuses a Registry entry reset on the local
  chain.
- `DELETE /projects/:projectId/watchers/:watcherId` (Remove): pauses a running watcher and hides it
  (`removed_at`/`removed_by_user_id`, LATER-M3-020 - no new state value); idempotent on a watcher
  already removed.
- `GET /projects/:projectId/watchers/targets`: the project's active Registry entries, for the
  Add Contract picker (gated by `watcher.manage`, a new parallel route rather than reusing
  alert-rules' `alertRule.manage`-gated `/alert-rules/targets`).
- `canManage` added to the watchers list response, so the web "Add Contract" entry point can be
  hidden (ADR-027 r5) for callers without `watcher.manage`.
- Web: `CreateWatcherScreen` (Add Monitored Contract, Figma 6290:42975) at
  `monitoring/watchers/new`; an "Add contract" link on the watchers list, gated by `canManage`; a
  "Remove" button on the watcher detail screen.
- Fixed a latent bug found while testing: `watcher-registration.service.ts` was reading
  `CHAINOPS_WATCHER_POLL_LOCAL_SECONDS`/`_SEPOLIA_SECONDS` from the `api` process, but CFG-04
  scopes those to the `worker` process only; replaced with the same literal defaults
  `init-watcher.service.ts` already uses.

## 4. Changed files
`git diff --name-status da5b2d29...6e76028c` (da5b2d29 = tip of #272, PR #515, not yet merged;
#288 is stacked on it):
- A apps/api/db/migrations/0038_m3_watcher_removal.sql
- A apps/api/db/migrations/meta/0038_snapshot.json
- M apps/api/db/migrations/meta/_journal.json
- M apps/api/openapi.json
- M apps/api/src/app.module.ts
- A apps/api/src/modules/m3-monitoring/application/watcher-registration.service.ts
- M apps/api/src/modules/m3-monitoring/application/watcher-runtime.spec.ts
- M apps/api/src/modules/m3-monitoring/application/watcher-view.ts
- M apps/api/src/modules/m3-monitoring/application/watchers-query.service.ts
- M apps/api/src/modules/m3-monitoring/http/watchers.controller.int.spec.ts
- M apps/api/src/modules/m3-monitoring/http/watchers.controller.ts
- M apps/api/src/modules/m3-monitoring/http/watchers.schema.ts
- M apps/api/src/modules/m3-monitoring/infra/tables/watchers.table.ts
- M apps/api/src/modules/m3-monitoring/infra/watchers.repository.ts
- M apps/api/src/modules/m3-monitoring/monitoring.http.module.ts
- A apps/api/test/support/m3/demo-watcher-registration.ts
- M apps/api/test/support/m3/rules-http.module.ts
- A apps/web/public/figma/m3-watchers/back.svg
- A apps/web/public/figma/m3-watchers/setup-step-icon.svg
- A apps/web/src/app/orgs/[orgSlug]/projects/[projectId]/monitoring/watchers/new/page.tsx
- M apps/web/src/features/m3-monitoring/index.ts
- A apps/web/src/features/m3-monitoring/watchers/create-watcher-screen.tsx
- M apps/web/src/features/m3-monitoring/watchers/test-stubs.mjs
- M apps/web/src/features/m3-monitoring/watchers/watchers-dom.spec.mjs
- M apps/web/src/features/m3-monitoring/watchers/watchers-screen.tsx
- M apps/web/src/features/m3-monitoring/watchers/watchers.module.css
- M apps/web/src/features/m3-monitoring/watchers/watchers.ts
- M packages/api-client/src/schema.ts
- M packages/contracts/src/links.ts

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-023-monitoring-runtime.md r3.1 - at most one watcher per
  Registry entry, ever
- docs/predev/01-Decisions/ADR/ADR-027-product-rules-findings-invitations-releases.md r5 - hide
  vs. disable
- docs/predev/02-Platform/Configuration-List.md CFG-04 - `CHAINOPS_WATCHER_POLL_LOCAL_SECONDS` /
  `_SEPOLIA_SECONDS` are worker-only
- docs/predev/04-Contracts/Permission-Catalogue.md - `watcher.manage`
- docs/predev/03-Shared-Data/Shared-Tables.md - `monitor.watchers.removed_at` /
  `removed_by_user_id` (LATER-M3-020)
- Requirements: FR serving LATER-M3-020, M3.1.F01, queue `m3.watcher.removed` (tickets.json P-31)
- Figma: 6290:42975 (page 6290:39578)
- Not approved / open: none

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Add contract creates a watcher in the list | Met | `watchers.controller.int.spec.ts` "fresh Add Contract" case (201, appears in list); web `watchers-dom.spec.mjs` "[#288] Add Monitored Contract loads targets, submits the choice, and returns to the list" |
| Remove a watcher leaves the list | Met | integration test "Remove of a running watcher"; web test "[#288] Remove hides a running watcher and returns to the watchers list" |
| Add the contract again: one watcher appears | Met | integration test "Add Contract reactivating a Removed watcher" (201, same watcher id, start job re-queued) |
| Adding it twice is refused (no duplicate) | Met | integration test "Add Contract for an already-watched entry" (no new job, same watcher id returned) |
| [#288] One watcher per entry still holds | Met | same reactivation/no-op tests above exercise ADR-023 r3.1 directly |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `vitest run --project unit src/modules/m3-monitoring` (apps/api) | M3 unit | PASS | 72/72 |
| `vitest run --project integration --maxWorkers=1 src/modules/m3-monitoring` (apps/api) | M3 integration | PASS | 109 passed, 2 skipped |
| `vitest run --project integration --maxWorkers=1 src/modules/m3-monitoring/http/watchers.controller.int.spec.ts` (apps/api) | this ticket's HTTP tests | PASS | 16/16 |
| `tsc --noEmit` (apps/api) | api | PASS | clean |
| `eslint src/modules/m3-monitoring` (apps/api) | api | PASS | clean |
| `pnpm run test:m3` (apps/web) | M3 web unit + DOM | PASS | 42/42 (6 new `[#288]` tests) |
| `tsc --noEmit` (apps/web) | web | PASS | clean |
| `eslint src/features/m3-monitoring ...` (apps/web) | web | PASS | clean |
| `vitest run src/links.spec.ts` (packages/contracts) | contracts | PASS | 42/42 - confirms `links.watchers`/`links.addWatcher` resolve to real routes |
| `pnpm exec turbo run lint typecheck` (root) | all 5 packages | PASS | 12/12 tasks successful |
- Coverage: not separately collected; the runners above don't print a coverage summary by default.
- Not run, and why: none.
- Test limitations: integration tests use Testcontainers Postgres and in-memory M1/M2 read-side
  stand-ins (no real chain RPC); the worker's actual poll loop is not exercised here (only its
  queue trigger), matching the ticket's own scope (the watcher runtime itself is #272's).

## 8. Known limitations and unfinished items
- None identified for this ticket's scope.
- Open questions for owners: none.

## 9. Git
- Base branch: `main` (retargeted after #272/PR #515 merged; was `272-pause-resume-test-watcher`)
- Base commit SHA: `94101dd37f49349be9515f888e3a56b0e6d1326a` (tip of `main` after the rebase)
- Implementation branch: `288-watch-contract-by-hand`
- Reviewed implementation commit SHA: `d242505f6fa0bbcd141ac57dc04c649f88a29214` (rebased; see
  Fix round 2)
- Pushed to origin: yes (force-push, history rewritten by the rebase)
- Working tree at handoff: clean
- PR: https://github.com/intelli-collective/ChainOps/pull/520

## Fix round 1 (after review round 1)
- Previous reviewed SHA: `6e76028c8d85a9192fa769db44773d3f4ee8f743`; new reviewed SHA: `61d4399af67d7e09153be766207c0f530f230efb`
- Fixed R288-01 only (the review's one High finding): `watchers.controller.ts`'s `add()` now uses `@ApiResponse({ status: 201, ... })` instead of `@ApiOkResponse` (which documented 200 for a route that always returned 201); `apps/api/openapi.json` and `packages/api-client/src/schema.ts` regenerated. Test evidence: `watchers.controller.int.spec.ts` re-run (16/16 PASS), root `turbo run lint typecheck` re-run (12/12 PASS).
- R288-02 (Low/POSSIBLE) not fixed - left open for the owner, non-blocking.

## Fix round 2 - rebase after #272 merged (2026-12-22)
- No review finding fixed; the branch was rebased onto `main` 94101dd3 and the base retargeted
  from `272-pause-resume-test-watcher` to `main`. Previous reviewed SHA: `61d4399af67d7e09153be766207c0f530f230efb` (rebased equivalent: `d242505f6fa0bbcd141ac57dc04c649f88a29214`).
- #272's own commits were already in `main`'s history and were dropped automatically by the
  rebase (`git rebase` skipped 8 already-applied commits); only #288's own commits were replayed.
- One real conflict: this ticket's migration was numbered `0038_m3_watcher_removal`, but `main`
  had since taken `0038` for an unrelated ticket (`0038_m5_add_email_verification_tokens`) - the
  exact situation the original PR description flagged as a possibility. Resolved by dropping the
  stale migration/snapshot and regenerating with `drizzle-kit generate` against `main`'s current
  schema state, producing `0043_m3_watcher_removal.sql` (next free number) with a fresh, correctly
  cumulative snapshot - same SQL as before, renumbered and re-based. No other files conflicted.
- `openapi.json` and `packages/api-client/src/schema.ts` regenerated; both came back byte-identical
  (the migration renumbering doesn't affect the API shape), confirmed via `git status --porcelain`
  showing no diff after regeneration.
- New reviewed implementation commit SHA: `d242505f6fa0bbcd141ac57dc04c649f88a29214`.
- Re-run on the new head: `watchers.controller.int.spec.ts` 16/16 PASS; root
  `pnpm exec turbo run lint typecheck` PASS (all tasks); web `pnpm run test:m3` 50/50 PASS.

## 10. Instructions for Claude's review
- Review range: `da5b2d29...6e76028c`
- Focus first on: `watcher-registration.service.ts` (the add/remove/reactivate transaction logic
  and the CFG-04 fix), `watchers.repository.ts` (`lockAnyInTx`), and the two gated routes'
  permission actions in `watchers.controller.ts`
- Security surfaces touched (A-K from the security invariants): B (authorization - new
  `watcher.manage`-gated routes); K (idempotency/retries - Remove's idempotent re-call, Add's
  no-op-on-duplicate)
- Documentation consistency check needed: no
- Commands to re-run: the `vitest` and `turbo run lint typecheck` commands in section 7
- Out of scope, don't review: none - the full diff range is this ticket's own three commits; #272's own files (`watcher-control.service.ts`, `jobs/watchers.handler.ts`) are untouched here and already covered by PR #515
