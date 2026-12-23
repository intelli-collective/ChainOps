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
