# Review Handoff - #157 feat(m1): add the run read service and runs API

## 1. Phase
- Ticket: #157 / T-M1-022 - feat(m1): add the run read service and runs API
- Module: m1 (reviewer @Trishan0; lane M3 picks this M1 ticket)
- Developer: achinim2004
- Development tool: Claude Code (Opus 5.5)
- Date: 2026-12-07

## 2. Objective
Serve runs to the UI and to M2/M4/M5 through one read service (C-007), replacing its
TEMP-STAND-IN, and add the runs list and run detail routes.

## 3. Implemented
- `infra/runs.repository.ts`: run, stage and artifact reads; project ID always in the WHERE clause (API-05).
- `application/run-read.service.ts`: `RunReadServiceImpl` (C-007 `getEvidence`, `getRunSummaries`), bound to `m1.RUN_READ_SERVICE` in `PipelineModule`; the TEMP-STAND-IN binding is removed. Scope = the run's project equals `ctx.projectId`. Mapping helpers and the cursor codec live here.
- `application/runs-query.service.ts`: `RunsQueryService` (HTTP only, in `PipelineHttpModule`): `project.view` check, then list (newest first, `limit + 1` rows to know if there is a next page) and detail with stages.
- `http/runs.controller.ts` + `runs.schema.ts`: `GET /api/v1/projects/{projectId}/runs?limit&cursor` and `GET /api/v1/projects/{projectId}/runs/{runNumber}`; context from `m5.CALL_CONTEXT_FACTORY`; every denial, another project's run and a missing run → 404 `PLATFORM_NOT_FOUND`.
- Tests: contract suite real side on a private database; HTTP tests; mapping unit tests; seed helper `test/support/m1/runs.ts` (run #128 as in the M1 stand-in, queued run #129).
- The four other M1 HTTP test modules (environments included, from #367) now provide the `CallContextFactory` stand-in, because `RunsController` is in the same HTTP module.

## 4. Changed files
```
M	apps/api/openapi.json
A	apps/api/src/modules/m1-pipeline/application/run-read.service.spec.ts
A	apps/api/src/modules/m1-pipeline/application/run-read.service.ts
A	apps/api/src/modules/m1-pipeline/application/runs-query.service.ts
M	apps/api/src/modules/m1-pipeline/application/temp-stand-in.providers.ts
M	apps/api/src/modules/m1-pipeline/http/environments.controller.int.spec.ts
M	apps/api/src/modules/m1-pipeline/http/github-install.controller.int.spec.ts
M	apps/api/src/modules/m1-pipeline/http/github-repositories.controller.int.spec.ts
M	apps/api/src/modules/m1-pipeline/http/github-setup.controller.int.spec.ts
A	apps/api/src/modules/m1-pipeline/http/runs.controller.int.spec.ts
A	apps/api/src/modules/m1-pipeline/http/runs.controller.ts
A	apps/api/src/modules/m1-pipeline/http/runs.schema.ts
A	apps/api/src/modules/m1-pipeline/infra/runs.repository.ts
M	apps/api/src/modules/m1-pipeline/pipeline.http.module.ts
M	apps/api/src/modules/m1-pipeline/pipeline.module.ts
M	apps/api/src/modules/m1-pipeline/public/run-read.int.spec.ts
A	apps/api/test/support/m1/runs.ts
M	packages/api-client/src/schema.ts
A	docs/reviews/157/handoff.md
```

## 5. Approved references
- packages/contracts/src/m1/runs.ts - C-007 `RunReadService`, `RunEvidence`, `RunSummary`
- docs/predev/01-Decisions/ADR/ADR-026-pipeline-rules.md - rule 13.3
- docs/predev/02-Platform/API-Conventions.md - API-04, API-05, API-06, API-15
- docs/predev/04-Contracts/Permission-Catalogue.md - row 10 `project.view`
- docs/predev/06-AI-Dev-Kit/modules/M1/AGENTS.md - tests expected (TST-09, TST-11)
- ASSUMPTION: a C-007 context without `projectId` sees no runs (all consumers work inside one project).
- ASSUMPTION: `durationMs` = `finished_at - started_at`; null until both exist.
- ASSUMPTION: evidence `commitSha` is `""` before checkout (the contract type is not nullable).
- ASSUMPTION: 404 code `PLATFORM_NOT_FOUND`; API-06's example `M1_RUN_NOT_FOUND` is not in the error catalogue.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Contract suite passes | Met | `RunReadService contract (real)` + `(stand-in)` in `public/run-read.int.spec.ts`: 9 tests passed in CI run 47745825041 |
| Project scoping test: other project's run → 404 | Met | `[AC-T-M1-022-02] another project's run is 404...` in `http/runs.controller.int.spec.ts` (7 tests passed, same run); `[C-007] a context for another project sees no runs` |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm --filter @chainops/api typecheck` | api | PASS | |
| `pnpm lint` | workspace | PASS | |
| `pnpm --filter @chainops/api test` | api unit | 352/352 | Node 24.23.0, after the rebase on 3136a93 |
| CI `test-integration`, run 47745825041 | api integration | PASS | includes both new int specs; run before the rebase, CI re-runs on the PR |
| CI other jobs on PR #366 | all | PASS (11/11) | before the rebase |
- Coverage: UNAVAILABLE - not measured
- Not run locally: integration tests (no Docker on this machine).

## 8. Known limitations and unfinished items
- The real `CallContextFactory.fromRequest` (PR #363, T-M5-011) is now on main; tests use the M5 stand-in.
- The archived-project test shows the routes need only `project.view` and never call the lifecycle guard; it does not archive a real project (that table is M5's).
- Response shapes (`Page<RunSummary>`, `RunDetail`) are TypeScript types, not Zod schemas, as in the other M1 routes; since #119 the routes are in `openapi.json`, but without response schemas.
- First CI run failed: the worker had no M5 permission service for `RunReadServiceImpl`, and the other M1 HTTP tests had no `CallContextFactory`. Fixed by moving the HTTP check to `RunsQueryService`; the fix is squashed into the routes commit.

## 9. Git
- Base branch: main
- Base commit SHA: 3136a93
- Implementation branch: 157-run-read-service
- Reviewed implementation commit SHA: 7f1a4e7
- Pushed to origin: yes
- Working tree at handoff: clean
- PR: #366 (draft)

## 10. Instructions for Claude's review
- Review range: `3136a93...7f1a4e7`
- Focus first on: `runs.repository.ts` (project scoping in every query), `runs-query.service.ts` (permission → 404), `run-read.service.ts` (evidence mapping)
- Security surfaces touched (A-K): permissions (project.view, 404 on denial); no secrets; log storage key not exposed
- Documentation consistency check needed: no
- Commands to re-run: `pnpm --filter @chainops/api test`; `pnpm test:int` (Docker)
- Out of scope, don't review: M5's context factory (#363)
