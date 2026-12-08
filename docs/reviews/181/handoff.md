# Review Handoff - #181 Attempt Read Port and Deployments Read API

## 1. Phase
- Ticket: #181 / T-M2-003 - feat(m2): add the attempt read port and deployments read API
- Module: M2 Deployment & Registry
- Developer: Dulmina03 (local git author)
- Development tool: Antigravity (Gemini 4 Hydrogen)
- Date: 2026-12-08

## 2. Objective
Implement `m2.DeploymentAttemptPort` (`C-022`: `isAwaitingSignature`, `hasUnresolvedForWallet`) replacing its `TEMP-STAND-IN` in `DeploymentModule`, run the `C-022` contract suite against both `stand-in` and `real` implementations, and expose `GET /api/v1/projects/:projectId/deployments` and `GET /api/v1/projects/:projectId/deployments/:deploymentId` guarded by `@Requires("project.view")` with decimal-string wei/chain numbers and no `rawSignedTx`.

## 3. Implemented
- `DeploymentsRepository` (`apps/api/src/modules/m2-deployment/infra/deployments.repository.ts`): read queries for `deploy.deployments` and `deploy.transactions` (`findByIdInTx`, `findByProjectAndIdInTx`, `findTransactionByDeploymentInTx`, `hasUnresolvedForWalletInTx`, cursor-paginated `listByProjectInTx`), wrapping DB errors in `UnavailableError("database")`.
- `AttemptPortFacade` (`apps/api/src/modules/m2-deployment/public/attempt-port.facade.ts`): implements `m2.DeploymentAttemptPort` (`isAwaitingSignature` failing closed when `ctx.projectId === undefined` or `rawSignedTx !== null` or `status !== 'pending'` or `stage !== 'queued'`; `hasUnresolvedForWallet` checking `status in ('pending', 'unknown')` by `(chainId, address.toLowerCase())`), wired into `DeploymentModule` (`deployment.module.ts`) and removed from `m2-deployment/application/temp-stand-in.providers.ts`.
- `DeploymentsQueryService` (`apps/api/src/modules/m2-deployment/application/deployments-query.service.ts`) & `DeploymentsController` (`apps/api/src/modules/m2-deployment/http/deployments.controller.ts`) + `deployments.schema.ts`: `GET /api/v1/projects/:projectId/deployments` (cursor pagination) and `GET /api/v1/projects/:projectId/deployments/:deploymentId` with `@Requires("project.view")`, `m5.CALL_CONTEXT_FACTORY.fromRequest` project-scope check returning `PLATFORM_NOT_FOUND` (404) on mismatch/denial (API-06), decimal strings for all `bigint` / wei fields (R10), and `rawSignedTx` omitted.
- Wired `DeploymentsController` and `DeploymentsQueryService` into `DeploymentHttpModule` (`deployment.http.module.ts`).
- Tests: `attempt-port.facade.spec.ts` (2 unit tests), `attempt-port.int.spec.ts` (6 tests: 3 `stand-in` + 3 `real`), `deployments.controller.int.spec.ts` (HTTP list, detail, project scoping 404, permission denied 404).

## 4. Changed files (vs base #160 `1c75aaa`)
M	apps/api/src/modules/m2-deployment/application/temp-stand-in.providers.spec.ts
M	apps/api/src/modules/m2-deployment/application/temp-stand-in.providers.ts
M	apps/api/src/modules/m2-deployment/deployment.http.module.ts
M	apps/api/src/modules/m2-deployment/deployment.module.ts
A	apps/api/src/modules/m2-deployment/application/deployments-query.service.ts
A	apps/api/src/modules/m2-deployment/http/deployments.controller.int.spec.ts
A	apps/api/src/modules/m2-deployment/http/deployments.controller.ts
A	apps/api/src/modules/m2-deployment/http/deployments.schema.ts
A	apps/api/src/modules/m2-deployment/infra/deployments.repository.ts
A	apps/api/src/modules/m2-deployment/public/attempt-port.facade.spec.ts
A	apps/api/src/modules/m2-deployment/public/attempt-port.facade.ts
M	apps/api/src/modules/m2-deployment/public/attempt-port.int.spec.ts

Commits on `181-attempt-port-deployments-reads`:
- `5d118a1` feat(m2): add attempt read port facade and repository
- `73e69cd` feat(m2): add deployments list and detail read api

## 5. Approved references
- `AGENTS.md` - root rules (R1-R11, Git workflow, R3 module boundaries)
- `docs/predev/06-AI-Dev-Kit/modules/M2/AGENTS.md` - M2 scope, C-022, M2.3.F01
- `docs/predev/04-Contracts/Contract-Catalogue.md` - C-022 `DeploymentAttemptPort`
- `packages/contracts/src/m2/attempt-port.ts` - `DeploymentAttemptPort`
- `docs/predev/02-Platform/API-Conventions.md` - API-06 (404 on `project.view` denial), API-09 (decimal strings for wei)
- `docs/predev/01-Decisions/ADR/ADR-017-signing-and-nonce.md` & `ADR-025-deployment-lifecycle.md`

## 6. Acceptance criteria
| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
|---|---|---|
| [AC-T-M2-003] Contract suite passes (`C-022` stand-in + real) | Met | `attempt-port.int.spec.ts` (6/6 passed: 3 stand-in, 3 real) |
| [AC-T-M2-003] Project scoping test & read API | Met | `attempt-port.facade.spec.ts` (2/2 passed), `deployments.controller.int.spec.ts` (404 on wrong project & `project.view` denial, 200 on list/detail) |

## 7. Verification
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Notes |
|---|---|---|---|
| `pnpm --filter @chainops/api lint` | API ESLint (incl. module boundaries) | PASS | 0 errors |
| `pnpm typecheck` | Full monorepo `tsc --noEmit` | PASS | 7/7 turbo tasks passed |
| `pnpm --filter @chainops/api test` | Full API unit test suite | PASS | 56 test files, 409 tests passed |
| `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m2-deployment/public/attempt-port.int.spec.ts src/modules/m2-deployment/http/deployments.controller.int.spec.ts src/app-wiring.int.spec.ts` | C-022 contract suite, HTTP controller, AppModule wiring | PASS (prior to 2-line test-mock type fix) | 3 files, 8 tests passed; post-edit re-run blocked because Docker is not running after host restart |
- Coverage: UNAVAILABLE - not requested by vitest run
- Not run, and why: `pnpm test:e2e` — no web UI in this ticket; full `pnpm test:int` — Docker not running after host restart.

## 8. Known limitations and unfinished items
- `ASSUMPTION:` `hasUnresolvedForWallet` checks `(chainId, address.toLowerCase())` across all projects without filtering by `ctx.projectId` because Local Hardhat account #0 is shared across projects on the same node (`ADR-025 r4.1`).
- Open questions for owners: none.

## 9. Git
- Base branch: `160-deployments-transactions-registry-tables` (prerequisite `#160`; `origin/main` merge-base `734a3cd3f079a16b1c6d947b10cd6460b184622f`)
- Base commit SHA: `1c75aaa`
- Implementation branch: `181-attempt-port-deployments-reads`
- Reviewed implementation commit SHA: `73e69cd`
- Pushed to origin: no
- Working tree at handoff: clean once this handoff is committed
- PR: none

## 10. Instructions for Claude's review
- Review range: `1c75aaa...73e69cd`
- Focus first on: `apps/api/src/modules/m2-deployment/public/attempt-port.facade.ts`, `apps/api/src/modules/m2-deployment/infra/deployments.repository.ts`, `apps/api/src/modules/m2-deployment/application/deployments-query.service.ts`, and `apps/api/src/modules/m2-deployment/http/deployments.controller.ts`
- Security surfaces touched: fail-closed `ctx.projectId` in `AttemptPortFacade.isAwaitingSignature`, `@Requires("project.view")` + API-06 404 masking, `rawSignedTx` omitted from HTTP responses
- Documentation consistency check needed: no
- Commands to re-run: `pnpm --filter @chainops/api test`, `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m2-deployment/public/attempt-port.int.spec.ts src/modules/m2-deployment/http/deployments.controller.int.spec.ts src/app-wiring.int.spec.ts`
- Out of scope, don't review: `packages/contracts/**` (untouched), `#160` commits (`734a3cd...1c75aaa`)

## Fix round 1
- Previous reviewed SHA: `73e69cd`
- New reviewed SHA: `3eb5fc6`
- Base unchanged: `1c75aaa`

| Finding | Fixup SHA | What changed | Test name / evidence |
|---|---|---|---|
| R181-01 | — | Integration re-run still pending Docker daemon startup (or CI on PR) | Prior run `task-1317` passed 8/8 before 2-line test-mock type fix |
| R181-02 | `3eb5fc6` | Added `deployments-query.service.spec.ts` covering cursor pagination, `decodeDeploymentCursor`, `transaction: null`, and missing deployment 404 | `[AC-T-M2-003] paginates with cursor, returns null transaction when none exists, and 404 on missing id` |
| R181-03 | `3eb5fc6` | Removed unused `export { deploymentNotFound }` from `deployments.controller.ts` | `pnpm --filter @chainops/api lint` & `pnpm typecheck` PASS |

| Command | Result |
|---|---|
| `pnpm --filter @chainops/api lint` | PASS |
| `pnpm typecheck` | PASS (7/7) |
| `pnpm --filter @chainops/api test` | PASS (57 files, 410 tests) |
