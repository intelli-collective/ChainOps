# Claude Review - #87 add Drizzle client, Tx type and base schema migration

## 1. Phase and reviewed revision
- Handoff: docs/reviews/87/handoff.md
- Module / developer / tool: shared platform / Trishan / Codex
- Review range: `5e44f80f2a602b84b5054ffa78293f2834d2c2d4...8fa8afa8a9dd1642e8fdd85d611320ff1a661728` (branch `87-add-drizzle-database-foundation`, PR none)
- Revision check: handoff matches the code. Merge base and changed-file list match; only the handoff follows the reviewed SHA (`311ce61`). No AI co-author trailers; both commits carry `Refs #87`.
- Reviewer: Claude (claude-sonnet-5-5), 2026-12-05
- Skills applied: code-review. The security (role separation) and documentation (ADR-004/006) checks were done inline against the listed references; the two sub-skills were not loaded separately.

## 2. Overall decision
**FAIL** - the three ticket ACs pass, but the migration snapshot omits the five schemas, so the first module table migration generated on top of it cannot be applied.
Blocking items: R87-01

## 3. Critical findings
None.

## 4. High findings
### R87-01 The first module table migration fails with `schema "pipeline" already exists`
- File: `apps/api/db/migrations/meta/0000_snapshot.json` (`"schemas": {}`), `apps/api/db/bootstrap-schema.ts:2`, `apps/api/db/migrations/0000_platform_base_schemas.sql:1-9`
- Evidence: reproduced in a throwaway worktree. Added `m1-pipeline/infra/tables/probe.table.ts` with `pgSchema("pipeline")` (ADR-004 r2), ran `pnpm db:generate --name m1_probe`. The generated `0001` starts with `CREATE SCHEMA "pipeline";`. Applying `0000` + `0001` to an empty PostgreSQL 18 fails: `schema "pipeline" already exists`.
- Impact: 0000 creates the schemas only in custom SQL, so drizzle-kit does not know they exist. Each module's first table migration is broken, and DB-29 forbids hand-writing the fix into generated history. `drizzle-kit check` and "No schema changes" on this branch do not detect it.
- Recommended fix: declare the five `pgSchema(...)` objects in `db/bootstrap-schema.ts`, delete `db/migrations`, generate `0000` (schemas), then a `--custom` `0001` with the grants and default privileges (DB-29 allows this pair). Tried for the schema half: the later probe migration then contained only `CREATE TABLE`. Add a test or check that a module table generates no `CREATE SCHEMA`. Update the AC1 test's expected journal row count.
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R87-02 | Medium | `apps/api/src/platform/db/database.int.spec.ts:36-41` | The required database privileges (`GRANT CREATE` to the migrator, `REVOKE CREATE, TEMPORARY ... FROM PUBLIC`) exist only in the test fixture and the handoff. The #86 ticket body and the searched `docs/predev` text do not ask for them. Reproduced: without the grant, `migrate` exits 1. Without the revoke, PostgreSQL's default lets the app role create temp tables. | Record both statements on #86 and in the role setup docs, including the Neon manual SQL (lead). | CONFIRMED | Open |
| R87-03 | Medium | `apps/api/src/migrate.ts:25-27`, `apps/api/src/main.ts:32-35`, `apps/api/src/worker.ts:36-38` | The caught error is discarded. A failed migration, wrong role or missing variable prints only a generic line (observed for the missing grant), so a bad migration cannot be diagnosed. | Log the error name, SQLSTATE and a message known to hold no URL or password; keep the connection string out. | CONFIRMED | Open |
| R87-04 | Low | `apps/api/src/platform/db/database.pool.ts:28-38` | `acquire` retries every non-role error. After `pool.end()` a connect takes 15.5 s to reject (reproduced). By code trace, pool-wait timeouts are also retried, which can run about 75 s, past the 30 s HTTP timeout of ADR-006 r12. | Retry only connection-establishment errors; fail at once on an ended pool and on pool-wait timeout. | CONFIRMED (ended pool); POSSIBLE (saturation: confirm with 10 held clients) | Open |
| R87-05 | Low | `apps/api/src/platform/db/database.pool.spec.ts` | No test for retry exhaustion, the no-retry role error, per-runtime session timeouts (DB-46) or API/worker startup failure. | Add the unit cases and one integration assertion on `current_setting`. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| #87 AC1 migrate on empty PostgreSQL 18, rerun no-op | Met | Met | `pnpm test:int` re-run, 3/3 passed |
| #87 AC2 app role cannot run DDL | Met | Met, under the fixture's provisioning (R87-02) | same run |
| #87 AC3 `drizzle-kit check` passes | Met | Met | re-run, "Everything's fine" |
| #87 goal: one migration history with schemas and grants in place | - | Not met for later migrations | R87-01 |
| DB-44 / DB-46 pools and timeouts | - | Met | probe: api `30s`/`1min`, worker `5min`/`1min`; pool max read in code |
| DB-45 retry; 503 / `UnavailableError` mapping | Deferred (§8) | Retry met (see R87-04); mapping Not verified, deferred | handoff §8 |

Not counted as requirements (proposals or open questions): none.

## 7. Security observations
Surface: database credentials and role separation. `api`/`worker` and `migrate` verify `current_user` on each new connection, and the app URL is refused by `migrate` (tested). Default privileges give DML only; DDL and `TRUNCATE` were denied with 42501. No credentials in the diff; test passwords are random. Audit-table `SELECT, INSERT` restriction (DB-38) must be applied by the migration that creates those tables. See R87-02.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `pnpm install --frozen-lockfile` | PASS | PASS |
| `pnpm lint` | PASS | PASS |
| `pnpm typecheck` | PASS | PASS |
| `pnpm test` | PASS (636) | PASS (607 contracts + 24 config + 5 api) |
| `pnpm test:int` | PASS (3) | PASS (3) |
| `drizzle-kit check` | PASS | PASS |
| `pnpm db:generate` | PASS | PASS ("No schema changes") |
| `git diff --check` | PASS | not re-run |

- Extra probes: `pnpm --filter @chainops/api deploy --prod --legacy` output contains `db/migrations` and its `dist/migrate.js` migrated a fresh database. API with an unreachable database exits 1 after 16 s. API SIGTERM runs the database shutdown hook.
- Coverage and the quality of the tests: coverage not enabled. The integration tests exercise real roles and rollback; they never generate a module table on top of 0000, which is why R87-01 passed.
- Missing tests: see R87-01 and R87-05.

## 9. Unverified items
- CI: the branch is not pushed, there is no PR and no workflow in the repository. A draft PR is due under ADR-030.
- Docker image and Compose `migrate` service not built or run; verify with #86.
- Neon behaviour not tested.
- SP-06 journal-order check belongs to #118 and must accept a missing base journal; not part of this ticket.

## Review round 2

- Reviewed SHA: `13e848662b7a8207618f4b2850884d3eeb626374`; delta `8fa8afa..13e8486`. Base unchanged (`5e44f80`). Only handoff and review docs follow it.
- After this review the `fixup!` commit was autosquashed at the developer's request: `8fa8afa` + `7b2b8aa` became `062e290`, `311ce61` is now `bb1b5c7`, `13e8486` is now `8c3deff`, `ef28641` is now `f0fda53`. `git diff` shows identical trees for `13e8486`/`8c3deff` and for the old and new branch heads. All commits carry `Refs #87`; no AI co-author trailers.
- Reviewer: Claude (claude-sonnet-5-5), 2026-12-05. Claude Code also wrote the fix round, so this round is not tool-independent. Security and documentation checks were done inline.

| Finding | Outcome | Evidence |
|---|---|---|
| R87-01 High | Fixed and verified | Schemas are in the snapshot; `0000` generated, `0001` custom grants. Integration test generates a probe module table, finds no `CREATE SCHEMA` and applies it to PostgreSQL 18. |
| R87-02 Medium | Partially fixed | Both statements are in `Configuration-List.md`, covering Compose and Neon. The #86 ticket body still does not ask for them. Owner: Trishan (note on #86). |
| R87-03 Medium | Fixed and verified | `describeError` prints the root cause and removes database URLs; unit test and API/worker start-up tests pass. |
| R87-04 Low | Fixed and verified | Unit tests cover wrong role and closed pool. Saturation probe on a real database: 10 clients held, the 11th failed once after 10001 ms with the matched message. |
| R87-05 Low | Fixed and verified | Retry exhaustion, no-retry, DB-46 timeouts and start-up failure tests added and passing. |

New findings: none.

Re-run on `13e8486` code: `pnpm lint`, `pnpm typecheck` (cached), `pnpm test` (607 contracts, 24 config, 11 api), `pnpm test:int` (8), `drizzle-kit check`, `pnpm db:generate` (no changes), `git diff --check`: all PASS.

Unverified: CI (no workflow in the repository), image build and Compose (#86), Neon, coverage.

Acceptance criteria: #87 AC1, AC2 (under the provisioning of R87-02) and AC3 Met. The later-migration goal is now Met.

### Overall decision: **PASS WITH WARNINGS**
Open: R87-02 (Medium, Trishan) and the unverified items above.

## Review round 3

- Correction to round 2; no code change, reviewed SHA unchanged (`8c3deff`, tree-identical to `13e8486`). Reviewer: Claude (claude-sonnet-5-5), 2026-12-05.
- R87-02: **Fixed and verified.** Round 2 checked only the #86 ticket body. A comment on #86 posted 2026-12-05T02:40:27Z (issuecomment-7430452163) already asks for both statements, for the init script and Neon, and they are in `Configuration-List.md`. The ticket body itself is unchanged.

Open findings: none. Unverified items from round 2 remain (CI, image build and Compose, Neon, coverage), owner Trishan.

### Overall decision: **PASS WITH WARNINGS**
