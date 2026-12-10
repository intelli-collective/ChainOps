# Review Handoff - #182 watchers, subscriptions and contract events tables

## 1. Phase
- Ticket: #182 / T-M3-002 - feat(m3): add watchers, subscriptions and contract events tables
- Module: M3 Monitoring & Alerts
- Developer: ACHINTHA JAYAWICKARAMA (achinim2004)
- Development tool: Codex
- Date: 2026-12-08

## 2. Objective
Create T-31 and M3-private subscription/event storage. Enforce one watcher per Registry entry and provide forward-only, consistent migrations.

## 3. Implemented
- T-31 identity, six watcher states, pause reasons and bigint checkpoint fields.
- Subscription uniqueness per watcher/signature and restricted same-module foreign keys.
- Raw/decoded event evidence, chain/index bigint values, deduplication and retained invalidated blocks.
- One generated migration plus one custom migration for four provider primary-key references (ON DELETE RESTRICT).

## 4. Changed files
- A apps/api/src/modules/m3-monitoring/infra/tables/watchers.table.ts
- A apps/api/src/modules/m3-monitoring/infra/tables/watcher-subscriptions.table.ts
- A apps/api/src/modules/m3-monitoring/infra/tables/contract-events.table.ts
- A apps/api/src/modules/m3-monitoring/infra/tables/watchers-events.int.spec.ts
- A apps/api/db/migrations/0021_m3_add_watchers_subscriptions_events.sql
- A apps/api/db/migrations/0022_m3_watcher_foreign_keys.sql
- A apps/api/db/migrations/meta/0021_snapshot.json
- A apps/api/db/migrations/meta/0022_snapshot.json
- M apps/api/db/migrations/meta/_journal.json

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-023-monitoring-runtime.md - rules 2-5, 9: watcher identity, checkpoint and reorg evidence.
- docs/predev/03-Shared-Data/Shared-Tables.md - section 8, T-31.
- docs/predev/03-Shared-Data/Shared-Enums-and-States.md - enums 45-47; failure incidents remain separate and outside this ticket.
- docs/predev/02-Platform/Database-Conventions.md - DB-1, 4-24, 29-34.
- docs/predev/06-AI-Dev-Kit/modules/M3/AGENTS.md - module ownership and bigint evidence rules (runtime module AGENTS.md is not present).
- docs/requirements/02-Modules/M3-Monitoring-Events-and-Alerts/Data-Contracts.md - watcher_subscriptions.
- docs/requirements/02-Modules/M3-Monitoring-Events-and-Alerts/Requirements.md - FR-M3-001, 017-019.
- Not approved / open: LATER-M3-022 and LATER-M3-011 in docs/predev/07-Development-Plan/Deferred-Decisions/M3.md remain recommendations. Private schema assumptions below need owner/lead review.

## 6. Acceptance criteria
| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
|---|---|---|
| migrations-check passes | Met | [CI migrations-check](https://github.com/intelli-collective/ChainOps/actions/runs/48016636924/job/147307430791) passed on the original reviewed SHA. |
| One watcher per Registry entry (unique) | Met | watchers_registry_entry_id_key; [AC-T-M3-002] creates one UUIDv7 watcher per Registry entry and keeps bigint checkpoints passed in [CI](https://github.com/intelli-collective/ChainOps/actions/runs/48016636924/job/147307430731). |

## 7. Verification
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
|---|---|---|---|
| pnpm lint | Repository | PASS | 8 tasks successful; formatting and boundaries pass. |
| pnpm typecheck | Repository | PASS | 7 tasks successful; pre-commit repeated successfully. |
| pnpm --filter @chainops/api test | API unit | FAIL | Initial run: 408 passed, webhook-body-parser beforeAll timed out under concurrent local checks; retry below passes. |
| pnpm --filter @chainops/api exec vitest run --project unit --maxWorkers=2 | API unit | PASS | 57 files, 410/410 tests. |
| pnpm --filter @chainops/api exec drizzle-kit check | Migration snapshots | PASS | Everything's fine. |
| pnpm db:generate | Schema drift | PASS | No schema changes, nothing to migrate. |
| BASE_SHA=75ec6057f04edda5f0dd55855db92ec9bbeae5f4 node .github/scripts/migration-journal.mjs | Journal prefix/order | PASS | migration journal order: ok. |
| pnpm test:int | PostgreSQL integration | FAIL | [Initial CI](https://github.com/intelli-collective/ChainOps/actions/runs/48016636924/job/147307430731): 467 passed, 1 failed, 1 skipped. Delete-RESTRICT assertion expected 23503; PostgreSQL 18 returned 23001. See fix round below. |
| migrations-check workflow job | Empty database and upgrade | PASS | [CI](https://github.com/intelli-collective/ChainOps/actions/runs/48016636924/job/147307430791): full apply, main upgrade and drift checks passed. |
| ci / lint, typecheck, test-unit, openapi-drift, build | Repository | PASS | [Original SHA CI](https://github.com/intelli-collective/ChainOps/actions/runs/48016636924); only integration failed. |
| e2e workflow | Compose smoke tests | PASS | [Original SHA CI](https://github.com/intelli-collective/ChainOps/actions/runs/48016636925). |
- Coverage: UNAVAILABLE - runner did not print coverage.
- Not run locally: PostgreSQL integration/migration application and e2e (no Docker). CI supplies those checks.
- Test limitations: no watcher handler/runtime implemented here; permissions/archive/delivery tests belong to subsequent handler tickets.
- Results apply to reviewed implementation f943cd1ee7d0c55d0dc5b6032527ae14ed6d1fa0. The initial unit timeout did not reproduce with two workers.

## 8. Known limitations and unfinished items
- ASSUMPTION: retain event evidence per (watcher, transaction, log index, block hash), with a partial unique index for one valid occurrence. This supports re-inclusion in a different block; a returning identical block reuses/revalidates its retained row in the later indexer ticket #230.
- ASSUMPTION: events inherit environment/Registry identity through their watcher (DB-11); no cross-module table access is needed to scope reads.
- Runtime validation that confirmations meet the environment minimum belongs to #205/#273 through M1's facade; a cross-module CHECK cannot enforce it here.
- Migration serialization: if another schema PR lands first, regenerate these migrations from latest main before merge (DB-31).
- Open questions for owners: confirm the private event identity/retention assumptions during M3/lead review.

## 9. Git
- Base branch: main
- Base commit SHA: 75ec6057f04edda5f0dd55855db92ec9bbeae5f4
- Implementation branch: 182-add-watcher-event-tables
- Reviewed implementation commit SHA: f943cd1ee7d0c55d0dc5b6032527ae14ed6d1fa0
- Pushed to origin: yes
- Working tree at handoff: only this new handoff document is uncommitted; implementation is committed and pushed.
- PR: https://github.com/intelli-collective/ChainOps/pull/392

## 10. Instructions for independent review
- Review range: 75ec6057f04edda5f0dd55855db92ec9bbeae5f4...f943cd1ee7d0c55d0dc5b6032527ae14ed6d1fa0
- Focus first on: database constraints, SQL NULL behaviour, valid event uniqueness and retained reorg evidence, savepoint-isolated negative tests, journal consistency.
- Security surfaces touched (A-K): none; no new executable service, permission, route or job behaviour.
- Documentation consistency check needed: yes, T-31 field list, enums 45-47 and DB-8/11/14/15/29-32.
- Commands to re-run: inspect same-SHA CI migrations-check and test-integration; local drizzle-kit check/generate if CI evidence is unavailable.
- Out of scope: watcher startup/runtime, failure incidents, alert tables, HTTP/UI flows and other modules' implementations.
- Review execution: an independent Codex reviewer is used for the user's requested review; Claude CLI is unavailable here. Record the actual reviewer, without claiming a Claude run or human approval.

## Fix round 1 - PostgreSQL RESTRICT assertion
- Previous reviewed SHA: f943cd1ee7d0c55d0dc5b6032527ae14ed6d1fa0.
- New reviewed implementation SHA: fd99586d6712b851c261c60f46e5887db328f81c.
- Base remains 75ec6057f04edda5f0dd55855db92ec9bbeae5f4; autosquash only folded the assertion correction into the implementation commit.
| Finding | Change | Files | Evidence |
|---|---|---|---|
| R182-01 | Expect SQLSTATE 23001 for ON DELETE RESTRICT, retaining exact constraint-name matching. Insert-side FK checks still expect 23503. | apps/api/src/modules/m3-monitoring/infra/tables/watchers-events.int.spec.ts:193 | Original CI supplied the actual PostgreSQL error; corrected CI pending. |
- Re-run locally: pnpm lint PASS (8 tasks); pnpm typecheck PASS (7 tasks); pre-commit ESLint and typecheck PASS.
- Schema, migrations, fixtures and runtime code unchanged by the correction.
- New implementation pushed to the same PR with an exact remote-SHA lease; only this handoff is uncommitted at this point.
- Main remains unchanged. Snapshot comparison verified exactly three added monitor tables, no changed/deleted existing tables, and identical table metadata across generated/custom snapshots.
- Finding resolution and final same-SHA CI evidence: pending below.

## Final verification - fix round 1
- R182-01: fixed and verified. [Corrected integration CI](https://github.com/intelli-collective/ChainOps/actions/runs/48018008379/job/147311993330) passed: 64 files, 468 tests passed, one pre-existing skip, all four new tests passed.
- [Corrected migrations-check](https://github.com/intelli-collective/ChainOps/actions/runs/48018008379/job/147311993213) passed on fd99586d6712b851c261c60f46e5887db328f81c; both ticket ACs remain Met.
- All 14 checks passed on that SHA, including [e2e](https://github.com/intelli-collective/ChainOps/actions/runs/48018008383/job/147311736432), build, lint, typecheck, unit, OpenAPI and commit hygiene.
- Independent review: docs/reviews/182/review.md; offline source-packet review with implementing-agent verification of git, snapshots and CI. No Claude run or human approval is claimed.
- Final documentation commit changes only this handoff and the independent review report; the reviewed implementation SHA remains fd99586d6712b851c261c60f46e5887db328f81c.
- Trishan0 is requested as the human lead reviewer; approval and merge remain pending.

## Fix round 2 - rebase and migration regeneration
- Reason: main merged #154 and #161. M4 now owns migration positions 0021/0022, which conflicted with this PR's original generated snapshots and journal entries.
- Previous base/head: 75ec6057f04edda5f0dd55855db92ec9bbeae5f4 / fd99586d6712b851c261c60f46e5887db328f81c (previous published documentation head: 2cf13d70e00bc8ec6a972090bb9254d5fde2a18a).
- New base: d09fdbb73f365ed21dd6e0f01ae89a0221682068; new reviewed implementation SHA: 85d7ff175b2ade02184e32747c3cdc6111972cc3.
- Review delta: `git range-diff 75ec6057f04edda5f0dd55855db92ec9bbeae5f4..fd99586d6712b851c261c60f46e5887db328f81c d09fdbb73f365ed21dd6e0f01ae89a0221682068..85d7ff175b2ade02184e32747c3cdc6111972cc3`.
- DB-31 resolution: retained main's migration metadata unchanged, removed this PR's conflicting migration artifacts, and regenerated with `pnpm db:generate --name m3_add_watchers_subscriptions_events` plus `pnpm db:generate --custom --name m3_watcher_foreign_keys`.
- Current generated paths: apps/api/db/migrations/0023_m3_add_watchers_subscriptions_events.sql, apps/api/db/migrations/0024_m3_watcher_foreign_keys.sql, meta/0023_snapshot.json, meta/0024_snapshot.json and meta/_journal.json (all metadata paths under apps/api/db/migrations/).
- Verified by the implementing agent: both regenerated SQL files are identical to the previously reviewed SQL after line-ending normalization; all four M3 source/test files are unchanged. Snapshots add exactly the three monitor tables, preserve every existing table definition (including M4), and agree across the generated/custom pair.
- Local verification: `drizzle-kit check` PASS; subsequent `pnpm db:generate` reports no schema changes; journal prefix/timestamp check PASS against the new base; `pnpm lint` PASS (8 tasks); `pnpm typecheck` PASS (7 tasks); staged whitespace check PASS.
- CI: verify the rebased implementation and final documentation head using [PR #392 checks](https://github.com/intelli-collective/ChainOps/pull/392/checks); previous-round CI links apply to their recorded historical SHAs.
- Review provenance: the existing independent review report remains historical for fd99586d6712b851c261c60f46e5887db328f81c. This round records implementing-agent verification of a mechanical rebase/regeneration; it does not claim a new independent review or human approval.

## Fix round 3 - concurrent documentation-only main update
- While round 2 was being verified, #94 merged documentation changes into main; no source, migration or dependency files changed between d09fdbb73f365ed21dd6e0f01ae89a0221682068 and 6acbbb9d20d71d45300d0f2b8f7eaaf554b9c96f.
- New base: 6acbbb9d20d71d45300d0f2b8f7eaaf554b9c96f; new implementation SHA: 501d2596e41d6982b56ae87a7ff700c41ecca131. Previous base/head: d09fdbb73f365ed21dd6e0f01ae89a0221682068 / 85d7ff175b2ade02184e32747c3cdc6111972cc3.
- M3 migrations remain at 0023/0024; table definitions, tests, generated SQL and snapshots are unchanged from round 2. The rebase applied without conflicts. Previous review provenance and the final-branch CI verification instructions above continue to apply.

## Fix round 4 - policy migration serialization

- Reason: main gained M4 policy migrations at 0023/0024 after lead approval of published head 0638bbead1f27c61d98f820e1def5e9236c0dc58, producing snapshot/journal conflicts.
- Previous base/implementation: 6acbbb9d20d71d45300d0f2b8f7eaaf554b9c96f / 501d2596e41d6982b56ae87a7ff700c41ecca131.
- New base/implementation: 357e2f187f0b086525ccd9eaed76744567dd9473 / 8f55c532249dae3478252c93e5239345b1825aab.
- DB-31: preserved main's migration prefix and regenerated this ticket's SQL/snapshots at 0025/0026 with the same named generate/custom commands recorded in round 2. Formatted generated JSON with repository Prettier.
- Verified locally: both SQL files match the approved head after line-ending normalization; all M3 source/tests are unchanged; every existing table definition is preserved; exactly the three monitor tables are added; the generated/custom snapshot tables agree.
- Local checks: drizzle-kit check PASS; subsequent generate reports no schema changes; migration-journal check against the new base PASS; pnpm lint PASS (8 tasks), pnpm typecheck PASS (7 tasks). Initial lint found generated JSON formatting, corrected before these passing results.
- Lead approved the previous head on 2026-12-09. This mechanical regeneration does not claim renewed human approval or a new independent review. The historical review report is unchanged. Check the updated head's CI and approval state at https://github.com/intelli-collective/ChainOps/pull/392/checks before merging.
