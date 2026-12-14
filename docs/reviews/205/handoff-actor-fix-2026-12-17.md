# Authorized Registry handoff actor fix — 17 December 2026

Status: local fix implemented; complete watcher integration still FAIL. PR #461 remains draft. No commit, push or remote PR edit was performed in this fix turn.

## Scope and changes

The user explicitly authorized the recommended M2 producer/consumer handoff fix inside #205 on 17 December 2026. `SyncRegistryHandler` now sends watcher init and supersession-stop jobs with `system: m3.watcher`, matching the existing `system.watcher.lifecycle` component allowlist. The incoming Registry sync job still checks `system.registry.sync` against its original envelope. No permission matrix, contract declaration, schema or queue singleton key was changed.

The two existing producer unit cases now assert that init and stop jobs both carry the watcher actor. Existing delivery-twice, supersession, watcher-setting and concurrent-family registration tests were rerun against real PostgreSQL.

The root real-flow test reuses the existing deployment integration setup: seeded passed/approved run and artifact are prerequisites, then actual deployment request, signing, broadcast, confirmation, Registry sync and queued watcher handoff run through the real application/worker. It deploys only to a disposable Hardhat node. The seeded governance prerequisites mean this is not a clean-clone, no-shortcut TM7/TM8 module sign-off.

## Evidence

Working base/rebased SHA and the initial failing run are preserved in `registry-integration-2026-12-17.md`. Results below include the uncommitted actor fix and test-only forwarding/typing cleanup; no published SHA is claimed.

| Command | Scope | Result | Key output |
| --- | --- | --- | --- |
| `node node_modules/vitest/vitest.mjs run --project unit --maxWorkers=1 src/modules/m2-deployment/jobs/sync-registry.handler.spec.ts` | Producer actor, skip/replay and dead letter unit cases | PASS | 4/4. |
| `node node_modules/vitest/vitest.mjs run --project integration --maxWorkers=1 src/modules/m2-deployment/jobs/sync-registry.handler.int.spec.ts src/modules/m2-deployment/public/registry-read.int.spec.ts` | Real PostgreSQL registration and existing Registry reads | PASS | 16/16. |
| `node node_modules/eslint/bin/eslint.js apps/api/test/m3-registry-handoff.hardhat.int.spec.ts apps/api/src/modules/m2-deployment/jobs/sync-registry.handler.ts apps/api/src/modules/m2-deployment/jobs/sync-registry.handler.spec.ts` | Actor fix and new real-flow harness | PASS | Exit 0; initial test-only async callback/Buffer lint errors were corrected. |
| `CHAINOPS_LOCAL_RPC_URL=http://127.0.0.1:18545 node node_modules/vitest/vitest.mjs run --project integration --maxWorkers=1 test/m3-registry-handoff.hardhat.int.spec.ts` | Real handoff after actor fix | FAIL | Original `M5_FORBIDDEN` disappeared; init retries now report `PLATFORM_NOT_FOUND`. Deployment registered and had real bytecode, but no watcher row appeared. |
| API typecheck before final actor fix | Test harness types | PASS | Explicit nullable release guard fixed the initial diagnostic. Final current-tree API check recorded separately once complete. |
| Web typecheck after rebuilding generated API-client output | Watcher UI on rebased main | PASS | Rebuild corrected stale compiled client output; lint then ran and found only the subsequently corrected test harness diagnostics. |
| `node node_modules/typescript/bin/tsc -p apps/api/tsconfig.json --noEmit` | Final current-tree API types | PASS | Exit 0 after the actor fix and test cleanup. |
| `node node_modules/prettier/bin/prettier.cjs --check apps/api/src/modules/m2-deployment/jobs/sync-registry.handler.ts apps/api/src/modules/m2-deployment/jobs/sync-registry.handler.spec.ts apps/api/test/m3-registry-handoff.hardhat.int.spec.ts` | Final changed TypeScript formatting | PASS | All matched files use Prettier code style. |

## New blocker requiring authorization disposition

`RegistryReadFacade.getReleaseEvidence` calls `canView`, which requests `project.view` for every actor. The real system policy allows system components only their catalogue system actions; a watcher cannot perform a user action. Consequently, the actual queued init now passes its first lifecycle permission check but receives `PLATFORM_NOT_FOUND` from Registry evidence lookup.

Contract-Catalogue C-026 explicitly states `Authorization: project.view scope`. Replacing this with a system-read authorization path would therefore change normative contract authorization, beyond the already approved producer actor repair. Root AGENTS.md §8.1 and §8.3 require an explicit decision. No such Registry facade change has been made.

Proposed narrow extension, pending explicit authorization:

- Only `getReleaseEvidence` for `system: m3.watcher`, with a required matching project context.
- Reuse `system.watcher.lifecycle` authorization; do not add system `project.view` or broaden the M5 allowlist.
- Verify the actual project belongs to the context organization through M5's public lifecycle facade; a caller-supplied organization ID alone is insufficient for this system action.
- User reads retain the existing `project.view` check; other system components remain denied; list/dashboard reads remain unchanged.
- Test valid watcher read, wrong organization/project, missing project, unrelated component and outsider denial with real persistence. Align C-026 authorization documentation and request M2/lead review before merge.

## Limits and remaining work

- Real outage/recovery, replay and shutdown assertions are still NOT RUN because no watcher is created.
- Local reset/supersession lifecycle completion, explicit lead hosting acceptance and non-author manual acceptance remain pending.
- Coverage: UNAVAILABLE — coverage was not enabled.
- No flaky failure identified. Both integration failures correspond to explicit permission checks.
- The separate Hardhat test container was stopped after testing. User databases were untouched.
