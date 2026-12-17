# Review Handoff - #244 part 2 Register confirmed contracts

## 1. Phase
- Ticket: #244 part 2 (F-11) - Register confirmed contracts
- Module: M2 Deployment & Registry
- Developer: Dulmina (`@Dulmina03`)
- Development tool: Antigravity (Gemini 4 Hydrogen Medium)
- Date: 2026-12-16

## 2. Objective
Implement the `m2.sync-registry` worker job handler (`SyncRegistryHandler`), `RegistrySyncRepository` for idempotent contract registration and family version supersession, M3 watcher handoff (`m3.stop-watcher` and `m3.init-watcher`), dead-letter handling (`sync_failed`), worker wiring, and unit/integration/Hardhat tests.

## 3. Implemented
- Added `RegistrySyncRepository` in `apps/api/src/modules/m2-deployment/infra/registry-sync.repository.ts` (`findExistingEntryByDeploymentInTx`, `markSyncRegisteredInTx`, `markSyncFailedInTx`, `registerEntryInTx` with `pg_advisory_xact_lock`, `max(version) + 1`, superseding active before inserting new active, leaving `local_network_reset` untouched, and setting `supersededByEntryId` after insert).
- Added `SyncRegistryHandler` in `apps/api/src/modules/m2-deployment/jobs/sync-registry.handler.ts` (`permissions.forJob(..., "system.registry.sync")`, reads `EnvironmentDescriptor.watcherAutoStart` outside tx, single tx for CAS + registration + `m3.stop-watcher` + `m3.init-watcher`, `onDeadLetter` -> `sync_failed`, no audit/notification).
- Wired `RegistrySyncRepository` in `apps/api/src/modules/m2-deployment/deployment.module.ts`, `SyncRegistryHandler` in `apps/api/src/modules/m2-deployment/deployment.jobs.module.ts`, and added `SyncRegistryHandler` checks to `apps/api/src/worker-wiring.int.spec.ts`.
- Added unit, Testcontainers integration (including concurrent syncs in one family), and Hardhat (`[#259]`) tests.

## 4. Changed files
- `M apps/api/src/modules/m2-deployment/deployment.jobs.module.ts`
- `M apps/api/src/modules/m2-deployment/deployment.module.ts`
- `A apps/api/src/modules/m2-deployment/infra/registry-sync.repository.int.spec.ts`
- `A apps/api/src/modules/m2-deployment/infra/registry-sync.repository.ts`
- `A apps/api/src/modules/m2-deployment/jobs/sync-registry.handler.int.spec.ts`
- `A apps/api/src/modules/m2-deployment/jobs/sync-registry.handler.spec.ts`
- `A apps/api/src/modules/m2-deployment/jobs/sync-registry.handler.ts`
- `A apps/api/src/modules/m2-deployment/jobs/sync-registry.hardhat.int.spec.ts`
- `M apps/api/src/worker-wiring.int.spec.ts`

## 5. Approved references
- `AGENTS.md` - R1-R11, git & commit rules
- `docs/predev/01-Decisions/ADR/ADR-025-deployment-lifecycle.md` - rules 6-7
- `docs/predev/04-Contracts/Jobs-and-Events.md` - `m2.sync-registry`, `m3.init-watcher`, `m3.stop-watcher`
- `packages/contracts/src/jobs/payloads.ts` - `SyncRegistryPayload`, `InitWatcherPayload`, `StopWatcherPayload`
- Not approved / open: none

## 6. Acceptance criteria
| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
|---|---|---|
| Replay and double delivery make one entry | Met | `sync-registry.handler.spec.ts`, `sync-registry.handler.int.spec.ts` (`[#244] double delivery...`) |
| v1 superseded and v2 active; `local_network_reset` untouched | Met | `registry-sync.repository.int.spec.ts`, `sync-registry.handler.int.spec.ts` |
| Another environment is a separate family | Met | `registry-sync.repository.int.spec.ts`, `sync-registry.handler.int.spec.ts` |
| `watcherAutoStart` off sends no `m3.init-watcher`; first version sends no `m3.stop-watcher` | Met | `sync-registry.handler.spec.ts`, `sync-registry.handler.int.spec.ts` |
| Archived project still registers | Met | `sync-registry.handler.int.spec.ts` (`[#244] archived project still registers`) |
| Dead letter gives `sync_failed` | Met | `sync-registry.handler.spec.ts`, `sync-registry.handler.int.spec.ts` |
| Two concurrent syncs in one family get different versions | Met | `sync-registry.handler.int.spec.ts` (`[#244] two concurrent syncs in one family get distinct versions`) |
| `[#259]` Registered address has non-empty code on Hardhat | Not verified | `sync-registry.hardhat.int.spec.ts` (skipped: `CHAINOPS_LOCAL_RPC_URL` unset) |

## 7. Verification
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Notes |
|---|---|---|---|
| `pnpm lint` | 6 workspace packages + root prettier | FAIL | All 6 package lints PASS (`@chainops/api`, `@chainops/web`, `@chainops/contracts`, `@chainops/config`, `@chainops/api-client`); `//:lint:root` failed only on pre-existing `.github/modernize/.runtime/agent-hooks/guardModernizeDelegation.mjs` |
| `pnpm typecheck` | All 5 TS packages | PASS | 7/7 tasks successful |
| `pnpm test` | All unit test suites | PASS | 7/7 tasks successful; `@chainops/api` 95 files, 788 tests passed (incl. 4 in `sync-registry.handler.spec.ts`); `@chainops/web` 247 passed |
| `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m2-deployment/ src/worker-wiring.int.spec.ts` | M2 + worker wiring integration | PASS (with skipped Hardhat) | 13 files passed, 4 skipped (17); 74 tests passed, 5 skipped (79); `registry-sync.repository.int.spec.ts` (3/3), `sync-registry.handler.int.spec.ts` (6/6), `worker-wiring.int.spec.ts` PASS |
- Coverage: UNAVAILABLE - not run with coverage flag
- Not run, and why: `sync-registry.hardhat.int.spec.ts` (and other `*.hardhat.int.spec.ts`) skipped because `CHAINOPS_LOCAL_RPC_URL` is unset
- Test limitations: Hardhat node URL not configured in this environment.

## 8. Known limitations and unfinished items
- `sync-registry.hardhat.int.spec.ts` requires `CHAINOPS_LOCAL_RPC_URL` pointing to a running `hardhat-node`.
- Open questions for owners: none.

## 9. Git
- Base branch: `main`
- Base commit SHA: `21a9178376f456ac290cb15e9fe597f8c9332807`
- Implementation branch: `244-register-confirmed-contracts`
- Reviewed implementation commit SHA: `540288f7250c426ee062431e59db2caef4cb81b0`
- Pushed to origin: no
- Working tree at handoff: clean (after committing this handoff)
- PR: UNAVAILABLE - not opened yet

## 10. Instructions for Claude's review
- Review range: `21a9178376f456ac290cb15e9fe597f8c9332807...540288f7250c426ee062431e59db2caef4cb81b0`
- Focus first on: `registry-sync.repository.ts` (`pg_advisory_xact_lock`, supersede-before-insert, `supersededByEntryId` FK update) and `sync-registry.handler.ts` (`watcherAutoStart` read outside tx, single tx for CAS + registration + M3 handoff).
- Security surfaces touched (A-K from the security invariants): B (job permission & archived project), D (deployment/registry lifecycle).
- Documentation consistency check needed: no
- Commands to re-run: `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m2-deployment/ src/worker-wiring.int.spec.ts` (and with `CHAINOPS_LOCAL_RPC_URL` for Hardhat)
- Out of scope, don't review: `infra/registry.repository.ts` (untouched), `packages/contracts`, migrations, M3 code, web screens.

---

## Fix round 1
- New reviewed commit SHA: `26636ead7be4a298562f18d109261e6b987d0ca7` (`fixup! feat(m2): wire sync-registry handler and add hardhat test`)
- Previous reviewed commit SHA: `540288f7250c426ee062431e59db2caef4cb81b0`

| Finding ID | What changed | File paths | Test evidence |
|---|---|---|---|
| R244-08 | Stored artifact file with creation bytecode `0x6001600c60003960016000f300` in test storage and updated Escrow artifact row `storage_key`, `sha256`, `size_bytes` inside the test only | `apps/api/src/modules/m2-deployment/jobs/sync-registry.hardhat.int.spec.ts` | `[#259] registered contract address has non-empty bytecode on hardhat-node` PASS against `hh-244` |
| R244-09 | Set `registrySyncError: "Registry sync failed."` in `markSyncFailedInTx` and asserted it in the dead-letter test | `apps/api/src/modules/m2-deployment/infra/registry-sync.repository.ts`, `apps/api/src/modules/m2-deployment/jobs/sync-registry.handler.int.spec.ts` | `[#244] dead letter sets registrySyncStatus to sync_failed` PASS |
| R244-11 | Parsed every captured payload with `QUEUE_PAYLOAD_SCHEMAS[name]` in `sendInTx` (including `m3.stop-watcher` and `m3.init-watcher`) | `apps/api/src/modules/m2-deployment/jobs/sync-registry.handler.int.spec.ts` | `sync-registry.handler.int.spec.ts` (6/6 PASS) |

- Commands re-run:
  - `CHAINOPS_LOCAL_RPC_URL=http://127.0.0.1:18545 pnpm --filter @chainops/api exec vitest run --project integration --no-file-parallelism hardhat` (against `hh-244`): PASS (4 files passed, 5 tests passed)
  - `CHAINOPS_LOCAL_RPC_URL=http://127.0.0.1:18545 pnpm --filter @chainops/api exec vitest run --project integration --no-file-parallelism src/modules/m2-deployment/jobs/sync-registry.hardhat.int.spec.ts` (after boundaries fix): PASS (1 file passed, 1 test passed)
  - `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m2-deployment/ src/worker-wiring.int.spec.ts`: PASS (13 files passed, 4 skipped; 74 tests passed, 5 skipped `CHAINOPS_LOCAL_RPC_URL` Hardhat tests)
  - `pnpm typecheck`: PASS (7/7 tasks)
  - `pnpm lint`: 5 package lints PASS (`@chainops/api`, `@chainops/web`, `@chainops/contracts`, `@chainops/config`, `@chainops/api-client`); `//:lint:root` FAIL only on pre-existing `.github/modernize/.runtime/agent-hooks/guardModernizeDelegation.mjs`

---

## Rebase record (17 Dec 2026)
Rebased onto `main` `069dc46f4df4b99f34c1d3d6ce3e4fe14c23be4a`; one conflict in `deployment.module.ts` (kept `RegistryRepository` from #244 part 1 and `RegistrySyncRepository`). Force-pushed with `--force-with-lease`. PR: #496.

| Old SHA | New SHA | Commit |
|---|---|---|
| `2401fabd` | `2e6bf530` | feat(m2): add registry-sync repository and integration tests |
| `f1459a3a` | `07ed399d` | feat(m2): add sync-registry worker handler and tests |
| `690121f2` | `223b21bd` | feat(m2): wire sync-registry handler and add hardhat test (reviewed code, fixup already squashed) |
| `92d7d551` | `eb29428f` | docs: review handoff |
| `bc381280` | `dae442e4` | docs: fix round 1 record |
| `e7d5af3f` | `07aa92ec` | docs: claude review |

- Base commit SHA is now `069dc46f4df4b99f34c1d3d6ce3e4fe14c23be4a`; reviewed implementation commit SHA is now `223b21bd` (tip of code, before the docs commits). Review range: `069dc46f...223b21bd`.
- Sections 9 and 10 and Fix round 1 above keep the original SHAs as history; they no longer exist on the branch.
- Re-run after rebase: typecheck, api lint, api unit tests (791 passed). Integration and Hardhat tests were not re-run.
