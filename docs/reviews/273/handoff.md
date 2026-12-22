# Review Handoff - #273 feat(m3): choose the events a watcher follows

## 1. Phase
- Ticket: #273 / T-M3-015 - feat(m3): add subscription and ABI settings
- Module: M3 Monitoring & Alerts
- Developer: Achintha Jayawickarama
- Development tool: Claude Code (Claude Sonnet 5)
- Date: 2026-12-22

## 2. Objective
Add the watcher detail page: let a user enable/disable the events a watcher
indexes, add a new event subscription, view the ABI source, and edit
confirmations/poll-interval settings, with the three LATER-M3-006/007/008
decisions recorded and implemented.

## 3. Implemented
- `WatcherSettingsService`: confirmations/poll-interval edit with an
  `expectedUpdatedAt` CAS check; subscription enable/disable; add a new
  subscription validated against the artifact's ABI.
- Three new routes on `watchers.controller.ts`: `PUT :watcherId/settings`,
  `PATCH :watcherId/subscriptions/:signature`, `POST :watcherId/subscriptions`,
  all behind `@Requires("watcher.manage")` and a required `Idempotency-Key`.
- `BackfillSubscriptionHandler` (new queue `m3.backfill-subscription`):
  re-scans existing blocks for a newly-enabled subscription without
  touching the watcher's checkpoint; idempotent via the events repository's
  `onConflictDoNothing` insert.
- Web: watcher detail page reworked into tabs (events / abi / confirmations
  / advanced); events tab toggles a subscription and links to a new
  "Add event" screen (free-text event signature, validated server-side);
  confirmations/advanced tabs save settings with inline CAS/validation errors.
- Rule-0 catalogue additions: audit action `m3.watcher.settings_changed`,
  queue `m3.backfill-subscription` + payload, error code
  `M3_WATCHER_SETTINGS_STALE`, `links.addWatcherEvent`.
- LATER decisions recorded (see section 5) and implemented as code, not
  left as open questions.

## 4. Changed files
From `git diff --name-status 201d242a...a9e9c9ba`:

apps/api:
- M apps/api/openapi.json
- A apps/api/src/modules/m3-monitoring/application/watcher-settings.service.ts
- A apps/api/src/modules/m3-monitoring/application/watcher-settings.int.spec.ts
- M apps/api/src/modules/m3-monitoring/application/watcher-view.ts
- M apps/api/src/modules/m3-monitoring/application/watchers-query.service.ts
- M apps/api/src/modules/m3-monitoring/application/watchers.int.spec.ts
- M apps/api/src/modules/m3-monitoring/http/watchers.controller.ts
- M apps/api/src/modules/m3-monitoring/http/watchers.schema.ts
- M apps/api/src/modules/m3-monitoring/infra/events.repository.ts
- M apps/api/src/modules/m3-monitoring/infra/watchers.repository.ts
- A apps/api/src/modules/m3-monitoring/jobs/backfill-subscription.handler.ts
- A apps/api/src/modules/m3-monitoring/jobs/backfill-subscription.handler.int.spec.ts
- M apps/api/src/modules/m3-monitoring/monitoring.http.module.ts
- M apps/api/src/modules/m3-monitoring/monitoring.jobs.module.ts
- M apps/api/src/platform/queue/queue-registry.ts

apps/web:
- A apps/web/src/app/orgs/[orgSlug]/projects/[projectId]/monitoring/watchers/[watcherId]/events/new/page.tsx
- M apps/web/src/features/m3-monitoring/index.ts
- A apps/web/src/features/m3-monitoring/watchers/add-event-screen.tsx
- A apps/web/src/features/m3-monitoring/watchers/add-event-dom.spec.mjs
- M apps/web/src/features/m3-monitoring/watchers/test-stubs.mjs
- M apps/web/src/features/m3-monitoring/watchers/watchers-dom.spec.mjs
- M apps/web/src/features/m3-monitoring/watchers/watchers-screen.tsx
- M apps/web/src/features/m3-monitoring/watchers/watchers.module.css
- M apps/web/src/features/m3-monitoring/watchers/watchers.ts

packages/contracts, packages/api-client, docs/predev (Rule-0 mirrors):
- M packages/contracts/src/common/enums.ts
- M packages/contracts/src/errors/error-codes.ts
- M packages/contracts/src/jobs/payloads.ts
- M packages/contracts/src/jobs/payloads.spec.ts
- M packages/contracts/src/jobs/queue-names.ts
- M packages/contracts/src/links.ts
- M packages/contracts/src/m5/audit.ts
- M packages/contracts/src/rule0-names.spec.ts
- M packages/api-client/src/schema.ts
- M docs/predev/03-Shared-Data/Shared-Enums-and-States.md
- M docs/predev/04-Contracts/Error-Codes.md
- M docs/predev/04-Contracts/Jobs-and-Events.md
- M docs/predev/04-Contracts/contracts.d.ts

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-023-monitoring-runtime.md - poll interval
  config, start-block rules (rule 3)
- docs/predev/07-Development-Plan/Deferred-Decisions/M3.md -
  LATER-M3-006 (artifact ABI only, no custom upload - taken as-is: the
  ABI tab and add-event validation both read only from the artifact);
  LATER-M3-007 (settings change applies from the next poll and never
  un-indexes; a new/re-enabled subscription backfills from the watcher's
  start block - taken as-is, via `BackfillSubscriptionHandler`);
  LATER-M3-008 (poll interval [2, 60] s editable, start block read-only,
  retry policy not editable - taken as-is, enforced in
  `watchers.schema.ts:45`)
- docs/predev/06-AI-Dev-Kit/modules/M3/ (module AGENTS.md conventions)
- Requirements: FR-M3-005, FR-M3-006, FR-M3-014, FR-M3-016 (via the
  LATER items above)
- Not approved / open: none

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| T-M3-015: decisions recorded for the three LATER items | Met | Section 5 above; implemented, not left open |
| [AC-M3.1.F02-01] confirmations can only rise | Met | `watcher-settings.int.spec.ts`, `watchers-dom.spec.mjs` |
| [AC-M3.1.F02-02] settings save, no-op on repeat, single audit event | Met | `watcher-settings.int.spec.ts` |
| [AC-M3.1.F02-03] stale CAS rejected (`M3_WATCHER_SETTINGS_STALE`) | Met | `watcher-settings.int.spec.ts` |
| [AC-M3.1.F02-04] no project role denied | Met | `watcher-settings.int.spec.ts` |
| [AC-M3.1.F02-05] archived project denied (`M5_PROJECT_ARCHIVED`) | Met | `watcher-settings.int.spec.ts` |
| [AC-M3.1.F02-06] subscription disable/enable/re-enable-no-op + backfill enqueue | Met | `watcher-settings.int.spec.ts`, `backfill-subscription.handler.int.spec.ts` |
| [AC-M3.1.F02-07] add-event outside the ABI rejected | Met | `watcher-settings.int.spec.ts`, `add-event-dom.spec.mjs` |
| [AC-M3.1.F02-08] add a new ABI event, idempotent re-add | Met | `watcher-settings.int.spec.ts` |
| [AC-M3.1.F02-09] backfill inserts only the targeted signature, checkpoint untouched, idempotent | Met | `backfill-subscription.handler.int.spec.ts` |
| [AC-M3.1.F02-10] backfill skips a disabled subscription | Met | `backfill-subscription.handler.int.spec.ts` |
| [AC-M3.1.F02-11] backfill skips an archived project | Met | `backfill-subscription.handler.int.spec.ts` |
| Watcher detail: tabs, toggle, add event, ABI source (web) | Met | `watchers-dom.spec.mjs`, `add-event-dom.spec.mjs` |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm exec tsc --noEmit -p tsconfig.json` | apps/api | PASS | 0 errors |
| `pnpm exec vitest run src/modules/m3-monitoring src/app-wiring.int.spec.ts --reporter=dot` | apps/api | PASS | 189 tests, 3 skipped, 20 files |
| `pnpm --filter @chainops/api build && openapi:generate` | apps/api | PASS | new paths confirmed in openapi.json |
| `pnpm --filter @chainops/api-client generate && build && test` | api-client | PASS | 2 tests |
| `pnpm exec vitest run` | packages/contracts | PASS (494), pre-existing unrelated FAIL | `facades.spec.ts` 146 failures, pre-existing Windows path-separator bug, confirmed via `git stash` before this ticket's changes existed |
| `pnpm exec vitest run src/links.spec.ts` | packages/contracts | PASS | 41 tests, incl. `links.addWatcherEvent` |
| `pnpm exec tsc --noEmit -p tsconfig.json` | apps/web | PASS | 0 errors |
| `pnpm exec eslint src/features/m3-monitoring/watchers ...` | apps/web | PASS | clean |
| `pnpm test:m3` | apps/web | PASS | 39 tests |
| `pnpm test` (full aggregate) | apps/web | PASS except pre-existing unrelated FAIL | `src/styles/tokens.spec.mjs` drift-check test hits a doubled `D:\D:\` path building a subprocess module path; reproduced independently via both Bash and PowerShell; `git status` confirms no file this ticket touches is under `src/styles/` |
- Coverage: not collected separately; vitest/dot reporters used, no coverage flag run.
- Not run, and why: Local Hardhat live-RPC tests - this ticket adds no new Hardhat-only test; existing ones unaffected.
- Test limitations: mocked RPC client in `backfill-subscription.handler.int.spec.ts` (hand-built `m1.MonitorRpcClient`, cast via `as unknown as`, mirroring `event-indexer.int.spec.ts`'s existing pattern); real Postgres via the integration test harness otherwise.

## 8. Known limitations and unfinished items
- No backend endpoint exposes the artifact's full decoded ABI event list to
  the web client, so "Add event" is a free-text signature input with
  server-side validation, not a dropdown. Matches the Figma research's
  "View complete ABI" being out of scope for this ticket. A follow-up
  ticket could add an ABI-listing endpoint if a dropdown is wanted later.
- Two pre-existing, unrelated test failures (not caused by or fixed as
  part of this ticket): `packages/contracts/src/facades.spec.ts` (Windows
  path-separator bug) and `apps/web/src/styles/tokens.spec.mjs` (doubled
  `D:\D:\` path in a spawned subprocess).
- Open questions for owners: none - the three LATER items were pinned by
  their own "Recommended starting option" text, so no open question
  remains.

## 9. Git
- Base branch: main
- Base commit SHA: 201d242a840036b573ea719d859319433a63d6ed
- Implementation branch: 273-choose-watcher-events
- Reviewed implementation commit SHA: a9e9c9ba582db7dc0427488ab08e0bb440eeb5e2
- Pushed to origin: no
- Working tree at handoff: clean
- PR: UNAVAILABLE - not opened yet

## 10. Instructions for Claude's review
- Review range: `201d242a840036b573ea719d859319433a63d6ed...a9e9c9ba582db7dc0427488ab08e0bb440eeb5e2`
- Focus first on:
  - `watcher-settings.service.ts` (CAS logic, ABI validation, subscription
    toggle, audit event count)
  - `backfill-subscription.handler.ts` (checkpoint isolation, idempotency,
    block-range chunking)
  - the four Rule-0 catalogue additions, flagged below for lead attention
- Security surfaces touched: B (authorization - new `watcher.manage`
  routes), K (retries, timeouts and duplicates - Idempotency-Key, CAS
  staleness, backfill job idempotency)
- Documentation consistency check needed: yes, on the Rule-0 mirrors in
  `docs/predev/03-Shared-Data/Shared-Enums-and-States.md` and
  `docs/predev/04-Contracts/*` - confirm they match
  `packages/contracts/src/{common/enums.ts,errors/error-codes.ts,jobs/*,m5/audit.ts}`
  exactly, since these are judgment-call additions (new audit action, new
  queue + payload, new error code, new `links.addWatcherEvent` entry) made
  without a separate lead sign-off before implementation - please confirm
  or correct the names.
- Commands to re-run: `pnpm exec vitest run src/modules/m3-monitoring src/app-wiring.int.spec.ts --reporter=dot` (apps/api); `pnpm test:m3` (apps/web); `pnpm exec vitest run src/links.spec.ts` (packages/contracts)
- Out of scope, don't review: `src/styles/tokens.spec.mjs` and
  `packages/contracts/src/facades.spec.ts` failures (pre-existing, see
  section 8); the #251/#288 history already merged into `main` before
  this branch's base commit.
