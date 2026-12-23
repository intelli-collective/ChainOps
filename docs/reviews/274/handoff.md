# Review Handoff - #274 feat(m3): watcher failures list

## 1. Phase
- Ticket: #274 / P-33 - feat(m3): watcher failures list
- Module: M3 Monitoring & Alerts
- Developer: Achintha
- Development tool: Claude Code
- Date: 2026-12-23

## 2. Objective
Record watcher failure incidents (Error → Retrying → Recovered) with exponential backoff, and give the Failures tab a list and detail screen so a member can see when monitoring stopped and why.

## 3. Implemented
- `watcher_failures` table (private to M3) with a status enum independent of the watcher-state enum, one open incident per watcher+type, and backoff fields.
- `watcher-backoff.ts` domain helpers: 2s→5min exponential backoff, status flips to Error after 10 failed retries (LATER-M3-002/DEC-M3-005).
- `WatcherRuntimeService` now opens/retries/recovers a failure incident alongside the existing watcher-state transitions.
- `GET /projects/:projectId/failures` (list, cursor-paginated) and `GET /projects/:projectId/failures/:failureId` (detail), both behind `project.view`.
- Web: Failures list + detail screens (`features/m3-monitoring/failures/`), new routes under `monitoring/failures`, nav/feature-availability entries.
- `WatcherFailureId` brand and `links.failures`/`links.failure` URL builders in `packages/contracts`.
- OpenAPI/api-client regenerated for the new routes.

## 4. Changed files
- `packages/contracts/`: `src/common/brands.ts` (M), `src/links.ts` (M)
- `apps/api/db/migrations/`: `0045_m3_add_watcher_failures.sql` (A), `meta/0045_snapshot.json` (A), `meta/_journal.json` (M)
- `apps/api/src/modules/m3-monitoring/`: `application/event-indexer.int.spec.ts` (M), `application/watcher-failures-query.service.ts` (A), `application/watcher-runtime.service.ts` (M), `application/watcher-runtime.spec.ts` (M), `domain/watcher-backoff.ts` (A), `domain/watcher-backoff.spec.ts` (A), `http/failures.controller.ts` (A), `http/failures.controller.int.spec.ts` (A), `http/failures.schema.ts` (A), `infra/tables/watcher-failures.table.ts` (A), `infra/watcher-failures.repository.ts` (A), `monitoring.http.module.ts` (M), `monitoring.jobs.module.ts` (M)
- `apps/api/openapi.json` (M), `packages/api-client/src/schema.ts` (M)
- `apps/web/`: `package.json` (M, adds the failures glob to `test:m3`), `public/monitoring/failure-circle-x.svg` (A), `src/app/.../monitoring/failures/page.tsx` (A), `.../failures/[failureId]/page.tsx` (A), `src/features/m3-monitoring/failures/{failures.ts,failures-screen.tsx,failures.module.css,use-failures.ts,failures-dom.spec.mjs}` (A), `src/features/m3-monitoring/index.ts` (M), `src/shell/feature-availability.ts` (M), `src/shell/navigation.ts` (M)

## 5. Approved references
- `docs/predev/01-Decisions/ADR/ADR-023-monitoring-runtime.md` rule 2.5 (D-STATE-006) - the watcher-failure incident machine is a separate enum from watcher state.
- `docs/predev/07-Development-Plan/Deferred-Decisions/M3.md` LATER-M3-002 (DEC-M3-005) - backoff 2s→5min cap, one open incident per watcher+type, Error after 10 retries.
- Figma 6290:44157 (list), 6290:43181 (detail), page 6290:39578.
- Not approved / open: 90-day incident retention/cleanup (DEC-M3-005 mentions retention; no cleanup job exists yet - see section 8).

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| [#274] Incident enum kept separate from watcher state | Met | `apps/api/db/migrations/0045_m3_add_watcher_failures.sql` status CHECK (`error`/`retrying`/`recovered`) is independent of `watchers.state`; `domain/watcher-backoff.ts` `failureIncidentStatus`; `domain/watcher-backoff.spec.ts` |
| [#284] Match Figma | Partially met | List/detail panels match 6290:44157/6290:43181; the contract/date-range filter and "Review ABI source" button from the Figma reference were deliberately omitted - see section 8 |
| How to test: one incident per run of consecutive errors, shows Retrying, then Recovered on recovery | Met | `application/watcher-runtime.spec.ts`, `domain/watcher-backoff.spec.ts`, `http/failures.controller.int.spec.ts` |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm exec vitest run src/modules/m3-monitoring/domain/watcher-backoff.spec.ts src/modules/m3-monitoring/application/watcher-runtime.spec.ts` (apps/api) | backoff + runtime unit tests | PASS | 36/36 |
| `pnpm exec vitest run src/modules/m3-monitoring/http/failures.controller.int.spec.ts src/modules/m3-monitoring/application/event-indexer.int.spec.ts` (apps/api) | integration (real DB) | PASS | 21 passed, 3 skipped (pre-existing skips, unrelated to this ticket) |
| `pnpm turbo run lint typecheck` (root) | all 5 packages | PASS | 12/12 tasks |
| `pnpm run test:m3` (apps/web) | watchers/rules/events/alerts/failures DOM suites | PASS | 50/50 |
- Coverage: not collected (runner doesn't print it by default here).
- Not run, and why: none.
- Test limitations: integration tests use the local Postgres from the dev compose stack, no live RPC.

## 8. Known limitations and unfinished items
- 90-day incident retention (DEC-M3-005) has no cleanup job yet - no ticket scope named it as "expected files" for #274; flagging for a follow-up ticket.
- Two Figma elements from 6290:44157/6290:43181 were not built: the contract/date-range filter bar and the "Review ABI source" button - the list/detail content and states match, but these controls were judged to need a product decision (what "Review ABI source" links to) that ADR-023/the deferred-decisions doc don't specify. Open question for the module owner.
- Open questions for owners: should the Figma filter/ABI-source controls be added now or deferred to a follow-up ticket?

## 9. Git
- Base branch: main
- Base commit SHA: 94101dd37f49349be9515f888e3a56b0e6d1326a
- Implementation branch: 274-watcher-failures-list
- Reviewed implementation commit SHA: a79e4c590bfb54f223a1bb02b087e2094cd8134e
- Pushed to origin: yes
- Working tree at handoff: clean
- PR: https://github.com/intelli-collective/ChainOps/pull/530

Note: the branch was originally cut from an older `main` (`ec6935d6`). Before this handoff it was rebased onto the current `origin/main` (`94101dd3`) because ticket #275 had since merged and claimed migration `0041` first; the watcher-failures migration was regenerated as `0043_m3_add_watcher_failures.sql` against the current cumulative schema, and `apps/api/openapi.json` / `packages/api-client/src/schema.ts` were regenerated fresh. No implementation logic changed as part of the rebase.

## 10. Instructions for Claude's review
- Review range: `94101dd3...a79e4c59`
- Focus first on: `domain/watcher-backoff.ts`, `application/watcher-runtime.service.ts` (incident open/retry/recover transitions), `infra/watcher-failures.repository.ts` (the one-open-incident-per-type invariant), `http/failures.controller.ts` (permission check).
- Security surfaces touched (A-K): B (standard `project.view` guard on two read-only routes; no new permission actions, no writes beyond the existing watcher runtime).
- Documentation consistency check needed: yes, on ADR-023 rule 2.5 / LATER-M3-002 (DEC-M3-005) vs. the implemented backoff constants and status machine.
- Commands to re-run: the four in section 7.
- Out of scope, don't review: the Figma filter/ABI-source gap is already flagged in section 8, not a code defect.

Fix round 2: main moved again (it added migrations 0043 watcher removal and 0044 settings-changed audit action). The branch was rebased onto the current `origin/main` and the watcher-failures migration was regenerated as `0045_m3_add_watcher_failures.sql` (DB-31); its SQL is identical to the earlier version. No implementation logic changed.
