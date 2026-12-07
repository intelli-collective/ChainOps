# Review Handoff - #160 Deployments, Transactions, and Registry Entries Tables

## 1. Phase
- Ticket: #160 / T-M2-002 - feat(m2): add deployments, transactions and registry entries tables
- Module: M2 Deployment & Registry
- Developer: Dulmina03 (local git author)
- Development tool: Antigravity (Gemini 4 Hydrogen)
- Date: 2026-12-08

## 2. Objective
Create the M2 Drizzle tables (`deploy.deployments`, `deploy.transactions`, `deploy.registry_entries`) with exact T-28/T-29/T-30 columns, `numeric(78,0)`/`bigint` chain numbers and wei (DB-8), lowercase hex `CHECK` constraints (DB-9), unique Registry version per family, and cross-schema FKs to `platform.*` and `pipeline.*`; generate one Drizzle migration; and implement pure deployment status/stage transitions in `domain/deployment-status.ts`.

## 3. Implemented
- `apps/api/src/modules/m2-deployment/infra/tables/deployments.table.ts` (T-28 `deploy.deployments`): all 37 columns, partial unique index `deployments_one_unresolved_per_wallet` on `(chain_id, wallet_address)` where `status in ('pending', 'unknown')`, and `CHECK` constraints for `artifact_sha256`, `network`, `wallet_address`, `status`, `stage`, `failure_reason`, `tx_hash`, and `registry_sync_status`.
- `apps/api/src/modules/m2-deployment/infra/tables/transactions.table.ts` (T-29 `deploy.transactions`): all 19 columns, unique `(deployment_id)` and `(environment_id, tx_hash)`, same-schema FK to `deploy.deployments(id)`, and `CHECK` constraints for `tx_hash`, `signer_address`, `block_hash`, and `receipt_status`.
- `apps/api/src/modules/m2-deployment/infra/tables/registry-entries.table.ts` (T-30 `deploy.registry_entries`): all 20 columns, unique `(deployment_id)`, unique `(project_id, environment_id, contract_name, version)`, partial unique index `registry_entries_one_active_per_family` where `status = 'active'`, self-FK `superseded_by_entry_id`, same-schema FK to `deploy.deployments(id)`, and `CHECK` constraints for `network`, `version >= 1`, `address`, `tx_hash`, `deploy_block_hash`, and `status`.
- `apps/api/db/migrations/0020_m2_add_deployments_registry.sql` (+ `meta/0020_snapshot.json`, `meta/_journal.json`): generated via `pnpm db:generate --name m2_add_deployments_registry` with cross-schema `ON DELETE RESTRICT` FKs to `platform.projects`, `platform.users`, `pipeline.pipeline_runs`, `pipeline.artifacts`, `pipeline.environments`, and `pipeline.deployer_wallets` appended at the end.
- `apps/api/src/modules/m2-deployment/domain/deployment-status.ts`: pure `canTransition(from, to)` and `canTransitionAttempt(from, to)` matching ADR-025 rule 3 (`SM-7`) and Shared-Enums #39–#41, with unit tests in `deployment-status.spec.ts` (3 tests).
- `apps/api/src/modules/m2-deployment/infra/tables/deployments-registry.int.spec.ts`: integration tests (2 tests) proving Registry `(project_id, environment_id, contract_name, version)` uniqueness, single-active-per-family uniqueness, and all 14 `deploy.*` FKs.

## 4. Changed files
A	apps/api/db/migrations/0020_m2_add_deployments_registry.sql
A	apps/api/db/migrations/meta/0020_snapshot.json
M	apps/api/db/migrations/meta/_journal.json
A	apps/api/src/modules/m2-deployment/domain/deployment-status.spec.ts
A	apps/api/src/modules/m2-deployment/domain/deployment-status.ts
A	apps/api/src/modules/m2-deployment/infra/tables/deployments-registry.int.spec.ts
A	apps/api/src/modules/m2-deployment/infra/tables/deployments.table.ts
A	apps/api/src/modules/m2-deployment/infra/tables/registry-entries.table.ts
A	apps/api/src/modules/m2-deployment/infra/tables/transactions.table.ts

Commits on `160-deployments-transactions-registry-tables` (from `git log --oneline`):
- `ef9a60d` feat(m2): add deployments, transactions and registry tables
- `b739ce4` feat(m2): add deployment status transitions
- `af972f1` test(m2): cover registry version uniqueness

## 5. Approved references
- `AGENTS.md` - root rules (R1-R11, Git workflow, R3 module boundaries)
- `docs/predev/06-AI-Dev-Kit/modules/M2/AGENTS.md` - M2 scope, T-28/T-29/T-30, SM-7
- `docs/predev/03-Shared-Data/Shared-Tables.md` - T-28 `deploy.deployments`, T-29 `deploy.transactions`, T-30 `deploy.registry_entries`
- `docs/predev/03-Shared-Data/Shared-Enums-and-States.md` - #39 `DeploymentStatus`, #40 `DeploymentStage`, #41 `DeploymentFailureReason`, #42 `ReceiptStatus`, #43 `RegistryStatus`, #44 `RegistrySyncStatus`
- `docs/predev/01-Decisions/ADR/ADR-025-deployment-lifecycle.md` - rule 3 (`stateDiagram-v2` transitions)
- `docs/predev/02-Platform/Database-Conventions.md` - DB-8 (`numeric(78,0)` / `bigint`), DB-9 (lowercase `0x`-hex `CHECK`), DB-15 (cross-schema FKs)
- Not approved / open: see Section 8 (`ASSUMPTION:` items)

## 6. Acceptance criteria
| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
|---|---|---|
| [AC-T-M2-002] `migrations-check` / migration applies cleanly | Met | `0020_m2_add_deployments_registry.sql` applied by Testcontainers global setup in `deployments-registry.int.spec.ts` |
| [AC-T-M2-002] Unit tests for status transitions | Met | `deployment-status.spec.ts` (3 tests passed) |
| [AC-T-M2-002] Unique Registry version per family + FKs | Met | `deployments-registry.int.spec.ts` (2 tests passed) |

## 7. Verification
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Notes |
|---|---|---|---|
| `pnpm --filter @chainops/api lint` | API ESLint (including module boundaries) | PASS | 0 errors |
| `pnpm lint` | Full monorepo lint + `lint:root` | FAIL (`//#lint:root` only) | Untracked `.github/modernize/.runtime/agent-hooks/guardModernizeDelegation.mjs` failed Prettier check; all tracked files and workspace lints passed |
| `pnpm typecheck` | Full monorepo `tsc --noEmit` | PASS | 7/7 turbo tasks passed |
| `pnpm --filter @chainops/api test` | Full API unit test suite | PASS | 55 test files, 407 tests passed |
| `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m2-deployment/infra/tables/deployments-registry.int.spec.ts` | M2 tables + Registry uniqueness + FK integration tests | PASS | 1 test file, 2 tests passed |
- Coverage: UNAVAILABLE - not requested by vitest run
- Not run, and why: `pnpm test:e2e` — no web UI in this ticket; full `pnpm test:int` — ran `deployments-registry.int.spec.ts` for M2 tables
- Test limitations: `deployments-registry.int.spec.ts` seeds prerequisite `pipeline.*` parent rows via `tx.execute(sql\`INSERT INTO pipeline....\`)` to respect R3 module boundaries.

## 8. Known limitations and unfinished items
- `ASSUMPTION:` `deployments_stage_check` enforces `stage IS NOT NULL` while `status = 'pending'` and `stage IS NULL` otherwise; `deployments_failure_reason_check` enforces `failure_reason IS NOT NULL` while `status = 'failed'` and `failure_reason IS NULL` otherwise (matching Shared-Tables T-28 notes).
- `ASSUMPTION:` `deployments.wallet_id` is typed as `uuid()` without importing M1's `WalletId` brand because `packages/contracts` does not export a `WalletId` brand.
- Open questions for owners: none.

## 9. Git
- Base branch: main
- Base commit SHA: `734a3cd3f079a16b1c6d947b10cd6460b184622f`
- Implementation branch: `160-deployments-transactions-registry-tables`
- Reviewed implementation commit SHA: `af972f1b6af7950df37d6cc545f34c2a051a1e3b`
- Pushed to origin: no (per task instructions)
- Working tree at handoff: clean once this handoff is committed
- PR: none (not opened per task instructions)

## 10. Instructions for Claude's review
- Review range: `734a3cd3f079a16b1c6d947b10cd6460b184622f...af972f1b6af7950df37d6cc545f34c2a051a1e3b`
- Focus first on: `apps/api/src/modules/m2-deployment/infra/tables/*.table.ts`, `apps/api/db/migrations/0020_m2_add_deployments_registry.sql`, and `apps/api/src/modules/m2-deployment/domain/deployment-status.ts`
- Security surfaces touched: none (schema + pure domain transitions only; R10 `numeric(78,0)`/`bigint` and DB-9 hex `CHECK`s)
- Documentation consistency check needed: no
- Commands to re-run: `pnpm --filter @chainops/api test`, `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m2-deployment/infra/tables/deployments-registry.int.spec.ts`
- Out of scope, don't review: `packages/contracts/**` (untouched)
