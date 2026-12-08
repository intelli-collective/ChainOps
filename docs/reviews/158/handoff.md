# Review Handoff - #158 Environment and Wallet Reads & RPC Client Factory

## 1. Phase
- Ticket: #158 / T-M1-027 - feat(m1): add environment and wallet reads and the RPC client factory
- Module: M1 Pipeline & Execution
- Developer: Dulmina03 (local git author)
- Development tool: Antigravity (Gemini 4 Hydrogen)
- Date: 2026-12-07

## 2. Objective
Replace the M1 `TEMP-STAND-IN` bindings for `m1.ENVIRONMENT_READ_SERVICE` (C-018) and `m1.RPC_CLIENT_FACTORY` (C-019) with real implementations under `apps/api/src/modules/m1-pipeline/public/`, implement `getBalance` with Sepolia low-balance flagging and `wallet.balance_low` notification publishing in its own short transaction, build `viem` deploy/monitor RPC clients from encrypted/local RPC URLs with #128 SSRF checks, and run the C-018/C-019 contract suites against both stand-in and real implementations.

## 3. Implemented
- `EnvironmentsRepository` (`apps/api/src/modules/m1-pipeline/infra/environments.repository.ts`): added `findWithActiveWalletInTx`, `listWithActiveWalletByProjectInTx`, `setBalanceLowFlagInTx`, and `clearBalanceLowFlagInTx`.
- `EnvironmentReadFacade` (`apps/api/src/modules/m1-pipeline/public/environment-read.facade.ts`):
  - `getDescriptor` and `listForProject` returning `EnvironmentDescriptor` without RPC URLs or private keys, returning `PLATFORM_NOT_FOUND` / `[]` when out of `ctx.projectId` scope, and allowing reads on archived projects.
  - `getBalance` calling `RpcClientFactory.clientFor(..., "deploy").getBalance(...)` outside any open DB transaction (BE-12), returning `M1_WALLET_NOT_READY` (409) if no active wallet row exists, returning `balanceWei` as `bigint`, and for Sepolia only: setting `balance_low_flagged_at` + publishing `wallet.balance_low` (UUID v5 `eventId`, decimal `balanceWei` string in `data`) in one short transaction when `< 20000000000000000` wei and unflagged, and clearing the flag when `>= threshold`.
- `RpcClientFactoryImpl` (`apps/api/src/modules/m1-pipeline/public/rpc-client-factory.ts`):
  - Decrypts Sepolia `rpc_url_ciphertext` in memory via `DataEncryptionService` (`purpose: "rpc-url"`), reuses `isAllowedSepoliaRpcUrl` + `DNS_LOOKUP` from #128 (`ASSUMPTION:` DNS/IP pinning is out of scope, ticket #375), and constructs `viem` `PublicClient` (`redirect: "error"`, 10 s timeout).
  - Exposes `DeployRpcClient` (`purpose: "deploy"`, 11 methods) and `MonitorRpcClient` (`purpose: "monitor"`, 6 methods, no `sendRawTransaction`), keeping the RPC URL inside M1's closure and mapping failures to `UnavailableError("rpc", { code: "M1_RPC_*" })`.
- `PipelineModule` (`pipeline.module.ts`) & `temp-stand-in.providers.ts`: wired real `m1.ENVIRONMENT_READ_SERVICE` and `m1.RPC_CLIENT_FACTORY` and removed those two `TEMP-STAND-IN` bindings.
- Updated `public/environment-read.int.spec.ts` and `public/rpc-client-factory.int.spec.ts` to run the C-018 and C-019 contract suites against both `stand-in` and `real` implementations.

## 4. Changed files (vs base #141 `36e0fe0`)
M	apps/api/src/modules/m1-pipeline/application/environments.service.ts
M	apps/api/src/modules/m1-pipeline/application/temp-stand-in.providers.spec.ts
M	apps/api/src/modules/m1-pipeline/application/temp-stand-in.providers.ts
M	apps/api/src/modules/m1-pipeline/infra/environments.repository.ts
M	apps/api/src/modules/m1-pipeline/pipeline.http.module.ts
M	apps/api/src/modules/m1-pipeline/pipeline.module.ts
A	apps/api/src/modules/m1-pipeline/public/environment-read.facade.spec.ts
A	apps/api/src/modules/m1-pipeline/public/environment-read.facade.ts
M	apps/api/src/modules/m1-pipeline/public/environment-read.int.spec.ts
M	apps/api/src/modules/m1-pipeline/public/rpc-client-factory.int.spec.ts
A	apps/api/src/modules/m1-pipeline/public/rpc-client-factory.spec.ts
A	apps/api/src/modules/m1-pipeline/public/rpc-client-factory.ts

Commits on `158-environment-wallet-reads-rpc-factory` (from `git log --oneline`):
- `1e82f93` feat(m1): add environment descriptor and list reads
- `a89990c` feat(m1): add balance read with low-balance flag and notification
- `5fce033` feat(m1): add viem rpc client factory with ssrf check
- `cc2a310` feat(m1): wire environment read and rpc factory facades

## 5. Approved references
- `AGENTS.md` - root rules (R1-R11, Git workflow, R3 module boundaries)
- `docs/predev/06-AI-Dev-Kit/modules/M1/AGENTS.md` - M1 scope, C-018, C-019
- `docs/predev/04-Contracts/Contract-Catalogue.md` - C-018, C-019, X-14
- `docs/predev/04-Contracts/contracts.d.ts` / `packages/contracts/src/m1/environments.ts`, `rpc.ts` - `EnvironmentReadService`, `RpcClientFactory`, `'wallet.balance_low'`
- `docs/predev/04-Contracts/Jobs-and-Events.md` - `wallet.balance_low` row and `eventId` UUID v5 rule
- `docs/predev/01-Decisions/ADR/ADR-014-blockchain-library-viem.md` - viem 2 client usage
- `docs/predev/01-Decisions/ADR/ADR-016-secrets-and-keys.md` - rule 5 (URL in M1 closure, no secrets in descriptor)
- `docs/predev/01-Decisions/ADR/ADR-021-deployment-and-webhooks.md` - rule 6 (SSRF rules)
- Not approved / open: see Section 8 (`ASSUMPTION:` items)

## 6. Acceptance criteria
| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
|---|---|---|
| [AC-M1.T027-01] Balance below 0.02 ETH → one `wallet.balance_low` until it recovers | Met | `environment-read.facade.spec.ts` (`[AC-M1.T027-01] Sepolia emits one wallet.balance_low event until balance recovers, then emits again`) |
| [AC-M1.T027-02] Safe descriptor/list reads, out-of-scope `PLATFORM_NOT_FOUND`, archived project reads | Met | `environment-read.facade.spec.ts` (3 `[AC-M1.T027-02]` tests) |
| [C-018] [C-019] Contract suites pass against stand-in and real implementations | Met | `environment-read.int.spec.ts` (9/9 passed), `rpc-client-factory.int.spec.ts` (9 passed, 1 skipped `hardhat-node` `skipIf`) |

## 7. Verification
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Notes |
|---|---|---|---|
| `pnpm lint` | Full monorepo ESLint + Prettier + token check | PASS | 7/7 turbo tasks passed |
| `pnpm typecheck` | Full monorepo `tsc --noEmit` | PASS | 6/6 turbo tasks passed |
| `pnpm --filter @chainops/api test` | Full API unit test suite | PASS | 53 test files, 395 tests passed |
| `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m1-pipeline/public/environment-read.int.spec.ts src/modules/m1-pipeline/public/rpc-client-factory.int.spec.ts src/app-wiring.int.spec.ts` | C-018, C-019 contract suites + AppModule Nest wiring | PASS | 3 test files, 19 passed, 1 skipped (`hardhat-node` `skipIf` when `CHAINOPS_LOCAL_RPC_URL` is unset) |
- Coverage: UNAVAILABLE - not requested by vitest run
- Not run, and why: `pnpm test:e2e` — no web UI in this ticket; full `pnpm test:int` — ran targeted C-018/C-019 contract suites + `app-wiring.int.spec.ts`
- Test limitations: `environment-read.int.spec.ts` and `rpc-client-factory.int.spec.ts` use a local `node:http` JSON-RPC stub and stubbed `DNS_LOOKUP` for `.invalid` hostnames; `NotificationService.publishInTx` is stubbed in `environment-read.int.spec.ts` (full `wallet.balance_low` payload & UUID v5 verified in `environment-read.facade.spec.ts`).

## 8. Known limitations and unfinished items
- `ASSUMPTION:` DNS/IP pinning against DNS rebinding in `RpcClientFactoryImpl` is out of scope for #158 (deferred to ticket #375).
- `OPEN: links.environment needs orgSlug; CallContext has only organizationId` (`links.environment(ctx.organizationId, env.projectId, environmentId)` passes `ctx.organizationId` because no M5 public facade returns `orgSlug`).
- Open questions for owners: confirm whether `EnvironmentReadService` should enforce `project.view` permissions or stay scope-only like `RunReadServiceImpl`.

## 9. Git
- Base branch: `141-deployer-wallets-encrypted-keys` (prerequisite #141; `main` merge-base `29d1bfd1138ba4a1e424895f78fba075f4f9a1a6`)
- Base commit SHA: `36e0fe09644b17b3e450a601f570b57648c086ab`
- Implementation branch: `158-environment-wallet-reads-rpc-factory`
- Reviewed implementation commit SHA: `69be506e980cfc619a52c8970bb8ff816e22da5b`
- Pushed to origin: no (per task instructions)
- Working tree at handoff: clean once this handoff is committed
- PR: none (not opened per task instructions)

## 10. Instructions for Claude's review
- Review range: `36e0fe09644b17b3e450a601f570b57648c086ab...69be506e980cfc619a52c8970bb8ff816e22da5b`
- Focus first on: `apps/api/src/modules/m1-pipeline/public/environment-read.facade.ts`, `apps/api/src/modules/m1-pipeline/public/rpc-client-factory.ts`, `apps/api/src/modules/m1-pipeline/pipeline.module.ts`, and `apps/api/src/modules/m1-pipeline/application/temp-stand-in.providers.ts`
- Security surfaces touched: ADR-016 `DataEncryptionService` in-memory RPC URL decryption (never exposed/logged), ADR-021 r6 SSRF validation (`isAllowedSepoliaRpcUrl` + `redirect: "error"` + 1 MiB response cap), BE-12 RPC call outside DB tx, `DeployRpcClient` vs `MonitorRpcClient` method separation, fail-closed `ctx.projectId` scope
- Documentation consistency check needed: no
- Commands to re-run: `pnpm --filter @chainops/api test`, `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m1-pipeline/public/environment-read.int.spec.ts src/modules/m1-pipeline/public/rpc-client-factory.int.spec.ts src/app-wiring.int.spec.ts`
- Out of scope, don't review: `packages/contracts/**` (untouched), `#141` commits (`29d1bfd...36e0fe0`)

## Fix round 1
- Previous reviewed SHA: `cc2a31081722ddad5396b85af0d3bfbc2ed29f2f`
- New reviewed SHA: `69be506e980cfc619a52c8970bb8ff816e22da5b`
- Base unchanged: `36e0fe09644b17b3e450a601f570b57648c086ab`

| Finding | Fixup SHA | What changed | Test name / evidence |
|---|---|---|---|
| R158-01 | `8a7e5fe` | Moved `"viem": "2.58.8"` from `devDependencies` to `dependencies` in `apps/api/package.json` and ran `pnpm install` | `pnpm --filter @chainops/api test` (53 files, 395 tests) |
| R158-02 | `06af7fd`, `69be506` | Failed closed when `ctx.projectId === undefined` in `EnvironmentReadFacade` (`getDescriptor`, `getBalance`, `listForProject`) and `RpcClientFactoryImpl.clientFor` | `[AC-M1.T027-02] fails closed with PLATFORM_NOT_FOUND and [] when ctx.projectId is undefined`, `[C-019] returns PLATFORM_NOT_FOUND when environment is missing, out of scope, or ctx.projectId is undefined` |
| R158-03 | `69be506` | Forwarded `filter.topics` in `MonitorRpcClient.getLogs` via `client.request({ method: "eth_getLogs", ... })` | `[C-019] MonitorRpcClient.getLogs forwards filter.topics and rejects >1 MiB responses with M1_RPC_ERROR` |
| R158-04 | (this doc) | Verified no M5 public facade returns `orgSlug`; recorded `OPEN: links.environment needs orgSlug; CallContext has only organizationId` in §8 | N/A (open question) |
| R158-05 | `69be506` | Added 1 MiB response cap (`boundedFetch` `fetchFn`) to `viem` `http` transport throwing `M1_RPC_ERROR`, unwrapped in `mapRpcError` | `[C-019] MonitorRpcClient.getLogs forwards filter.topics and rejects >1 MiB responses with M1_RPC_ERROR` |
| R158-06 | `06af7fd` | Removed always-true `ctx.organizationId !== undefined` check and its `ASSUMPTION` in `EnvironmentReadFacade.getBalance` | `[AC-M1.T027-01] Sepolia emits one wallet.balance_low event until balance recovers, then emits again` |
| R158-07 | `69be506` | Replaced `{} as m1.RpcTransaction` with `throw new UnavailableError("rpc", { code: "M1_RPC_ERROR" })` in `MonitorRpcClient.getBlock` | `pnpm typecheck` & `pnpm lint` |

| Command | Result |
|---|---|
| `pnpm lint` | PASS (7/7) |
| `pnpm typecheck` | PASS (6/6) |
| `pnpm --filter @chainops/api test` | PASS (53 files, 397 tests) |
| `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m1-pipeline/public/environment-read.int.spec.ts src/modules/m1-pipeline/public/rpc-client-factory.int.spec.ts src/app-wiring.int.spec.ts` | PASS (3 files: 19 passed, 1 skipped `hardhat-node`) |

## Fix round 2
- Done by Claude at the developer's request (Low findings from review round 2).
- R158-08: `getLogs` now throws `M1_RPC_ERROR` for a pending log (null block number, block hash, transaction hash or log index) instead of returning `0n`/`"0x"`. Test: `[C-019] getLogs rejects a pending log instead of inventing its block position`.
- R158-09: new test `[C-019] rejects a streamed >1 MiB response without content-length with M1_RPC_ERROR` (chunked body, no `content-length`). Mutation check: with the streamed byte-count check disabled, this test fails.
- Fixup commit: `4d3ca9e` (squashed into `feat(m1): add viem rpc client factory with ssrf check` before push).
- `pnpm --filter @chainops/api exec vitest run src/modules/m1-pipeline/public/rpc-client-factory.spec.ts`: 6 passed.
