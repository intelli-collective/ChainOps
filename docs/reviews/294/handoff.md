# Review Handoff - #294 Project dashboard (part 1 of 2)

## 1. Phase
- Ticket: #294 / P-50 - feat(m5): project dashboard (also absorbs #178; the deployment summary from #204 is part 2)
- Module: M5 Platform & Access (adds a read to M1 Pipeline & Execution)
- Developer: Fazreen Fathima
- Development tool: Claude Code (Sonnet 5.5)
- Date: 2026-12-23

## 2. Objective
The project overview shows the project at a glance: the C-034 aggregate API in M5, M1's dashboard section, and the screen cards that those two can feed. Part 2 adds M2's deployment section and the "Deployed now" cards; M3 and M4 sections arrive with P-51.

## 3. Implemented
- `GET /projects/{projectId}/dashboard`: `project.view` checked once at the top, sections read in parallel, a failing or unbound section answers `unavailable` on its own.
- M1 `PIPELINE_DASHBOARD`: latest 5 runs (highest run number) and the GitHub source status.
- Recent activity: the audit read, 5 newest, no `details`, needs `audit.view`.
- Screen (Figma 6290:40216): header, Happening now, Project health (Pipeline row), Recent runs, Recent activity. Each card has empty and unavailable states; the page polls while visible.
- OpenAPI document and api-client regenerated (one new path, additive).
- Test stand-in `PipelineDashboardStandIn`, and two existing int specs now provide it (see 10).

## 4. Changed files
`git diff --name-status c8f59f4d...96f0f2a7`: 25 files, 2,673 insertions, 10 deletions (767 of them generated: `apps/api/openapi.json`, `packages/api-client/src/schema.ts`). Over the ~600-line aim; about half is tests.
- M1: `pipeline.module.ts` (M), `public/dashboard.facade.ts` (A), `public/dashboard.int.spec.ts` (A)
- M5 api: `application/dashboard.service.ts` + `.spec.ts` (A), `http/dashboard.controller.ts`, `.schema.ts`, `.int.spec.ts` (A), `platform-access.http.module.ts` (M)
- Test support: `test/support/stand-ins/m1/pipeline-dashboard.stand-in.ts` (A), `index.ts` (M); `http/governance.int.spec.ts`, `http/projects.int.spec.ts` (M, wiring only)
- Web: `features/m5-platform/dashboard/*` (7 A), `overview/page.tsx` (M), `apps/web/package.json` (M: `#m5/dashboard` alias, spec added to `test`)
- Generated: `apps/api/openapi.json`, `packages/api-client/src/schema.ts` (M)

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-027-product-rules-findings-invitations-releases.md - rule 6 (6.1 sections, 6.2 one `project.view` check, 6.3 partial failure)
- docs/predev/04-Contracts/Contract-Catalogue.md C-034; contracts.d.ts §15; `packages/contracts/src/m5/dashboard.ts`
- docs/predev/04-Contracts/Permission-Catalogue.md #10 `project.view`, #9 `audit.view`; Error-Codes.md `PLATFORM_UNAVAILABLE`, `PLATFORM_INTERNAL_ERROR`
- Ticket: docs/predev/07-Development-Plan/redesign-2026-12/ChainOps-Post-Demo-Tickets.md P-50
- Not approved / open: see section 8 (R294-01 to R294-04)

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| [#294] Match Figma Dashboard frame | Partially met | Built: header, Happening now, Pipeline health row, Recent runs, Recent activity (`dashboard.spec.mjs`). Not built here: see section 8 |
| [#294] One failing summary shows a partial error, not a blank page | Met | `dashboard.service.spec.ts` "[AC-#294] one failing summary…", `http/dashboard.int.spec.ts` (same name), `dashboard.spec.mjs` (same name) |
| [#178] Contract test | Met (M1 section) | `m1-pipeline/public/dashboard.int.spec.ts`, 4 tests `[AC-T-M1-040] [C-034]` |
| Test step 1: numbers match the runs lists | Met by test; manual PENDING | `dashboard.spec.mjs` "[AC-P-50] the numbers match the runs list…" |
| Test step 2: a new project shows empty states | Met by test; manual PENDING | `dashboard.spec.mjs` "…a new project shows empty states"; M1 "a new project has no runs" |
| Test step 3: one part fails, the rest works | Met by test; manual PENDING | as the [#294] criterion above |
| Deployment summary (#204) and "Deployed now" cards | Not met | Part 2 |
| Permission: any member reads, others get 404, no session 401 | Met | `http/dashboard.int.spec.ts` (PM, developer, owner, org member off the project, other org, malformed ID, archived, no session) |

## 7. Verification
All at `96f0f2a7` unless noted. The web groups ran at `f371e3ec` (before squashing fixups); `git diff f371e3ec 96f0f2a7` is empty.
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm typecheck` | all packages | PASS | 7/7 tasks |
| `pnpm --filter @chainops/api lint` | api | PASS | |
| `pnpm --filter @chainops/web lint` | web (tokens:check + eslint) | PASS | |
| `pnpm lint:root` | prettier on repo | FAIL | flags `apps/web/next-env.d.ts`, gitignored and generated; not in the diff |
| `pnpm --filter @chainops/api test` | api unit | FAIL | 1090 pass, 1 fail: `run-log-store.fs.spec.ts` "follows no symlinked folder" `EPERM` creating a symlink (Windows). Not touched by this change |
| `vitest run --project integration` on 10 files | m1 dashboard, run-read, github-status; m5 dashboard, projects, governance, audit; app-wiring; m3 alert-rules, watchers | PASS | 96/96. projects, governance and the two m3 files boot the dynamic M5 HTTP module |
| `pnpm --filter @chainops/web test` | web | FAIL | stops at `tokens.spec.mjs` "[#91] drift check…": Windows path `C:\C:\Users\…`. Not touched |
| the three `node --test` groups of that script, run directly without `tokens.spec.mjs` | web | PASS | includes `dashboard.spec.mjs`, 12 tests |
- Coverage: UNAVAILABLE - runners were not run with coverage.
- Not run, and why: manual test steps in a browser (stack not started; `.env` files not touched); Playwright e2e (no e2e for this screen); `pnpm test:int` as a whole.
- Test limitations: M3, M4 and M2 providers do not exist, so those sections are tested only as "unbound"; M1 summary in the route test is scripted; real M1 summary tested separately on a rollback transaction.

## 8. Known limitations and unfinished items
- R294-01 (OPEN, lead): `recentActivity` carries `AuditLogItem` (no `details`), not the contract's `AuditEvent` (has `details`); decided with the developer, see `dashboard.service.ts` ASSUMPTION. Needs the contract aligned later (R4).
- R294-02 (decided with the developer): activity needs `audit.view`; a Developer sees that one card say it is for the PM and admins. If activity should be open to all members, that is a security decision for the lead.
- R294-03: not in this PR, by decision: needs-attention list, security/monitoring health rows, "next up" (P-51, M3/M4), "Deployed now" and Deployments row (part 2, M2), latest-candidate strip, Sepolia/Hardhat chips and network selector (no provider; not in C-034), run stage bars (not in `RunSummary`), Approvals/Deployments workload line.
- R294-04: Figma health chips (OK/Warning/Attention) follow a rule no decision document defines, so the Pipeline row shows the latest finished run's outcome badge instead.
- ASSUMPTION: "latest run" = highest run number. `unavailable` uses `PLATFORM_UNAVAILABLE` for an unbound module and `PLATFORM_INTERNAL_ERROR` for an unexpected failure.
- `@Requires` is only a marker today (`requires.decorator.ts`), so the permission check is in `DashboardService`; first draft missed it and the route int spec caught it.
- `apps/api/src/modules/m5-platform/AGENTS.md`, imported by the web `CLAUDE.md`, does not exist.
- Open questions for owners: Trishan (M1 provider, `pipeline.module.ts`); Dulmina for part 2.

## 9. Git
- Base branch: main
- Base commit SHA: c8f59f4dc9d4f42668ab11bec864dbf827fb55b3
- Implementation branch: 294-project-dashboard
- Reviewed implementation commit SHA: 96f0f2a7 (96f0f2a7 feat(m5): show runs and activity on the project dashboard; before it 6a6f2a9d, fca57466, 34b11b13)
- Pushed to origin: yes (branch 294-project-dashboard)
- Working tree at handoff: clean except this file
- PR: https://github.com/intelli-collective/ChainOps/pull/537 (draft)

## 10. Instructions for Claude's review
- Review range: `c8f59f4d...96f0f2a7`
- Focus first on: `dashboard.service.ts` (permission at the top, optional tokens, what a failure exposes), `dashboard.schema.ts` (strict output), `dashboard.facade.ts` (scope by `projectId`), the wiring-only edits in `governance.int.spec.ts` and `projects.int.spec.ts` (without the new provider they abort with exit 134 on a DI error).
- Security surfaces touched (A-K): B (authorization: `project.view`, `audit.view`), J (logging: failure text is logged, never returned)
- Documentation consistency check needed: yes - R294-01 (`ProjectDashboard.recentActivity` type vs `AuditLogItem`)
- Commands to re-run: `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m5-platform/http/dashboard.int.spec.ts src/modules/m1-pipeline/public/dashboard.int.spec.ts src/modules/m5-platform/http/projects.int.spec.ts src/modules/m5-platform/http/governance.int.spec.ts`; `node --import ./src/components/register-test-modules.mjs --test src/features/m5-platform/dashboard/dashboard.spec.mjs` in `apps/web`
- Out of scope, don't review: `apps/api/openapi.json` and `packages/api-client/src/schema.ts` beyond the one new path; the two Windows failures in section 7

## Manual test steps for the non-author (Definition of Done A19)
Status: PENDING - manual, non-author. Sign in as PM on a seeded project (`pnpm db:seed:demo`), open Overview.
1. The runs shown match the Runs page (newest five).
2. A new project with no runs shows the empty messages, no red alerts.
3. There is no switch to make one module fail on a running stack; that case is covered by the route int spec (scripted M1 failure). On the stack, `GET /api/v1/projects/{id}/dashboard` shows governance, deployments and monitoring as `unavailable` (no provider yet), and the page still opens with its cards.
4. Sign in as the Developer: the page opens; Recent activity says it is for the PM and admins.

---

# Review Handoff - #294 Project dashboard, part 2 of 2 (M2 deployment summary, "Deployed now")

ASSUMPTION: part 2 is a second round of the same phase, so it is appended here and `review.md` stays with the reviewer, who adds "Review round 2". If it should be its own phase, move this section to its own folder.

## P2-1. Phase
- Ticket: #294 / P-50, the deployment summary (#204) and the "Deployed now" cards. Size L, `Refs #294` (partial delivery).
- Module: M5 Platform & Access, plus a read in M2 Deployment & Registry.
- Developer: Fazreen Fathima. Tool: Claude Code (Sonnet 5.5; the same model wrote part 1, its review and this part). Date: 2026-12-23.
- Stacked on part 1 (PR #537, draft, not merged). Decided with the developer: stacked branch, environment cards joined with M1's existing environment list.

## P2-2. Implemented
- M2 `DeploymentDashboardFacade` (`m2.DEPLOYMENT_DASHBOARD`): calls the existing `RegistryReadFacade` reads (#244, C-026) in parallel: newest attempt per environment, newest Active release per environment. No new query, table, index or contract. `project.view` is checked by those reads (empty for a non-member) and once at the top by M5.
- M5 `DashboardService` maps the section to a view whose `deployBlockNumber` is a decimal string (R10). `ReleaseEvidence.deployBlockNumber` is a `bigint`, which Nest's JSON serializer cannot write: unmapped it would turn the whole page into a 500.
- `dashboard.schema.ts`: strict `deployments` section; OpenAPI and api-client regenerated (typed `deployments`, no new path).
- `app.module.ts`: `DeploymentModule` added to `PlatformAccessHttpModule.withDependencies` (one line, lead path).
- Screen (Figma 6437:20698 heading, 6437:20701 cards): "Deployed now" with one card per environment of M1's list (`useEnvironments`, display only), joined to M2 by environment ID. Release with name and version, short address, confirmed day, links "Registry →" and "Deployment history →". No release: "No confirmed deployment yet", network, links "New deployment →" and "Environments →". A newer attempt that did not confirm is shown by its status with a "Details →" link. Deployments row in Project health.
- Review follow-ups on files touched anyway: R294-07 (one unreadable section becomes that section's `unavailable` card, code `PLATFORM_INTERNAL_ERROR`, no reference) and R294-08 (the route spec asserts `M5_FORBIDDEN` for the Developer).

## P2-3. Changed files
`git diff --name-status b229f548...a7897fc4`: 15 files, +1550 / -60 (191 of them generated: `apps/api/openapi.json`, `packages/api-client/src/schema.ts`).
- M2: `deployment.module.ts` (M), `public/dashboard.facade.ts` (A), `public/dashboard.int.spec.ts` (A)
- M5 api: `application/dashboard.service.ts` + `.spec.ts` (M), `http/dashboard.schema.ts`, `http/dashboard.int.spec.ts` (M)
- Lead path: `apps/api/src/app.module.ts` (M, one line)
- Web: `features/m5-platform/dashboard/` `dashboard.ts`, `dashboard-screen.tsx`, `dashboard.module.css`, `dashboard.spec.mjs` (M); `features/m1-pipeline/environments/index.ts` (M, exports `useEnvironments` and the `EnvironmentView` type)
- Generated: `apps/api/openapi.json`, `packages/api-client/src/schema.ts` (M)
- CODEOWNERS will ask: Dulmina (M2 folder), Trishan (`app.module.ts`, M1 web index).

## P2-4. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Deployment summary (#204) feeds the dashboard | Met | `m2-deployment/public/dashboard.int.spec.ts` (5 tests `[AC-T-M2-017] [C-034]`); `http/dashboard.int.spec.ts` "deployments" tests |
| [#294] Match Figma: "Deployed now" cards, Deployments health row | Partially met | `dashboard.spec.mjs` (card per environment, empty card, failed attempt, fallback, health row). Not built: see P2-7 |
| [#294] One failing summary shows a partial error | Met | `dashboard.service.spec.ts` "a failing deployments summary makes only that section unavailable"; `http/dashboard.int.spec.ts` "failing deployments leaves the others ok"; `dashboard.spec.mjs` "deployments that failed to load show a retry on their own card only" |
| [#178] Contract test (M2 section) | Met | `m2-deployment/public/dashboard.int.spec.ts`: newest attempt even if failed; latest release is the newest Active one, never Superseded or local-network-reset (ADR-027 r3.5); empty project; no other project's rows; non-member gets empty lists |
| R10: block number is a string in JSON | Met | `dashboard.service.spec.ts` "the block number leaves as a decimal string", `JSON.stringify` does not throw; route int spec returns `"9007199254740993"` |
| Test step 1: numbers match the Deployments and Registry lists | Met by test; manual PENDING | join test in `dashboard.spec.mjs` |
| Test step 2: a new project shows empty states | Met by test; manual PENDING | "a project with no environments…" and the empty-card test |
| R294-07 / R294-08 (review of part 1) | Fixed | `dashboard.spec.mjs` "[R294-07]…"; `http/dashboard.int.spec.ts` asserts `M5_FORBIDDEN` |
| Permission: any member reads, others 404, no session 401 | Met | unchanged route spec still passes; M2 reads deny a non-member |

## P2-5. Verification
All at `a7897fc4` (the commit after `13d20077` changes only web files; the api results hold, and were re-run at the head).
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm typecheck` (pre-commit hook, every commit) | all packages | PASS | 7/7 tasks |
| `pnpm --filter @chainops/web typecheck`, `pnpm --filter @chainops/web lint` | web (tokens:check + eslint) | PASS | |
| `pnpm --filter @chainops/api exec vitest run --project integration` on 6 files: m2 dashboard, m5 dashboard, projects, governance, `app-wiring`, m1 dashboard | api | PASS | 47/47. `app-wiring` boots the real module graph with `DeploymentModule` in `withDependencies` |
| `pnpm --filter @chainops/api exec vitest run src/modules/m5-platform/application/dashboard.service.spec.ts` | api unit | PASS | 11/11 |
| `node --import ./src/components/register-test-modules.mjs --test src/features/m5-platform/dashboard/dashboard.spec.mjs` in `apps/web` | web | PASS | 23/23 |
| the same command on `m1-pipeline/environments/*.spec.mjs` and `m5-platform/audit/*.spec.mjs` | web | PASS | 27/27; the M1 index gained an export |
| `pnpm openapi:generate` | drift | PASS | working tree stays clean |
- Same Windows-only local failures as part 1 (symlink `EPERM` in the api unit run, `tokens.spec.mjs` path, `lint:root` on `next-env.d.ts`); they pass on Linux CI at the part 1 head. CI for part 2: UNAVAILABLE until the branch is pushed.
- Coverage: UNAVAILABLE - not run with coverage. Not run: manual browser steps (stack not started), Playwright (no e2e for this screen).
- Test limitations: M3 and M4 providers do not exist (those sections stay `unavailable`). M2 provider in the route test is scripted; the real one is tested separately on a rollback transaction.

## P2-6. Known limitations and unfinished items
- ASSUMPTION (M2): the two Registry reads load the project's whole attempt and Active-entry history and pick the newest per environment. Fine at demo scale. If it matters, only an M2 repository read changes; an index would be a shared-table change, so ask first.
- ASSUMPTION: M2 sends one attempt and one release per environment, newest first; if more come, the web uses the first.
- OPEN (design): Figma shows the Local Hardhat card two ways (`get_metadata`: "No confirmed deployment…"; `get_design_context`: "Deployment confirmed", full address, chain 31337). Every environment uses the Sepolia card layout.
- Environments only M2 knows about (list failed or environment gone) get a card named after their network, without a connection badge.
- Deliberately not built: "Source run / commit" and "Watcher" rows (run number and commit for a `runId` are not in C-034; watcher is M3), "Next up" (P-51), header connection chips and network selector, "Deployments: no pending tx" workload line.
- Not in this PR: R294-05 (counts only over the latest 5 runs), R294-06 (per-section timeout, needs a decided value), lead decisions R294-01 and R294-02.
- No `AGENTS.md` for `apps/api/src/modules/m2-deployment/` or `m5-platform/`; the root `AGENTS.md` was followed.
- Open questions for owners: Dulmina (M2 facade and spec), Trishan (`app.module.ts`, M1 web index export).

## P2-7. Git
- Base: part 1 head `b229f548` (branch `294-project-dashboard`, PR #537, draft, not merged). Base on `main`: c8f59f4d (part 1's base).
- Branch: `294-deployed-now`. Reviewed implementation commit: `a7897fc4 feat(m5): show deployed now on the project dashboard`; before it `13d20077`, `4a1dc10d`, `1aaf0fc7`.
- Pushed to origin: yes (branch 294-deployed-now). PR: https://github.com/intelli-collective/ChainOps/pull/542 (draft, base main, stacked on #537). Working tree at handoff: clean except this file.
- After #537 merges: `git fetch && git rebase --onto origin/main b229f548 294-deployed-now && git push --force-with-lease` (ticket branch only), then re-check the range.

## P2-8. Instructions for Claude's review
- Review range: `b229f548...a7897fc4`
- Focus first on: `dashboard.service.ts` (`toDeploymentDashboardView`: bigint to string, no other field leaks), `dashboard.schema.ts` (strict output), `m2-deployment/public/dashboard.facade.ts` (only the two existing reads; scope by `projectId`), `app.module.ts` (one line), `dashboard-screen.tsx` and `dashboard.ts` (join by environment ID, no invented failure text).
- Security surfaces touched (A-K): B (authorization: `project.view` in M5 and in the M2 reads), F (deployment history and Registry data shown on the dashboard), I (environment separation: a release belongs to its own environment ID)
- Documentation consistency check needed: yes - ADR-027 r3.5 and r6, C-034, C-026
- Commands to re-run: `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m2-deployment/public/dashboard.int.spec.ts src/modules/m5-platform/http/dashboard.int.spec.ts src/app-wiring.int.spec.ts`; `node --import ./src/components/register-test-modules.mjs --test src/features/m5-platform/dashboard/dashboard.spec.mjs` in `apps/web`
- Out of scope, don't review: `apps/api/openapi.json` and `packages/api-client/src/schema.ts`; the Windows-only failures

## P2-9. Manual test steps for the non-author (Definition of Done A19)
Status: PENDING - manual, non-author. `pnpm dev:infra`, `pnpm db:seed:demo`, sign in as PM on a seeded project, open Overview.
1. Every environment of the project has a card under "Deployed now". A confirmed contract shows name and version, short address and the confirmation day; they match the Registry page.
2. The Deployments page shows the same newest attempt per environment; a failed newest attempt appears on the card as "Latest attempt" next to the contract that is still live.
3. A project with no deployments shows "No confirmed deployment yet" on every card and the Deployments row says "No deployments yet."; no red alerts.
4. There is no switch to make M2 fail on a running stack; that case is covered by the route int spec. Block the environments request in the browser's network tab: the cards stay, named after the network.

## Fix round 1 (part 2, after review round 2)
- Previous reviewed SHA: `a7897fc4`. New reviewed SHA: `0dd27179` (a `fixup!` of `a7897fc4`; the review report round 2 is `1e9c1b2f`, docs only). Delta to review: `git diff a7897fc4 0dd27179 -- apps` (3 web files, +171 / -12).
- ASSUMPTION: the fixup will be squashed into `a7897fc4` before the PR is marked ready (AGENTS.md section 6.5, `git rebase -i --autosquash` then `git push --force-with-lease` on the ticket branch). The SHAs in this section and in sections P2-7 and P2-8 then change; the delta above stays the same.

| ID | What changed | Files | Test evidence |
|---|---|---|---|
| R294-09 | `parseDeployment` now reads `registrySyncStatus` (null or a Shared-Enums #44 value; an unknown value makes that section unavailable). New pure helpers `attemptToShow`, `isWaitingForRegistry`, `registryWaitLine`. A confirmed attempt that is not the release's attempt and is `sync_pending` or `sync_failed` now shows a "Latest attempt" row with its Confirmed and sync badges and a Details link. With no release, the card says "Confirmed on the network; the Registry entry is not written yet" (or "...the Registry write failed") instead of "No confirmed deployment yet", and offers Registry and Deployment history instead of New deployment. With a release, the release stays and the row shows next to it | `dashboard.ts`, `dashboard-screen.tsx` | `dashboard.spec.mjs`: "[R294-09] a first deployment confirmed on the network but not in the Registry yet…", "…a Registry write that failed is said, not hidden", "…the live release stays, and a newer confirmed attempt waiting…", "…the Registry sync status is read…". The reviewer's probe (a confirmed `sync_pending` attempt, no release) now renders the wait line, "Latest attempt Confirmed Sync Pending" and the Registry links, and the health card agrees |
| R294-10 | The fixture uses `"registered"`; failed and pending attempts carry `null`. A test asserts that the old value `"synced"` turns the section into `unavailable` | `dashboard.spec.mjs` | "[AC-#294] [R294-09] the Registry sync status is read…" |

- ASSUMPTION (new): a confirmed attempt that is `registered` but is not the Active release (superseded, or lost to a local network reset) shows no wait text and no "Latest attempt" row, as before; the Registry page explains it. Test: "a registered attempt with no Active release… adds no wait text". If the Registry page should be echoed on the card, that is a design decision.
- Commands re-run at `0dd27179`: `node --import ./src/components/register-test-modules.mjs --test src/features/m5-platform/dashboard/dashboard.spec.mjs` in `apps/web`: PASS 28/28 (was 23). `pnpm --filter @chainops/web typecheck`: PASS. `pnpm --filter @chainops/web lint`: PASS. The pre-commit typecheck hook: PASS (7/7). API tests: NOT RUN, no API file changed (`git diff a7897fc4 0dd27179 --stat -- apps/api packages` is empty). CI for `0dd27179`: UNAVAILABLE until pushed.
- Not fixed, with reason or owner: R294-01 and R294-02 (lead, Trishan); R294-05 and R294-06 (Fazreen; R294-06 needs a decided timeout value); R294-11 (Dulmina and Fazreen: needs an M2 per-environment query, and any index is a shared-table change, so ask first). None of them is in this fix round by design.

## Rebase note (after fix round 1)
The branch was rebased onto a newer `main` and the fixup was squashed (`GIT_SEQUENCE_EDITOR=: git rebase -i --autosquash origin/main`). Every SHA above (sections P2-7, P2-8 and Fix round 1) is the one before the rebase. Review the new series, not the old one.
- Why: `main` moved to `86881c64` (#532, "show the real watcher status in the registry"). It edits `apps/api/src/modules/m2-deployment/deployment.module.ts`, next to my `m2.DEPLOYMENT_DASHBOARD` lines, so PR #542 was `CONFLICTING` and GitHub started no CI on `5bebb751`.
- Old base on `main`: `c8f59f4d`. New base: `86881c64`. Old head: `5bebb751`. New head of the code and docs before this note: `088fd78b`.
- Run: `git range-diff c8f59f4d..5bebb751 86881c64..088fd78b`. It shows `=` for every commit except three, as expected:
  - `deployment.module.ts` (the `feat(m2)` commit): conflict resolved by keeping main's version, which no longer exports `m3.WATCHER_READ_SERVICE`, and keeping `m2.DEPLOYMENT_DASHBOARD` in the exports.
  - `apps/web/package.json` (the part 1 `feat(m5)` commit): context lines only, from main's M3 test script change.
  - The `fixup!` commit `0dd27179` is gone, squashed into the feature commit.
- Old to new SHAs:

| Commit | Old | New |
|---|---|---|
| feat(m1): add dashboard summary read | `34b11b13` | `72253e9d` |
| feat(m5): add project dashboard endpoint | `fca57466` | `a6b53af7` |
| chore(contracts): regenerate openapi and api client (part 1) | `6a6f2a9d` | `c1534919` |
| feat(m5): show runs and activity on the project dashboard (part 1 reviewed SHA) | `96f0f2a7` | `2c8889a6` |
| docs: part 1 handoff, PR link, review round 1 | `9c054a9b`, `a2960c65`, `b229f548` | `88b99fec`, `926a5105`, `543f73d8` |
| feat(m2): add dashboard summary read | `1aaf0fc7` | `79da7efd` |
| feat(m5): add deployments to the project dashboard | `4a1dc10d` | `7f394370` |
| chore(contracts): regenerate openapi and api client (part 2) | `13d20077` | `e1b017d7` |
| feat(m5): show deployed now on the project dashboard (part 2 reviewed SHA, with the fix) | `a7897fc4` + `0dd27179` | `5396074f` |
| docs: part 2 handoff, PR link, review round 2, fix round 1 | `07aeecef`, `3f5eefb3`, `1e9c1b2f`, `5bebb751` | `c7a06851`, `6dcf3687`, `54398c60`, `088fd78b` |

- Part 2 range, new: `543f73d8...5396074f` (was `b229f548...a7897fc4` plus the fix `a7897fc4..0dd27179`). The code is the same apart from the conflict resolution above.
- Part 1 is not merged: #537 still has its own old SHAs. The part 1 commits here are the same patches with new SHAs. When #537 merges, `git rebase --onto origin/main <last part 1 commit here, 543f73d8> 294-deployed-now` drops them; regenerate `apps/api/openapi.json` and `packages/api-client/src/schema.ts` with `pnpm openapi:generate` if they conflict.
- Re-run on the rebased code (2026-12-24, Windows): `pnpm typecheck` PASS 7/7; `pnpm openapi:generate` no drift; `pnpm --filter @chainops/api lint` and `@chainops/web lint` PASS; `vitest run --project integration` on the m2 dashboard, m5 dashboard, projects, governance, `app-wiring` and m1 dashboard specs PASS 47/47; `vitest run --project integration src/modules/m2-deployment` PASS 97 (4 `*.hardhat.int.spec.ts` files, 5 tests, skipped by their own conditions, none touched here); `dashboard.service.spec.ts` PASS 11/11; web `dashboard.spec.mjs`, `m1-pipeline/environments/*.spec.mjs` and `m5-platform/audit/*.spec.mjs` PASS 55/55. A trial merge with `origin/main` is clean.
- CI on the rebased head: UNAVAILABLE until the branch is pushed with `git push --force-with-lease=294-deployed-now:5bebb751 origin 294-deployed-now` (ticket branch only). Last green CI: 14 of 14 on `3f5eefb3`, before the fix and the rebase.
