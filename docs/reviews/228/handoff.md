# Review Handoff - #228 Confirm a deployment and notify

## 1. Phase
- Ticket: #228 - Confirm a deployment and notify
- Module: M2 Deployment & Registry
- Developer: Dulmina (`@Dulmina03`)
- Development tool: Antigravity (Gemini 4 Hydrogen Medium)
- Date: 2026-12-16

## 2. Objective
Implement the `m2.confirm-deployment` worker job handler (`ConfirmDeploymentHandler`), its repository compare-and-set methods and transaction receipt persistence, deterministic `deployment.confirmed` notification event IDs, worker module wiring, and unit/integration/Hardhat tests.

## 3. Implemented
- Added `deploymentConfirmedEventId` (UUID v5 of `deployment.confirmed:<attemptId>`) in `apps/api/src/modules/m2-deployment/domain/deployment-confirmed-event-id.ts`.
- Added CAS methods (`recordConfirmingInTx`, `markConfirmedInTx`, `markRevertedInTx`, `markSubmittedOrConfirmingUnknownInTx`) and `deploy.transactions` receipt persistence in `apps/api/src/modules/m2-deployment/infra/deployments.repository.ts`.
- Implemented `ConfirmDeploymentHandler` in `apps/api/src/modules/m2-deployment/jobs/confirm-deployment.handler.ts` (`permissions.forJob(..., "system.deployment.confirm")`, M1 `ENVIRONMENT_READ_SERVICE` + `RPC_CLIENT_FACTORY`, `isConfirmed()`, single-tx `confirming -> confirmed` + audit + notification + `m2.sync-registry`, `reverted` -> `failed`, missing/RPC error -> re-enqueue or `unknown` + `m2.reconcile-deployment`, `onDeadLetter` -> `unknown`).
- Wired `ConfirmDeploymentHandler` into `DeploymentJobsModule` (never `SubmitDeploymentModule`, no signer import) and added it to `apps/api/src/worker-wiring.int.spec.ts`.
- Added unit, integration (including real pg-boss re-enqueue check), and Hardhat integration tests.

## 4. Changed files
- `M apps/api/src/modules/m2-deployment/deployment.jobs.module.ts`
- `A apps/api/src/modules/m2-deployment/domain/deployment-confirmed-event-id.ts`
- `A apps/api/src/modules/m2-deployment/infra/deployments.repository.int.spec.ts`
- `M apps/api/src/modules/m2-deployment/infra/deployments.repository.ts`
- `A apps/api/src/modules/m2-deployment/jobs/confirm-deployment.handler.int.spec.ts`
- `A apps/api/src/modules/m2-deployment/jobs/confirm-deployment.handler.spec.ts`
- `A apps/api/src/modules/m2-deployment/jobs/confirm-deployment.handler.ts`
- `A apps/api/src/modules/m2-deployment/jobs/confirm-deployment.hardhat.int.spec.ts`
- `M apps/api/src/worker-wiring.int.spec.ts`

## 5. Approved references
- `AGENTS.md` - R1-R11, git & commit rules
- `docs/predev/06-AI-Dev-Kit/modules/M2/AGENTS.md` - M2 rules and boundaries
- `apps/web/src/features/m2-deployment/AGENTS.md` - web boundary check (no web changes)
- `docs/predev/01-Decisions/ADR/ADR-025-deployment-lifecycle.md` - rules 3, 4.6, 6
- `docs/predev/04-Contracts/Jobs-and-Events.md` - `m2.confirm-deployment`, audit rows 13-14, notifications
- Not approved / open: `LATER-M2-001` in `docs/predev/07-Development-Plan/Deferred-Decisions/M2.md` (poll intervals 2 s / 10 s and timeouts 30 s / 15 min marked `ASSUMPTION:`)

## 6. Acceptance criteria
| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
|---|---|---|
| Confirmed on Local (1) and Sepolia (2: stays confirming at 1, then confirms at 2) | Met (unit); Not verified (integration) | `confirm-deployment.handler.spec.ts` (7/7 PASS); `confirm-deployment.handler.int.spec.ts` (blocked by no Docker) |
| Reverted receipt gives failed with reason | Met (unit); Not verified (integration) | `confirm-deployment.handler.spec.ts`; `confirm-deployment.handler.int.spec.ts` |
| Delivered twice: one status change, one audit row, one notification | Not verified (integration) | `confirm-deployment.handler.int.spec.ts` (`assertDeliveredTwice`, blocked by no Docker) |
| Follow-up job exists in real queue after re-enqueue | Not verified (integration) | `confirm-deployment.handler.int.spec.ts` (omits `singletonKey` on self-re-enqueue, blocked by no Docker) |
| Timeout gives unknown; RPC/env error re-enqueues; dead-letter marks unknown | Met (unit); Not verified (integration) | `confirm-deployment.handler.spec.ts`; `confirm-deployment.handler.int.spec.ts` |
| Archived project still finalizes; finalized/unknown attempt no-ops | Met (unit); Not verified (integration) | `system.deployment.confirm` (`lifecycle: "none"`); `confirm-deployment.handler.spec.ts` |
| Hardhat node integration test | Not verified | `confirm-deployment.hardhat.int.spec.ts` (`describe.skipIf(!rpcUrl)`) |
| Worker wiring test updated | Not verified (integration) | `apps/api/src/worker-wiring.int.spec.ts` |

## 7. Verification
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Notes |
|---|---|---|---|
| `pnpm lint` | All 6 workspace packages + root prettier | FAIL | Package ESLint/tokens (`@chainops/api`, `@chainops/web`, `@chainops/contracts`, `@chainops/config`, `@chainops/api-client`) PASS; `//:lint:root` failed only on pre-existing `.github/modernize/.runtime/agent-hooks/guardModernizeDelegation.mjs` |
| `pnpm typecheck` | All 5 TS packages | PASS | 7/7 tasks successful |
| `pnpm test` | All unit test suites | PASS | 7/7 tasks successful; `@chainops/api` 94 files, 781 tests passed (incl. 7 in `confirm-deployment.handler.spec.ts`); `@chainops/web` 247 passed |
| `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m2-deployment/ src/worker-wiring.int.spec.ts` | M2 + worker wiring integration | FAIL | `Error: Could not find a working container runtime strategy` (no Docker in environment) |
- Coverage: UNAVAILABLE - not run with coverage flag
- Not run, and why: `confirm-deployment.hardhat.int.spec.ts` requires Docker + `CHAINOPS_LOCAL_RPC_URL`
- Test limitations: No Docker runtime available in this environment, so Testcontainers-based integration tests and `hardhat-node` tests could not execute.

## 8. Known limitations and unfinished items
- Integration tests (`deployments.repository.int.spec.ts`, `confirm-deployment.handler.int.spec.ts`, `worker-wiring.int.spec.ts`, and `confirm-deployment.hardhat.int.spec.ts`) need to be run in an environment with Docker (and `CHAINOPS_LOCAL_RPC_URL` for Hardhat).
- Open questions for owners: Confirm `LATER-M2-001` poll intervals (Local 2 s, Sepolia 10 s) and missing-receipt timeouts (Local 30 s, Sepolia 15 min).

## 9. Git
- Base branch: `main`
- Base commit SHA: `92f2eb66173f5fafe7c7c0b3bcba35cb5255adce`
- Implementation branch: `228-confirm-deployment-and-notify`
- Reviewed implementation commit SHA: `f175c5529ce7e54a8ce7bd8de8e74b2733902eff`
- Pushed to origin: no
- Working tree at handoff: clean (after committing this handoff)
- PR: UNAVAILABLE - not opened yet

## 10. Instructions for Claude's review
- Review range: `92f2eb66173f5fafe7c7c0b3bcba35cb5255adce...f175c5529ce7e54a8ce7bd8de8e74b2733902eff`
- Focus first on: `confirm-deployment.handler.ts` (no network call in tx, CAS gating before side effects, omitting `singletonKey` on self-re-enqueue) and `deployments.repository.ts` (`markConfirmedInTx` stepping through `confirming` -> `confirmed` in one tx).
- Security surfaces touched (A-K from the security invariants): B (job permission & archived project), D (deployment lifecycle, no signer import).
- Documentation consistency check needed: no
- Commands to re-run: `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m2-deployment/ src/worker-wiring.int.spec.ts` (with Docker running)
- Out of scope, don't review: `packages/contracts`, migrations, signer, web screens.

---

## Fix round 1
- New reviewed commit SHA: `0c59fdd82b5e39956898b5129e286517ea46eec7`
- Previous reviewed commit SHA: `f175c5529ce7e54a8ce7bd8de8e74b2733902eff`

| Finding ID | What changed | File paths | Test evidence |
|---|---|---|---|
| R228-01 | Fixed `key_source` `'kms'` -> `'generated'`, unique `tx_hash` per seeded transaction, finalized first Pending attempt before seeding second in timeout test, and registered pg-boss handler before `queue.start()` | `apps/api/src/modules/m2-deployment/infra/deployments.repository.int.spec.ts`, `apps/api/src/modules/m2-deployment/jobs/confirm-deployment.handler.int.spec.ts` | `vitest run --project integration src/modules/m2-deployment/ src/worker-wiring.int.spec.ts` (11 files passed, 3 skipped; 65 tests passed, 4 skipped) |
| R228-02 | Mapped `local_hardhat` / `sepolia` to `"Local Hardhat"` / `"Sepolia"` in `deployment.confirmed` notification body | `apps/api/src/modules/m2-deployment/jobs/confirm-deployment.handler.ts`, `confirm-deployment.handler.spec.ts`, `confirm-deployment.handler.int.spec.ts` | `[#228] confirms on Local...`, `[#228] Sepolia 1 confirmation...` |
| R228-04 | Removed `ZERO_ADDRESS` fallback; throw when a confirmed receipt has `contractAddress === null` | `apps/api/src/modules/m2-deployment/jobs/confirm-deployment.handler.ts`, `confirm-deployment.handler.spec.ts` | `[#228] throws when a confirmed receipt is missing contractAddress` |
| R228-05 | Added NestJS `Logger` warning with attempt ID and error name in `pollChain` catch | `apps/api/src/modules/m2-deployment/jobs/confirm-deployment.handler.ts`, `confirm-deployment.handler.spec.ts` | `[#228] logs warning with attempt id and error name when pollChain throws` |
| R228-06 | Marked the `singletonKey` self-re-enqueue comment as `ASSUMPTION:` | `apps/api/src/modules/m2-deployment/jobs/confirm-deployment.handler.ts` | Comment updated |
| R228-08 | Set `handled = true` after `await handler.handle(job)` and waited with `expect.poll` | `apps/api/src/modules/m2-deployment/jobs/confirm-deployment.handler.int.spec.ts` | `[#228] follow-up m2.confirm-deployment job exists in pg-boss after re-enqueue` |
| R228-09 | Skipped timeout transition to `unknown` when `row.stage === "confirming"` | `apps/api/src/modules/m2-deployment/jobs/confirm-deployment.handler.ts`, `confirm-deployment.handler.spec.ts` | `[#228] confirming attempt past timeout keeps polling instead of becoming unknown` |
| R228-03, R228-07 | Not fixed here | - | Owner/lead follow-ups outside #228 scope per `review.md` |

- Commands re-run:
  - `pnpm typecheck`: PASS (7/7 tasks)
  - `pnpm test`: PASS (7/7 tasks; `@chainops/api` 94 files, 784 tests passed; `@chainops/web` 247 tests passed)
  - `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m2-deployment/ src/worker-wiring.int.spec.ts`: PASS (11 files passed, 3 skipped; 65 tests passed, 4 skipped; skipped are `CHAINOPS_LOCAL_RPC_URL` Hardhat tests)
