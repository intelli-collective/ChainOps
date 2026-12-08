# Claude Review - #160 Deployments, Transactions, and Registry Entries Tables

## 1. Phase and reviewed revision
- Handoff: docs/reviews/160/handoff.md
- Module / developer / tool: M2 / Dulmina03 / Antigravity
- Review range: 734a3cd3f079a16b1c6d947b10cd6460b184622f...af972f1b6af7950df37d6cc545f34c2a051a1e3b (branch `160-deployments-transactions-registry-tables`, PR none)
- Revision check: handoff matches the code. The merge-base equals the stated base (= `origin/main`), the 9 changed files match, and `af972f1..HEAD` contains only `docs/reviews/160/handoff.md`.
- Reviewer: Claude (claude-opus-5-5), 2026-12-08
- Skills applied: code-review (no security surface touched; documentation consistency limited to SM-7 vs ADR-025, see R160-01)

## 2. Overall decision
**PASS WITH WARNINGS** - All three acceptance criteria are met and verified. Two Medium findings remain: one test assertion proves nothing, and the transition rules differ from SM-7.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R160-01 | Medium | apps/api/src/modules/m2-deployment/domain/deployment-status.ts:40-46, deployment-status.spec.ts:124 | `canTransitionAttempt` refuses `pending·submitted → confirmed` and `pending·queued → pending·queued` (signed bytes stored), and the spec asserts the first refusal. SM-7 in Shared-Enums-and-States.md (Rule-0 file, R5) lists both: "`pending` · `submitted` / `confirming` → `confirmed` (c ≥ N)" and "`pending` · `queued` → `pending` · `queued` (signed bytes stored)". The code follows the ADR-025 rule 3 mermaid diagram instead (only `Confirming --> Confirmed`). On Local (N = 1), the first receipt already has c ≥ N, so a confirm handler written to SM-7 would be refused. The handoff says "Open questions: none" although the two sources disagree (AGENTS.md §8.4/8.5). | Ask the M2 owner which source wins. Recommended: follow SM-7 (R5): allow `submitted → confirmed` and the `queued → queued` signing-journal step, flip the spec assertion, and mark it `ASSUMPTION:` until the owner answers. | CONFIRMED | Open |
| R160-02 | Medium | apps/api/src/modules/m2-deployment/infra/tables/deployments-registry.int.spec.ts:166-184 | The "second active entry per family" assertion proves nothing. The earlier expected failure (line 146-164) runs in the same transaction with no savepoint, so PostgreSQL aborts the transaction and every later statement fails. A probe of the same insert returned `25P02 current transaction is aborted`, not a unique violation on `registry_entries_one_active_per_family`. The partial unique index is therefore untested, although the handoff (§3, §6) says it is proven. | Wrap each expected failure in `tx.transaction(async (sp) => …)` (savepoint), as `m1-pipeline/infra/tables/github-ingress.int.spec.ts:27` does. Assert the SQLSTATE and constraint name (`cause.code === '23505'`, `cause.constraint === 'registry_entries_one_active_per_family'`), not a bare `.toThrow()`. | CONFIRMED | Open |
| R160-03 | Low | apps/api/src/modules/m2-deployment/infra/tables/deployments-registry.int.spec.ts:164, 184, 242 | All negative assertions use a bare `.rejects.toThrow()`, so any error (CHECK, FK or aborted transaction) passes. A probe showed the version assertion does fail on the right constraint (`23505 registry_entries_family_version_key`), but the test does not prove it. | Assert the SQLSTATE and constraint name, as in R160-02. | CONFIRMED | Open |
| R160-04 | Low | apps/api/src/modules/m2-deployment/infra/tables/deployments.table.ts:101-104 | `registry_sync_status` may be set while `status <> 'confirmed'`. T-28 and Shared-Enums #44 say "empty until the attempt is `confirmed`". | Extend the CHECK: `registry_sync_status is null OR (status = 'confirmed' AND registry_sync_status in (...))`. | CONFIRMED | Open |
| R160-05 | Low | registry-entries.table.ts:65; migration 0020 line 108 | DB-21 asks for PostgreSQL default names. `registry_entries_family_version_key` and the drizzle-generated `registry_entries_superseded_by_entry_id_registry_entries_id_fk` differ from the default pattern (`…_fkey`). | Name the self-FK `registry_entries_superseded_by_entry_id_fkey` via `foreignKey({ name })`. Keep or rename the family key (the default name is over 63 characters, so a short name is reasonable; note why). | CONFIRMED | Open |
| R160-06 | Low | deployments-registry.int.spec.ts | Missing negative tests: `deployments_one_unresolved_per_wallet` (BR-019 backstop), the `stage` and `failure_reason` CHECKs, and hex CHECKs. | Add one savepoint-wrapped case each for the wallet partial unique and the stage/failure_reason CHECKs. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| `migrations-check` passes | Met | Met | Reviewer: `drizzle-kit check` "Everything's fine"; `drizzle-kit generate` "No schema changes"; `migration-journal.mjs` with `BASE_SHA=734a3cd` "ok"; migration applied by the integration global setup |
| Unit tests for status transitions | Met | Met (see R160-01 for the content) | `deployment-status.spec.ts`, 3 tests re-run PASS |
| Unique Registry version per family | Met | Met | Probe: duplicate version insert fails with `23505 registry_entries_family_version_key`; one-active-per-family is not proven (R160-02) |
| T-28 / T-29 / T-30 columns and types | - | Met | All columns compared with Shared-Tables §7; wei is `numeric(78,0)` with `bigint` mode, chain numbers are `bigint` (DB-8, R10); hex CHECKs lowercase `0x` (DB-9); artifact sha256 without `0x` (DB-10); cross-schema FKs `ON DELETE RESTRICT` in SQL only (DB-14/15) |
Not counted as requirements (proposals or open questions): T-29 1:1 shape and the T-28 wallet backstop are PROPOSED in Shared-Tables; implemented as written.

## 7. Security observations
No security surface is touched: the change has schema and pure domain functions only, with no signer, permission or route code. R3 holds: no M1/M5 table objects are imported, and cross-schema FKs are in migration SQL. No secrets are in the diff (the snapshot `*_secret_enc` / `password_hash` hits are existing column names).

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `pnpm --filter @chainops/api test` | PASS (55 files, 407 tests) | PASS (55 files, 407 tests; clean worktree at `af972f1`, after building `@chainops/contracts`) |
| `pnpm --filter @chainops/api exec vitest run --project integration …/deployments-registry.int.spec.ts` | PASS (2 tests) | PASS (2 tests), but see R160-02 |
| `pnpm lint` | FAIL (untracked file only) | PASS in the clean worktree (8/8 tasks) |
| `pnpm typecheck` | PASS | PASS (7/7) |
| `drizzle-kit check` + no-drift generate + journal order | not listed | PASS |
- Coverage and quality: the transition unit tests are thorough for the ADR-025 diagram. In the integration tests, only the first expected failure in each test is meaningful (R160-02, R160-03).
- Missing tests: one-active-per-family (R160-02), wallet backstop, stage/failure_reason CHECKs (R160-06).

## 9. Unverified items
- Full `pnpm test:int` was not run (handoff ran the one M2 file only). CI on the PR will cover it.
- The CI step `migrations-apply.sh` ("on top of main's migrations") was not run directly; the migration applied cleanly on an empty database through the Testcontainers setup.
