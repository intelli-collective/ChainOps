# Registry integration verification — 17 December 2026

Status: FAIL. PR #461 must remain draft. No remote branch or PR was changed.

## Revision and setup

- Previous published head: `2175550054da468603aebddfff90dd09c3935c87`.
- Backup: `backup-205-before-registry-20261217`.
- Latest main/base: `22ff2f7c3f2e8ebbc62161b13b37a008cb55b6d7`, including Registry PR #496.
- Rebased head: `8d6c49d2795e8cb1cfce852ced2e0c688e436676`.
- Verification includes uncommitted regenerated OpenAPI/client output, formatted migration metadata and the new root integration test. These are working-tree results, not results for a published commit.
- Preserved main's governance/Registry wiring, feature availability and web tests; retained M3 additions. Regenerated the private recovery-context migration as `0031_m3_watcher_recovery_context` after main's migrations. Generated SQL has the same table/foreign key as the old `0028_m3_watcher_recovery_context`.
- Disposable PostgreSQL 18/Testcontainers and a separate Hardhat node on chain 31337. Existing user databases and running stacks were not changed. The test node was stopped after the failing run.
- API and client generation completed successfully, retaining main's endpoints plus watcher endpoints.

## Commands and results

Commands below run inside the existing local Node 24.23 test-tools image, with this worktree mounted as `/repo` and installed Linux workspace dependencies mounted separately. Integration commands use the local Docker daemon and disposable databases.

| Command | Scope | Result | Key output |
| --- | --- | --- | --- |
| `node node_modules/typescript/bin/tsc -p packages/contracts/tsconfig.build.json` and corresponding API-client/API build commands | Shared packages/API | PASS | Build completed before generation. |
| `node scripts/openapi.mjs`; `node node_modules/openapi-typescript/bin/cli.js ../../apps/api/openapi.json -o src/schema.ts` | API schema and typed client | PASS | Both generated successfully. |
| `node node_modules/vitest/vitest.mjs run --project unit --maxWorkers=1 src/modules/m3-monitoring src/worker.spec.ts` | M3 and offline worker startup | PASS | 39/39 tests. |
| `node --import ./src/components/register-test-modules.mjs --test src/features/m3-monitoring/watchers/*.spec.mjs src/shell/*.spec.mjs` | Watcher UI and shared navigation | PASS | 17/17 tests. |
| `node node_modules/vitest/vitest.mjs run --project integration --maxWorkers=1 src/modules/m3-monitoring` | Existing M3 persistence/contract tests | PASS | 31/31 tests; public-provider stand-ins remain in the existing service harness. |
| `CHAINOPS_LOCAL_RPC_URL=http://127.0.0.1:18545 node node_modules/vitest/vitest.mjs run --project integration --maxWorkers=1 test/m3-registry-handoff.hardhat.int.spec.ts` | Real request → submit → confirm → register → watcher | FAIL | Contract registered with nonempty on-chain code; `m3.init-watcher` dead-lettered with `M5_FORBIDDEN`; no watcher row appeared. |
| Initial API typecheck | New test typing | FAIL, corrected | Nullable release evidence lacked a guard; explicit guard added. Recheck recorded below when complete. |
| `git diff --check` | Working-tree whitespace | PASS | No output. |

## Confirmed integration blocker

`SyncRegistryHandler` emits `m3.init-watcher` (and supersession `m3.stop-watcher`) with actor component `m2.registry-sync`. `WatchersHandler.initialize` checks `system.watcher.lifecycle` against that envelope. Permission-Catalogue §5 and the real M5 permission matrix allow `m3.watcher-recovery`, `m3.watcher`, and `m5.archive` for this action, not `m2.registry-sync`.

The actual run logged `job.dead_lettered queue=m3.init-watcher ... code=M5_FORBIDDEN`. Registration and deployment succeeded; the first watcher assertion received an empty array. No permission check was bypassed, no actor was replaced in the failing run, and no provider was mocked in the new real-flow test.

The test also contains replay/one-loop, RPC outage/recovery and unchanged M2 status assertions, but execution stopped before reaching those assertions. Those cases are NOT RUN in the real-flow harness.

## Remaining acceptance

- Registry handoff creates a watcher: FAIL.
- Node connectivity failure degrades health; restored connectivity recovers: NOT RUN, blocked by handoff.
- Real handoff replay creates one watcher: NOT RUN, blocked by handoff.
- Full Local node restart/reset semantics: NOT RUN (the test uses a transport interruption without resetting chain state).
- Non-author manual acceptance, explicit lead hosting-criterion disposition and independent review: PENDING.
- Coverage: UNAVAILABLE — these commands did not enable a coverage reporter.
- Flakiness: no flaky failure identified; the observed failure matches the deterministic component allowlist mismatch.
- M2 producer changes require scope authorization under root AGENTS.md §8.6; security/contract changes would separately require §8 approval. No M2 implementation change has been made.
