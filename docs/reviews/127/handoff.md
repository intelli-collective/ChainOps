# Review Handoff - #127 add versioned pipeline configs with a default config

## 1. Phase

- Ticket: #127 / T-M1-008 - add versioned pipeline configs with a default config
- Module: M1 Pipeline & Execution
- Developer: Trishan Fernando
- Development tool: Codex
- Date: 2026-12-05

## 2. Objective

Persist immutable pipeline configuration versions. Provide the default version for project setup and the project-scoped reads used to bind and resolve a run's configuration.

## 3. Implemented

- Added T-16 with UUIDv7 IDs, project/version uniqueness, canonical Node and branch checks, and cross-schema foreign keys.
- Added transaction-scoped creation, append, latest-version and bound-version operations to the M1 core module.
- Added PostgreSQL tests for defaults, immutable saves, bound-version reads, project scope and version collisions.

## 4. Changed files

- A `apps/api/db/migrations/0006_m1_add_pipeline_configs.sql`
- A `apps/api/db/migrations/0007_m1_pipeline_config_foreign_keys.sql`
- A `apps/api/db/migrations/meta/0006_snapshot.json`
- A `apps/api/db/migrations/meta/0007_snapshot.json`
- M `apps/api/db/migrations/meta/_journal.json`
- A `apps/api/src/modules/m1-pipeline/application/pipeline-config.service.int.spec.ts`
- A `apps/api/src/modules/m1-pipeline/application/pipeline-config.service.ts`
- A `apps/api/src/modules/m1-pipeline/infra/pipeline-config.repository.ts`
- A `apps/api/src/modules/m1-pipeline/infra/tables/pipeline-configs.table.ts`
- M `apps/api/src/modules/m1-pipeline/pipeline.module.ts`

## 5. Approved references

- `docs/predev/01-Decisions/ADR/ADR-026-pipeline-rules.md` - rules 4 and 7.
- `docs/predev/01-Decisions/ADR/ADR-024-project-and-org-lifecycle.md` - rule 6.2.
- `docs/predev/01-Decisions/Gate-1-Decisions-and-Phase-2-Brief.md` - OQ-14 and accepted RCR-01.
- `docs/predev/02-Platform/Configuration-List.md` - `CHAINOPS_RUNNER_DEFAULT_NODE`.
- `docs/predev/02-Platform/Database-Conventions.md` - DB-1, DB-2, DB-7, DB-14–16, DB-19, DB-27 and DB-29–32.
- `docs/predev/03-Shared-Data/Shared-Tables.md` - T-16 and T-17's config reference.
- `docs/predev/03-Shared-Data/Shared-Enums-and-States.md` - §19.
- `docs/predev/04-Contracts/Error-Codes.md` - `M1_CONFIG_VERSION_CONFLICT`.
- Requirements: FR-M1-013…016, BR-003. FR-M1-078 belongs to the settings command in #142.
- Not approved / open: LATER-M1-001 root and command validation is reserved for #142.

## 6. Acceptance criteria

| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
| --- | --- | --- |
| #127 / AC-M1.2.F01 - default version | Met | `creates v1 with the approved defaults`. Node 24 follows accepted RCR-01 and the install's standard config. |
| #127 / AC-M1.2.F01 - a save appends a version and preserves prior settings | Met | `appends every save and resolves a queued run's original config by ID` verifies v2 and v3 and compares v1 before and after both saves. |
| #127 / AC-M1.2.F01 - a queued run keeps the bound version | Met | The same integration test holds the original config ID in a queued-run fixture and resolves it after later saves. The real run table and trigger arrive in #140 and #154. |
| ADR-026 r4.3 / DB-27 - conflict and scope | Met | `reports a clashing version without replacing it or aborting the transaction` and `cannot resolve a bound version outside its project`. |
| AC-M1.2.F01 - user-facing authorization and audit | Not verified | #142 owns the settings command. This phase adds an internal persistence service. |

## 7. Verification

| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
| --- | --- | --- | --- |
| `pnpm lint` | Workspace lint and formatting | PASS | 7 tasks successful after formatting generated JSON. |
| `pnpm typecheck` | Workspace types | PASS | 6 tasks successful. |
| `VITEST_MAX_WORKERS=1 pnpm test` | Workspace unit tests, with loopback access | PASS | API 239, contracts 611, config 24. |
| `pnpm test:int --maxWorkers=1 --testTimeout=30000 src/modules/m1-pipeline/application/pipeline-config.service.int.spec.ts` | #127, PostgreSQL 18 with applied migrations | PASS | 4 tests passed. |
| `pnpm test:int --maxWorkers=1 --testTimeout=30000` | Full PostgreSQL integration suite | FAIL | 163 passed, 2 failed at `src/platform/db/database.int.spec.ts:107` and `:192`. |
| `pnpm test:int --maxWorkers=1 --testTimeout=30000 src/platform/db/database.int.spec.ts -t 'applies the five schemas\|applies a module'` | Unchanged base revision | FAIL | Same two failures on main. The journal had six rows while the test expected three. The migration probe failed with EISDIR. |
| `pnpm --filter @chainops/api exec drizzle-kit check` | Migration journal and snapshots | PASS | No collisions reported. |
| `pnpm db:generate --name m1_check_pipeline_configs` | Schema drift | PASS | No schema changes. |
| `git diff --check origin/main...HEAD` | Implementation whitespace | PASS | No errors. |

- Coverage: UNAVAILABLE - no coverage report requested from Vitest.
- Not run: E2E and Hardhat tests. This ticket adds no UI, run execution or chain behavior.
- Test limitations: The queued-run fixture retains the config ID in memory. Reads and writes use the migrated PostgreSQL table. The same-transaction collision test covers the database conflict path without racing separate clients.
- Failures: The first parallel suite runs timed out. The sandboxed one-worker unit retry hit loopback EPERM. The one-worker reruns with local loopback and Docker resolved those failures. The two base migration failures above remain.
- Flaky tests: Initial failures under parallel load in existing suites, cleared by the one-worker reruns.
- Untested acceptance criteria: End-to-end run binding (#140 and #154) and settings authorization and audit (#142).

## 8. Known limitations and unfinished items

- #163 integrates project creation with the initial config. #140, #154 and #155 own run persistence, trigger and executor integration. #142 owns settings validation, permission checks and the audit write.
- The existing platform migration tests fail on the base revision and on this branch.
- Open questions for owners: none for the persistence scope.

## 9. Git

- Base branch: main
- Base commit SHA: f5e6b3cb8db49c8e10e943866b59de99caf0f801
- Implementation branch: 127-add-versioned-pipeline-configs
- Reviewed implementation commit SHA: e8756183d0d51c2d3df68eeb597c7bfc0f3e4cff
- Pushed to origin: no
- Working tree at handoff: clean at the implementation commit before adding this handoff
- PR: UNAVAILABLE - no draft PR opened

## 10. Instructions for Claude's review

- Review range: `f5e6b3cb8db49c8e10e943866b59de99caf0f801...e8756183d0d51c2d3df68eeb597c7bfc0f3e4cff`
- Focus first on: T-16 fit, project-scoped version lookup, and the conflict behavior when two appends choose the same number.
- Security surfaces touched (A-K from the security invariants): B (project scoping) and K (version conflicts).
- Documentation consistency check needed: yes, T-16, ADR-026 rule 4 and the Node default in accepted RCR-01.
- Commands to re-run: focused #127 integration suite, `pnpm typecheck`, and `pnpm --filter @chainops/api exec drizzle-kit check`.
- Out of scope, don't review: HTTP settings, project wizard, run lifecycle, sandbox execution and shared contract changes.

## Fix round 1

- Previous reviewed SHA: `e8756183d0d51c2d3df68eeb597c7bfc0f3e4cff`
- New implementation SHA: `92bb3f0b7a73fd9a14f8b6840f89b8b58f3241f8`

| Finding | Change | Test evidence |
| --- | --- | --- |
| R127-01 | `apps/api/src/modules/m1-pipeline/infra/pipeline-config.repository.ts` returns the existing database-unavailable error on insert rejection and drops the database cause, which can contain command text. | `pipeline-config.service.int.spec.ts` triggers a real foreign-key failure and verifies the marker is absent from the serialized warning. |
| R127-02 | `apps/api/src/modules/m1-pipeline/application/pipeline-config.service.int.spec.ts` runs both saves against separate connections to an isolated migrated database from `apps/api/test/support/db/global-setup.ts`. | Both operations read v1. Exactly one creates v2 and the other conflicts. Retrying the losing settings creates v3. |
| R127-03 | `apps/api/src/platform/db/database.int.spec.ts` compares the applied journal with the checked-in migration hashes and timestamps and generates a probe against the current schema. | Both formerly failing tests pass. The probe is an additive table migration and applies successfully. |

- `pnpm test:int --maxWorkers=1 --testTimeout=30000` — PASS, 167 tests in 20 files.
- `VITEST_MAX_WORKERS=1 pnpm test` — PASS, API 239, contracts 611, config 24. Ran with loopback access.
- `pnpm lint` and `pnpm typecheck` — PASS.
- Findings left unfixed: none. No migrations or contract files changed in this fix round.

### Rebase before draft PR

- Pre-rebase range: `f5e6b3cb8db49c8e10e943866b59de99caf0f801...92bb3f0b7a73fd9a14f8b6840f89b8b58f3241f8`.
- Current range: `2241038eeca71d117783060dcb5d62c20fc95c9e...a6bd9cae2a5518f4825703c5b99b5c48e182eada`.
- The fixup was autosquashed. The ticket's source, migrations, and tests match the pre-rebase versions. Main added no migrations.
- `pnpm install --frozen-lockfile`, `pnpm lint`, and `pnpm typecheck` — PASS.
- `VITEST_MAX_WORKERS=1 pnpm test` — PASS, API 254, contracts 611, config 24. Ran with loopback access.
- `pnpm test:int --maxWorkers=1 --testTimeout=30000` — PASS, 177 tests in 21 files.
- `pnpm --filter @chainops/api exec drizzle-kit check` and `pnpm db:generate --name m1_check_pipeline_configs` — PASS. No pending schema changes.
