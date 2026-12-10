# Review handoff — #202 (T-M2-004)

- **Branch:** `202-deployment-preflight-attempt`
- **Base SHA:** `e4fcc2288521e0107efcbe2334623c97ca597fd3`
- **Reviewed SHA:** `9d8bb62`

## Commits
- `8beffeb` `feat(m2): add abi constructor validator and attempt insert`
- `f5840fb` `feat(m2): add deployment preflight and request service`
- `9d8bb62` `feat(m2): add deployment request and preflight routes`

## Changed files
- `apps/api/src/modules/m2-deployment/domain/constructor-args.ts`
- `apps/api/src/modules/m2-deployment/domain/constructor-args.spec.ts`
- `apps/api/src/modules/m2-deployment/infra/deployments.repository.ts`
- `apps/api/src/modules/m2-deployment/application/request-deployment.service.ts`
- `apps/api/src/modules/m2-deployment/application/request-deployment.service.spec.ts`
- `apps/api/src/modules/m2-deployment/http/deployments.schema.ts`
- `apps/api/src/modules/m2-deployment/http/deployments.controller.ts`
- `apps/api/src/modules/m2-deployment/deployment.http.module.ts`
- `apps/api/src/modules/m2-deployment/http/deployments.controller.int.spec.ts`
- `apps/api/src/modules/m2-deployment/http/deployments-request.controller.int.spec.ts`
- `apps/api/src/cross-module-wiring.module.ts`
- `apps/api/src/app-wiring.int.spec.ts`

## Verification & real results
- `pnpm --filter @chainops/api lint`: passed (0 errors, 0 warnings)
- `pnpm typecheck`: passed (7/7 packages)
- `pnpm --filter @chainops/api test`: passed (60 test files / 438 tests)
- `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m2-deployment/http/deployments-request.controller.int.spec.ts src/modules/m2-deployment/http/deployments.controller.int.spec.ts src/app-wiring.int.spec.ts`: **not run** — failed at Testcontainers startup (`Error: Could not find a working container runtime strategy`, Docker daemon not running in this environment).
- `pnpm lint` (root prettier check): `//:lint:root` fails on pre-existing untracked runtime file `.github/modernize/.runtime/agent-hooks/guardModernizeDelegation.mjs`; all workspace package lints pass.

## ASSUMPTION & OPEN
- **ASSUMPTION / OPEN (`walletId`):** `deploy.deployments.wallet_id` has an FK to `pipeline.deployer_wallets(id)`, whereas `m1.EnvironmentDescriptor` (C-018) exposes `walletAddress` and `walletGeneration` but not `walletId`. `RequestDeploymentService` currently stores `env.id` in `walletId` until C-018 adds `walletId: WalletId | null` (M1 + M2 contract update).
- **OPEN (route path / OpenAPI):** Added `POST /projects/:projectId/deployments/preflight` and `POST /projects/:projectId/deployments` on `DeploymentsController`; `pnpm openapi:generate` was not re-run.
- **OPEN (`Idempotency-Key` deduplication):** `DeploymentsController.requestDeployment` validates that `Idempotency-Key` is a UUID (`PLATFORM_VALIDATION_FAILED` on missing/invalid), relying on M5's global `IdempotencyInterceptor` (`PlatformAccessHttpModule`) for HTTP replay caching; without `IdempotencyInterceptor`, `WALLET_BUSY` prevents a second attempt.

## Fix round 1

- **Previous reviewed SHA:** `9d8bb62`
- **Fix commit SHA:** `8917111` (`fix(m2): fix deployment request integration test wiring and prefix`)
- **Root cause:**
  1. `deployments-request.controller.int.spec.ts` did not call `app.setGlobalPrefix("api/v1")`, causing `/api/v1/projects/...` requests to return `404`.
  2. `PlatformModule.forRuntime("api")` is `@Global()` and exports the real `m1.QUEUE_SERVICE` (`QueueService`), which threw `Error: Queue service has not started` (`500 PLATFORM_INTERNAL_ERROR`) instead of using the test fake; fixed by spying on `app.get(m1.QUEUE_SERVICE).sendInTx`.
  3. `ProblemDetails` returns `denialReasons` (not `reasons`) on `409 M2_PREFLIGHT_FAILED`.
  4. `deployments.controller.int.spec.ts` needed dummy providers for `RequestDeploymentService`'s injected tokens (`m5.PROJECT_LIFECYCLE_SERVICE`, `m5.AUDIT_SERVICE`, `m4.DEPLOYMENT_GATE`, `m1.RUN_READ_SERVICE`, `m1.ARTIFACT_READ_SERVICE`, `m1.ENVIRONMENT_READ_SERVICE`, `m1.RPC_CLIENT_FACTORY`).
- **Verification & real results:**
  - `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m2-deployment/http/deployments-request.controller.int.spec.ts src/modules/m2-deployment/http/deployments.controller.int.spec.ts src/app-wiring.int.spec.ts`: **passed** (3 test files / 8 tests: `app-wiring.int.spec.ts` 1/1, `deployments.controller.int.spec.ts` 1/1, `deployments-request.controller.int.spec.ts` 6/6)
  - `pnpm --filter @chainops/api lint`: **passed** (0 errors, 0 warnings)
  - `pnpm typecheck`: **passed** (7/7 packages)
  - `pnpm --filter @chainops/api test`: **passed** (60 test files / 438 tests)
