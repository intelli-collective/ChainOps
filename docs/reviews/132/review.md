# Claude Review - #132 feat(m5): add audit events table and the audit service

## 1. Phase and reviewed revision
- Handoff: docs/reviews/132/handoff.md
- Module / developer / tool: M5 / Dulmina03 / Claude Code (Opus 5.5)
- Review range: 2241038eeca71d117783060dcb5d62c20fc95c9e...f88d6d2f8100763797fec45b18a5de86862359e3 (branch 132-audit-events-table-service, PR none)
- Revision check: handoff matches the code (merge-base = stated base; 15 changed files match §4; only `docs/reviews/132/handoff.md` after the reviewed SHA; no co-author trailers; every commit has `Refs #132`; no `.only`/`.skip`)
- Reviewer: Claude (Opus 5.5), 2026-12-05
- Skills applied: code-review + security-deployment-review (audit integrity, secrets in `details`) + documentation-consistency

## 2. Overall decision
**PASS WITH WARNINGS** - all three acceptance criteria are met and re-verified; the warnings are a flaky deadlock between parallel integration files, a missing redaction test and small edge cases.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R132-01 | Medium | apps/api/src/modules/m5-platform/public/audit.int.spec.ts:97 | The real side keeps a transaction open for the whole suite with the shared fixture users inserted (fixed IDs), and the new database tests seed the same users again. Other integration files insert the same `users_pkey` values in parallel. Running `vitest run src/modules/m5-platform` hit `40P01 deadlock detected` on `users_pkey` in 1 of 3 runs on this branch (audit real side, `tenancy.int.spec.ts`, `users.table.int.spec.ts` failed); 0 of 3 on `main`. The full `vitest run --project integration` passed 3 of 3. The pattern comes from #131's permission real side; this PR adds one more long holder. | Lead: give each integration file its own fixture IDs, or seed the shared fixtures once in global setup (committed, read-only), or set `fileParallelism: false` for the integration project. Short term: track as a flaky-test issue. | CONFIRMED (observed deadlock, logged error 40P01) | Open (owner: lead) |
| R132-02 | Medium | apps/api/src/modules/m5-platform/application/audit.service.ts:130 | `details` is stored as given; there is no run-time schema per action and no test for ADR-028 Security notes "Redaction rule 2.3 is tested". The compile-time types limit callers, but a cast or `as never` (as used in stand-in tests) passes anything through. Recorded in handoff §8. | Follow-up ticket: Zod schema per action in `packages/contracts` (needs owners, R4) or an M5-side secret-pattern check + test that rejects token/key/URL-looking values. | CONFIRMED by reading | Open (owner: M5) |
| R132-03 | Low | apps/api/src/modules/m5-platform/application/audit.service.ts:128 | `event.organizationId` (and `projectId`) are taken from the input without comparing them with `ctx.organizationId`. A caller with a bug could file an event under another tenant; `listRecentForProject` would then show it to that tenant. | Refuse (`M5_AUDIT_WRITE_FAILED`) when `event.organizationId !== ctx.organizationId`, unless a system component legitimately acts across orgs (check with M5 owner). | POSSIBLE - no current caller does this; confirm intended semantics with M5 owner | Open |
| R132-04 | Low | apps/api/src/modules/m5-platform/infra/tables/audit-events.table.ts:91 | The action and resource-type CHECKs copy the closed catalogues. Adding an audit action then needs a migration as well as the contract change; forgetting it turns every write of the new action into `M5_AUDIT_WRITE_FAILED` and blocks the business change. Handoff §8 flags it as ASSUMPTION. | Owner + lead decide; if kept, add a test that compares the CHECK list with `AUDIT_ACTION_VALUES` (drizzle generate would also show drift, DB-32). | CONFIRMED by reading | Open (owner: M5 + lead) |
| R132-05 | Low | apps/api/src/modules/m5-platform/infra/tables/audit-events.table.ts:63 | FKs to `platform.users` are ON DELETE RESTRICT, so a user who has ever acted can never be hard-deleted. Fits ADR-021 r1.4 (pseudonymize by migrator procedure), but T-10 does not state the delete rule. | Record the rule in T-10 when the account-deletion ticket comes up. | CONFIRMED by reading | Open (owner: M5) |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| Rollback of the business tx → no audit row | Met | Met | int "[AC-T-M5-009-01] rollback … leaves no audit row" re-run PASS; `recordInTx` uses the caller's `tx` (audit.service.ts, unit test) |
| App role cannot UPDATE/DELETE audit rows | Met | Met | `0007_m5_audit_append_only.sql` REVOKE + triggers; int "[AC-T-M5-009-02] …" (42501, `has_table_privilege`) re-run PASS |
| Unknown action → rejected at compile time | Met | Met | `@ts-expect-error` in `audit.service.spec.ts` (an unused directive would fail `pnpm typecheck`); run-time guard + DB CHECK (23514) |
| ADR-028 r3 standalone refusals | Partially met | Met (unit) / Not verified (int, two connections) | Unit "[ADR-028 r3.1] …" uses `withTransaction`, not the caller's tx; see §9 |
| ADR-028 r2.1 operationKey → one row | Met | Met | int "[ADR-028 r2.1] …" re-run PASS |
| TEMP-STAND-IN replaced | Met | Met | `platform-access.module.ts`; `temp-stand-in.providers.spec.ts` PASS |
Not counted as requirements (proposals or open questions): `M5_AUDIT_WRITE_FAILED` code is PROPOSED in Error-Codes; ADR-028 r3.3 (`m1.signer.transaction_signed` standalone) is PROPOSED.

## 7. Security observations
- Audit integrity (ADR-021 r1): app role has SELECT/INSERT only (verified by `has_table_privilege`); row and statement triggers present and enabled (`tgenabled = 'O'`); trigger function EXECUTE revoked from PUBLIC; repository exposes no update/delete. ✓
- Actor and correlation ID come only from `ctx`; extra input fields are not copied (`toRow` picks typed fields only, unit test with spoofed fields). ✓
- Standalone writes limited to the three ADR-028 r3 actions by type and at run time. ✓
- Secrets in `details`: relies on types only, see R132-02. Error wrapping keeps the PG error as `cause`; a CHECK violation's `detail` can include the row (with `details`) if a logger prints causes — acceptable while `details` hold no secrets.
- No secrets, keys or `.env` content in the diff or fixtures (placeholder password hash only).

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `pnpm lint` / `pnpm typecheck` | PASS | not re-run (pre-commit hook ran typecheck on both commits) |
| `pnpm test` (unit) | PASS | PASS (`vitest run src/modules/m5-platform` unit project: all pass) |
| `vitest run --project integration src/modules/m5-platform/public/audit.int.spec.ts` | PASS 16 | PASS 16 |
| `vitest run --project integration` (full) | FAIL 2 (#87, pre-existing) | 3 runs: 179 pass / 2 fail (#87 only) each time |
| `vitest run src/modules/m5-platform` (unit + int, not in handoff) | - | 1 of 3 runs FAIL (deadlock, R132-01); `main`: 0 of 3 |
- Coverage and the quality of the tests: each AC has a positive and negative test against a real PostgreSQL 18; the real side of the C-004 contract suite now runs, so the stand-in is checked against the real service.
- Missing tests: redaction of `details` (R132-02); standalone write surviving a separate business rollback on two connections; ID-swap is covered only for `listRecentForProject`.

## 9. Unverified items
- Standalone row survives a real (separate-connection) business rollback: needs two connections and committed rows; verify in a later e2e or with a committed-row helper (handoff §7 limitation).
- The trigger refusing UPDATE/DELETE for the migrator role: checked by catalogue presence only; verify with a migrator-role connection in the test harness.
- Coverage: not run.
