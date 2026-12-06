# Review Handoff - #111 Stand-ins for the M2 facades

## 1. Phase
- Ticket: #111 / T-M2-001 - test(m2): add stand-ins for attempt port, lifecycle hooks, registry
- Module: M2 Deployment & Registry
- Developer: Member 2 (UNAVAILABLE - local git author used)
- Development tool: Antigravity (Gemini 4 Hydrogen)
- Date: 2026-12-06

## 2. Objective
Publish in-memory stand-ins, shared contract-suite skeletons, and fail-closed `TEMP-STAND-IN` NestJS bindings for `DeploymentAttemptPort` (C-022), `DeploymentLifecycleHooks` (C-027/C-029), and `RegistryReadService` (C-026) so M1, M3, and M5 can build against M2 contracts before real services merge.

## 3. Implemented
- In-memory stand-ins in `apps/api/test/support/stand-ins/m2/` (`DeploymentAttemptPortStandIn`, `DeploymentLifecycleHooksStandIn`, `RegistryReadStandIn`, and `index.ts`).
- Shared contract suites in `apps/api/src/modules/m2-deployment/public/` (`attempt-port.int.spec.ts`, `lifecycle-hooks.int.spec.ts`, `registry-read.int.spec.ts`) running the `"stand-in"` side with `[AC-T-M2-001]` test names.
- Fail-closed `TEMP-STAND-IN` providers in `apps/api/src/modules/m2-deployment/application/temp-stand-in.providers.ts`, wired and exported in `DeploymentModule`, with unit tests in `temp-stand-in.providers.spec.ts`.

## 4. Changed files
A	apps/api/src/modules/m2-deployment/application/temp-stand-in.providers.spec.ts
A	apps/api/src/modules/m2-deployment/application/temp-stand-in.providers.ts
M	apps/api/src/modules/m2-deployment/deployment.module.ts
A	apps/api/src/modules/m2-deployment/public/attempt-port.int.spec.ts
A	apps/api/src/modules/m2-deployment/public/lifecycle-hooks.int.spec.ts
A	apps/api/src/modules/m2-deployment/public/registry-read.int.spec.ts
A	apps/api/test/support/stand-ins/m2/attempt-port.stand-in.ts
A	apps/api/test/support/stand-ins/m2/index.ts
A	apps/api/test/support/stand-ins/m2/lifecycle-hooks.stand-in.ts
A	apps/api/test/support/stand-ins/m2/registry-read.stand-in.ts

## 5. Approved references
- `AGENTS.md` - root rules (R1-R11, Git workflow, stop-and-ask)
- `docs/predev/06-AI-Dev-Kit/modules/M2/AGENTS.md` - M2 scope, interfaces, contract suites
- `docs/predev/04-Contracts/contracts.d.ts` - §13 (`DeploymentAttemptPort`, `DeploymentLifecycleHooks`, `RegistryReadService`)
- `docs/predev/04-Contracts/Contract-Catalogue.md` - C-022, C-026, C-027
- `docs/predev/02-Platform/Testing-Conventions.md` - TST-10, TST-11
- `apps/api/test/support/stand-ins/README.md` - #101 stand-in and contract-suite layout
- Not approved / open: none

## 6. Acceptance criteria
| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
|---|---|---|
| [AC-T-M2-001] Contract suites pass against the stand-ins | Met | `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m2-deployment/public/` (3 files, 9 tests passed) |
| [AC-T-M2-001] Stand-ins and TEMP-STAND-IN bindings for M2 facades | Met | `pnpm --filter @chainops/api test` (`temp-stand-in.providers.spec.ts` 2/2 passed; 29 files, 266 tests passed) |

## 7. Verification
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Notes |
|---|---|---|---|
| `pnpm lint` | Full monorepo ESLint + Prettier + token check | PASS | 7/7 turbo tasks passed |
| `pnpm typecheck` | Full monorepo `tsc --noEmit` | PASS | 6/6 turbo tasks passed |
| `pnpm --filter @chainops/api test` | API unit test suite | PASS | 29 test files, 266 tests passed |
| `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m2-deployment/public/` | M2 contract suites (`*.int.spec.ts`) | PASS | 3 test files, 9 tests passed (stand-in side) |
- Coverage: UNAVAILABLE - not requested by vitest run
- Not run, and why: `pnpm test:int` (full repo integration suite) and `pnpm test:e2e` — scoped to M2 unit and contract suites
- Test limitations: Only the `"stand-in"` side of each contract suite runs until the real M2 facade tickets add the `"real"` side

## 8. Known limitations and unfinished items
- `ASSUMPTION:` `DeploymentAttemptPortStandIn` normalizes wallet addresses with `.toLowerCase()`; if exact EIP-55 checksum matching is expected, remove `.toLowerCase()`.
- `ASSUMPTION:` M2 entity IDs in the contract suites are local UUIDv7 constants until M1/M2 add them to `apps/api/test/support/fixtures/index.ts`.
- Open questions for owners: none

## 9. Git
- Base branch: main
- Base commit SHA: d907a4bd5bc7f45c8312374cfe8fbf6a5ff028c2
- Implementation branch: 111-m2-facade-stand-ins
- Reviewed implementation commit SHA: 28c890e3759be987e85b2b1ca89b88f3508b1f27
- Pushed to origin: no
- Working tree at handoff: clean
- PR: UNAVAILABLE - not opened yet

## 10. Instructions for Claude's review
- Review range: `d907a4bd5bc7f45c8312374cfe8fbf6a5ff028c2...28c890e3759be987e85b2b1ca89b88f3508b1f27`
- Focus first on: `apps/api/test/support/stand-ins/m2/*.stand-in.ts` and `apps/api/src/modules/m2-deployment/public/*.int.spec.ts`
- Security surfaces touched (A-K from the security invariants): none (test stand-ins and fail-closed `TEMP-STAND-IN` stubs only)
- Documentation consistency check needed: no
- Commands to re-run: `pnpm --filter @chainops/api test`, `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m2-deployment/public/`
- Out of scope, don't review: `packages/contracts/**` (untouched)

## Fix round 1
- Previous reviewed commit SHA: `28c890e3759be987e85b2b1ca89b88f3508b1f27`
- New reviewed commit SHA: `5596613ade0570b92f8953eab188e6229e569dec` (fixup commits `9bdeace`, `5596613`)

| Finding | What changed | File | Test evidence |
|---|---|---|---|
| R111-01 | `listLatestReleases` now picks newest Active entry per environment by `confirmedAt` instead of `version`; seeded `activeTokenV3` (older, v3) alongside `activeV2` (newer, v2) in `envLocal` | `apps/api/test/support/stand-ins/m2/registry-read.stand-in.ts`, `apps/api/src/modules/m2-deployment/public/registry-read.int.spec.ts` | `[AC-T-M2-001] lists newest active release by confirmedAt across contract families` |
| R111-02 | Removed omission assertion for `envSepolia`; asserted only `envLocal` result and added `ASSUMPTION:` comment for open M5.6.F01 empty-state | `apps/api/src/modules/m2-deployment/public/registry-read.int.spec.ts` | `registry-read.int.spec.ts` (4/4 passed) |
| R111-03 | Added `ASSUMPTION:` comment above `getLatestDeployments` | `apps/api/test/support/stand-ins/m2/registry-read.stand-in.ts` | `registry-read.int.spec.ts` (4/4 passed) |

### Commands re-run
- `pnpm lint` — PASS (7/7 turbo tasks)
- `pnpm typecheck` — PASS (6/6 turbo tasks)
- `pnpm --filter @chainops/api test` — PASS (29 test files, 266 tests)
- `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m2-deployment/public/` — PASS (3 test files, 9 tests)
- Not fixed: none
