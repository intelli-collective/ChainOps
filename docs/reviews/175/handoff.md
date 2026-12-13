# Review Handoff - #175 runs list and run detail with live status

## 1. Phase
- Ticket: #175 / C-05 - runs list and run detail with live status
- Module: M1 Pipeline & Execution frontend; shell delivery flags only outside M1
- Developer: ACHINTHA JAYAWICKARAMA / achinthailusha
- Development tool: Codex
- Date: 2026-12-12

## 2. Objective
Replace the Build/run-detail placeholders with screens using the real runs API. Refresh execution progress automatically and stop detail polling only when execution finishes.

## 3. Implemented
- Runs list with current-page search/status/branch filters, cursor pagination and 15-second polling.
- Run detail with ordered/selectable stage results, real summaries, truncation notice and 3-second polling.
- Independent execution/outcome presentation during Cleanup; hidden tabs pause polling, Finished stops it.
- Runtime response validation, cancellation signals, conditional GETs, empty/error/no-access states and revoked-access cache hiding.
- Delivered Build/Runs navigation flags, thin async routes, eight tests and a signed-out deep-link E2E test.

## 4. Changed files
- M apps/web/package.json
- M apps/web/src/app/orgs/[orgSlug]/projects/[projectId]/build/page.tsx
- M apps/web/src/app/orgs/[orgSlug]/projects/[projectId]/build/runs/[runNumber]/page.tsx
- M apps/web/src/features/m1-pipeline/index.ts
- M apps/web/src/shell/feature-availability.ts
- M apps/web/src/shell/navigation.spec.mjs
- A apps/web/e2e/runs.e2e.ts
- A apps/web/src/features/m1-pipeline/runs/runs.ts
- A apps/web/src/features/m1-pipeline/runs/use-runs.ts
- A apps/web/src/features/m1-pipeline/runs/runs-screen.tsx
- A apps/web/src/features/m1-pipeline/runs/runs.module.css
- A apps/web/src/features/m1-pipeline/runs/runs.spec.mjs
- A apps/web/src/features/m1-pipeline/runs/runs-dom.spec.mjs
- A apps/web/src/features/m1-pipeline/runs/test-stubs.mjs
- A docs/reviews/175/evidence/run-desktop.png
- A docs/reviews/175/evidence/runs-desktop.png
- A docs/reviews/175/evidence/runs-mobile.png

## 5. Approved references
- GitHub issue #175 - current C-05 scope and steps; S-01 merged via #444, S-02 #193 still open.
- docs/predev/07-Development-Plan/redesign-2026-12/ChainOps-Demo-Tickets.md - C-05
- docs/predev/01-Decisions/ADR/ADR-003-frontend-nextjs.md - rules 4, 8, 9 (API, links, polling)
- docs/predev/01-Decisions/ADR/ADR-026-pipeline-rules.md - rules 1.1-1.7 (execution/outcome independence)
- docs/predev/06-AI-Dev-Kit/modules/M1/AGENTS.md - M1 screen ownership and tests
- apps/web/src/features/m1-pipeline/AGENTS.md - API-client and thin-route rules
- apps/web/src/styles/README.md - existing Finalized tokens and display components
- docs/requirements/03-UI-UX/Finalized-Frame-Crosswalk-2026-12-01.csv - 6290:40704, 40785, 46007, 40820, 40995; local screenshots used for structure
- apps/web/src/lib/api/README.md - isolated query callbacks, ETags, errors and cancellation
- Scope decision: developer accepted the recommendation on 12 Dec to deliver C-05 status/summary screens and keep raw log storage/read/viewer with F-01a. No raw-log endpoint exists yet.
- Requirements: AC-M1.4.F02, LATER-M1-007, C-05
- Not approved / open: no new contracts/security decisions; live Figma visual sign-off remains pending.

## 6. Acceptance criteria
| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
|---|---|---|
| Seeded runs show each execution status/outcome | Partially met | Parser/render tests and screenshots cover queued/running/all outcomes; real S-02 demo seed is pending |
| Running detail updates without refresh; stops terminal | Met | Live detail test, conditional-poll test and Cleanup/outcome regression in runs-dom.spec.mjs |
| Outsider gets not found | Partially met | HTTP-boundary 404 rendering and revoked-access tests pass; real outsider seeded-stack run pending |
| API down shows an error state | Met | Empty/outsider/unavailable API test and RunError component |
| Screen calls real API | Met | use-runs.ts uses generated client and real API paths; fixtures only in test modules |
| Match Finalized frames | Partially met | Shared tokens/components and local crosswalk; Chrome component previews inspected; live Figma/manual acceptance pending |
| Non-author runs ticket steps | Not verified | PENDING - manual, non-author after S-02 |

## 7. Verification
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
|---|---|---|---|
| pnpm typecheck | Workspace | PASS | 7 tasks; commit hook also passed |
| pnpm lint | Workspace | PASS | Final run: 8 tasks, Prettier passed |
| node --import ./src/components/register-test-modules.mjs --test src/features/m1-pipeline/runs/*.spec.mjs | C-05 from apps/web | PASS | 8 tests passed after final correction |
| node --import ./src/components/register-test-modules.mjs --test src/components/*.spec.mjs src/features/m5-platform/orgs/orgs-screens.spec.mjs src/features/m5-platform/project-wizard/wizard-screens.spec.mjs src/features/m5-platform/project-wizard/wizard-dom.spec.mjs src/lib/format/*.spec.mjs src/lib/api/*.spec.mjs src/lib/polling/*.spec.mjs src/features/m1-pipeline/runs/*.spec.mjs | Web render/API/polling phase from apps/web | PASS | 86 tests before the final Cleanup regression; focused final tests repeated afterward |
| pnpm --filter @chainops/web test | Full web script | FAIL | Existing Windows path bug in unchanged tokens.spec.mjs:139 stops phase 1; 44 passed, 1 failed; render phase then run directly |
| Headless Chrome component renders | Desktop 1200px and mobile 390px | PASS | Actual React/CSS with test fixtures; body scroll width equals viewport width; evidence paths above |
| pnpm test:e2e | Real Compose stack | NOT RUN | Docker unavailable locally; new signed-out test is registered for CI |
- Coverage: UNAVAILABLE - no coverage report emitted.
- Not run: real seeded-stack/outsider acceptance waits for S-02; local E2E waits for Docker.
- Limitations: Node 24.14.0 rather than pinned 24.23.0. Chrome evidence is static component rendering with test fixtures, not a running-app or live-Figma comparison. Runtime API response types are locally validated because generated OpenAPI has no body schema for existing run reads.
- Failures: initial parser casts/import lint issues and one PowerShell Unicode test-string issue corrected before final checks; the unchanged token-path failure above remains outside this ticket.
- Flaky tests: none observed.

## 8. Known limitations and unfinished items
- S-02 must provide the base demo tenancy; run fixtures must be integrated with that seed before seeded-stack acceptance. No second owner's seed design was invented while #193 is open.
- Raw log contents are deferred to F-01a by developer agreement; current screens display actual stage summaries/truncation flags. Approval/name data is absent from the existing response; no fabricated display values.
- Filters explicitly apply to the current page because the API only supports cursor/limit. No unsupported date/approval controls or execution actions were added.
- Independent review, live Finalized visual sign-off and non-author test run are pending. Keep draft; do not merge or mark ticket Done.
- Open questions for owners: seed extension interface once S-02 lands; Finalized visual sign-off.

## 9. Git
- Base branch: main
- Base commit SHA: 20f0a13339c66e13b22881a7b80e40485f7b4a71
- Implementation branch: 175-add-live-run-screens
- Reviewed implementation commit SHA: fcf3d3524bbab3ac5755f4b7dc63140a89a34d20
- Pushed to origin: yes
- Working tree at handoff: implementation clean; only this handoff uncommitted before its separate documentation commit
- PR: https://github.com/intelli-collective/ChainOps/pull/449 (draft)

## 10. Instructions for Claude's review
- Review range: `20f0a13339c66e13b22881a7b80e40485f7b4a71...fcf3d3524bbab3ac5755f4b7dc63140a89a34d20`
- Focus first on: terminal status vs early outcome, query identity/304/cache behavior, real generated-client usage, no-access data hiding, thin routes and the narrow shell availability change.
- Security surfaces touched (A-K from the security invariants): B (client handling of server denial), A (signed-out test); no server security behavior changes.
- Documentation consistency check needed: yes, agreed raw-log boundary and seed acceptance dependency; no Rule-0 changes.
- Commands to re-run: C-05 tests, web test script on Linux, new E2E test on Compose; lint/typecheck after any edits.
- Out of scope, don't review: F-01a execution/log storage, S-02 implementation, write actions, permission semantics or any chain deployment.

## Fix round 1 - real-browser CI verification
- New reviewed implementation SHA: `607c58ef8c00adb4837b999926471f37cd29379c`; previous reviewed SHA: `fcf3d3524bbab3ac5755f4b7dc63140a89a34d20`.
- Base unchanged: `20f0a13339c66e13b22881a7b80e40485f7b4a71`. Final review range: `20f0a13339c66e13b22881a7b80e40485f7b4a71...607c58ef8c00adb4837b999926471f37cd29379c`.
- Additional changed file: `apps/web/playwright.config.ts`; `apps/web/e2e/runs.e2e.ts` also updated after the initial handoff.

| Finding | Change | Evidence |
|---|---|---|
| CI-E2E-01 (CI failure, not a reviewer finding) | Safe browser/API diagnostics showed no hydration or requests. Next dev rejected the `127.0.0.1` HMR origin. Set the E2E default base URL to already-allowed `localhost`; preserve the environment override. Keep bounded first-response wait and failure diagnostics. | Server log in failed run 48987993460 explicitly reports `Blocked cross-origin request ... /_next/hmr from 127.0.0.1`; fixed E2E run below passes |

- Root-cause sources: installed Next `dist/server/lib/router-utils/block-cross-site-dev.js`, `dist/client/app-index.js`; [official development-origin documentation](https://nextjs.org/docs/app/api-reference/config/next-config-js/allowedDevOrigins). Browser visibility was visible; no JavaScript exception or failed HTTP request was observed. The rejected development WebSocket prevented hydration.
- Validation at new reviewed SHA: local commit hooks (ESLint/Prettier/typecheck) PASS; [full CI](https://github.com/intelli-collective/ChainOps/actions/runs/48988617334) PASS, including Linux web tests, lint, typecheck, build, integration and drift checks; [real Compose E2E](https://github.com/intelli-collective/ChainOps/actions/runs/48988617333) PASS, including signed-out run deep link and existing smoke test.
- The earlier local Windows token-path limitation remains unchanged; Linux CI verifies the full web test script successfully.
- No C-05 production behavior changed after the initial screen commit. Seeded-stack acceptance after S-02, live Figma review and non-author sign-off remain pending; raw logs remain with F-01a by developer agreement.
- PR stays draft; independent review should use the final range above. This follow-up is committed separately from the reviewed implementation.

## Fix round 2 - branch-filter review correction
- Previous reviewed SHA: `607c58ef8c00adb4837b999926471f37cd29379c`; new reviewed implementation SHA: `8c738b7ed56e7a7855a6f4c0650c716b347f53c7`.
- Base unchanged: `20f0a13339c66e13b22881a7b80e40485f7b4a71`. Review delta: `607c58e..8c738b7`; the intervening commit changes only this handoff.

| Finding | Change | Files | Evidence |
|---|---|---|---|
| R175-02 | Reserve the empty select value for All branches, keeping the valid branch `all` selectable independently. | apps/web/src/features/m1-pipeline/runs/runs-screen.tsx; runs-dom.spec.mjs in the same folder | New real-screen regression fails before the fix, then passes for `all`, `main` and resetting All branches. |
| R175-01 | Not fixed: S-02 remains OPEN on 2026-12-12; seeded-stack, visual and non-author acceptance remain pending. | docs/reviews/175/review.md | GitHub issue #193 checked. Installed Docker Desktop was started, but its engine pipe was initially absent and a subsequent server-info request did not complete and was interrupted. No real-stack PASS claimed. |

- Re-run: `node --import ./src/components/register-test-modules.mjs --test src/features/m1-pipeline/runs/*.spec.mjs src/lib/polling/*.spec.mjs` from apps/web: PASS, 13 tests (9 C-05 plus 4 shared polling).
- Re-run: `corepack pnpm lint`: PASS, 8 tasks; `corepack pnpm typecheck`: PASS, 7 tasks. Normal commit hooks also passed. `git diff --check`: PASS.
- Coverage: UNAVAILABLE - no coverage report emitted. Full Linux CI/Compose E2E results linked in fix round 1 apply only to 607c58e; new-revision CI evidence must be checked separately.
- Review report is an explicitly identified self-review, not an independent/non-author sign-off. Keep PR draft and the overall acceptance decision FAIL until R175-01 is verified and independent review completes.

### Fix round 2 - final CI and local setup evidence
- Both final workflows PASS at `32c4b57535a0792967d15e638ffd9c238853d809` (same code/tests as reviewed implementation `8c738b7`, documentation only afterward): [full CI](https://github.com/intelli-collective/ChainOps/actions/runs/48991657892), [real Compose E2E](https://github.com/intelli-collective/ChainOps/actions/runs/48991657878). Exact workflow head SHA and success conclusions verified through GitHub REST.
- Docker Desktop eventually became ready (server 29.10.1). The repository's `corepack pnpm chainops:init` created the missing ignored local configuration without exposing secret values. Its contents were not opened.
- Attempted `docker compose --env-file .env -f infra/compose/compose.yaml -f infra/compose/compose.dev.yaml build deps hardhat-node`. First-time image downloads were very slow; canceled the additional local build after same-revision CI/Compose E2E passed. Local stack was not started, and local E2E is NOT RUN. This supersedes the earlier engine-unavailable observation; no application/Docker configuration was changed to bypass a check.
- R175-02 remains fixed and verified. R175-01 and independent review remain pending; no seeded-stack or visual sign-off claimed.

## Fix round 3 - C-05 demo runs and controlled progress (13 December 2026)

### Scope and Git
- Developer authorized the missing run seed data and live-update test flow in this session.
- Previous reviewed implementation: `8c738b7ed56e7a7855a6f4c0650c716b347f53c7`; previous pushed head: `16754220b402e8f26ee81a9166aa5404e8b9ff9e`.
- New base: `main` at `6afc260fd2e6c13d012f74588b318ad836923474`. Reconciled through merge `9d878d7`; history was not rewritten. GitHub's update-branch command refused a conflict in `apps/web/package.json`; local resolution preserves both the GitHub and runs test registrations.
- New reviewed implementation: `4b5de894206575a94ff8617366bcd5ad1c89f945`. Seed delta: `9d878d7..4b5de89`; complete ticket range: `6afc260...4b5de89`.
- Branch: `175-add-live-run-screens`; PR: https://github.com/intelli-collective/ChainOps/pull/449. This handoff update is committed separately after the code. Final pushed SHA and CI must be checked on GitHub.

### Implemented
- `apps/api/test/support/m1/demo-runs.ts`: M1-owned extension for the merged S-02 seam. One config, eight runs (#128–#135), six ordered stages per run, all execution statuses and all six outcomes. Uses the shared ChainVault/account identities and canonical run #128 summary/evidence values. Branch `all` is included for the filter regression. Artifacts/raw logs are not provisioned.
- `apps/api/scripts/demo-seed/main.ts`: register the extension after the baseline; optionally register the explicit advance step. Unknown actions refuse before consuming a password.
- `infra/compose/scripts/seed-demo.mjs` and root `package.json`: `pnpm db:demo:runs:advance` forwards only the constant advance selector through Docker argv; passwords still travel only on stdin.
- Advance verifies the complete persisted fixture set and the S-02 password before changing fixture #130: Build → Test → Cleanup with Passed already decided → Finished. Finished is never reset; reseeding preserves each valid phase. Baseline verification, shared advisory lock, transaction, profile/endpoint guards and conflict rollback remain authoritative.
- Root README and Local-Setup §2.2 document setup, same-password input, three-second detail polling, the three explicit steps and limitations.
- No production HTTP route, permission, contract, schema, migration, job or executor changed. These fixed-timestamp fixtures exercise the real read API and UI, not execution, governance hooks, notifications, deployment or module sign-off.

### Verification
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
|---|---|---|---|
| `corepack pnpm lint` | Workspace | PASS | 8 tasks; includes final formatting check |
| `corepack pnpm typecheck` | Workspace | PASS | 7 tasks; normal commit hook also passed |
| `node node_modules/vitest/vitest.mjs run --project unit test/demo-seed.spec.ts` from apps/api | CLI/config/input | PASS | 41 tests; dispatch, unknown actions and both credential-transport modes |
| `node node_modules/vitest/vitest.mjs run --project integration test/demo-runs.int.spec.ts test/demo-seed.int.spec.ts` from apps/api | Real PostgreSQL 18 and HTTP | PASS | 28 tests (7 C-05, 21 S-02); idempotency, all statuses/outcomes, progress, immutable terminal evidence, conflicts, password mismatch, serialization, outsider 404 |
| `node --import ./src/components/register-test-modules.mjs --test src/features/m1-pipeline/runs/*.spec.mjs src/lib/polling/*.spec.mjs src/features/m1-pipeline/github/github-dom.spec.mjs` from apps/web | Runs/polling/GitHub UI | PASS | 28 tests; both sets retained during main reconciliation |
| `docker compose --env-file .env -f infra/compose/compose.yaml -f infra/compose/compose.dev.yaml run --rm --no-deps -T -e NODE_ENV=production demo-seed` | Actual seed container | PASS | Compiler succeeded; entry refused with only `Invalid demo seed config: NODE_ENV`, exit 1 as expected |
| One-shot seed container, injected connection, `select 1` only | Local development connection | PASS | Local Postgres was still on the older default-only network. Connected it to the merged internal demo-seed network without restarting it; read-only connection passed. No credentials read/printed. |
| Positive root CLI and running seeded browser acceptance | Developer's existing database | NOT RUN | Requires the developer to enter the existing password locally; not requested through chat. Disposable-database positive seed/advance/API tests passed. |
| `git diff --check` and normal commit hooks | Changed source | PASS | No whitespace, lint or typecheck failure at source commit |

- Coverage: UNAVAILABLE - no coverage report emitted.
- Limitations: host Node 24.14.0 vs pinned 24.23.0; actual seed container compiled and refused under pinned 24.23.0. Full local web script's existing Windows token-path issue is unchanged; focused render suites passed. Full final-head CI/E2E is pending push.
- Corrected validation failures: initial test response typing treated JSON as known data; added explicit response types. Initial integration test assumed the existing runs routes opted into ETags; they do not. Removed that unsupported assertion and verified real response changes instead, without changing production behavior. The final integration rerun passed all 28 tests.
- Flaky tests: none observed. The real progress command has no timer; a tester explicitly advances it while observing the page.

### Author-reported manual checks before this update
These are the developer's reports from the interactive browser walkthrough, not an independent/non-author sign-off and not acceptance of the new seed code.

| Check | Reported observation |
|---|---|
| Owner list, no run data yet | `No runs yet` |
| API stopped; restored; Try again | `Runs could not be loaded`, then recovered empty state |
| Outsider direct runs API | 404 `PLATFORM_NOT_FOUND`; no run data |
| Missing run #999999 | Not found |
| List polling, visible tab | New HTTP 200 rows repeatedly appeared |
| Hidden tab, separate recording window; return | No rows while hidden; rows resumed on return. Author report only, no captured timing trace. |
| Outsider UI deep link | Goes to Create organization rather than Not found; remains unresolved. |

### Remaining acceptance and review
- Run the documented positive seed command on this revision, then verify all outcomes, #130 detail updates, continued polling during Cleanup, and polling cessation after Finished in the real browser.
- Outsider UI onboarding redirect, Finalized Figma verification, independent technical review and a non-author run remain OPEN. Author checks do not close DoD A19.
- The earlier Trishan approval covered `1675422`; request review of this new revision. No fresh approval or acceptance is claimed.
- R175-01 is partially addressed by the fixture implementation; it remains open for the unverified items above. Keep draft. Raw logs stay with F-01a as already agreed.

### Fix round 3 - final main reconciliation
- While the seed work was in progress, #149 merged into main. The first push therefore had a merge conflict and no PR checks were scheduled. Reconciled without rewriting history in `29263c957727f54f6ea882a8e0f9a201e25b73b7`.
- Final base: `40397386513b24ccf65a504068ec20956a97feab`; final reviewed implementation SHA: `29263c957727f54f6ea882a8e0f9a201e25b73b7`. Complete review range: `4039738...29263c9`; seed implementation remains `4b5de89`, unchanged. The new merge preserves main's profile tests and appends C-05 tests to the existing TSX-loader phase.
- Re-run after this merge: workspace lint PASS (8 tasks), workspace typecheck/normal merge-commit hooks PASS (7 tasks), `git diff --check` PASS.
- Re-run from apps/web: `node --import ./src/components/register-test-modules.mjs --test src/features/m1-pipeline/runs/*.spec.mjs src/lib/polling/*.spec.mjs src/features/m1-pipeline/github/github-dom.spec.mjs src/features/m5-platform/auth/profile-menu.spec.mjs src/features/m5-platform/auth/profile.spec.mjs`: PASS, 46 tests. Initial direct invocation of profile.spec.mjs without the required TSX loader failed with unknown `.tsx`; corrected to the repository's loader command above. No production change was made for this invocation error.
- API/seed implementation is unchanged by #149; the 41 unit and 28 database/API checks above apply to the identical API/seed files. Final-head CI and Compose E2E must verify the pushed revision. Remaining manual/review items above are unchanged.

## Fix round 4 - run layout and compatibility with deployment seeds (13 December 2026)

### Scope and Git
- Developer requested the remaining layout fixes and PR preparation. Layout commit: `bfb4572`; mobile containment: `cc4ab8c`; reviewed implementation: `cc4ab8c4df1c89058f8833f472daff928e8b667f`.
- Base: `b4b684ff3fb5013ac5f7ed53bfddc65637006124`. Main's merged #203 deployment seed conflicted with the C-05 CLI/test registrations. Reconciled in `4360350` without rewriting history; retained deployment, GitHub, profile and C-05 registrations and both delivered navigation destinations.
- Review range: `b4b684f...cc4ab8c`; branch `175-add-live-run-screens`, PR https://github.com/intelli-collective/ChainOps/pull/449. This evidence update follows the implementation in a separate commit; the compatibility tests also receive their AC traceability prefix, without assertion changes.

### Changes and references
- `runs-screen.tsx` / `runs.module.css`: connected circular stage markers retain selectable stage output. Passed runs default to Run summary with actual commit/branch/times/duration and all stage summaries; Summary restores this view after selecting a stage. Truncation notices and escaped text remain visible. Queued runs explicitly show Waiting in queue.
- `runs-dom.spec.mjs`: regression checks fail before the change, then verify Passed summary, stage/Summary switching, truncation, queued presentation and escaped summary text. Existing Cleanup, terminal polling and revoked-access checks still pass.
- Real mobile containment initially failed. `cc4ab8c` constrains the panel and stage grid so the six-stage strip scrolls within its panel rather than widening the page. The final browser check measures document width after the responsive layout paints.
- `demo-runs.ts`: strictly recognize both the original C-05 evidence and main's canonical release-only run #128. Upgrade the latter with the seven missing runs while preserving its original run/stage rows; malformed/partial evidence still refuses.
- `demo-release.ts` / `runs.ts`: extract the unchanged artifact-metadata insertion helper so the verified older C-05 run can receive main's missing demo artifacts without replacing its run or stages. The extension registry retains main's release/environment/deployment steps after the C-05 step. Credential, transaction and advisory-lock boundaries are unchanged.
- `demo-runs-compat.int.spec.ts`: fresh, older C-05 and merged release seed upgrades, unchanged #128 evidence, idempotency and terminal progression on real PostgreSQL. No M2 production code changed relative to main.
- References: C-05 entry and frames in `ChainOps-Demo-Tickets.md`; stored Finalized runs export `docs/reviews/104/evidence/figma-runs.png`; requirements detail screenshots `25-running-128.png`, `25c-queued-132.png`, `26-passed-128.png`, `29-testFailed-127.png`; shared token/shell guidance in `apps/web/src/styles/README.md`. Current live Finalized inspection remains unavailable; older detail exports do not establish current pixel equivalence.

### Verification

| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
|---|---|---|---|
| `corepack pnpm lint` | Reconciled workspace | PASS | 8 tasks; formatting and module boundaries pass |
| `corepack pnpm typecheck` | Reconciled workspace | PASS | 7 tasks; normal commit hooks also passed |
| `node node_modules/vitest/vitest.mjs run --project unit test/demo-seed.spec.ts` from apps/api | Seed input/config/dispatch | PASS | 41 tests; corrected Windows native-cache access by running outside the restricted shell |
| `node node_modules/vitest/vitest.mjs run --project integration test/demo-runs-compat.int.spec.ts test/demo-runs.int.spec.ts test/demo-seed.int.spec.ts test/demo-seed-deployments.int.spec.ts` from apps/api | Real PostgreSQL/API and both seed upgrade paths | FAIL | 32/33 passed; the multi-step C-05 progression test exceeded its former 5-second timeout under parallel load. Compatibility (3), S-02 (21) and deployment API (2) tests all passed |
| `node node_modules/vitest/vitest.mjs run --project integration test/demo-runs.int.spec.ts` from apps/api | C-05 PostgreSQL/API rerun | PASS | All 7 tests passed after granting the multi-step test 30 seconds; no assertion was relaxed |
| `node --import ./src/components/register-test-modules.mjs --test src/features/m1-pipeline/runs/*.spec.mjs src/lib/polling/*.spec.mjs src/features/m2-deployment/deployments/*.spec.mjs src/shell/navigation.spec.mjs` from apps/web | Reconciled screens, polling and navigation | PASS | 31 tests |
| `node ../.tmp/175-final-browser.mjs` from acceptance-175 | Real Chrome / Docker API, web and PostgreSQL at `cc4ab8c` | PASS | Exit 0; 11 checks including layout/stage switching, 390px mobile containment, live progression, terminal polling and outsider API/UI access |

- Coverage: UNAVAILABLE - these runners did not emit a coverage report.
- Initial expected failures: two new layout regressions failed against the old screen. Typecheck then identified the missing cancelled-stage marker case, which was added. Two local browser harness attempts matched sidebar Build controls/headings as well as the run panel; the harness selectors were scoped without changing application behavior.
- Not run: current live Finalized verification, fresh independent technical review and a non-author acceptance run. Current-head CI must be checked after push. Host Node remains 24.14.0; Docker uses pinned Node 24.23.0.
- Limitations: demo fixtures/read APIs and controlled progression do not verify real execution, raw logs, governance or deployment. The browser uses its own database/configuration, with existing Linux dependency volumes only; the developer's running stack/data is preserved.
- Final browser observations: eight runs/all statuses and outcomes; six connected 24px stage markers; Passed opens all six summaries and supports switching back from a stage; Queued shows Waiting in queue. At a 390px viewport, document width is 390px and the stage strip scrolls inside its panel. Test/ Cleanup/ Finished appear without a document navigation. During Cleanup with Passed already decided, two further detail requests occurred over 7.5 seconds. After the real API returned Finished and a 3.5-second settling period, zero additional detail requests occurred over ten seconds; further advance and reseed preserved Finished. Request timestamps can be batched during synchronous seed commands and do not establish exact polling latency. Diagnostic element bounds beyond the viewport in the JSON include clipped stage-strip children; document width is the containment assertion.
- Durable evidence: [machine results](evidence/seeded-browser-results.json), [before at ad18f25](evidence/seeded-running-before-ad18f25.png), [Running after](evidence/seeded-running-desktop.png), [list](evidence/seeded-runs-desktop.png), [Passed](evidence/seeded-passed-desktop.png), [mobile Passed](evidence/seeded-passed-mobile.png), [Queued](evidence/seeded-queued-desktop.png), [Failed](evidence/seeded-failed-desktop.png), [Cleanup](evidence/seeded-cleanup-desktop.png), [Finished](evidence/seeded-finished-desktop.png). These are real browser/API fixtures, not static component renders or independent visual sign-off.

### Remaining acceptance
- The developer manually observed Not found or no access for both outsider list/detail in Incognito. The earlier author-side Chrome UI checks at `ad18f25` reproduced both rendered states. The final `cc4ab8c` browser run verifies both API 404s and waits for the actual Not found or no access heading on the detail deep link. This supersedes the earlier onboarding-redirect report for these tested revisions. None is a non-author sign-off.
- OPEN: authoritative live Finalized comparison and owner resolution of remaining design/API differences. Runs HTTP reads supply `triggeredByUserId`, not author names or approval/config-version labels; no M4 governance HTTP endpoint is currently delivered. No missing values, permission-sensitive actions, date/sort controls or unrelated feature routes were fabricated. Raw logs remain with F-01a by the prior scope decision.
- OPEN: fresh independent/module/lead review, lead scope/size acceptance and non-author ticket test run (DoD A19). Historical approvals/self-review do not cover the new implementation. Keep draft while these items remain unresolved.

## Fix round 5 - authoritative live Finalized comparison (13 December 2026)

- Reviewed implementation: `3851019985997dd3a8226d484a5ef78591450c3f`;
  base remains `b4b684ff3fb5013ac5f7ed53bfddc65637006124`. Branch and PR remain
  `175-add-live-run-screens`, https://github.com/intelli-collective/ChainOps/pull/449.
- Live Figma MCP access is now available. All five Finalized frames were inspected
  and exported; detailed evidence, source links and outstanding differences are in
  [visual-acceptance.md](visual-acceptance.md). This supersedes the earlier statement
  that current live Finalized inspection was unavailable.
- Developer explicitly approved keeping all six canonical stages and adapting the
  available API data to the Finalized layout. No shared contract, enum, route,
  database, permission or other module implementation changed in this round.
- Updated `runs-screen.tsx` and `runs.module.css`: genuine 30px complete/failed/back
  assets; commit context hierarchy; finished strip and compact Summary control above
  the output card; actual completed-stage durations; neutral future-stage labels;
  Running/Failed headings; populated Queued fixtures get a real Waiting in queue
  heading without selecting Checkout. Passed metadata stays compact, while all six
  summaries and truncation notices remain accessible under expandable Stage summaries.
- Added `apps/web/public/pipeline/{back,complete,failed}.svg`, preserving native
  dimensions and using local Next Image paths. Existing Button and semantic tokens
  are reused. No generated token or shared shell edit.
- Two new DOM regressions failed against the old implementation and pass after the
  correction. The test-only Next Image boundary follows the existing adapter pattern.
  Runs/polling: **17 PASS**. Runs/polling/GitHub/profile/deployments/navigation:
  **66 PASS**. Workspace lint **8 tasks PASS**, typecheck **7 tasks PASS**, whitespace
  and normal commit hooks PASS. Initial commit-message line length was corrected;
  no hook was disabled. Coverage: UNAVAILABLE - runners emitted no coverage report.
- Acceptance is **partially met**: live comparison is complete, but approval/author/
  config metadata, date/sort semantics and separately delivered commands/navigation
  still need owner scope/API resolution. Raw logs remain F-01a. Independent technical,
  module/lead review, lead size acceptance and non-author ticket testing remain OPEN.
  No fresh approval or full pixel-equivalence pass is claimed. Keep draft.
- Current real-browser UI attempt: **NOT COMPLETED**. Fresh isolated fixtures seeded,
  but browser sign-in did not complete. A response-wait promise initially timed out
  unhandled; correcting the harness did not produce the expected login POST. The
  sign-in page returned 200 and the empty diagnostic browser showed no page errors
  or failed requests. Cause is unverified. Stopped this attempt when the developer
  requested prompt completion of UI-only work. No new real-browser screenshot or
  layout/asset/polling pass is claimed at `3851019`; the earlier `cc4ab8c` evidence is
  historical. No backend suite was rerun in this round. Only the isolated acceptance
  services were stopped; the developer's stack/data remains untouched.

## Fix round 6 - complete the stalled UI check (13 December 2026)

- Developer requested completion of the stalled UI check only; previously passed
  backend suites were not rerun. Reviewed implementation:
  `71f3a1fb53b77b32c0e0c46c61bf0b9bbf4a80cc`; base remains
  `b4b684ff3fb5013ac5f7ed53bfddc65637006124`. PR #449 remains Ready for review,
  as explicitly requested by the developer; this is not acceptance or merge approval.
- Confirmed the setup defect: the temporary browser harness was copied through a
  PowerShell read/write round trip that corrupted the exact Sign in arrow selector
  (U+2192 became U+00E2/U+2020/U+2019). It waited for a nonexistent button. Replaced
  the selector with an ASCII Unicode escape; real browser sign-in then succeeded.
  No product authentication code, guard or session policy changed.
- UI-only run at `f35ad9d` passed, then screenshot inspection found the stage
  connector 10px below its intended position. `71f3a1f` changes only its CSS top
  offset from 25px to 15px. The final browser run verifies connector geometry within
  the 2px line stroke and captures the corrected real screens.

| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
|---|---|---|---|
| `node ../.tmp/175-ui-only-browser.mjs` from acceptance-175 | Real Chrome UI with isolated API/PostgreSQL at `71f3a1f` | PASS | Exit 0; three check groups: actual owner sign-in, eight list rows, and four detail states/summary interactions/assets/mobile containment |
| `corepack pnpm --filter @chainops/web lint` | Connector correction | PASS | Token drift and ESLint checks passed |
| `corepack pnpm lint` | Workspace at `71f3a1f` | PASS | 8 tasks; includes formatting and boundary checks |
| Normal commit hooks / `corepack pnpm typecheck` | Connector correction | PASS | 7 tasks; no disabled hooks |
| Backend/unit/integration/progression/polling suites | Previously passed, outside requested UI-only rerun | NOT RUN | No new business/API code; this pass makes no new claim about execution, tenancy or polling |

- Final browser checks: Running heading Build in progress; populated Queued shows
  Waiting in queue without selecting Checkout; Failed defaults to Test stage failed;
  Passed defaults to compact Run summary. Six controls remain available, stage/Summary
  switching and Stage summaries expansion work, and used local SVGs load at native
  30px dimensions. Desktop is 1440 by 1184. Mobile viewport/document both measure
  390px; offscreen stage children are clipped inside the horizontal stage strip.
- Evidence: [machine results](evidence/ui-browser-results.json),
  [list](evidence/ui-runs-desktop.png), [Running](evidence/ui-running-desktop.png),
  [Queued](evidence/ui-queued-desktop.png), [Passed](evidence/ui-passed-desktop.png),
  [Failed](evidence/ui-failed-desktop.png), [mobile](evidence/ui-passed-mobile.png).
  Coverage: UNAVAILABLE - this UI runner does not emit a coverage report.
- This supersedes round 5's unfinished browser-check limitation. The remaining
  design/API scope gaps and independent/module/lead/non-author acceptance are still
  OPEN as described in [visual-acceptance.md](visual-acceptance.md). No full pixel
  equivalence or independent sign-off is claimed. Only isolated test services were
  stopped; the developer's running stack/data was preserved.

## Fix round 7 - leader review and rebase on notification updates (13 December 2026)

- Leader [conflict instructions](https://github.com/intelli-collective/ChainOps/pull/449#issuecomment-7673249725):
  rebase on main, retain main's complete web test script and append
  `src/features/m1-pipeline/runs/*.spec.mjs`, run the full web suite, push with a lease,
  and update this handoff.
- Old base/head: `b4b684ff3fb5013ac5f7ed53bfddc65637006124` /
  `32c27d0550ffa0d845a1da41d6c0696602fc8bec`. New base:
  `87395a27ff00d3b1081179ce92515e22a4c8dbaa`. Rebased/tested head:
  `483d22934f99e8ad86546f20e8d510fcca22fbeb`; the final implementation commit is
  `54cbe75` (rebased equivalent of `71f3a1f`), with evidence-only documentation after it.
  Branch/PR remain `175-add-live-run-screens` / #449, Ready for review.
- Used `git rebase --rebase-merges origin/main` to retain the earlier manual seed
  compatibility merge fixes. Recreating that merge required the existing CLI and
  navigation resolutions as well as `apps/web/package.json`. Their C-05 contents
  remain unchanged. Main's notification seed registration, notification tests and
  delivered code are preserved; the runs glob is the exact suffix on main's test script.
- Verification: the final C-05 UI, seed support and integration test files are
  byte-identical to the old reviewed head. Scoped range-diff shows the implementation
  patches unchanged. Comparing against Git's combined old-head/new-main tree differs
  only in the resolved package.json conflict. A local backup ref retains the old head.

| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
|---|---|---|---|
| `corepack pnpm --filter @chainops/web test` via one-shot Compose web container from acceptance-175 | Full Linux web suite at `483d229` | PASS | Exit 0; 65 first-phase and 153 loader-phase tests, 218 total; includes notification and C-05 tests |
| `corepack pnpm lint` | Rebased workspace | PASS | 8 tasks; formatting and module boundaries passed |
| `corepack pnpm typecheck` | Rebased workspace | PASS | 7 tasks; normal documentation commit hooks also run |
| Script assertions / scoped `git range-diff` / combined-tree comparison | Rebase preservation | PASS | Main is an ancestor; exact main test script plus runs suffix; C-05 source/seed compatibility preserved; notification seed retained |
| `git diff --check` | Rebased source | PASS | No whitespace errors |

- [Non-author ticket acceptance](https://github.com/intelli-collective/ChainOps/pull/449#issuecomment-7673221983):
  Trishan, 13 December 2026, all four test steps PASS at `32c27d05`. This supersedes
  earlier statements that no non-author test was recorded. It is evidence for that
  exact pre-rebase revision; no rerun or approval at the new head is claimed.
- No new product behavior was added for the conflict. Real browser screenshots remain
  pinned to their actual old SHA; they were not regenerated merely for a rebase.
  Fresh module/lead approval, CI at the new pushed head and remaining design/API scope
  decisions are still required. Coverage: UNAVAILABLE - this run emitted no report.
