# Review Handoff - #128 Environments (Local Hardhat & Sepolia) with Chain-ID Check

## 1. Phase
- Ticket: #128 / T-M1-025 - feat(m1): add environments with Local and Sepolia and the chain-ID check
- Module: M1 Pipeline & Execution
- Developer: Dulmina03 (local git author)
- Development tool: Antigravity (Gemini 4 Hydrogen)
- Date: 2026-12-07

## 2. Objective
Add the `pipeline.environments` table and migration, implement environment creation for `local_hardhat` (chain ID `31337`, 1 confirmation) and `sepolia` (chain ID `11155111`, 2 confirmations) with ADR-016 encrypted RPC URL storage, enforce the ADR-026 rule 11 chain-ID probe check and ADR-021 rule 6 SSRF guards, record `m1.environment.created` in the same database transaction, and expose the `@Requires("environment.edit")` HTTP endpoint without ever returning or logging the RPC URL.

## 3. Implemented
- `pipeline.environments` Drizzle table (`apps/api/src/modules/m1-pipeline/infra/tables/environments.table.ts`) matching Shared-Tables T-20 and migration `apps/api/db/migrations/0017_m1_add_environments.sql` (including cross-schema foreign keys to `platform.projects(id)` and `platform.users(id)`).
- `EnvironmentsRepository` (`apps/api/src/modules/m1-pipeline/infra/environments.repository.ts`) for reading/inserting `pipeline.environments` rows, letting PostgreSQL constraint errors (`22xxx`/`23xxx`) surface rather than masking them as `UnavailableError("database")`.
- `EnvironmentsService` (`apps/api/src/modules/m1-pipeline/application/environments.service.ts`) with:
  - `local_hardhat` defaults (`chainId = 31337`, `confirmations = 1`, `rpcUrlCiphertext = null`, `connectionStatus = 'reachable'` after probe).
  - `sepolia` validation (HTTPS-only, IPv4/IPv6/CGNAT/ULA/link-local/metadata/IPv4-mapped-IPv6/NAT64 blocklist, DNS resolution via injectable `DNS_LOOKUP` mapped to `M1_ENVIRONMENT_RPC_URL_REJECTED` 400), live `eth_chainId` probe via injectable `CHAIN_ID_PROBE` (`FetchChainIdProbe` using built-in `fetch` with `redirect: "error"`, `AbortSignal.timeout(10_000)`, and a 1 MiB response cap outside any DB transaction), refusal on wrong chain ID with `M1_ENVIRONMENT_WRONG_CHAIN` (409), and ADR-016 `DataEncryptionService` encryption (`purpose: "rpc-url"`, key version embedded in the `v1.k1.` ciphertext prefix).
  - Duplicate environment name per project mapped to `M1_ENVIRONMENT_NAME_TAKEN` (409).
  - Transactional insert + `audit.recordInTx` (`m1.environment.created`, details `{ environmentId, name, network, chainId }` — never the RPC URL).
- `EnvironmentsController` (`POST /api/v1/orgs/:orgId/projects/:projectId/environments`, `@Requires("environment.edit")`, Zod 4 strict schema in `environments.schema.ts` requiring `https:` for Sepolia `explorerUrl`, response DTO omitting `rpcUrlCiphertext` / `rpcUrl`) wired into `PipelineHttpModule` alongside `WebhookController` and its providers.
- Integration tests in `environments.service.int.spec.ts` (6 tests) and `environments.controller.int.spec.ts` (1 test).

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
- `docs/predev/01-Decisions/ADR/ADR-021-deployment-and-webhooks.md` - rule 6 (SSRF rules: DNS check, private/CGNAT/ULA/link-local/mapped-IPv6 block, `redirect: "error"`, 10s timeout, 1 MB cap)
- `docs/predev/01-Decisions/ADR/ADR-016-secrets-and-keys.md` - `DataEncryptionService` encrypted storage
- `docs/predev/03-Shared-Data/Shared-Tables.md` - T-20 `pipeline.environments`
- `docs/predev/03-Shared-Data/Shared-Enums-and-States.md` - #22 `Network`, #25 `EnvironmentConnectionStatus`
- `docs/predev/04-Contracts/Jobs-and-Events.md` - audit row `m1.environment.created`
- `docs/predev/04-Contracts/Permission-Catalogue.md` - `environment.edit`
- `docs/predev/04-Contracts/Error-Codes.md` - `M1_ENVIRONMENT_WRONG_CHAIN`, `M1_ENVIRONMENT_RPC_URL_REJECTED`, `M1_ENVIRONMENT_NAME_TAKEN`
- Not approved / open: see Section 8 (`ASSUMPTION:` items)

## 6. Acceptance criteria
| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
|---|---|---|
| [AC-T-M1-025] Table `pipeline.environments` + one migration (`m1_add_environments`) | Met | `0017_m1_add_environments.sql`, `environments.table.ts`, integration tests |
| [AC-T-M1-025] Create `local_hardhat` and `sepolia` environments; RPC URL stored encrypted and never returned in API responses, logs, or audit | Met | `environments.service.int.spec.ts` (`creates local_hardhat and encrypted sepolia environments, and never exposes rpcUrl in view or audit`) |
| [AC-T-M1-025] Wrong chain ID refused with `M1_ENVIRONMENT_WRONG_CHAIN` (409) per ADR-026 r11 | Met | `environments.service.int.spec.ts` (`refuses wrong chain ID with M1_ENVIRONMENT_WRONG_CHAIN and private/http RPC URLs`) |
| [AC-T-M1-025] SSRF guards per ADR-021 r6 (CGNAT, mapped-IPv6, DNS lookup, `redirect: "error"`, 1 MiB response cap) | Met | `environments.service.int.spec.ts` (`refuses CGNAT, IPv4-mapped IPv6, and DNS resolving to private IPs`, `FetchChainIdProbe refuses HTTP redirects and responses over 1 MiB`) |
| [AC-T-M1-025] Audit event `m1.environment.created` written in the same transaction (`recordInTx`) | Met | `environments.service.int.spec.ts` (`audit.listRecentForProject` check) |
| [AC-T-M1-025] Route uses `@Requires('environment.edit')`; permission denied and archived project refused | Met | `environments.service.int.spec.ts` (`PERMISSION_DENIED` / `PROJECT_ARCHIVED` via `PermissionStandIn`), `environments.controller.int.spec.ts` (`403` for non-privileged role, `201` for privileged role) |

## 7. Verification
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Notes |
|---|---|---|---|
| `pnpm lint` | Full monorepo ESLint + Prettier + token check | PASS | 7/7 turbo tasks passed |
| `pnpm typecheck` | Full monorepo `tsc --noEmit` | PASS | 6/6 turbo tasks passed |
| `pnpm --filter @chainops/api test` | API unit test suite | PASS | 43 test files, 341 tests passed |
| `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m1-pipeline/application/environments.service.int.spec.ts src/modules/m1-pipeline/http/environments.controller.int.spec.ts src/modules/m1-pipeline/http/webhook.controller.int.spec.ts` | #128 environment + webhook regression suites | PASS | 3 test files, 15 tests passed (6 env service, 1 env controller, 8 webhook) |
- Coverage: UNAVAILABLE - not requested by vitest run
- Not run, and why: `pnpm test:e2e` — no web UI in this ticket; full `pnpm test:int` — not re-run after fix round 1 (targeted environment + webhook suites passed 15/15)
- Test limitations: `ChainIdProbe` and `DnsLookup` are mocked in service/HTTP tests; `FetchChainIdProbe` redirect + 1 MiB cap tested against a local `node:http` server; `PermissionStandIn` used in HTTP spec and for `PROJECT_ARCHIVED`.

## 8. Known limitations and unfinished items
- `ASSUMPTION:` `EnvironmentsController` uses `INSTALL_SESSION_RESOLVER` (reused from `github-install.controller.ts` in #126) because `m5.CALL_CONTEXT_FACTORY.fromRequest` (#134) is not yet ready.
- `ASSUMPTION:` `FetchChainIdProbe` uses built-in `fetch` (`eth_chainId` JSON-RPC POST with `redirect: "error"`, 10s timeout, 1 MiB cap) instead of `viem` because `viem` is currently only in `apps/api/package.json` `devDependencies` (rule §8.7: no unapproved runtime dependency added).
- `ASSUMPTION:` `DnsLookup` checks resolved A/AAAA records before `fetch`; full IP-pinning against DNS rebinding waits for the shared ADR-021 r6.1 safe HTTP transport (needs M1 owner + lead sign-off in PR).
- Open questions for owners:
  1. Confirm `viem` promotion to `dependencies` if preferred for `ChainIdProbe`, and confirm `GET /api/v1/orgs/:orgId/projects/:projectId/environments` / `EnvironmentReadService` (`C-031`) follow-up ticket.
  2. Confirm whether `local_hardhat` creation should fail with 503 when `hardhat-node` is down or save with `connectionStatus: 'not_checked'` (R128-08).
  3. Confirm that the wallet-generation ticket adds `queue.sendInTx` for `m1.generate-wallet` to `EnvironmentsService.createEnvironment` (R128-09).

## 9. Git
- Base branch: main
- Base commit SHA: 55c1023ec73f4df9b097f15b7cd40ca3d520d5a2
- Implementation branch: 128-environments-local-sepolia-chain-id
- Reviewed implementation commit SHA: 0095391cd8f4799a57ca8aebf58b93cbc47949cd
- Pushed to origin: yes (previous revision `14ef5d1`; fix round 1 pending push)
- Working tree at handoff: clean once this handoff is committed
- PR: none

## 10. Instructions for Claude's review
- Review range: `55c1023ec73f4df9b097f15b7cd40ca3d520d5a2...0095391cd8f4799a57ca8aebf58b93cbc47949cd`
- Focus first on: `apps/api/src/modules/m1-pipeline/pipeline.http.module.ts`, `apps/api/src/modules/m1-pipeline/application/environments.service.ts`, `apps/api/src/modules/m1-pipeline/http/environments.schema.ts`, and `apps/api/src/modules/m1-pipeline/infra/environments.repository.ts`
- Security surfaces touched: `@Requires('environment.edit')` route, ADR-016 `DataEncryptionService` (`purpose: "rpc-url"`), ADR-021 r6 SSRF guards (CGNAT, IPv4-mapped IPv6, DNS lookup, `redirect: "error"`, 1 MiB cap), zero RPC URL leakage in responses/logs/audit
- Documentation consistency check needed: no
- Commands to re-run: `pnpm --filter @chainops/api test`, `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m1-pipeline/application/environments.service.int.spec.ts src/modules/m1-pipeline/http/environments.controller.int.spec.ts src/modules/m1-pipeline/http/webhook.controller.int.spec.ts`
- Out of scope, don't review: `packages/contracts/**` (untouched)

## Fix round 1
- Previous reviewed SHA: ec0596011d33b744ef36e2037bf1fcd2c373d018
- New reviewed SHA: 0095391cd8f4799a57ca8aebf58b93cbc47949cd
- Base unchanged: 55c1023ec73f4df9b097f15b7cd40ca3d520d5a2

| Finding | What changed | Files | Test evidence |
|---|---|---|---|
| R128-01 | Restored `WebhookController` and its 4 providers in `PipelineHttpModule` | `apps/api/src/modules/m1-pipeline/pipeline.http.module.ts` | `webhook.controller.int.spec.ts` PASS (8/8) |
| R128-02 | Added `redirect: "error"`, 1 MiB response cap (`readLimitedText`), CGNAT (`100.64.0.0/10`) + IPv4-mapped/compatible/NAT64 IPv6 blocklist, and `DNS_LOOKUP` check | `apps/api/src/modules/m1-pipeline/application/environments.service.ts`, `environments.service.int.spec.ts`, `environments.controller.int.spec.ts` | `environments.service.int.spec.ts` PASS (6/6, incl. CGNAT, mapped-IPv6, DNS private IP, redirect, >1 MiB) |
| R128-03 | Added duplicate-name test verifying `M1_ENVIRONMENT_NAME_TAKEN` and single audit row | `apps/api/src/modules/m1-pipeline/application/environments.service.int.spec.ts` | `environments.service.int.spec.ts` PASS |
| R128-04 | Corrected route, error code, audit details, and key-version wording in handoff | `docs/reviews/128/handoff.md` | N/A (docs) |
| R128-05 | Re-throw PostgreSQL constraint errors (`22xxx`/`23xxx`) instead of wrapping in `UnavailableError("database")` | `apps/api/src/modules/m1-pipeline/infra/environments.repository.ts` | `pnpm --filter @chainops/api test` PASS |
| R128-06 | Require `https:` for `explorerUrl` when `network === "sepolia"` | `apps/api/src/modules/m1-pipeline/http/environments.schema.ts` | `pnpm typecheck` & `pnpm lint` PASS |
| R128-07 | Narrow `ctx.actor` once to `actorUserId` at start of `createEnvironment` | `apps/api/src/modules/m1-pipeline/application/environments.service.ts` | `pnpm typecheck` & `pnpm lint` PASS |

Not changed in code (open owner questions recorded in §8):
- R128-08 (`local_hardhat` probe failure vs `not_checked`) and R128-09 (`m1.generate-wallet` outbox job in follow-up wallet ticket).
