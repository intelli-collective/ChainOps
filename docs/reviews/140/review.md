# Claude Review - #140 add run, stage and artifact tables with the status model

## 1. Phase and reviewed revision
- Handoff: docs/reviews/140/handoff.md (as committed at `dedf9ff`)
- Module / developer / tool: M1 / Trishan Fernando / Codex
- Review range: 6fe4aaae64ca6d4e8b222d5d84560feb51efbe68...4d66d4241a5f07af8899d3809de91239100fe19b (branch 140-add-run-stage-tables, PR none - local branch)
- Revision check: handoff matches the code. The merge-base equals the stated base, `git diff --name-status` matches the 13 listed files, and `4d66d42..dedf9ff` changes only `docs/reviews/140/handoff.md`.
- Rebase: the branch was later rebased onto `origin/main` d907a4b. `git range-diff` shows all four commits unchanged (`4d66d42 = a9e7e4d`), and the only later commit, `3dcadf4`, touches just the handoff. The findings apply to `a9e7e4d` as well.
- Reviewer: Claude (claude-opus-5-5), 2026-12-06
- Skills applied: code-review + security-deployment-review (surfaces B, F, K only) + documentation-consistency

## 2. Overall decision
**PASS WITH WARNINGS** - Both acceptance criteria are met and every claimed result reproduced. The open items are one domain edge case and some missing negative tests.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R140-01 | Medium | apps/api/src/modules/m1-pipeline/domain/run-status.ts:58 | Once the run outcome is set, the function still allows any ordinary stage to go `running -> passed`/`failed`, whatever the outcome. So `canTransitionStage({status:'running',outcome:'cancelled'}, 'build', 'running', 'passed')` returns `true`. ADR-026 r1.5 requires the running stage to be Cancelled on cancel, and r8.3 says a late result from a stale worker is dropped. A caller that relies on this function would accept a late stage result after a cancel or a `worker_interrupted` outcome. The spec locks this behaviour in (`run-status.spec.ts:59-68`, `stageCompletion` for both outcome-set cases). | When `run.outcome !== null`, allow only `running -> cancelled` (for `cancelled`) or `running -> failed` (for the failure that set the outcome), or document that the stage write is gated by a separate compare-and-set and test that guard when the executor lands. Update the matrix test either way. | CONFIRMED (the code path was traced; whether the executor relies on it is not yet knowable) | Open |
| R140-02 | Medium | apps/api/db/migrations/0011_m1_run_integrity.sql:17-25; pipeline-runs.int.spec.ts | Two of the three trigger branches have no test: `pipeline_runs_finished_immutable` (a change to any non-outcome column on a finished run, e.g. `updated_at`, `tests_passed`) and `pipeline_runs_binding_immutable` (`config_version_id`, `run_number`, `project_id`). The only post-finish test changes `outcome`, so the first branch (`outcome_once`) fires before the finished check runs. T-17 / BR-003 ("never edited after finished", "config bound at creation, never changes") depend on these branches. | Add two integration cases: an update of `tests_passed` on a finished run rejects with `pipeline_runs_finished_immutable`, and an update of `config_version_id` on a running run rejects with `pipeline_runs_binding_immutable`. | CONFIRMED | Open |
| R140-03 | Medium | apps/api/db/migrations/0010_m1_add_runs_stages_artifacts.sql:76-79; pipeline-runs.int.spec.ts | The composite `(project_id, run_id)` foreign keys are the main project-binding control (security surface B), but no negative test shows that a stage, artifact or rerun row whose `project_id` differs from its run's is refused. | Add one integration case per table that inserts a row with another project's id for an existing run and expects `23503` with the named constraint. | CONFIRMED (the test is missing; the constraint itself was read and is correct) | Open |
| R140-04 | Low | apps/api/src/modules/m1-pipeline/infra/run-number.repository.ts:6-24 | The Read Committed requirement lives only in a comment. Under Repeatable Read, the snapshot can be taken before the lock wait ends, the read returns a stale maximum, and the insert fails on `pipeline_runs_project_id_run_number_key`. That fails safe, but the error is confusing. | Optionally assert `current_setting('transaction_isolation') = 'read committed'` in development and test, or map the unique violation to a retry when the run creator lands. | CONFIRMED (by reasoning; not run) | Open |
| R140-05 | Low | apps/api/db/migrations/0010_m1_add_runs_stages_artifacts.sql:48 | T-17 says `rerun_of_run_id` is "set when `trigger = rerun`", but no CHECK ties the two columns together, so a `rerun` with no source run (or the reverse) can be stored. | Add `CHECK ((trigger = 'rerun') = (rerun_of_run_id IS NOT NULL))` in the next M1 migration, or leave it to the run creator and note it. | CONFIRMED | Open |
| R140-06 | Low | apps/api/src/modules/m1-pipeline/domain/run-status.spec.ts:10,31,75; pipeline-runs.int.spec.ts:59,95 | Test IDs are `[AC-M1.4.F02]` with no AC number. TST-02 shows the `[AC-M4.4.F02-02]` form, so a test cannot be traced to one criterion. | Use the per-criterion ID (e.g. `-01` transitions, `-02` outcome set-once) once the ticket's AC numbering is fixed. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| #140 AC - unit tests for every allowed/forbidden transition | Met | Met | `run-status.spec.ts:10-29` covers the full 21x21 run (status, outcome) matrix. Lines 39-87 cover every stage pair for six names in five run contexts. The run rules match SM-1 exactly. The stage rules match SM-2, with the caveat in R140-01. |
| #140 AC - outcome cannot change once set (DB + domain) | Met | Met | Domain: no transition in the run matrix changes an outcome once it is set. DB: the trigger at `0011:11-16` raises `pipeline_runs_outcome_once`. `pipeline-runs.int.spec.ts:95-117` proves replace and clear before finish, and replace after finish. Re-run PASS. |
| FR-M1-051 / LATER-M1-016 - per-project run number | Met | Met | Transaction-scoped advisory lock per project, then a separate max read (`run-number.repository.ts:14-24`), backed by `unique (project_id, run_number)`. Tests at `int.spec.ts:119-164` cover start at 1 per project, 4 concurrent inserts giving 2..5, and reuse after rollback. Re-run PASS. |
| T-17 / T-18 / T-19 columns, keys, codes | - | Met | Every column, nullability rule, unique key and code list matches Shared-Tables and Shared-Enums (`packages/contracts/src/common/enums.ts`). `project_id` comes through the composite FKs, plus a direct FK to `platform.projects` on runs (DB-14 RESTRICT, custom migration per DB-15). |
| DB-29/30 migration count | - | Met | One generated migration (0010) plus one `--custom` migration (0011, cross-module FKs and trigger) is allowed. `origin/main` (d907a4b) has gained no migration since base, so DB-31 needs no action yet. |

Not counted as requirements (proposals or open questions): T-18 "all six rows created `pending` with the run" is PROPOSED and is out of scope here (it belongs to the run creator).

## 7. Security observations
- **B (project binding):** stages, artifacts and the rerun self-reference use composite `(project_id, run_id)` FKs to `pipeline_runs (project_id, id)`. Runs hold a RESTRICT FK to `platform.projects`, and `project_id` is immutable through the trigger. This is correct. The negative tests are missing (R140-03).
- **F (artifact evidence):** `sha256` is checked as 64 lowercase hex, `kind` is limited to the two ArtifactKind codes, the table has no `updated_at` (SC-4) and no update path exists. The table has no DB-level immutability trigger. That matches SC-4, which relies on there being no repository update path, so it is not a finding.
- **K (concurrency/rollback):** the advisory lock is transaction-scoped, so a rollback releases it, and the unique key is the backstop. The 64-bit hash collisions between projects only add serialization. See R140-04 for the isolation caveat.
- No secrets, no `.env` changes, no signer, sandbox or permission code touched. No route or job was added, so R2 does not apply.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `pnpm --filter @chainops/api test src/modules/m1-pipeline/domain/run-status.spec.ts` | PASS, 7 tests | PASS, 7 tests. In a fresh worktree `@chainops/contracts` must be built first. That is an environment step, not a defect. |
| `pnpm --filter @chainops/api test:int --maxWorkers=1 --testTimeout=30000` | PASS, 191 tests / 22 files | PASS, 191 tests / 22 files (49.9 s) |
| `pnpm --filter @chainops/api exec drizzle-kit check` | PASS | PASS ("Everything's fine") |
| `pnpm lint`, `pnpm typecheck`, full `pnpm test`, `db:generate` drift | PASS | not re-run (no PR, so no CI evidence) |

- Coverage and test quality: the matrix tests are exhaustive and cheap. The concurrency test really contends: without the lock, all four contenders would read 1 and collide on the unique key. The rollback test runs against an isolated database.
- Missing tests: R140-02 (finished and binding trigger branches) and R140-03 (cross-project FK refusal).
- Hygiene: 4 commits, Conventional format with `Refs #140`, developer identity, no `Co-Authored-By` lines (grep empty), no `.skip`/`.only`.

## 9. Unverified items
- `pnpm lint`, `pnpm typecheck`, full unit suite and the `db:generate` "no schema changes" check were not re-run. CI on the draft PR would verify them.
- The M1 module `AGENTS.md` (`apps/api/src/modules/m1-pipeline/AGENTS.md`) does not exist at the reviewed SHA, so no module-specific rules could be checked. Create it in a separate ticket, not this one.
- R140-01 impact depends on how the future executor persists stage results. Re-check it when that ticket lands.
