# Claude Review - #125 add GitHub installation, repository and delivery tables

## 1. Phase and reviewed revision
- Handoff: docs/reviews/125/handoff.md (as committed at `a232bc1`)
- Module / developer / tool: M1 / Trishan Fernando / Codex
- Review range: d2308548296d1799104dbe296ba5385f2f96ecc9...eb465de167de77347116303b27560b9940e784e7 (branch 125-add-github-ingress-tables, PR none - local branch)
- Revision check: handoff matches the code. The merge-base equals the stated base (which is also current `origin/main`), `git diff --name-status` matches the 9 listed files, and `eb465de..a232bc1` adds only `docs/reviews/125/handoff.md`.
- Reviewer: Claude (claude-opus-5-5), 2026-12-06
- Skills applied: code-review + security-deployment-review (surfaces H, K only) + documentation-consistency

## 2. Overall decision
**PASS WITH WARNINGS** - Both ticket acceptance criteria are met and every re-run command reproduced. Only Low findings and one owner question remain.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R125-01 | Low | apps/api/db/migrations/0012_m1_add_github_ingress_tables.sql:17-30 | `pipeline.repositories` has no key or index on `github_repo_id`. The webhook ingress (#138) will resolve a push by GitHub repository ID, which makes that a sequential scan. Also, nothing stops two active projects from linking the same GitHub repository. In that case one push maps to two rows, but `webhook_deliveries.repository_id` can hold only one. T-14 and DEC-M1-019 don't say whether two projects may share a repository. | Ask the M1 owner whether one GitHub repository may back several projects. If not, add a unique index on `github_repo_id` (partial on `status = 'connected'` if relinking must work). If yes, add a plain index and define the fan-out in #138. | CONFIRMED (missing index); POSSIBLE (the ambiguity depends on the owner's answer) | Open - owner question |
| R125-02 | Low | apps/api/db/migrations/0012_m1_add_github_ingress_tables.sql:17-30 | DEC-M1-019 (RESOLVED) and T-14 say a project's repository is "never changed", but `project_id` and `github_repo_id` can be updated freely at DB level. #140 enforced the same kind of binding with a trigger (`pipeline_runs_binding_immutable`). | Add a `BEFORE UPDATE` guard on `project_id` and `github_repo_id` in the next M1 custom migration, or enforce it in the repository layer in #126 and test it there. | CONFIRMED | Open |
| R125-03 | Low | apps/api/src/modules/m1-pipeline/infra/tables/github-ingress.int.spec.ts | Some constraints have no negative test: `webhook_deliveries_commit_sha_check`, `webhook_deliveries_duplicate_count_check`, the `repository_id`/`commit_sha`/`run_id` arms of `invalid_metadata_check` (only `branch` and `event` are tested), and a verified row with `claimed_delivery_id` set. | Add these cases to the existing table-driven loop at `github-ingress.int.spec.ts:62-67`. | CONFIRMED | Open |
| R125-04 | Low | apps/api/src/modules/m1-pipeline/infra/tables/webhook-deliveries.table.ts:15-17 | `id` is a plain `uuid` while contracts declare `WebhookDeliveryId` (contracts.d.ts §1), and the other two tables brand their ids. | Add `.$type<WebhookDeliveryId>()`. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| #125 AC - `migrations-check` passes | Met locally | Met (DB-32 checks reproduced locally; the CI job does not exist yet, tracked in #118) | `drizzle-kit check` gave "Everything's fine". `pnpm db:generate --name m1_review_drift` gave "No schema changes", with no files written. The full integration suite migrated a fresh PostgreSQL 18 database (26 files / 204 tests). |
| #125 AC / AC-M1.3.F02 - duplicate delivery ID rejected | Met | Met | `github-ingress.int.spec.ts:22-38`: second insert gets `23505` / `webhook_deliveries_delivery_id_key`, the original row is unchanged and its counters are at their initial values. Re-run PASS. |
| ADR-018 r2.4, r3.1, r3.7 - invalid-signature separation | Met | Met | `0012:49-54`: `delivery_id` is null if and only if the result is `invalid_signature`, `claimed_delivery_id` is limited to invalid rows with the `^[0-9a-f-]{1,64}$` pattern and is not unique, the event matches `^[a-z_]{1,50}$`, and no repository, branch, commit or run is stored. Tests at lines 40-84. No payload column exists. |
| ADR-018 r3.3 - `duplicate_ignored` never stored | Met | Met | `0012:46-48` excludes it from the CHECK, and the TS type uses `Exclude<..., "duplicate_ignored">`. The test at lines 74-83 confirms the refusal. |
| ADR-018 r1.3 / T-13 - an installation can't link to two orgs | Met | Met | Partial unique index `0012:62` (`WHERE unlinked_at IS NULL`); the test at lines 86-133 covers the refusal and the relink after unlink, plus a bigint round trip above 2^53. |
| T-14 - one repository per project | Met | Met | `repositories_project_id_key`; tested at lines 109-125. |
| T-13..T-15 columns, types, codes | - | Met | Every column and nullability rule matches Shared-Tables. The codes match `packages/contracts/src/common/enums.ts` (`CONNECTION_STATUS_VALUES`, `WEBHOOK_DELIVERY_RESULT_VALUES`, `GITHUB_REPO_ACCESS_VALUES`). GitHub IDs are `bigint` with `mode: "bigint"` (R10). |
| DB-14/15, DB-29/30 | - | Met | Cross-schema FKs (organizations, users, projects) are only in the custom 0013 migration, with `ON DELETE RESTRICT` to primary keys. That is one generated and one custom migration. `origin/main` has gained no migration since base. |

Not counted as requirements (proposals or open questions): `repo_access` codes `all`/`selected` and the `unlinked_at` name are PROPOSED in T-13 / Shared-Enums §21. They are used as the existing contract values, which is acceptable until an owner confirms them. Retention (r3.4), the 100/hour cap (r3.7) and the duplicate-counter update (r3.3) are application behaviour and out of scope.

## 7. Security observations
- **H (GitHub metadata storage):** no payload, token or secret column. `last_error` is a free text field, and T-14 requires it to be a "safe message, no tokens". The writer in #126 must enforce that; nothing in this diff writes it. Source IP is not stored (r2.4).
- **K (deduplication):** dedup relies on the unique `delivery_id` over verified rows only. Forged requests can't take over a real ID, because `claimed_delivery_id` is a separate non-unique column, invalid rows must have a null `delivery_id`, and verified rows can't carry a claimed ID. PostgreSQL treats NULLs as distinct by default, so the many invalid rows don't collide.
- No permission, route, job, signer or sandbox code touched.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `vitest run --project integration ... github-ingress.int.spec.ts` | PASS, 4 tests | PASS, 4 tests |
| `pnpm test:int --maxWorkers=1 --testTimeout=30000` (full) | PASS, 204 / 26 files | PASS, 204 / 26 files (43.2 s) |
| `pnpm --filter @chainops/api exec drizzle-kit check` | PASS | PASS |
| `pnpm db:generate` drift check | PASS | PASS ("No schema changes"; the worktree stayed clean) |
| `pnpm lint`, `pnpm typecheck`, `pnpm test` | PASS | not re-run (no PR, so no CI evidence) |

- Coverage and test quality: the tests use the real migrated database, check the named constraints and SQLSTATEs, and use savepoints so a failure doesn't poison the rollback transaction. The bigint value above 2^53 is a good boundary choice.
- Missing tests: R125-03.
- Hygiene: 2 commits, Conventional format with `Refs #125`, developer identity, no `Co-Authored-By` lines, no `.skip`/`.only`, no secrets in fixtures.

## 9. Unverified items
- `pnpm lint`, `pnpm typecheck` and the unit suite were not re-run. CI on the draft PR would verify them.
- The `migrations-check` CI job itself does not exist yet (#118). Its local equivalent was reproduced; confirm it on the PR once #118 lands.
- The M1 module `AGENTS.md` is still missing, so no module-specific rules could be checked (also noted in #140).

---

## Owner decision - 2026-12-06
- **R125-01 - decided by Trishan Fernando (M1 owner and lead), 2026-12-06:** one GitHub repository may back only **one connected project** at a time.
  - Enforce it with a partial unique index on `pipeline.repositories (github_repo_id) WHERE status = 'connected'`. That also gives the webhook ingress (#138) its lookup index.
  - Add the index in #125, inside generated migration `0012` (regenerate it; do not add a third migration). Push the change as `--fixup` commits and record it in a handoff "Fix round" for re-review.
  - Update T-14 in `docs/predev/03-Shared-Data/Shared-Tables.md` (Keys: `github_repo_id` unique among `connected` rows), citing this decision. The lead approves this shared-table change.
  - Add a test: a second connected link for the same `github_repo_id` fails with `23505`, and a link succeeds once the first row is `disconnected`.
  - ASSUMPTION: project delete (M5) sets the project's repository row to `disconnected`. Archive leaves it `connected` so a restore still works. If delete does not disconnect it, the repository stays blocked for new projects. Track this in a follow-up M5 ticket alongside #126.
  - Later (post-MVP): monorepos with several Hardhat roots would need the key widened to `(github_repo_id, root_directory)`. Not in scope now.
- R125-01 status: **Decided - fix required in #125**. R125-02 to R125-04 are unchanged.
