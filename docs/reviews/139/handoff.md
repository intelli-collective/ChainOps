# Review Handoff - #139 Repository listing and GitHub connection status reads

## 1. Phase
- Ticket: #139 / T-M1-006 - feat(m1): add repository listing and GitHub connection status reads
- Module: M1 Pipeline & Execution
- Developer: Dulmina03 (local git author)
- Development tool: Antigravity (Gemini 4 Hydrogen)
- Date: 2026-12-06

## 2. Objective
List repositories visible to an organization's connected GitHub App installation (handling non-`main` default branches per `IMP-M1-007`) and implement the real `GitHubStatusService` (C-032), replacing its `TEMP-STAND-IN` and running the C-032 contract suite against both stand-in and real implementations.

## 3. Implemented
- `GithubRepositoriesRepository` and `RepositoriesService` (with injectable `GITHUB_REPOSITORIES_CLIENT` reusing `InstallationTokenService` from #126, checking `main` branch existence when `defaultBranch !== "main"`, mapping revoked/disconnected installations to `M1_GITHUB_NOT_CONNECTED` and upstream failures to `UnavailableError("github")`, no network calls inside DB tx, no secrets logged).
- `GitHubStatusFacade` implementing `m1.GitHubStatusService` (`getProjectSourceStatus`, `getOrgInstallation`, C-032), replacing the `m1.GITHUB_STATUS_SERVICE` `TEMP-STAND-IN` in `PipelineModule` and adding the `"real"` side to `github-status.int.spec.ts`.
- `GithubRepositoriesController` (`GET /api/v1/orgs/:orgId/github/repositories` with `@Requires("org.view")`) and HTTP integration tests in `github-repositories.controller.int.spec.ts`.

## 4. Changed files
A	apps/api/src/modules/m1-pipeline/application/repositories.service.spec.ts
A	apps/api/src/modules/m1-pipeline/application/repositories.service.ts
M	apps/api/src/modules/m1-pipeline/application/temp-stand-in.providers.ts
A	apps/api/src/modules/m1-pipeline/http/github-repositories.controller.int.spec.ts
A	apps/api/src/modules/m1-pipeline/http/github-repositories.controller.ts
A	apps/api/src/modules/m1-pipeline/infra/github-repositories.repository.ts
M	apps/api/src/modules/m1-pipeline/pipeline.http.module.ts
M	apps/api/src/modules/m1-pipeline/pipeline.module.ts
A	apps/api/src/modules/m1-pipeline/public/github-status.facade.ts
M	apps/api/src/modules/m1-pipeline/public/github-status.int.spec.ts

## 5. Approved references
- `AGENTS.md` - root rules (R1-R11, Git workflow, R3 module boundaries)
- `docs/predev/06-AI-Dev-Kit/modules/M1/AGENTS.md` - M1 scope, C-032, `IMP-M1-007`
- `docs/predev/01-Decisions/ADR/ADR-026-pipeline-rules.md` - rule 11 (`connected` / `disconnected`, release branch `main`)
- `docs/predev/04-Contracts/Contract-Catalogue.md` - C-032 `GitHubStatusService`
- `docs/predev/04-Contracts/contracts.d.ts` - `ProjectSourceStatus`, `OrgInstallationStatus`, `GitHubStatusService`
- `docs/predev/04-Contracts/Permission-Catalogue.md` - `org.view`
- `docs/predev/04-Contracts/Error-Codes.md` - `M1_GITHUB_NOT_CONNECTED`, `PLATFORM_NOT_FOUND`
- Not approved / open: see Section 8 (`ASSUMPTION:` items)

## 6. Acceptance criteria
| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
|---|---|---|
| [AC-T-M1-006] Contract suite passes; replaces TEMP-STAND-IN | Met | `github-status.int.spec.ts` (9/9 passed: 4 stand-in, 4 real, 1 revoked/disconnected) |
| [AC-T-M1-006] Repository without access shows documented status | Met | `github-status.int.spec.ts` (`status: "disconnected"`, `lastError`); `repositories.service.spec.ts` (`M1_GITHUB_NOT_CONNECTED`) |
| [AC-T-M1-006] Non-`main` default branch handling (`IMP-M1-007`), `@Requires('org.view')`, no secrets in responses/logs | Met | `repositories.service.spec.ts` (3/3), `github-repositories.controller.int.spec.ts` (2/2) |

## 7. Verification
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Notes |
|---|---|---|---|
| `pnpm lint` | Full monorepo ESLint + Prettier + token check | PASS | 7/7 turbo tasks passed |
| `pnpm typecheck` | Full monorepo `tsc --noEmit` | PASS | 6/6 turbo tasks passed |
| `pnpm --filter @chainops/api test` | API unit test suite | PASS | 40 test files, 334 tests passed |
| `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m1-pipeline/public/github-status.int.spec.ts src/modules/m1-pipeline/http/github-repositories.controller.int.spec.ts src/app-wiring.int.spec.ts` | #139 contract + HTTP + AppModule wiring suites | PASS | 3 test files, 12 tests passed |
- Coverage: UNAVAILABLE - not requested by vitest run
- Not run, and why: `pnpm test:e2e` — no web UI in this ticket; full `pnpm test:int` — ran targeted #139 integration suites + `app-wiring.int.spec.ts`
- Test limitations: `GitHubRepositoriesClient` and `GitHubAppTokenClient` mocked in tests; `PermissionStandIn` used in HTTP spec (real `PermissionFacade` tested in #126)

## 8. Known limitations and unfinished items
- `ASSUMPTION:` `GithubRepositoriesController` uses `GET /orgs/:orgId/github/repositories` (UUIDv7 `orgId`, matching #126) instead of `{slug}` because M5 has no public org-slug lookup facade (R3).
- `ASSUMPTION:` `FetchGitHubRepositoriesClient` queries `GET /installation/repositories?per_page=100`; add `Link` pagination if >100 repositories are granted.
- Open questions for owners: confirm whether M5 will add a public org-slug lookup facade if `{slug}` is required on M1 HTTP routes.

## 9. Git
- Base branch: main
- Base commit SHA: 9ca13bde82373e3b12c73bd4260604d7b0248c82
- Implementation branch: 139-repository-listing-connection-status
- Reviewed implementation commit SHA: 3df0541e1e880850d5c77ecc5020fa8cb1813a7a
- Pushed to origin: yes
- Working tree at handoff: clean
- PR: https://github.com/intelli-collective/ChainOps/pull/362

## 10. Instructions for Claude's review
- Review range: `9ca13bde82373e3b12c73bd4260604d7b0248c82...3df0541e1e880850d5c77ecc5020fa8cb1813a7a`
- Focus first on: `apps/api/src/modules/m1-pipeline/application/repositories.service.ts`, `apps/api/src/modules/m1-pipeline/public/github-status.facade.ts`, and `apps/api/src/modules/m1-pipeline/http/github-repositories.controller.ts`
- Security surfaces touched (A-K from the security invariants): `@Requires('org.view')` route, GitHub installation token handling (never logged/returned)
- Documentation consistency check needed: no
- Commands to re-run: `pnpm --filter @chainops/api test`, `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m1-pipeline/public/github-status.int.spec.ts src/modules/m1-pipeline/http/github-repositories.controller.int.spec.ts`
- Out of scope, don't review: `packages/contracts/**` (untouched)

## Fix round 1
- Previous reviewed SHA: 3df0541e1e880850d5c77ecc5020fa8cb1813a7a
- New reviewed SHA: 8abcdd5e0c99470b0c10994c3a8af60ab86808d1 (fixup squashed into `feat(m1): add repository listing route and integration tests`)
- Base unchanged: 9ca13bde82373e3b12c73bd4260604d7b0248c82 (range-diff: `git range-diff 9ca13bd..3df0541 9ca13bd..8abcdd5`)

| Finding | What changed | Files | Test evidence |
|---|---|---|---|
| R139-01 | HTTP spec now owns an isolated database (`startTestDatabase()`), seeds through `DatabaseService`, stops the database in `afterAll`; no committed rows leak into the shared test database | `apps/api/src/modules/m1-pipeline/http/github-repositories.controller.int.spec.ts` | full `pnpm test:int`: 50 files, 356 passed, 1 skipped (Hardhat-node `skipIf`, unrelated); CI run 47671784793 `test-integration` pass |

| Command | Result |
|---|---|
| `pnpm lint` | PASS |
| `pnpm typecheck` | PASS |
| `pnpm test:int` (full) | PASS (50 files, 356 passed, 1 skipped) |
| CI on PR #362 (run 47671784793) | all checks pass |

Not fixed in this round:
- R139-02 (C-032 facade authorization) and R139-05 (`:orgId` vs `{slug}`): owner decision requested on PR #362 (https://github.com/intelli-collective/ChainOps/pull/362#issuecomment-7460550489), M1 owner Trishan + M5.
- R139-03, R139-04 (Medium) and R139-06…09 (Low): listed on PR #362; fix here or in a follow-up as the M1 owner decides.
