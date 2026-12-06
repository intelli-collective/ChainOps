# Review Handoff - #126 GitHub App install callback and installation linking

## 1. Phase
- Ticket: #126 / T-M1-004 - feat(m1): add GitHub App install callback and installation linking
- Module: M1 Pipeline & Execution
- Developer: Member 1 / Trishan (UNAVAILABLE - local git author used)
- Development tool: Antigravity (Gemini 4 Hydrogen)
- Date: 2026-12-06

## 2. Objective
Add `pipeline.github_installations` (T-13) and M1-private `pipeline.github_install_states`, authenticated install start and callback linking routes (`@Requires('org.github.manage')`) with OAuth user-access verification and atomic `m1.github.connected` audit recording, and an RS256 installation access token helper.

## 3. Implemented
- `pipeline.github_installations` (T-13, partial unique index on `github_installation_id` where `unlinked_at IS NULL`, FKs to `platform.organizations` and `platform.users`) and `pipeline.github_install_states` in single migration `0013_m1_add_github_installations.sql`, plus `@Requires` metadata decorator in `apps/api/src/platform/http/requires.decorator.ts`.
- `GithubInstallationsRepository` and `InstallationService` (`startInstall`, `handleCallback` with single-use 10-min session/user/org-bound state, `M1_INSTALLATION_NOT_ACCESSIBLE`, `M1_INSTALLATION_ALREADY_LINKED`, M5 `PermissionService` + `AuditService`, BE-12 network calls before tx).
- `InstallationTokenService` (`signAppJwt` with `node:crypto` RS256 + `mintToken`, never stores or logs private key, JWT, or token) with unit test `installation-token.spec.ts`.
- `GithubInstallController` (`POST /orgs/:orgId/github/install/start` and `/callback`) + integration tests (`installation.int.spec.ts`, `github-install.controller.int.spec.ts`).

## 4. Changed files
A	apps/api/db/migrations/0013_m1_add_github_installations.sql
A	apps/api/db/migrations/meta/0013_snapshot.json
M	apps/api/db/migrations/meta/_journal.json
A	apps/api/src/modules/m1-pipeline/application/installation-token.service.ts
A	apps/api/src/modules/m1-pipeline/application/installation-token.spec.ts
A	apps/api/src/modules/m1-pipeline/application/installation.int.spec.ts
A	apps/api/src/modules/m1-pipeline/application/installation.service.ts
A	apps/api/src/modules/m1-pipeline/http/github-install.controller.int.spec.ts
A	apps/api/src/modules/m1-pipeline/http/github-install.controller.ts
A	apps/api/src/modules/m1-pipeline/http/github-install.schema.ts
A	apps/api/src/modules/m1-pipeline/infra/github-installations.repository.ts
A	apps/api/src/modules/m1-pipeline/infra/tables/github-installations.table.ts
M	apps/api/src/modules/m1-pipeline/pipeline.http.module.ts
M	apps/api/src/modules/m1-pipeline/pipeline.module.ts
A	apps/api/src/platform/http/requires.decorator.ts

## 5. Approved references
- `AGENTS.md` - root rules (R1-R11, Git workflow, R10 bigint)
- `docs/predev/06-AI-Dev-Kit/modules/M1/AGENTS.md` - M1 scope, audit, permission rules
- `docs/predev/01-Decisions/ADR/ADR-018-github-integration-security.md` - §1 install callback, §4 installation tokens
- `docs/predev/01-Decisions/ADR/ADR-026-pipeline-rules.md` - rule 11 (`connected` / `disconnected`)
- `docs/predev/03-Shared-Data/Shared-Tables.md` - T-13 `pipeline.github_installations`
- `docs/predev/03-Shared-Data/Shared-Enums-and-States.md` - #20 `ConnectionStatus`, #21 `GithubRepoAccess`
- `docs/predev/04-Contracts/Jobs-and-Events.md` - `m1.github.connected` audit row
- `docs/predev/04-Contracts/Permission-Catalogue.md` - `org.github.manage`
- `docs/predev/04-Contracts/Error-Codes.md` - `M1_INSTALLATION_NOT_ACCESSIBLE`, `M1_INSTALLATION_ALREADY_LINKED`
- Not approved / open: `GithubRepoAccess` codes `all` / `selected` (PROPOSED in Shared-Enums §21); see Section 8

## 6. Acceptance criteria
| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
|---|---|---|
| [AC-T-M1-004] Forged / expired / reused / other-user state refused | Met | `installation.int.spec.ts` (`[AC-T-M1-004] refuses forged, expired, reused, or other-user/session state without writing`) |
| [AC-T-M1-004] Only Owner/Admin may connect (permission test) + archived/deleted org | Met | `installation.int.spec.ts` (`[AC-T-M1-004] refuses non-Owner/Admin with ROLE_INSUFFICIENT and deleted/archived org`) |
| [AC-T-M1-004] Installation not accessible / already linked refused | Met | `installation.int.spec.ts` (`M1_INSTALLATION_NOT_ACCESSIBLE`, `M1_INSTALLATION_ALREADY_LINKED`) |
| [AC-T-M1-004] Audit row written in same tx & rollback on failure | Met | `installation.int.spec.ts` (`[AC-T-M1-004] commits installation and m1.github.connected audit in one tx, and rolls back both on audit failure`) |
| [AC-T-M1-004] Token helper signs RS256 JWT and never logs secrets | Met | `installation-token.spec.ts` (280/280 unit tests pass) |

## 7. Verification
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Notes |
|---|---|---|---|
| `pnpm lint` | Full monorepo ESLint + Prettier + token check | PASS | 7/7 turbo tasks passed |
| `pnpm typecheck` | Full monorepo `tsc --noEmit` | PASS | 6/6 turbo tasks passed |
| `pnpm --filter @chainops/api test` | API unit test suite | PASS | 32 files, 280 tests passed |
| `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m1-pipeline/application/installation.int.spec.ts src/modules/m1-pipeline/http/github-install.controller.int.spec.ts` | New #126 integration suites (Testcontainers PG 18) | PASS | 2 files, 6 tests passed |
- Coverage: UNAVAILABLE - not requested by vitest run
- Not run, and why: `pnpm test:e2e` — no web UI in this ticket; full `pnpm test:int` — ran targeted #126 integration suites as requested
- Test limitations: `GitHubOAuthClient` and `GitHubAppTokenClient` are mocked in tests; M5 `PermissionStandIn` and `AuditStandIn` used per ticket instructions

## 8. Known limitations and unfinished items
- `ASSUMPTION:` Install OAuth state lives in M1-private table `pipeline.github_install_states` (same pattern as `github_setup_sessions` in #95, 10 min expiry, single-use `consumed_at`).
- `ASSUMPTION:` GitHub OAuth code exchange uses `POST https://github.com/login/oauth/access_token` and access check uses `GET https://api.github.com/user/installations?per_page=100`.
- `ASSUMPTION:` `GithubRepoAccess` codes `all` / `selected` are PROPOSED in Shared-Enums §21.
- `ASSUMPTION:` Invalid/expired/reused/other-session state returns `M1_INSTALLATION_NOT_ACCESSIBLE` (403) because `Error-Codes.md` has no separate `M1_INSTALL_STATE_INVALID` code.
- `ASSUMPTION:` `INSTALL_SESSION_RESOLVER` is a temporary fail-closed request-session bridge until T-M5-011 lands `CallContextFactory.fromRequest` (R3 prevents importing M5's internal `sessionOf`).
- `ASSUMPTION:` `InstallationService` uses `@Optional()` on `m5.PERMISSION_SERVICE` / `m5.AUDIT_SERVICE` (and fails closed if unset) because `PlatformAccessModule` is not `@Global()` and ESLint boundaries forbid `m1-pipeline` from importing `m5-platform/platform-access.module.ts`.
- Open questions for owners: confirm `PlatformAccessModule` `@Global()` export or `public/` module wiring for M1→M5 DI in `AppModule`, and whether `Error-Codes.md` should add a dedicated `M1_INSTALL_STATE_INVALID` code.

## 9. Git
- Base branch: main
- Base commit SHA: 268f6321e1bea9aaf946c8396729e02d51434b7c
- Implementation branch: 126-github-install-callback-linking
- Reviewed implementation commit SHA: cd5e6017c2c66b4eb149ec10e7096c8357d9ac12
- Pushed to origin: no
- Working tree at handoff: clean
- PR: UNAVAILABLE - not opened yet

## 10. Instructions for Claude's review
- Review range: `268f6321e1bea9aaf946c8396729e02d51434b7c...cd5e6017c2c66b4eb149ec10e7096c8357d9ac12`
- Focus first on: `apps/api/db/migrations/0013_m1_add_github_installations.sql`, `apps/api/src/modules/m1-pipeline/application/installation.service.ts`, `apps/api/src/modules/m1-pipeline/application/installation-token.service.ts`, and `apps/api/src/platform/http/requires.decorator.ts`
- Security surfaces touched (A-K from the security invariants): OAuth install callback, `@Requires('org.github.manage')` route & permission check, RS256 App JWT signing & installation token minting, lead-path migration `0013` and `platform/http/requires.decorator.ts`
- Documentation consistency check needed: no
- Commands to re-run: `pnpm --filter @chainops/api test`, `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m1-pipeline/application/installation.int.spec.ts src/modules/m1-pipeline/http/github-install.controller.int.spec.ts`
- Out of scope, don't review: `packages/contracts/**` (untouched)

## Fix round 1
- Previous reviewed commit SHA: `cd5e6017c2c66b4eb149ec10e7096c8357d9ac12`
- New reviewed commit SHA: `a6b50e5cbfdd5eccf2c8a76be932be6fc2e69311` (fixup commits `e2e3da5`, `f7b90b9`, `a6b50e5`)

| Finding | What changed | File | Test evidence |
|---|---|---|---|
| R126-01 | Moved `InstallationService` and `GithubInstallationsRepository` to `PipelineHttpModule`; added `@Global()` `CrossModuleWiringModule` in `AppModule` exporting `PlatformAccessModule` and `INSTALL_SESSION_RESOLVER` (using M5 `sessionOf`); removed `@Optional()` on `m5.PERMISSION_SERVICE`, `m5.AUDIT_SERVICE`, and `INSTALL_SESSION_RESOLVER` | `apps/api/src/cross-module-wiring.module.ts`, `apps/api/src/app.module.ts`, `apps/api/src/modules/m1-pipeline/pipeline.module.ts`, `apps/api/src/modules/m1-pipeline/pipeline.http.module.ts`, `apps/api/src/modules/m1-pipeline/application/installation.service.ts`, `apps/api/src/modules/m1-pipeline/http/github-install.controller.ts`, `apps/api/src/app-wiring.int.spec.ts` | `[AC-T-M1-004] wires real M5 permission and audit services into the install routes in AppModule`; `worker.spec.ts` (1/1 passed) |
| R126-02 | Added `ASSUMPTION:` doc comment noting `@Requires` is a metadata marker only until T-M5-007 adds the guard; lead-path file requiring lead approval | `apps/api/src/platform/http/requires.decorator.ts` | `pnpm lint`, `pnpm typecheck` |
| R126-03 | Added real-permission integration test with `realPermissions(tx)`, `realAudit(tx)`, and `seedTenancy(tx)` verifying Owner/Admin allowed and Member/PM refused with `ROLE_INSUFFICIENT` and zero DB writes | `apps/api/src/modules/m1-pipeline/application/installation.int.spec.ts` | `[AC-T-M1-004] allows only Owner/Admin to connect GitHub with the real permission service` |

### Commands re-run
- `pnpm lint` — PASS (7/7 turbo tasks)
- `pnpm typecheck` — PASS (6/6 turbo tasks)
- `pnpm --filter @chainops/api test` — PASS (32 test files, 280 tests)
- `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m1-pipeline/application/installation.int.spec.ts src/modules/m1-pipeline/http/github-install.controller.int.spec.ts src/app-wiring.int.spec.ts` — PASS (3 test files, 8 tests)
- Not fixed: R126-04…07 (deferred, see review)

### Open questions for the lead
1. Is the composition-root wiring (`apps/api/src/cross-module-wiring.module.ts`) OK, or should `PlatformAccessModule` be `@Global()`?
2. Is `apps/api/src/platform/http/requires.decorator.ts` (lead-path file) approved in this PR?
