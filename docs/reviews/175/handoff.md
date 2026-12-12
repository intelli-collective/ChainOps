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
