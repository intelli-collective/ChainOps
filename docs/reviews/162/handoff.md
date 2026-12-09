# Review Handoff - #162 Add policy versions, evaluations and the default policy

## 1. Phase

- Ticket: #162 / T-M4-005
- Module: M4 Security & Governance
- Developer: Kaveesha Nethmal
- Development tool: Codex
- Date: 2026-12-09

## 2. Objective

Store immutable policy versions and evaluations. Create the ADR-022 default policy in the authorized M5 project transaction through the existing C-015 interface.

## 3. Implemented

- T-24 / T-25 schema, scoped restrictive keys and app-role SELECT/INSERT grants. T-25 uses `evaluated_at` as its record timestamp.
- Shared JSON shape enforced by a private M4 Zod validator and PostgreSQL. The schema accepts explicit severity lists and reserves an empty `extraRules`.
- C-015 returns the same v1 ID for equivalent retries. The real Nest binding rejects C-014 calls, and the C-014 behavior suite still runs on the stand-in.
- Owner-approved parts of LATER-M4-006 and LATER-M4-015 documented.

## 4. Changed files

- A `apps/api/db/migrations/0023_m4_add_policy_versions_evaluations.sql`
- A `apps/api/db/migrations/0024_m4_policy_evidence_integrity.sql`
- A `apps/api/db/migrations/meta/0023_snapshot.json`
- A `apps/api/db/migrations/meta/0024_snapshot.json`
- M `apps/api/db/migrations/meta/_journal.json`
- A `apps/api/src/modules/m4-governance/application/policy.service.ts`
- M `apps/api/src/modules/m4-governance/application/temp-stand-in.providers.spec.ts`
- M `apps/api/src/modules/m4-governance/application/temp-stand-in.providers.ts`
- A `apps/api/src/modules/m4-governance/domain/policy-rules.schema.ts`
- M `apps/api/src/modules/m4-governance/governance.module.ts`
- A `apps/api/src/modules/m4-governance/infra/tables/policy-evaluations.table.ts`
- A `apps/api/src/modules/m4-governance/infra/tables/policy-evidence.int.spec.ts`
- A `apps/api/src/modules/m4-governance/infra/tables/policy-versions.table.ts`
- A `apps/api/src/modules/m4-governance/public/default-policy.int.spec.ts`
- M `apps/api/src/modules/m4-governance/public/policy-service.int.spec.ts`
- M `docs/predev/07-Development-Plan/Deferred-Decisions/M4.md`

## 5. Approved references

- [#162 owner authorization](https://github.com/intelli-collective/ChainOps/issues/162#issuecomment-7528084065) — schema, validation, C-015 retries, test matrix and size exception.
- `docs/predev/01-Decisions/ADR/` — ADR-004 r7, r11, ADR-005 IDs and timestamps, ADR-006 r7, ADR-022 r5/r7, ADR-024 r6, ADR-030 and ADR-031.
- `docs/predev/03-Shared-Data/` — Shared-Tables T-24/T-25, Shared-Enums-and-States PolicyDecision, PolicyEvaluationTrigger, FindingSeverity and SM-4.
- `docs/predev/04-Contracts/` — C-014/C-015 catalogue, `contracts.d.ts`, Jobs-and-Events.
- `docs/predev/02-Platform/Database-Conventions.md` — DB-14/15 and DB-29–38.
- Requirements: FR-M4-016, FR-M4-048, AC-M4.3.F01-01/-02. The ticket covers schema and project initialization.
- Open: future rule extensions, policy save and execution, pending reevaluation, T-26 and T-27.

## 6. Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| #162 contract suite passes | Met | `default-policy.int.spec.ts` with both C-015 providers and `policy-service.int.spec.ts` with the C-014 stand-in |
| #162 default v1 exists after C-015 | Met | C-015 transaction visibility, persisted fields, rollback, retries and concurrent callers |
| AC-M4.3.F01-01 | Met | T-24 project and version keys tested in `policy-evidence.int.spec.ts` |
| AC-M4.3.F01-02 | Met | T-25 exact policy version FK and scoped predecessor tested in `policy-evidence.int.spec.ts` |

## 7. Verification

| Command | Scope | Result | Notes |
| --- | --- | --- | --- |
| `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` | Local workspace | PASS | Node 24.23.0 and pnpm 12.25.1 |
| CI-script lint and `node --test '.github/scripts/test/*.test.mjs'` | Local CI helpers | PASS | 64 tests passed |
| `migration-journal.mjs`, Drizzle check and no-drift generation | Local migration journal | PASS | Current main is the unchanged prefix |
| `bash .github/scripts/migrations-apply.sh` | Local PostgreSQL 18.7 | PASS | Fresh 25/25, upgrade 25/25 |
| `pnpm openapi:generate` and drift check | Local OpenAPI and typed client | PASS | Tracked artifacts matched |
| `pnpm --filter @chainops/api test:int --maxWorkers=1 src/modules/m4-governance` | Local M4 with Testcontainers | PASS | 58 tests passed |
| `pnpm test:int --maxWorkers=1` | Local full integration | PASS | 496 passed , 1 skipped (497) |
| PostgreSQL effective ACL and role membership query | Local T-24 / T-25 | PASS | Migrator owns both and can update, delete and truncate. App role has SELECT/INSERT and no inherited owner membership |
| [CI](https://github.com/intelli-collective/ChainOps/actions/runs/48140544136) and [e2e](https://github.com/intelli-collective/ChainOps/actions/runs/48140544201) | Reviewed implementation SHA | PASS | All checks green. Integration 496 passed, 1 skipped, plus image build and e2e |

- Coverage: UNAVAILABLE - coverage collection was disabled for these runs.
- Not run: local image build and Playwright on the implementation. These are covered by the linked CI workflows.
- Baseline before the change: local integration 479 passed, 6 failed, 2 skipped, plus a container setup failure. The baseline failures were Platform DB startup/migration and worker readiness, M1 pipeline configuration and webhook timing, and M2 container health. The local Docker build exhausted VFS storage. [CI for the identical baseline tree](https://github.com/intelli-collective/ChainOps/actions/runs/48060709089) passed.
- Consumer check: [#393](https://github.com/intelli-collective/ChainOps/pull/393) at `e298869bab683478e77e3ce320c66e38615b5da5` passes a user actor, matching project scope and the M5 transaction. Verified from its source and the real C-015 tests. Its full wizard was outside the test scope.

## 8. Known limitations and unfinished items

- The predecessor FK enforces project/run compatibility. Future evaluators own chronological and acyclic lineage, the current predecessor, upstream evidence compatibility and policy binding.
- C-014, the evaluator and T-26/T-27 are future work. C-015 relies on M5 authorization and auditing. Stricter PostgreSQL isolation errors propagate to the caller.
- DB-31: #392 has the proposed first landing slot. If it lands first, regenerate this pair from the new journal before final approval. M1/M4/lead review requested from Trishan0 and M5 review from Fazreen11.
- Owner-approved size exception: 885 handwritten changed lines on the implementation revision, excluding generated SQL and metadata. Most additions are the contract and integrity tests.

## 9. Git

- Base branch: main
- Base commit SHA: `6acbbb9d20d71d45300d0f2b8f7eaaf554b9c96f`
- Implementation branch: `162-add-policy-versions-evaluations`
- Reviewed implementation commit SHA: `1060abe6c8ad41ad2eb0fc2a205f356fe07c766e`
- Pushed to origin: yes
- Working tree at handoff: clean after the handoff commit
- PR: https://github.com/intelli-collective/ChainOps/pull/394

## 10. Instructions for Claude's review

- Review range: `6acbbb9d20d71d45300d0f2b8f7eaaf554b9c96f...1060abe6c8ad41ad2eb0fc2a205f356fe07c766e`
- Focus first on caller transaction and retry paths, equivalence validation, grammar parity, restrictive and scoped FKs, effective app privileges and DB-31 migration ordering.
- Security surfaces: B (caller scoping), C (governance evidence), K (idempotency and retries).
- Documentation consistency: yes, in the #162 sections of LATER-M4-006 and LATER-M4-015.
- Commands to re-run: `pnpm --filter @chainops/api test:int --maxWorkers=1 src/modules/m4-governance`, migration journal and Drizzle checks, and PostgreSQL 18 fresh and upgrade apply.
- Review boundary: #161 unchanged protections, M5 wizard implementation, policy-save and evaluator execution, and T-26/T-27 belong to their own tickets.

## Fix round 1

- Independent review: `d8ed6bd538479cb77233b12f4da7ce805b7f9df3`. Previously reviewed implementation: `1060abe6c8ad41ad2eb0fc2a205f356fe07c766e`. Fix implementation: `655ef48d802666c538fc7b3e0723b97c6faaa910`.
- Base remains `6acbbb9d20d71d45300d0f2b8f7eaaf554b9c96f`. The original review commit is an ancestor of the fix, and its review document is unchanged.

| Finding | Disposition and evidence |
| --- | --- |
| R162-02 | An incompatible C-015 retry throws the existing non-field `PLATFORM_INTERNAL_ERROR`. This is a trusted creation-hook invariant failure. The catalogue scopes `M4_POLICY_VERSION_CONFLICT` to stale policy saves. In `default-policy.int.spec.ts`, the equivalent retry returns v1 after v2 is inserted, then the incompatible retry rejects and rolls back the caller's v2 write while preserving v1. |
| R162-01 | #392 remains open and main has no new migrations. Regenerate this pair under DB-31 if #392 or another migration lands first. All #162 migration files match the reviewed revision byte for byte. |

- Local validation passed: `pnpm lint`, `pnpm typecheck`, `pnpm test`, the migration journal check and `pnpm test:int --maxWorkers=1` (496 passed, 1 skipped). The focused run of `default-policy.int.spec.ts` passed all 8 tests. The unchanged migrations run through the [draft PR checks](https://github.com/intelli-collective/ChainOps/pull/394/checks).
- Claude delta review: `d8ed6bd538479cb77233b12f4da7ce805b7f9df3...655ef48d802666c538fc7b3e0723b97c6faaa910`. Review the error classification and caller rollback regression. Recheck migration order if #392 lands before approval.
