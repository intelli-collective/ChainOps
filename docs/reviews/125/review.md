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

---

## Review round 2 - 2026-12-06
- Previous reviewed SHA: `eb465de167de77347116303b27560b9940e784e7`; new reviewed SHA: `f32cb725d3d10304f93e0b5a1b926707beb002b9` (fixup commit; handoff Fix round 1 at `281a4cb`)
- Delta reviewed: `eb465de..f32cb72`. The base is unchanged (`d230854`), there are no commits from another author, `f32cb72..281a4cb` changes only `docs/reviews/125/handoff.md`, and there are no `Co-Authored-By` lines.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R125-01 | Decided - fix required | Fixed and verified | `0012`: `CREATE UNIQUE INDEX repositories_connected_github_repo_id_key ... WHERE status = 'connected'`, mirrored in `repositories.table.ts`. T-14 Keys line added in `Shared-Tables.md`, citing the owner decision. New test: a second connected link gets `23505`, and the relink after `disconnected` succeeds. |
| R125-02 | Open | Fixed and verified | `0013`: `guard_repository_binding_update` trigger raises `repositories_binding_immutable` on a change to `project_id` or `github_repo_id`. Status updates still pass. Both columns are tested. |
| R125-03 | Open | Fixed and verified | Negative cases added for `commit_sha`, `duplicate_count`, `repository_id`/`commit_sha`/`run_id` on invalid rows, and `claimed_delivery_id` on a verified row. |
| R125-04 | Open | Fixed and verified | `webhook-deliveries.table.ts`: `.$type<WebhookDeliveryId>()`. |

Re-run by reviewer at `f32cb72`: `drizzle-kit check` PASS, `pnpm db:generate --name m1_review_drift` gives "No schema changes" (tree clean), `pnpm --filter @chainops/api typecheck` PASS, full integration suite PASS (205 tests / 26 files). Lint and unit tests were not re-run.

New findings:

| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R125-05 | Medium | apps/api/db/migrations/0012_*, 0013_*, meta/_journal.json | `origin/main` (`268f632`) has since gained `0012_m1_add_github_app_credentials.sql` plus its snapshot and journal entry. This branch's `0012`/`0013` now collide with it, and rebasing will conflict on `_journal.json` and `meta/0012_snapshot.json`. The reviewed code is correct against its base, but it can't merge as it is. | Follow DB-31: rebase on `origin/main`, delete this branch's `0012`/`0013` SQL, snapshots and journal entries, and regenerate. That gives `0013_m1_add_github_ingress_tables` (generated) and `0014_m1_github_ingress_foreign_keys` (`--custom`, re-pasting the FKs and trigger). Then re-run `drizzle-kit check`, the drift check and the integration suite. Send the range-diff for a short round 3, so the regenerated SQL is approved rather than assumed. | CONFIRMED (`git diff --name-status d230854 origin/main -- apps/api/db/migrations`) | Open - required before merge |
| R125-06 | Low | apps/api/src/modules/m1-pipeline/infra/tables/github-ingress.int.spec.ts:189,234-237 | The new test has no requirement ID (TST-02). It also seeds a second project with a raw `INSERT INTO platform.projects`, which ties an M1 test to M5's column list. The M2 lifecycle-hooks test does the same, so this is an existing pattern. | Prefix the test with `[AC-M1.1.F02]` (or the matching AC). Later, add a second project to the shared fixtures (`test/support/fixtures`) and seed it through `seedTenancy`. | CONFIRMED | Open |

- Decision: **PASS WITH WARNINGS** - all round 1 findings are fixed and verified, and both acceptance criteria are still met. R125-05 must be fixed (rebase, regenerate, short re-review) before merge. R125-06 is non-blocking (owner: M1).

---

## Review round 3 - 2026-12-06
- Previous reviewed SHA: `f32cb725d3d10304f93e0b5a1b926707beb002b9` (base `d230854`); new reviewed SHA: `bb5370d4eaaf8a9d651abb78b0649c7b93f8301a` (base `268f632`, handoff Fix round 2 at `f6f93e0`).
- Delta reviewed: `git range-diff d230854..281a4cb 268f632..f6f93e0`. The only code change is the migration renumbering (`0012/0013` to `0013/0014`) and the regenerated snapshots. The SQL bodies, including the R125-01 index and the R125-02 trigger, are identical to round 2. `bb5370d..f6f93e0` changes only review docs, and there are no `Co-Authored-By` lines.
- Re-run by reviewer at `bb5370d`: `drizzle-kit check` PASS, full integration suite PASS (210 tests / 28 files).

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R125-05 | Open | Fixed and verified against `268f632`, but **superseded by R125-07** | Rebase onto `268f632` and the regenerated `0013`/`0014` are correct for that base. `origin/main` has since moved again (see R125-07). |
| R125-06 | Open (Low) | Partially fixed | `[AC-M1.1.F02]` added (`github-ingress.int.spec.ts:189`). The raw `INSERT INTO platform.projects` remains. The handoff leaves it as a Low warning, but no owner acceptance is recorded yet. Owner: M1. |

New findings:

| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R125-07 | High | apps/api/db/migrations/0013_m1_add_github_ingress_tables.sql:1-15; apps/api/src/modules/m1-pipeline/infra/tables/github-installations.table.ts; github-ingress.int.spec.ts:118-187 | #126 has merged into `origin/main` (`d3633c7`, commit `08fe800`). It adds its own `0013_m1_add_github_installations.sql`, which creates `pipeline.github_installations` (plus `github_install_states` and the org/user FKs), and its own `github-installations.table.ts`. #125 also creates that table and file. `git merge-tree origin/main bb5370d` reports add/add conflicts on `github-installations.table.ts`, `meta/0013_snapshot.json` and `_journal.json`. Even with the conflicts resolved, the branch's migration would run a second `CREATE TABLE "pipeline"."github_installations"` and fail. The two definitions also differ: main has `status DEFAULT 'connected'` and index `github_installations_github_installation_id_active_key`, while #125 has no default and index `..._key`. #125's test expects the `_key` name. | Rebase onto `origin/main` and treat T-13 as delivered by #126: (1) drop #125's `github-installations.table.ts` and keep main's, which already holds `github_install_states` (re-add `.$type<GitHubInstallationId>()` on `id` only if the M1 owner wants it, as a separate small change); (2) delete this branch's `0013`/`0014` SQL, snapshots and journal entries, and regenerate only `repositories` + `webhook_deliveries` as `0014_m1_add_github_ingress_tables` (generated) and `0015_m1_github_ingress_foreign_keys` (`--custom`: `repositories_project_id_fkey` and the binding trigger only, since the org/user FKs already exist on main); (3) change the T-13 test to expect `github_installations_github_installation_id_active_key`, or drop the installation part, since #126's tests cover T-13; (4) update the handoff file list, re-run `drizzle-kit check`, the drift check and the integration suite, and send a Fix round 3 for a short round 4. | CONFIRMED (`git show origin/main:apps/api/db/migrations/0013_m1_add_github_installations.sql`; merge-tree output) | Open - blocks merge |

- Process note (not a finding): #126 was listed as depending on #125 but merged first with its own T-13 table, so both tickets carry the same scope. After this rebase, #125 delivers T-14 and T-15 only. Update the #125 ticket's scope line to match.
- Decision: **FAIL** - R125-07 is an open High finding. The branch can no longer be rebased or merged on current `main` without a migration that would fail. Everything else is fixed or accepted as Low.

## Review round 4 - 2026-12-06
- Previous reviewed SHA: `bb5370d4eaaf8a9d651abb78b0649c7b93f8301a` (base `268f632`); new reviewed SHA: `8e16e89ef2276dde65ffcd27f4e1c2d72b12d60f` (base `d3633c7`, handoff Fix round 3 at `36f3ddb`).
- Revision check: `git merge-base origin/main 8e16e89` = `d3633c7` = current `origin/main`. `8e16e89..36f3ddb` changes only `docs/reviews/125/`. The branch has one code commit with `Refs #125` and no `Co-Authored-By` or AI trailers.
- Delta reviewed: `git range-diff 268f632..bb5370d d3633c7..8e16e89`. Changes are limited to the migrations, the journal and the ingress test. `repositories.table.ts`, `webhook-deliveries.table.ts` and `Shared-Tables.md` are byte-identical to round 3. `github-installations.table.ts` is no longer changed (main's #126 version is used).
- Re-run by reviewer at `8e16e89` (worktree, Docker 29.10.1):
  - `drizzle-kit check`: PASS.
  - `pnpm db:generate --name review_drift`: "No schema changes".
  - Focused `github-ingress.int.spec.ts`: PASS (5/5).
  - Full `pnpm test:int --maxWorkers=1 --testTimeout=30000`: FAIL, 3 failed / 212 passed, plus 1 worker `SIGABRT` in `m1-pipeline/http/github-setup.controller.int.spec.ts`.
  - The same command on `origin/main` (`d3633c7`) fails identically: the same 3 tests in `m5-platform/infra/tables/users.table.int.spec.ts` (`23505 users_pkey`, id `...0105`) and the same `SIGABRT` file. The failures are pre-existing on `main` and not caused by #125 (see R125-10).

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R125-07 | Open (High) | Fixed and verified | `0014_m1_add_github_ingress_tables.sql` creates only `repositories` and `webhook_deliveries`, and its generated FKs reference main's `github_installations`. `0015` contains only `repositories_project_id_fkey` and the binding trigger; the org/user FKs and the duplicate `CREATE TABLE` are gone. The journal appends idx 14/15 after main's `0013_m1_add_github_installations`. The T-13 assertions were removed from the test, which now inserts into main's table. The R125-01 partial unique index and the R125-02 trigger SQL are unchanged from round 2. |
| R125-06 | Partially fixed (Low) | Not fixed - still open (Low) | The raw `INSERT INTO platform.projects` remains (`github-ingress.int.spec.ts` second `[AC-M1.1.F02]` test). The handoff defers it to a shared-fixture improvement. No owner acceptance is recorded yet. Owner: M1 (Trishan). |
| R125-01 to R125-05 | Fixed | Still fixed | Unchanged SQL; R125-05 is superseded by this rebase. |

New findings:

| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R125-08 | Low | docs/reviews/125/handoff.md:22-33 (§4); commit `8e16e89` subject | Handoff §4 still lists `0012`/`0013` migrations and `github-installations.table.ts`. The actual set is `0014`/`0015` + snapshots, `_journal.json`, `repositories.table.ts`, `webhook-deliveries.table.ts`, the ingress test and `Shared-Tables.md`. Fix round 3 pins the revision, so the review range is not in doubt. The commit subject "add github installation and delivery tables" and the issue's suggested PR title still name the installation table that #126 now owns. | Update §4 to the real file list. Before opening the PR, reword the commit to e.g. `feat(m1): add github repository and delivery tables` (keep `Refs #125`), and use the same PR title. | CONFIRMED (`git diff --name-status d3633c7...8e16e89`) | Open |
| R125-09 | Low | process (AGENTS.md §6.9) | No PR exists for `125-add-github-ingress-tables` (`gh pr list --head ...` is empty), so there is no CI evidence, and the `migrations-check` job does not exist yet (`ci.yml:2`, T-P-014/015). Local `drizzle-kit check` and the drift check stand in for it. | Open the draft PR (`Closes #125`) after the reword, and confirm CI is green before merge. | CONFIRMED | Open |
| R125-10 | Low (not caused by #125) | apps/api/src/modules/m5-platform/infra/tables/users.table.int.spec.ts; apps/api/src/modules/m1-pipeline/http/github-setup.controller.int.spec.ts | The full integration suite is red on `main` itself. The users tests collide on fixture id `019ae000-...-0105` (`users_pkey`), and the #126 controller test crashes its worker with `SIGABRT`. #125 adds no failure, but the handoff's merge gate ("green full-suite run before merge") cannot be met by #125 alone. | Open a separate issue for M5 (fixture id clash) and M1/#126 (worker crash). The M1 owner decides whether #125 may merge with an identical-to-main suite result, recording name and date. | CONFIRMED (both runs above) | Open - owner decision |

- Requirements: "`migrations-check` passes" is **Met** (local `drizzle-kit check` + no drift; the CI job does not exist yet). "Duplicate delivery ID rejected" is **Met** (`[AC-M1.3.F02] rejects a duplicate verified delivery ID`, `23505 webhook_deliveries_delivery_id_key`, re-run PASS). T-14/T-15 match Shared-Tables. T-13 is correctly left to #126, matching the updated issue scope.
- Security: no new surface. `webhook_deliveries` constraints (verified-id/claimed-id split, invalid-signature metadata refusal) are unchanged from round 2.
- Decision: **PASS WITH WARNINGS** - R125-07 is fixed and verified, both acceptance criteria are met, and no Critical or High finding is open. Open warnings, all owned by M1 (Trishan): R125-06 (accept or fix), R125-08 (handoff list + commit/PR title), R125-09 (draft PR and green CI), and R125-10 (owner decision on the pre-existing red integration suite on `main`).

## Review round 5 - 2026-12-06
- Previous reviewed SHA: `8e16e89ef2276dde65ffcd27f4e1c2d72b12d60f`; new reviewed SHA: `46c26b78a481bfe9be1999d11093d6558e538775` (base `d3633c7`, handoff Fix round 4 at `d545e50`).
- Delta reviewed: commit message only. `git diff 8e16e89 46c26b7` is empty (identical tree), so the round 4 verification (drizzle-kit check, no drift, focused suite 5/5, full suite identical to `main`) still applies. The branch was force-pushed with lease from `1f1fe7f`. The handoff and review docs are unchanged apart from §4 and the new rounds. There are no AI trailers.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R125-06 | Open (Low) | Accepted by Trishan Fernando (M1 owner), 2026-12-06 | Replace the raw `platform.projects` insert when shared fixtures gain a second project. |
| R125-08 | Open (Low) | Fixed and verified | Handoff §4 matches `git diff --name-status d3633c7...46c26b7`. Commit and PR title: `feat(m1): add github repository and delivery tables`. |
| R125-09 | Open (Low) | Partially fixed | Draft PR https://github.com/intelli-collective/ChainOps/pull/354 (`Closes #125`). CI results are pending; confirm green before merge. |
| R125-10 | Open - owner decision | Accepted by Trishan Fernando (M1 owner), 2026-12-06 | #125 may merge when its full integration result matches `main`'s. The pre-existing failures are tracked in https://github.com/intelli-collective/ChainOps/issues/353. |

- New findings: none.
- Decision: **PASS WITH WARNINGS** - all findings are fixed or owner-accepted. One item remains: green CI on #354 (R125-09). PASS does not replace the human approval on the PR.
