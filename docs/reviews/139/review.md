# Claude Review - #139 Repository listing and GitHub connection status reads

## 1. Phase and reviewed revision
- Handoff: docs/reviews/139/handoff.md
- Module / developer / tool: M1 / Dulmina03 / Antigravity
- Review range: 9ca13bde82373e3b12c73bd4260604d7b0248c82...3df0541e1e880850d5c77ecc5020fa8cb1813a7a (branch 139-repository-listing-connection-status, PR https://github.com/intelli-collective/ChainOps/pull/362)
- Revision check: handoff matches the code (merge-base = stated base; 10 changed files match; only `docs/reviews/139/handoff.md` after the reviewed SHA)
- Reviewer: Claude (claude-opus-5-5), 2026-12-06
- Skills applied: code-review + security-deployment-review (permission route, installation token handling)

## 2. Overall decision
**FAIL** - the new HTTP integration spec commits fixture users and never removes them, which breaks `test-integration` in CI (including this ticket's own C-032 contract suite).
Blocking items: R139-01

## 3. Critical findings
None.

## 4. High findings
### R139-01 HTTP spec leaks committed fixture rows; CI `test-integration` fails
- File: apps/api/src/modules/m1-pipeline/http/github-repositories.controller.int.spec.ts:105-107, 117-121
- Evidence: `beforeAll` runs `testDatabase().transaction(async (tx) => { await seedTenancy(tx) })`, which **commits** users, org and project. `afterAll` deletes only `repositories` and `githubInstallations`. CI run 47669891847: every later suite that seeds the same fixtures fails with `duplicate key value violates unique constraint "users_pkey"` (seedTenancy, test/support/m5/permission-real.ts:24): `github-status.int.spec.ts` (9 skipped, beforeAll failed), `permission.int.spec.ts` real side, `pipeline-runs.int.spec.ts` (3 failed), `notifications.table.int.spec.ts` (6 failed).
- Impact: the handoff's PASS for the C-032 contract suite holds only for the targeted local run (file-order dependent); in the full `pnpm test:int` the ticket's main AC is not shown and four unrelated suites break. The PR can't merge with a red required check.
- Recommended fix: seed inside a rollback transaction like the other suites (`openRollbackTx()` + a `DatabaseService` that runs in it), or delete everything the spec seeds (memberships, project, org, users) in `afterAll` in FK order. Then run the full `pnpm test:int`, not only the targeted files.
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R139-02 | Medium | apps/api/src/modules/m1-pipeline/public/github-status.facade.ts:23-26, 45-48 | `ctx` is ignored: no `project.view` / `org.view` check and no tenant scoping, while C-032 lists "Authorization: `project.view` / `org.view`". Any caller gets status for any project or org. No contract test covers a denied caller. | Ask M1 + M5 who enforces C-032 authorization. If the provider: call `permissions.assertCan(ctx, …)` (or `can` → `fail`) and add a denied-caller case to the contract suite. If the consumer: record that in the PR. | CONFIRMED (code); POSSIBLE (contract breach - owner decision) | Open |
| R139-03 | Medium | apps/api/src/modules/m1-pipeline/http/github-repositories.controller.ts:16-18; application/repositories.service.ts:106-113 | Response shape `ListedRepository` is a local TS interface, not a Zod schema in `packages/contracts` (API-21), and diverges from the C-031 `GrantedRepository` the wizard will use (`githubRepoId` + `releaseBranch` vs `repositoryId`). Two shapes for the same picker. | Ask M1 owner whether this route should return `GrantedRepository` via `ProjectSetupService.listGrantedRepositories`; if the shape stays, add a response schema to contracts (lead path, R4) in a follow-up. | CONFIRMED | Open |
| R139-04 | Medium | application/repositories.service.ts:63-65, 99-101 | GitHub 403 (also used for rate limits / secondary rate limits) and 404 are mapped to `GitHubInstallationRevokedError` → user sees 409 `M1_GITHUB_NOT_CONNECTED` "Connect GitHub first" while the installation is fine. | Treat 403 with `x-ratelimit-remaining: 0` or `retry-after` (and 429) as `UnavailableError("github")`; keep 401/404 as not connected. Add a unit test. | CONFIRMED (mapping); POSSIBLE (rate-limit 403 in practice) | Open |
| R139-05 | Medium | http/github-repositories.controller.ts:20 | Ticket scope says `GET /orgs/{slug}/github/repositories`; route uses `:orgId`. Labelled ASSUMPTION in the handoff with an open question. | Get the M1/M5 owner decision in the PR before merge; update the ticket or add the slug route. | CONFIRMED | Open (owner decision) |
| R139-06 | Low | application/repositories.service.ts:49-53 | Only the first 100 repositories are listed; more are silently dropped (ASSUMPTION noted). | Follow `Link: rel="next"` or open a follow-up ticket. | CONFIRMED | Open |
| R139-07 | Low | application/repositories.service.ts:172-177 | One sequential `hasBranch` call per non-`main` repo (up to 100 serial GitHub calls per page load). | Bounded concurrency (e.g. 5) or defer the check to C-031 `checkReleaseBranch` on selection. | CONFIRMED | Open |
| R139-08 | Low | application/repositories.service.ts:87 | `fullName` from GitHub is placed in the URL path unencoded. | Encode owner and repo separately (`encodeURIComponent` per segment). | CONFIRMED | Open |
| R139-09 | Low | pipeline.module.ts:31 | Core module now exports `GithubRepositoriesRepository` (BE-7: export only facade providers). Follows the existing #126 pattern. | Provide the repository in `PipelineHttpModule` instead, or note it in the PR. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| Contract suite passes; replaces TEMP-STAND-IN | Met | Not verified | Stand-in removed and `m1.GITHUB_STATUS_SERVICE` bound to `GitHubStatusFacade` (pipeline.module.ts:22). Targeted local run passes, but in CI the suite is skipped (beforeAll fails, R139-01). |
| Repository without access shows the documented status | Met | Met | `getProjectSourceStatus` returns `status: "disconnected"` + `lastError` (ADR-026 r11.1); listing returns `M1_GITHUB_NOT_CONNECTED` (Error-Codes row 100). Passes locally. |
| IMP-M1-007 non-`main` default branch; `@Requires('org.view')`; no secrets in responses/logs | Met | Met | `mainExists` checked when `defaultBranch !== "main"`; `@Requires("org.view")` + service `assertCan`; token absent from response body and logger (tests assert both). |
Not counted as requirements (proposals or open questions): `:orgId` vs `{slug}` route (R139-05); pagination beyond 100 (R139-06).

## 7. Security observations
- Permissions (route): `@Requires("org.view")` present; service re-checks `assertCan` and rejects non-user actors. Action code from Permission-Catalogue. 403 path tested. OK.
- Permissions (facade): C-032 reads not authorized by the provider - R139-02.
- GitHub installation token: minted outside any DB transaction (BE-12), not stored, not logged, not returned; test asserts it is absent from the body. OK.
- No signer, sandbox, webhook, migration or contract changes. `packages/contracts/**` untouched.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `pnpm --filter @chainops/api test` | PASS | PASS (40 files, 334 tests) |
| `vitest run --project integration` github-status + github-repositories specs | PASS | PASS locally (2 files, 11 tests) |
| `pnpm test:int` (CI `test-integration`, run 47669891847) | NOT RUN | FAIL (R139-01) |
| `pnpm lint`, `pnpm typecheck` | PASS | CI lint / typecheck PASS |
- Coverage and the quality of the tests: good positive and negative paths for the listing service (not connected, disconnected, revoked, upstream failure, denied). Contract suite runs both sides.
- Missing tests: denied/cross-tenant caller for C-032 (R139-02); GitHub 403 rate-limit mapping (R139-04); `hasBranch` true path for a non-`main` default branch through HTTP (spec stubs `hasBranch` to always `false`).

## 9. Unverified items
- C-032 contract suite in the full integration run - blocked by R139-01; verify with a green CI `test-integration`.
- Whether GitHub returns 403 for this installation-token endpoint on rate limits in practice (R139-04) - verify against GitHub REST docs for rate-limit responses.

---

## Review round 2 - 2026-12-06
- Previous reviewed SHA: 3df0541e1e880850d5c77ecc5020fa8cb1813a7a; new reviewed SHA: 8abcdd5e0c99470b0c10994c3a8af60ab86808d1; delta reviewed: `git range-diff 9ca13bd..3df0541 9ca13bd..8abcdd5` (base unchanged; only commit 3 changed, one file, +40/-35)

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R139-01 | Open (High) | Fixed and verified | Spec uses `startTestDatabase()` + `app.get(DatabaseService)`, stops the database in `afterAll` (same pattern as github-install.controller.int.spec.ts:62-87). Reviewer re-ran full `pnpm test:int`: 50 files, 356 passed, 1 skipped (pre-existing `skipIf` in rpc-client-factory.int.spec.ts:64). CI run 47671784793: `test-integration` pass; `github-status.int.spec.ts` 9 tests ran and passed. |
| R139-02 | Open (Medium) | Not fixed - owner decision requested (PR #362 comment 7460550489); owner: Trishan (M1) + M5 | unchanged code |
| R139-03 | Open (Medium) | Not fixed - listed on PR #362; owner: Trishan (M1) | unchanged code |
| R139-04 | Open (Medium) | Not fixed - listed on PR #362; owner: Dulmina03 / Trishan (M1) | unchanged code |
| R139-05 | Open (Medium) | Not fixed - owner decision requested (PR #362 comment 7460550489); owner: Trishan (M1) + M5 | unchanged code |
| R139-06…09 | Open (Low) | Not fixed | unchanged code |

Requirements now: "Contract suite passes; replaces TEMP-STAND-IN" → **Met** (verified in CI). Other ACs unchanged (Met).
- New findings: none (delta is test-only; no production code changed).
- Decision: **PASS WITH WARNINGS** - the blocking High is fixed and every AC is met and verified; R139-02…09 stay open with named owners and must be fixed or accepted by them (R139-02 and R139-05 before merge, per the PR question).

---

## Review round 3 - 2026-12-06 (owner decisions, no code change)
- Reviewed SHA unchanged: 8abcdd5e0c99470b0c10994c3a8af60ab86808d1. Decisions recorded on PR #362 (comment 7460764487).

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R139-02 | Open (Medium) | Accepted by Trishan (M1), 2026-12-06: the caller (M5) checks `project.view` / `org.view` before calling C-032; M1 answers only for the given ID. Contract wording change ("caller already has …") is a lead-path follow-up; M5 owner confirmation pending | Matches C-034 (Contract-Catalogue.md:442) and C-012 (:196); `getOrgInstallation` returns no `Result`, so it can't report "denied" |
| R139-05 | Open (Medium) | Closed - no change needed: `:orgId` follows API-03 (ADR-007 r3, "IDs (not slugs) in paths"); the ticket text is wrong. Ticket text fix is a lead-path follow-up | API-Conventions.md:35 |
| R139-03, R139-04 | Open (Medium) | Not fixed - owner: Trishan (M1) to decide: fix here or follow-up | unchanged |
| R139-06…09 | Open (Low) | Not fixed | unchanged |

- Route scoping checked: `@Requires` is a marker until T-M5-007 (requires.decorator.ts:1); `RepositoriesService.listForOrganization` enforces `assertCan(ctx, 'org.view', { type: 'organization', id: organizationId })` with the path `orgId`. No finding.
- New findings: none.
- Decision: **PASS WITH WARNINGS** (unchanged) - open warnings: R139-02 follow-up (M5 confirmation + contract text), R139-03, R139-04, R139-06…09.
