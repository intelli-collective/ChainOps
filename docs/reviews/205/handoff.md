# Review Handoff - #205 watcher starts and shows health

## Fix round 7 - readiness delta, 18 December 2026

- Current reviewed implementation: `ea0174610f4d18d5afef2f43d8c5a2f8f78997b4`; base remains `d1fd61b1a7d1ad1c9325aa916cab018188b13708`. This section supersedes historical readiness statements below; previous rounds remain evidence for their pinned revisions.
- Change from approved `ab1c7588`: consume the existing stop queue, tenant-scoped pause with invalidation precedence, and serialize init/stop on the designated host. A held-init regression covers the lost-stop race identified during delta review; the recheck found no remaining confirmed High correctness/security findings. No fresh human approval is claimed.
- Developer accepted the recommended designated single watcher host scope on 18 December 2026. Multi-host leases are not implemented; other workers must disable watchers. This records the developer decision, not a separate lead-authored ADR change.
- Full Local chain-reset detection belongs to M2 post-demo #266 / TM11. M3 stop consumption for its reset reason is tested here; the absent M2 producer is not represented as completed. The prior claim that full #266 completion blocks this Demo 1 PR was too broad.

| Command | Scope | Result | Key output |
| --- | --- | --- | --- |
| `vitest run --project unit src/modules/m3-monitoring` | Health, runtime, handler and held-init race | PASS | 40/40. |
| `CHAINOPS_LOCAL_RPC_URL=http://127.0.0.1:18545 vitest run --project integration --maxWorkers=1 test/m3-registry-handoff.hardhat.int.spec.ts src/modules/m3-monitoring/application/watchers.int.spec.ts` | Real PostgreSQL/Hardhat handoff, recovery, worker restart, v2 queued supersession stop; tenant/replay/reset-reason persistence | PASS | 21/21. Run/artifact/governance prerequisites seeded. |
| Scoped `eslint` over all five changed API/test files and API `tsc -p tsconfig.json --noEmit` | Final delta | PASS | Exit 0; initial test-helper lint errors were fixed. |
| Normal commit hooks | Formatting, ESLint and workspace typecheck/build | PASS | Seven workspace tasks passed; no bypass. |

- The former reviewed head's full CI passed: https://github.com/intelli-collective/ChainOps/actions/runs/50153458430 and e2e https://github.com/intelli-collective/ChainOps/actions/runs/50153458284. New-head CI is required after push; those links do not validate this delta.
- Coverage UNAVAILABLE (not enabled). No new UI changes; prior owner UI evidence retained, not rerun. Final non-author manual acceptance and module sign-off remain pending, as does refreshed owner review of this delta. Ready for review is not a merge or acceptance claim.
- Outage test interrupts RPC transport without a destructive chain reset. The final real test additionally deploys v2, observes v1 Paused/Superseded and verifies only one remaining loop. Full #266 reset detection is NOT RUN / outside this Demo 1 ticket.

**DRAFT — implementation committed; final acceptance and independent review pending.**

## 1. Phase
- Ticket: #205 / F-12 — watcher starts and shows health; TM8.
- Module: M3 Monitoring & Alerts. Developer: Achintha.
- Development tool: UNAVAILABLE — attribution metadata omitted under AGENTS.md §6.7.
- Date: 2026-12-14.

## 2. Objective
Provide the watcher list/detail, permission-protected read API, idempotent deployment
handoff and designated-host health/recovery runtime. Final acceptance awaits providers
and a non-author; seeded history is not a live deployment or indexing result.

## 3. Implemented
- Exact six-state badges, current-page filters, cursor navigation, detail subscriptions,
  address copying, loading/empty/denial states, and visible-tab polling through api-client.
- Project-scoped reads and C-025 real provider; unknown lag stays null.
- Init job verifies provider references; watcher, subscriptions, recovery context and
  audit call share a transaction. Duplicate delivery preserves the existing watcher.
- Sequential RPC polls, configured intervals, three-failure disconnect, lag hysteresis,
  archive pause, interrupted-loop recovery and shutdown. Only the designated host consumes jobs.
- M3-private context migration, offline Paused seed and generated endpoint/client types.

## 4. Changed files
More than 30 paths, grouped by folder, from the base-to-reviewed-commit diff.
- A: `apps/api/src/modules/m3-monitoring/application/` — init, runtime, query/view and tests.
- A: `apps/api/src/modules/m3-monitoring/domain/` — pure health rules and tests.
- A: `apps/api/src/modules/m3-monitoring/http/` — controller and schemas.
- A: `apps/api/src/modules/m3-monitoring/infra/watchers.repository.ts`, `infra/tables/watcher-contexts.table.ts`.
- A: `apps/api/src/modules/m3-monitoring/jobs/` — queue registration/permission tests.
- M: the three M3 Nest modules; `apps/api/src/worker-cross-module-wiring.module.ts`.
- A/M: `apps/api/db/migrations/0028_m3_watcher_recovery_context.sql`, its snapshot and journal.
- A: `apps/api/test/support/m3/`; M: `apps/api/scripts/demo-seed/extensions.ts`.
- A/M: `apps/web/src/features/m3-monitoring/`, list/detail routes in `apps/web/src/app/orgs/[orgSlug]/projects/[projectId]/monitoring/`.
- A/M: `apps/web/public/monitoring/`, web test scripts, sidebar navigation/availability and its expectation.
- M: `apps/api/openapi.json`, `packages/api-client/src/schema.ts` (generated).
- Review documents follow the implementation revision in a separate documentation commit.

## 5. Approved references
- `AGENTS.md` §3, §7–8; M3 guide: `docs/predev/06-AI-Dev-Kit/modules/M3/AGENTS.md`.
- `docs/predev/01-Decisions/ADR/ADR-023-monitoring-runtime.md` §1–4, §9–10.
- `docs/predev/03-Shared-Data/Shared-Tables.md` T-31; `Shared-Enums-and-States.md` SM-10.
- `docs/predev/04-Contracts/contracts.d.ts` C-023/C-025; `Permission-Catalogue.md` system watcher actions.
- Backend/API/database/testing conventions in `docs/predev/02-Platform/`.
- Figma page `6290:39578`, frames `6290:42641`, `6290:42680`, file `WS4Vdr0VXtoBYKx1FatKyX`.
- Not approved/open: two enabled hosts conflict with the documented one-host approach;
  user authorized the one-host implementation, but lead acceptance confirmation remains pending.

## 6. Acceptance criteria
| AC | Status | Evidence |
| --- | --- | --- |
| Seeded Registry handoff gets a watcher | Partially met | Real PostgreSQL init tests with C-017/018/026 stand-ins; real providers pending. |
| Node outage and recovery | Partially met | `watcher-runtime.spec.ts` RPC-failure/recovery cases; real Local Hardhat acceptance pending. |
| Duplicate delivery / no M2 status change | Met for tested fixture | `watchers.int.spec.ts` duplicate handoff, one audit call, Confirmed deployment preserved. |
| Two workers, one loop | Not met for two enabled hosts | No multi-host lease; designated-host/disabled-host unit cases only. |
| Interrupted loop recovered | Met at unit level | Database-failure recovery and duplicate reconcile runtime tests. |
| State precedence and lag | Partially met | 24 pure cases plus runtime lag test; real chain lag integration pending. |
| Figma list/detail and six states | Partially met | Seven UI tests, fixture-browser inspection and owner-run UI checks; separate-ticket controls omitted. |
| C-025 contract suite | Met for implemented reads | Shared real/stand-in cases in `watchers.int.spec.ts`; unknown lag remains null. |

## 7. Verification
Commands below ran inside the pinned local dev image; paths are relative to the named workspace.
| Command | Scope | Result | Key output |
| --- | --- | --- | --- |
| `node_modules/.bin/vitest run --project unit src/modules/m3-monitoring` | apps/api | PASS | 37 tests. |
| `node_modules/.bin/vitest run --project integration src/modules/m3-monitoring` | apps/api | PASS | 27 tests, real PostgreSQL 18. |
| `node --import ./src/components/register-test-modules.mjs --test src/features/m3-monitoring/watchers/*.spec.mjs src/shell/*.spec.mjs` | apps/web | PASS | 16 tests, seven new watcher tests. |
| `tsc -p tsconfig.json --noEmit` | api and web | PASS | Focused package type checks. |
| `tsc -p tsconfig.build.json`; `tsc -p tsconfig.seed-demo.json --noEmit` | api | PASS | API build and demo-seed compilation. |
| ESLint on M3 API, test support, seed registration, worker composition and touched web/shell files | touched paths | PASS | Final checks after correcting test-only lint issues. |
| `node src/styles/generate-tokens.mjs --check` | apps/web | PASS | Existing tokens unchanged. |
| `node scripts/openapi.mjs`; `openapi-typescript ../../apps/api/openapi.json -o src/schema.ts`; client build and Prettier | API/client | PASS | Generated definitions updated. |
| `node .tmp/205-visual-browser.mjs` (workspace parent) | browser UI fixtures | PASS | Seven desktop/mobile/interaction/asset checks; no page errors. |
| `pnpm typecheck` | all five workspaces | PASS | Seven Turbo tasks; repeated by normal commit hooks. |
| `pnpm exec turbo run lint lint:root --concurrency=1` | repository lint and formatting | PASS | Eight Turbo tasks; no remaining lint/format failures. |
| Owner-run manual UI checks | real local API and offline seed | PASS as reported | `manual-ui-results.md`; not non-author or live-chain acceptance. |
- Coverage: UNAVAILABLE — no coverage instrumenter was run.
- Not run: full repository test suites, live Local Hardhat acceptance, multi-enabled-host test,
  non-author manual acceptance and mandatory independent review.
- Limitations: provider stand-ins in DB tests; intercepted HTTP fixtures in browser checks;
  the browser checks do not prove real API/chain integration. Local evidence is in
  `../.tmp/205-visual-evidence/`; it is not committed or a CI result.
- Initial setup failures: test helper needed Docker socket access; lint fixes and missing
  test-workspace dependency mounts were corrected. The final scoped commands above passed.
- Commit preparation: host dependencies were unavailable; Docker Git hooks needed a Linux
  worktree pointer and explicit Turbo cache path. A parallel lint attempt exhausted memory;
  the sequential full lint run passed. No hooks were bypassed.

## 8. Risks and limitations
- At base `33c81a2c`, Registry/artifact reads are fail-closed placeholders. GitHub checked
  2026-12-14: #459 is MERGED; #244 is OPEN. Update this branch from main and verify the real
  handoff after #244 lands. Do not close #205 or claim final acceptance beforehand.
- F-13/#230 owns event indexing/checkpoint advancement. RPC health never fabricates indexed blocks.
  Chain-reset/Registry lifecycle integration must be checked with that flow; restarting an
  in-memory Hardhat node can reset chain data, not merely restore connectivity.
- Manual add/remove, pause/resume/test and subscription editing are separate tickets.
- Lead review is required for the migration, composition wiring and one-host acceptance gap.
- No real RPC credentials, keys, external-chain calls or existing user database changes were used.

## 9. Git facts
- Base branch/SHA: main / `33c81a2c48d13d9c401868033e02450b75b5775b`.
- Branch/worktree: `205-watcher-health` / `D:/Software  Project/CodeBase/work-205`.
- Reviewed implementation SHA: `d335955a3641ed707ed8711b0d202dc59191afa0`.
- Implementation commits: `a34921e`, `c9383ec`, `d335955`; normal pre-commit and commit-msg hooks passed.
- Pushed: no at handoff preparation. Working tree: only review documents remain uncommitted.
- PR: UNAVAILABLE — draft creation follows this documentation commit; no external review posted.

## 10. Instructions for independent review
- Review range: `33c81a2c48d13d9c401868033e02450b75b5775b...d335955a3641ed707ed8711b0d202dc59191afa0`.
- This is a draft submission with known incomplete acceptance, not a ready/merge request.
- Focus: tenant/job permission checks, same-transaction init/audit, stale-state fencing,
  private context migration, one-host registration and shutdown/recovery behaviour.
- Security surfaces: authorization, tenant scoping, job permissions and RPC facade usage;
  A–K letter mapping UNAVAILABLE — to be classified in the independent security review.
- Documentation consistency: yes, reconcile ADR-023 versus two-worker acceptance and provider readiness.
- Re-run: scoped M3 unit/integration commands and web watcher/shell tests above.
- Out of scope: event indexing, manual watcher controls, alert rules and other modules' implementations.
- Claude CLI is unavailable in this environment; the mandatory independent review remains pending.

## Fix round 1
- Previous reviewed SHA: `d335955a3641ed707ed8711b0d202dc59191afa0`.
- New implementation SHA: `28a7935b02773cc7d725e93a3939722d12a82ca8`; base unchanged.
- `review.md` is an independent agent pre-review, not the mandatory Claude review.

| Finding | Change | Evidence |
| --- | --- | --- |
| R205-01 | Init preserves Superseded/Local-reset pause reasons ahead of project archive; existing public lifecycle evidence is reused without extra provider calls. | `init-watcher.service.ts`; four new cases in `watchers.int.spec.ts` cover active/archived projects, replay and recovery exclusion. |

| Command | Scope | Result | Key output |
| --- | --- | --- | --- |
| `vitest run --project integration src/modules/m3-monitoring/application/watchers.int.spec.ts -t invalidated` | Before fix, regression proof | FAIL as expected | Four failing assertions reproduced R205-01. |
| `vitest run --project integration src/modules/m3-monitoring` | After fix, real PostgreSQL | PASS | 31/31 tests, no skips. Public provider stand-ins remain. |
| Normal pre-commit / commit-msg hooks | Fixup commit | PASS | Scoped formatting/lint and all workspace type checks passed. |

- Original pre-review also independently reran 37 API unit and 16 web tests: PASS.
- R205-01 is fixed and tested by the implementer; independent re-verification is pending.
- Still pending: #244, real Local handoff/outage/lag, later Registry lifecycle/C-024 races,
  lead hosting clarification, non-author acceptance and mandatory Claude review.
- Update from main, regenerate migration as required and autosquash the fixup before
  ready review. No rebase or history rewrite was performed during draft preparation.

## Fix round 2 - authorized rebase and validation
- User authorized rebase/autosquash and force-with-lease on 2026-12-14.
- Old base / implementation: `33c81a2c48d13d9c401868033e02450b75b5775b` / `28a7935b02773cc7d725e93a3939722d12a82ca8`.
- Old published head: `48b9bcdc89ad287f9d279ba6c29e1a594bc40902`; preserved by `backup-205-before-rebase-20261214`.
- New base / reviewed implementation: `cda177f9d8e52f28a0059db55318205721e396e7` / `5655c8d2afd0397e34b567be323ccbc86905e4d0`.
- Rebased head before this documentation: `eacad3073741079b85bcd82800051919f66de2e3`.
- Compare history: `git range-diff 33c81a2c..backup-205-before-rebase-20261214 cda177f9..eacad307`.
- Resolved the web test-script conflict by preserving main's artifact tests and the M3 test command. M3 source matches the old published tree byte for byte; R205-01 is folded into the backend commit.
- Regenerated OpenAPI/client output matches the automatic merge. Migration regeneration confirmed identical SQL/schema. Main gained no migration; retained the original generated snapshot identity and timestamp so previously applied local migrations are not replayed. No database data was changed.

| Command | Scope | Result | Key output |
| --- | --- | --- | --- |
| `pnpm typecheck` | All workspaces | PASS | Seven Turbo tasks. |
| `pnpm exec turbo run lint lint:root --concurrency=1` | Full repository lint/format | PASS | Eight Turbo tasks. |
| `vitest run --project unit --maxWorkers=1 src/modules/m3-monitoring test/demo-seed.spec.ts` | M3 and demo CLI unit tests | PASS | 78/78, including 37 M3 cases. |
| `vitest run --project integration --maxWorkers=1 src/modules/m3-monitoring test/demo-seed.int.spec.ts test/demo-seed-artifacts.int.spec.ts test/demo-seed-deployments.int.spec.ts test/demo-runs-compat.int.spec.ts` | Real disposable PostgreSQL, M3 and seed compatibility | PASS | 64/64, including 31 M3 cases. |
| `pnpm test` in apps/web | Full merged web test command | PASS | Includes artifact tests and all seven watcher cases; no skipped/failed tests. |
| `tsc -p tsconfig.build.json`; `tsc -p tsconfig.seed-demo.json --noEmit` | API build and demo CLI | PASS | Contracts built first; seed compile successful. |

- PR: https://github.com/intelli-collective/ChainOps/pull/461, remains DRAFT. Publishing follows this documentation commit using the exact old-head lease.
- Historical pre-review remains pinned to its original revision. No new independent/Claude review or live-chain acceptance is claimed. #244 is still OPEN; #459 is now part of this branch.

## Fix round 3 - CI worker startup regression
- Previous reviewed implementation: `5655c8d2afd0397e34b567be323ccbc86905e4d0`; previous published head: `d3d7b508857aaee2bd67a0894ed24c05b4e5eea6`.
- New reviewed implementation: `b0c363c951ec85757834f4550569bb10e39a2083`; base remains `cda177f9d8e52f28a0059db55318205721e396e7`.
- CI run `49168393952`, job `151253361118`, reproduced a timeout in `src/worker.spec.ts`. Other PR checks passed at the previous published head.
- Cause: M3's Nest bootstrap hook queried recovery data before the worker connected its database and started its queue, including in offline application contexts.
- Removed that duplicate hook. The existing `m3.recover-watchers` periodic queue already dispatches on worker startup, with a restart-specific job ID, and enforces tenant permissions before reconciliation. No shared contract, scheduler, cadence or worker composition change was needed.
- Added a no-database-query assertion to the offline worker startup/shutdown test and a positive authorized recovery-handler regression.

| Command | Scope | Result | Key output |
| --- | --- | --- | --- |
| `vitest run --project unit --maxWorkers=1 src/worker.spec.ts src/modules/m3-monitoring src/platform/queue/periodic-queue.spec.ts` | Worker, M3 and startup scheduler | PASS | 46/46; worker startup completed without a database query. |
| `vitest run --project unit --maxWorkers=1` | Full API unit suite | PASS | 620/620 across 74 files, including the previously failing worker test. |
| `vitest run --project unit src/modules/m3-monitoring/jobs/watchers.handler.spec.ts` | Final typed queue mock | PASS | 5/5 after fixing two test-only lint errors; production code unchanged after the full run. |
| Normal pre-commit / commit-msg hooks | All three changed files and all workspaces | PASS | Formatting, ESLint, seven typecheck/build tasks and commitlint passed. |

- Full-repository lint first found two unsafe mock-call errors in the new regression test; both were fixed with the public queue method type. All other lint tasks passed; final changed-file ESLint passed in the normal commit hook.
- Existing owner-run UI results remain valid: no UI code changed. Repeating those checks is unnecessary for this fix.
- Still NOT VERIFIED: real Registry handoff and Local node outage/recovery after #244, non-author acceptance, lead hosting clarification and mandatory independent review. No real-chain acceptance or review approval is claimed.
- PR #461 remains draft until those acceptance/review requirements are resolved. The updated CI run will validate the published fix; prior green checks must not be described as results for this new SHA.

## Fix round 4 - lead approval and documentation-only main update
- Trishan0 approved PR #461 on 2026-12-14 at 09:22:56 UTC, at published head `61e96f1b731237eb29d6113d60d4b10e7cfd0292`. The review body and inline comments were empty; this is human approval, not recorded live-chain acceptance or an explicit hosting-criterion amendment.
- GitHub reported MERGEABLE / BEHIND, not a merge conflict. Main advanced by `d613587a` (#462), changing only two Antigravity rule documentation files.
- Used the user's existing authorization to rebase and update this ticket branch. Preserved approved head as `backup-205-approved-before-update-20261214`.
- Old base / published head: `cda177f9d8e52f28a0059db55318205721e396e7` / `61e96f1b731237eb29d6113d60d4b10e7cfd0292`.
- New base / reviewed implementation: `d613587aa54f36f7c8cd767a6f082f60250839cb` / `9187044f1e71d0dbb243472443252e91a4983cd8`.
- Rebased head before this documentation: `04839c10175310bea7c0156f2dd5b4f5a1cd0aeb`.
- `git range-diff cda177f9..backup-205-approved-before-update-20261214 d613587a..04839c1`: all eight commits equivalent. Rebase completed without conflicts.
- `git diff --exit-code backup-205-approved-before-update-20261214 04839c1 -- apps packages infra`: PASS, no changes to application code, contracts, generated API/client, infrastructure or migrations. Main introduced no schema or migration change; the existing generated migration is unchanged.
- Before this rebase, all 14 PR checks passed at the approved head: CI run `49241994932` and e2e run `49241917297`. New CI results belong to the newly published head and are checked after pushing.
- No application or manual UI change requires repeating owner UI checks. #244 remains OPEN; real-chain/non-author acceptance and mandatory independent review remain unverified. Confirm approval retention after the branch update; do not claim the previous approval covers a different SHA without checking GitHub.

## Fix round 5 — authorized real Registry integration, 17 December 2026

- Previous published head: `2175550054da468603aebddfff90dd09c3935c87`; backup: `backup-205-before-registry-20261217`.
- New base: `22ff2f7c3f2e8ebbc62161b13b37a008cb55b6d7`. Rebased head: `8d6c49d2795e8cb1cfce852ced2e0c688e436676`.
- Reviewed fix commit: UNAVAILABLE — the additional fix/test/documentation files remain uncommitted. Results here describe this worktree, not a pushed or independently reviewed revision. No remote update was performed.
- The user authorized the M2 handoff scope extension and then explicitly authorized the narrow C-026 system-read authorization extension. M2/lead human review remains required; developer scope authorization is not a submitted reviewer approval.

| Finding | Change | Evidence |
| --- | --- | --- |
| Registry jobs dead-lettered with M5_FORBIDDEN | Init and supersession-stop envelopes use the existing permitted `m3.watcher` lifecycle component. Incoming sync authorization is unchanged. | `sync-registry.handler.ts`, producer unit assertions, real deployment/queued-handoff run. |
| Registry evidence lookup returned PLATFORM_NOT_FOUND for the watcher | Only `getReleaseEvidence` accepts `system: m3.watcher` with explicit matching project, real lifecycle permission and C-002 organization/deletion verification. User/list/dashboard authorization remains `project.view`. | `registry-read.facade.ts`; seven added real-permission/lifecycle cases, including tenant/component denial, archived read and deleted-project refusal. C-026 catalogue/type documentation and permission-catalogue call site aligned. |
| Main gained migrations and API/navigation work | Rebase preserves both features; private context migration regenerated as 0031 after main's migrations; OpenAPI/client regenerated. No existing database was migrated/reset. | Generated SQL matches the original context table/foreign key; builds and existing M3 persistence suite pass. |

| Command | Scope | Result | Key output |
| --- | --- | --- | --- |
| `vitest run --project unit --maxWorkers=1 src/modules/m3-monitoring src/worker.spec.ts` | Existing M3/worker regression | PASS | 39/39. |
| `node --import ./src/components/register-test-modules.mjs --test src/features/m3-monitoring/watchers/*.spec.mjs src/shell/*.spec.mjs` | Watcher UI/navigation | PASS | 17/17. |
| `vitest run --project integration --maxWorkers=1 src/modules/m3-monitoring` | Existing real PostgreSQL M3 suite | PASS | 31/31; existing provider stand-ins remain in that harness. |
| `vitest run --project unit --maxWorkers=1 src/modules/m2-deployment/jobs/sync-registry.handler.spec.ts` | Handoff producer | PASS | 4/4. |
| `vitest run --project integration --maxWorkers=1 src/modules/m2-deployment/jobs/sync-registry.handler.int.spec.ts src/modules/m2-deployment/public/registry-read.int.spec.ts` before the facade extension | M2 registration/read baseline after actor repair | PASS | 16/16. |
| `CHAINOPS_LOCAL_RPC_URL=http://127.0.0.1:18545 vitest run --project integration --maxWorkers=1 test/m3-registry-handoff.hardhat.int.spec.ts src/modules/m2-deployment/public/registry-read.int.spec.ts` after the facade extension | Real handoff plus expanded authorization cases | PASS | 18/18. |
| Same real-flow command restricted to `test/m3-registry-handoff.hardhat.int.spec.ts`, with worker restart added | Actual submit/confirm/register/queue/init/poll/recovery | PASS | 1/1: active watcher; original payload replay twice leaves one row/loop; RPC outage disconnects, restoration recovers; M2 remains confirmed/registered; a new worker recovers one loop; shutdown stops loops. |
| API types and scoped authorization lint | Facade and negative tests | PASS | Exit 0. Final expanded type/lint/format command recorded in the final supplement. |

- Earlier failing real runs and test-only lint/type diagnostics are retained in `registry-integration-2026-12-17.md` and `handoff-actor-fix-2026-12-17.md`; they are not final success claims.
- Coverage: UNAVAILABLE — no coverage reporter was enabled. No flaky failure identified.
- The new real-flow harness seeds run/artifact/governance prerequisites; registration, handoff and polling are real. It is not a no-shortcut module sign-off and does not establish end-to-end GitHub/policy/approval delivery.
- RPC outage is a real transport interruption through a test forwarding server; a full Hardhat stop/start can reset chain state and remains unverified. Supersession-stop consumption, Local reset lifecycle completion, non-author manual acceptance, explicit lead hosting-criterion disposition, and independent review remain pending. Do not mark the whole ticket complete or PR ready based only on these results.

## Fix round 6 — current-main verification and publication preparation

- Developer explicitly requested updating the local checkout and pushing PR #461 on 17 December 2026. Existing rebase/leased-update authorization remains in effect.
- New main/base: `d1fd61b1a7d1ad1c9325aa916cab018188b13708`.
- Reviewed implementation SHA: `b516e8af4f0c23bce09d631f6e4c56e1abcca9b6`. Application tests ran at `c32085a` on this same base; the only subsequent implementation change is Prettier formatting of `apps/web/src/shell/navigation.spec.mjs`. Normal commit hooks then passed all seven workspace typecheck/build tasks.
- Backup before autosquash: `backup-205-integration-before-final-rebase-20261217` / `3fa20ebce13ac87c0633903d5d8bd80ffe60e773`. Old base was `22ff2f7c3f2e8ebbc62161b13b37a008cb55b6d7`.
- Fixups folded into the original migration/backend commits. The handoff's historical content was restored into the documentation update after resolving its ordering conflict; review history and earlier failures remain intact.
- Preserved latest main's actual `eth_getCode` check before Registry registration, watcher-display mapping and native-dev setup. The real handoff test below passed with that actual code check enabled.

| Command | Scope | Result | Key output |
| --- | --- | --- | --- |
| `vitest run --project unit --maxWorkers=1 src/modules/m3-monitoring src/modules/m2-deployment/jobs/sync-registry.handler.spec.ts src/worker.spec.ts` | Final-base M3, M2 producer and worker startup | PASS | 47/47. |
| `CHAINOPS_LOCAL_RPC_URL=http://127.0.0.1:18545 vitest run --project integration --maxWorkers=1 test/m3-registry-handoff.hardhat.int.spec.ts src/modules/m3-monitoring src/modules/m2-deployment/jobs/sync-registry.handler.int.spec.ts src/modules/m2-deployment/public/registry-read.int.spec.ts` | Real disposable PostgreSQL/Hardhat plus provider contract regressions | PASS | 56/56; actual contract code, queued handoff, replay, outage/recovery and worker restart verified. |
| `node --import ./src/components/register-test-modules.mjs --test src/features/m3-monitoring/watchers/*.spec.mjs src/shell/*.spec.mjs` | Watcher UI and shared shell | PASS | 17/17. |
| Normal pre-commit `pnpm typecheck` on implementation/formatting commits | All workspaces | PASS | Seven successful tasks; no bypass. |

- Full repository lint initially reported only navigation-test formatting; corrected in the reviewed style commit. Its final rerun result is recorded before publication.
- Final `pnpm exec turbo run lint lint:root --concurrency=1`: PASS, all eight tasks successful (including full API/web ESLint, tokens and repository Prettier), 7m30s. No hook/check was skipped.
- No current-head remote CI result is claimed in this local handoff; publishing starts new checks. No new human, M2 or independent approval is claimed.
- Coverage remains UNAVAILABLE (not enabled). Test limitations and outstanding acceptance from Fix round 5 remain unchanged. The disposable chain was stopped after tests; user databases were not reset or migrated.
- Local `ChainOps` main checkout was fast-forwarded and its existing PostgreSQL port-5433 change preserved. The official native initializer created ignored local env files without printing values; host Node/Corepack remain older than the new guide's required versions, so native app startup is NOT VERIFIED. Those user-specific files are not part of this PR.
