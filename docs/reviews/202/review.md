# Self-Review - #202 feat(m2): add deployment preflight and attempt creation

## 1. Phase and reviewed revision
- Handoff: `docs/reviews/202/handoff.md`
- Module / developer / tool: M2 / dulmina / Antigravity
- Review range: `e4fcc2288521e0107efcbe2334623c97ca597fd3...9d8bb629f48be22bc4639f36fd2fa2c5980e8972` (branch `202-deployment-preflight-attempt`, PR none)
- Revision check: handoff matches the code (`git merge-base`, `git diff --name-status`, `git diff --stat 9d8bb62 HEAD` all match; no AI attribution in commits)
- Reviewer: Antigravity (self-review), 2026-12-09
- Skills applied: `chainops-code-review`

## 2. Overall decision
**PASS WITH WARNINGS** - All unit tests (60 files / 438 tests), API lint, and workspace typecheck pass with no Critical or High findings; integration tests remain UNVERIFIED locally because Docker is not running.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R202-01 | Medium | `apps/api/src/modules/m2-deployment/http/deployments-request.controller.int.spec.ts` | Integration tests (including HTTP `Idempotency-Key` replay with `PlatformAccessHttpModule`) could not be run without Docker. | Run `pnpm test:int` in Docker/CI. | CONFIRMED | Open |
| R202-02 | Low | `apps/api/src/modules/m2-deployment/application/request-deployment.service.ts:96` | `walletId` uses `env.id` because `m1.EnvironmentDescriptor` (C-018) does not yet expose `walletId` (`deployments_wallet_id_fkey` targets `pipeline.deployer_wallets.id`). | Add `walletId: WalletId \| null` to C-018 `EnvironmentDescriptor` with M1+M2 approval. | CONFIRMED | Open |
| R202-03 | Low | `apps/api/src/modules/m2-deployment/http/deployments.controller.ts` | `pnpm openapi:generate` was not re-run after adding the two `POST` endpoints. | Run `pnpm openapi:generate` once ready to update generated client/spec. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| Preflight checks (gate, artifact, env, wallet, ABI, balance) | Met | Met (unit) | `request-deployment.service.ts:168-334`, `request-deployment.service.spec.ts` |
| Each gate denial reason surfaces | Met | Met (unit) | `request-deployment.service.spec.ts` (`it.each(GATE_DENIAL_REASON_VALUES)`) |
| Single-tx attempt + `m2.deployment.requested` + `m2.submit-deployment` | Met | Met (unit) / Not verified (int) | `request-deployment.service.ts:79-158`, `deployments-request.controller.int.spec.ts` |
| `@Requires("deployment.request")` + `ROLE_INSUFFICIENT` | Met | Met (unit) | `deployments.controller.ts:81,123`, `request-deployment.service.spec.ts` |
| Archived project (`M5_PROJECT_ARCHIVED`) | Met | Met (unit) | `request-deployment.service.ts:84`, `request-deployment.service.spec.ts` |
| `Idempotency-Key` double-submit | Met | Met (schema/unit) / Not verified (int) | `deployments.controller.ts:132-141`, `deployments-request.controller.int.spec.ts` |

Not counted as requirements (proposals or open questions): `walletId` in `C-018` `EnvironmentDescriptor` (OPEN).

## 7. Security observations
- Permission check `deployment.request` runs before any read/write (`request-deployment.service.ts:172`).
- All RPC calls (`getChainId`, `estimateGas`, `getFeeData`, `getBalance`) happen strictly outside the DB transaction (`request-deployment.service.ts:264-305`, BE-12).
- No secrets, private keys, or RPC URLs appear in code, responses, audit details, or tests.
- Cross-module boundaries respected: M2 imports only `packages/contracts`; cross-module Nest wiring is isolated in `apps/api/src/cross-module-wiring.module.ts`.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `pnpm --filter @chainops/api lint` | PASS | PASS |
| `pnpm typecheck` | PASS (7/7) | PASS (7/7) |
| `pnpm --filter @chainops/api test` | PASS (60 files / 438 tests) | PASS (60 files / 438 tests) |
| `pnpm --filter @chainops/api exec vitest run --project integration ...` | Not run (no Docker) | Not re-run (no Docker) |

- Coverage and the quality of the tests: Unit tests in `constructor-args.spec.ts` and `request-deployment.service.spec.ts` test all 7 `GATE_DENIAL_REASON_VALUES`, artifact errors, ABI/value errors, wallet/env/RPC errors, permission denial, and archived project behaviour with real assertions.

## 9. Unverified items
- Integration tests (`deployments-request.controller.int.spec.ts`, `deployments.controller.int.spec.ts`, `app-wiring.int.spec.ts`) could not run without a Docker daemon for Testcontainers.
