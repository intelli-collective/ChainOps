# Review Handoff - #128 Environments (Local Hardhat & Sepolia) with Chain-ID Check

## 1. Phase
- Ticket: #128 / T-M1-025 - feat(m1): add environments with Local and Sepolia and the chain-ID check
- Module: M1 Pipeline & Execution
- Developer: Dulmina03 (local git author)
- Development tool: Antigravity (Gemini 4 Hydrogen)
- Date: 2026-12-07

## 2. Objective
Add the `pipeline.environments` table and migration, implement environment creation for `local_hardhat` (chain ID `31337`, 1 confirmation) and `sepolia` (chain ID `11155111`, 2 confirmations) with ADR-016 encrypted RPC URL storage, enforce the ADR-026 rule 11 chain-ID probe check, record `m1.environment.created` in the same database transaction, and expose the `@Requires("environment.edit")` HTTP endpoint without ever returning or logging the RPC URL.

## 3. Implemented
- `pipeline.environments` Drizzle table (`apps/api/src/modules/m1-pipeline/infra/tables/environments.table.ts`) matching Shared-Tables T-20 and migration `apps/api/db/migrations/0017_m1_add_environments.sql` (including cross-schema foreign keys to `platform.projects(id)` and `platform.users(id)`).
- `EnvironmentsRepository` (`apps/api/src/modules/m1-pipeline/infra/environments.repository.ts`) for reading/inserting `pipeline.environments` rows.
- `EnvironmentsService` (`apps/api/src/modules/m1-pipeline/application/environments.service.ts`) with:
  - `local_hardhat` defaults (`chainId = 31337`, `confirmationsRequired = 1`, `rpcUrlCiphertext = null`, `connectionStatus = 'not_checked'`).
  - `sepolia` validation (HTTPS-only, SSRF host rejection mapped to `M1_ENVIRONMENT_RPC_URL_REJECTED` 400), live `eth_chainId` probe via injectable `CHAIN_ID_PROBE` (`FetchChainIdProbe` using built-in `fetch` with `AbortSignal.timeout(10_000)` outside any DB transaction), refusal on wrong chain ID with `M1_ENVIRONMENT_WRONG_CHAIN` (409), and ADR-016 `DataEncryptionService` encryption (`purpose: "rpc-url"`, key version stored).
  - Duplicate network per project mapped to `M1_ENVIRONMENT_ALREADY_EXISTS` (409).
  - Transactional insert + `audit.recordInTx` (`m1.environment.created`, metadata containing only `environmentId`, `network`, `chainId`, `connectionStatus` — never the RPC URL).
- `EnvironmentsController` (`POST /api/v1/projects/:projectId/environments`, `@Requires("environment.edit")`, Zod 4 strict schema in `environments.schema.ts`, response DTO omitting `rpcUrlCiphertext` / `rpcUrl` / `rpcUrlKeyVersion`) wired into `PipelineHttpModule`.
- Integration tests in `environments.service.int.spec.ts` (3 tests) and `environments.controller.int.spec.ts` (1 test).

## 4. Changed files
A	apps/api/db/migrations/0017_m1_add_environments.sql
A	apps/api/db/migrations/meta/0017_snapshot.json
M	apps/api/db/migrations/meta/_journal.json
A	apps/api/src/modules/m1-pipeline/application/environments.service.int.spec.ts
A	apps/api/src/modules/m1-pipeline/application/environments.service.ts
A	apps/api/src/modules/m1-pipeline/http/environments.controller.int.spec.ts
A	apps/api/src/modules/m1-pipeline/http/environments.controller.ts
A	apps/api/src/modules/m1-pipeline/http/environments.schema.ts
A	apps/api/src/modules/m1-pipeline/infra/environments.repository.ts
A	apps/api/src/modules/m1-pipeline/infra/tables/environments.table.ts
M	apps/api/src/modules/m1-pipeline/pipeline.http.module.ts

## 5. Approved references
- `AGENTS.md` - root rules (R1-R11, Git workflow, R3 module boundaries)
- `docs/predev/06-AI-Dev-Kit/modules/M1/AGENTS.md` - M1 scope and security rules
- `docs/predev/01-Decisions/ADR/ADR-026-pipeline-rules.md` - rule 11 (Local Hardhat `31337`, Sepolia `11155111`, chain-ID check)
- `docs/predev/01-Decisions/ADR/ADR-016-secrets-and-keys.md` - `DataEncryptionService` encrypted storage
- `docs/predev/03-Shared-Data/Shared-Tables.md` - T-20 `pipeline.environments`
- `docs/predev/03-Shared-Data/Shared-Enums-and-States.md` - #22 `Network`, #25 `EnvironmentConnectionStatus`
- `docs/predev/04-Contracts/Jobs-and-Events.md` - audit row `m1.environment.created`
- `docs/predev/04-Contracts/Permission-Catalogue.md` - `environment.edit`
- `docs/predev/04-Contracts/Error-Codes.md` - `M1_ENVIRONMENT_WRONG_CHAIN`, `M1_ENVIRONMENT_RPC_URL_REJECTED`, `M1_ENVIRONMENT_ALREADY_EXISTS`
- Not approved / open: see Section 8 (`ASSUMPTION:` items)

## 6. Acceptance criteria
| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
|---|---|---|
| [AC-T-M1-025] Table `pipeline.environments` + one migration (`m1_add_environments`) | Met | `0017_m1_add_environments.sql`, `environments.table.ts`, integration tests |
| [AC-T-M1-025] Create `local_hardhat` and `sepolia` environments; RPC URL stored encrypted and never returned in API responses, logs, or audit | Met | `environments.service.int.spec.ts` (`creates local_hardhat and sepolia environments with encrypted RPC URL omitted from responses and audit`) |
| [AC-T-M1-025] Wrong chain ID refused with `M1_ENVIRONMENT_WRONG_CHAIN` (409) per ADR-026 r11 | Met | `environments.service.int.spec.ts` (`refuses a Sepolia RPC URL whose chain ID does not match 11155111 with M1_ENVIRONMENT_WRONG_CHAIN`) |
| [AC-T-M1-025] Audit event `m1.environment.created` written in the same transaction (`recordInTx`) | Met | `environments.service.int.spec.ts` (`audit.listRecentForProject` check) |
| [AC-T-M1-025] Route uses `@Requires('environment.edit')`; permission denied and archived project refused | Met | `environments.service.int.spec.ts` (`PERMISSION_DENIED` / `PROJECT_ARCHIVED` via `PermissionStandIn`), `environments.controller.int.spec.ts` (`403` for non-privileged role, `201` for privileged role) |

## 7. Verification
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Notes |
|---|---|---|---|
| `pnpm lint` | Full monorepo ESLint + Prettier + token check | PASS | 7/7 turbo tasks passed |
| `pnpm typecheck` | Full monorepo `tsc --noEmit` | PASS | 6/6 turbo tasks passed |
| `pnpm --filter @chainops/api test` | API unit test suite | PASS | 43 test files, 341 tests passed |
| `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m1-pipeline/application/environments.service.int.spec.ts src/modules/m1-pipeline/http/environments.controller.int.spec.ts` | #128 integration suites | PASS | 2 test files, 4 tests passed |
| `pnpm test:int` | Full integration suite | FAIL (2 unrelated pre-existing suites) | 53/55 files passed (372 passed, 9 skipped). `tenancy.int.spec.ts` passed (18/18) when re-run sequentially; `webhook.controller.int.spec.ts` failed (8/8 with HTTP 404 on `/api/v1/github/webhook`, untouched by #128) |
- Coverage: UNAVAILABLE - not requested by vitest run
- Not run, and why: `pnpm test:e2e` — no web UI in this ticket
- Test limitations: `ChainIdProbe` is mocked in integration tests (no live Sepolia RPC node); `PermissionStandIn` is used in `environments.service.int.spec.ts` for `PROJECT_ARCHIVED` (controller spec tests real HTTP guard enforcement with `PermissionStandIn`).

## 8. Known limitations and unfinished items
- `ASSUMPTION:` `EnvironmentsController` uses `INSTALL_SESSION_RESOLVER` (reused from `github-install.controller.ts` in #126) because `m5.CALL_CONTEXT_FACTORY.fromRequest` (#134) is not yet ready.
- `ASSUMPTION:` `FetchChainIdProbe` uses built-in `fetch` (`eth_chainId` JSON-RPC POST with 10s timeout) instead of `viem` because `viem` is currently only in `apps/api/package.json` `devDependencies` (rule §8.7: no unapproved runtime dependency added).
- `ASSUMPTION:` Private/loopback/link-local/metadata hosts are rejected for Sepolia RPC URLs (`M1_ENVIRONMENT_RPC_URL_REJECTED` 400); DNS rebinding protection is not implemented in `FetchChainIdProbe` without an approved SSRF HTTP client.
- Open questions for owners: confirm whether `viem` should be promoted to `dependencies` in `apps/api/package.json` for `ChainIdProbe`, and whether `GET /api/v1/projects/:projectId/environments` or `EnvironmentReadService` (`C-031`) should be implemented in a follow-up ticket.

## 9. Git
- Base branch: main
- Base commit SHA: 55c1023ec73f4df9b097f15b7cd40ca3d520d5a2
- Implementation branch: 128-environments-local-sepolia-chain-id
- Reviewed implementation commit SHA: ec0596011d33b744ef36e2037bf1fcd2c373d018
- Pushed to origin: no (per task instructions)
- Working tree at handoff: clean once this handoff is committed
- PR: none (not opened per task instructions)

## 10. Instructions for Claude's review
- Review range: `55c1023ec73f4df9b097f15b7cd40ca3d520d5a2...ec0596011d33b744ef36e2037bf1fcd2c373d018`
- Focus first on: `apps/api/src/modules/m1-pipeline/application/environments.service.ts`, `apps/api/src/modules/m1-pipeline/http/environments.controller.ts`, `apps/api/src/modules/m1-pipeline/infra/tables/environments.table.ts`, and `apps/api/db/migrations/0017_m1_add_environments.sql`
- Security surfaces touched: `@Requires('environment.edit')` route, ADR-016 `DataEncryptionService` (`purpose: "rpc-url"`), Sepolia RPC URL validation (SSRF/HTTPS), zero RPC URL leakage in responses/logs/audit
- Documentation consistency check needed: no
- Commands to re-run: `pnpm --filter @chainops/api test`, `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m1-pipeline/application/environments.service.int.spec.ts src/modules/m1-pipeline/http/environments.controller.int.spec.ts`
- Out of scope, don't review: `packages/contracts/**` (untouched)
