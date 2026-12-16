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
