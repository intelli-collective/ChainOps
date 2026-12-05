# Review Handoff - #132 feat(m5): add audit events table and the audit service

## 1. Phase
- Ticket: #132 / T-M5-009 - feat(m5): add audit events table and the audit service
- Module: M5 Platform & Access (lead path: migrations; security surface: audit integrity)
- Developer: Dulmina03
- Development tool: Claude Code (Opus 5.5)
- Date: 2026-12-05

## 2. Objective
Record every audited action inside the business transaction (or standalone for the ADR-028 r3 refusals) in an append-only `platform.audit_events` table, and replace the C-004 TEMP-STAND-IN binding with the real service.

## 3. Implemented
- `infra/tables/audit-events.table.ts` + migration `0006_m5_add_audit_events.sql` (generated): T-10 columns; FKs to users (actor, on-behalf-of), organizations, projects (restrict); `UNIQUE (action, operation_key)`; CHECKs for actor shape (user ⇔ `actor_user_id`, system ⇔ `actor_component`), action ∈ the 45 `AUDIT_ACTION_VALUES`, resource type ∈ `AUDIT_RESOURCE_TYPE_VALUES`, `details` is a JSON object, schema version ≥ 1; index `(project_id, occurred_at DESC, id DESC)`.
- `0007_m5_audit_append_only.sql` (custom, DB-30/DB-38): `REVOKE UPDATE, DELETE, TRUNCATE … FROM chainops_app`; row trigger on UPDATE/DELETE and statement trigger on TRUNCATE raising `insufficient_privilege` (ADR-021 r1.1–1.2).
- `infra/audit-events.repository.ts`: insert with `ON CONFLICT (action, operation_key) DO NOTHING`, then returns the first row's ID on a repeat; `listRecentForProject` scoped by organization and project, newest first.
- `application/audit.service.ts`: `recordInTx` writes through the caller's `tx`; `recordStandalone` opens its own transaction and accepts only `m4.run.approval_refused`, `m1.signer.signing_refused`, `m1.signer.transaction_signed` (type + run-time guard); actor and correlation ID come from `ctx` only; unknown action refused before SQL; any failure → `AuditWriteFailedError` (`M5_AUDIT_WRITE_FAILED`, cause kept); `listRecentForProject` caps the limit at 100.
- `public/audit.facade.ts` bound to `m5.AUDIT_SERVICE` in `platform-access.module.ts`; audit binding removed from `temp-stand-in.providers.ts` (its spec now checks the notification stand-in instead).
- Tests: `audit.service.spec.ts` (unit); `public/audit.int.spec.ts` gains the real side of the C-004 contract suite and database tests; `test/support/m5/audit-real.ts` wires the real facade to a test transaction.

## 4. Changed files
- A apps/api/db/migrations/0006_m5_add_audit_events.sql
- A apps/api/db/migrations/0007_m5_audit_append_only.sql
- A apps/api/db/migrations/meta/0006_snapshot.json
- A apps/api/db/migrations/meta/0007_snapshot.json
- M apps/api/db/migrations/meta/_journal.json
- A apps/api/src/modules/m5-platform/application/audit.service.ts
- A apps/api/src/modules/m5-platform/application/audit.service.spec.ts
- M apps/api/src/modules/m5-platform/application/temp-stand-in.providers.ts
- M apps/api/src/modules/m5-platform/application/temp-stand-in.providers.spec.ts
- A apps/api/src/modules/m5-platform/infra/audit-events.repository.ts
- A apps/api/src/modules/m5-platform/infra/tables/audit-events.table.ts
- M apps/api/src/modules/m5-platform/platform-access.module.ts
- A apps/api/src/modules/m5-platform/public/audit.facade.ts
- M apps/api/src/modules/m5-platform/public/audit.int.spec.ts
- A apps/api/test/support/m5/audit-real.ts

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-028-audit-and-notification-catalogue.md - r1.1–1.3, r2.1–2.3, r3.1–3.3, r4, Verification list
- docs/predev/01-Decisions/ADR/ADR-021-audit-integrity-and-untrusted-input.md - r1.1–1.4, r2.3
- docs/predev/03-Shared-Data/Shared-Tables.md - T-10
- docs/predev/04-Contracts/contracts.d.ts §6 / packages/contracts/src/m5/audit.ts - C-004 `AuditService`, `AuditEventInput`, `AuditEvent`
- packages/contracts/src/common/enums.ts - `AUDIT_ACTION_VALUES` (45), `AUDIT_RESOURCE_TYPE_VALUES`, `ACTOR_TYPE_VALUES`
- docs/predev/04-Contracts/Error-Codes.md - `M5_AUDIT_WRITE_FAILED` (500, code PROPOSED)
- docs/predev/02-Platform/Database-Conventions.md - DB-29, DB-30, DB-32, DB-38
- Requirements: M5.8.F01, M4.5.F01 (serves list in the ticket)
- Not approved / open: see §8

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Rollback of the business tx → no audit row | Met | `audit.int.spec.ts` "[AC-T-M5-009-01] rollback of the business transaction leaves no audit row" and "… a committed business transaction keeps its audit row"; unit "[AC-T-M5-009-01] recordInTx writes in the caller's transaction" |
| App role cannot UPDATE/DELETE audit rows | Met | `audit.int.spec.ts` "[AC-T-M5-009-02] the app role cannot UPDATE, DELETE or TRUNCATE audit rows" (42501 + `has_table_privilege`); "[ADR-021 r1.2] triggers refuse …" |
| Unknown action name → rejected at compile time | Met | `audit.service.spec.ts` "[AC-T-M5-009-03] an unknown action name does not compile …" (`@ts-expect-error`, checked by `pnpm typecheck`) + run-time refusal; int "[AC-T-M5-009-03] the table refuses an action outside the closed catalogue" (23514) |
| Standalone write for refusals (scope, ADR-028 r3) | Partially met | Unit "[ADR-028 r3.1] recordStandalone writes in its own transaction" and "[AC-T-M5-009-03] recordStandalone accepts only the three …"; real contract suite "recordStandalone stores an approval refusal". Survival across a real business rollback is Not verified at int level (see §7 limitations) |
| Retried job → one row (ADR-028 Verification) | Met | int "[ADR-028 r2.1] a retried write with the same operationKey stores one row" |
| Replace TEMP-STAND-IN binding (scope) | Met | `platform-access.module.ts`; `temp-stand-in.providers.spec.ts` still resolves every token |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm lint` | repo | PASS | |
| `pnpm typecheck` | repo | PASS | includes the `@ts-expect-error` checks |
| `pnpm test` | unit, all packages | PASS | api 28 files / 264 tests; contracts 7 files / 611 tests |
| `cd apps/api && pnpm exec vitest run --project integration src/modules/m5-platform/public/audit.int.spec.ts` | new int | PASS | 16 tests |
| `pnpm test:int` | api int | FAIL | 179 pass, 2 fail: `src/platform/db/database.int.spec.ts` (#87 migration-count checks); the same 2 fail on `main` (recorded in the #130 handoff) |
| `pnpm --filter @chainops/api exec drizzle-kit check` | migrations | PASS | "Everything's fine" |
| `pnpm --filter @chainops/api db:generate --name noop_check` | schema drift | PASS | "No schema changes" (no file written) |
- Coverage: UNAVAILABLE - coverage not run
- Not run, and why: `pnpm test:e2e` (no web screen in scope)
- Test limitations: integration tests run on one connection, so a "standalone" transaction is a savepoint nested in the test transaction; a standalone row surviving a separate business rollback needs two connections and committed rows (append-only rows can't be cleaned up). Trigger behaviour is checked by catalogue presence, not by running UPDATE as the migrator (the test only has the app role URL).

## 8. Known limitations and unfinished items
- ASSUMPTION: the action and resource-type catalogues are also DB CHECKs. A new audit action (owners' approval, ADR-028) then needs a migration too; if that is unwanted, drop the CHECKs and keep the type + run-time guard.
- ASSUMPTION: `details` is not schema-validated at run time (contracts have types only, no Zod per action). The type system enforces the shape for callers; run-time Zod per action and the redaction test (ADR-028 Security notes) are a follow-up.
- ASSUMPTION: `listRecentForProject` does no permission check (caller — the dashboard route — holds `@Requires`); it is scoped by `ctx.organizationId`. Limit capped at 100.
- ASSUMPTION: a duplicate `(action, operationKey)` returns the first row's ID (same as the stand-in; the C-004 suite does not pin it, OPEN in the stand-in).
- ASSUMPTION: `occurred_at` is `now()` (transaction start), so all events of one transaction share a timestamp; ordering ties break on `id DESC` (PG18 `uuidv7()` is monotonic per session).
- ASSUMPTION: FKs to `users` use ON DELETE RESTRICT; T-10 names the reference but not the delete rule. User deletion/pseudonymization is a migrator procedure (ADR-021 r1.4).
- Two migrations in one PR (generated + one `--custom` for grants/trigger) as DB-29 allows; DB-31 applies if `main` gains a migration first.
- Open questions for owners: CHECK-vs-catalogue coupling (M5 owner + lead); run-time `details` schemas (M5 owner).

## 9. Git
- Base branch: main
- Base commit SHA: 2241038eeca71d117783060dcb5d62c20fc95c9e
- Implementation branch: 132-audit-events-table-service
- Reviewed implementation commit SHA: f88d6d2f8100763797fec45b18a5de86862359e3
- Pushed to origin: no
- Working tree at handoff: clean (apart from this handoff)
- PR: UNAVAILABLE - not opened yet

## 10. Instructions for Claude's review
- Review range: `2241038eeca71d117783060dcb5d62c20fc95c9e...f88d6d2f8100763797fec45b18a5de86862359e3`
- Focus first on: `0007_m5_audit_append_only.sql` (grants, trigger), `application/audit.service.ts` (transaction use, actor from ctx, standalone guard, error wrapping), `infra/audit-events.repository.ts` (operation-key conflict path), `infra/tables/audit-events.table.ts` (CHECKs, FKs, index)
- Security surfaces touched (A-K): audit integrity (append-only), secrets in audit `details`
- Documentation consistency check needed: yes. T-10 vs table (column types, FK delete rules); C-004 contract vs facade.
- Commands to re-run: unit `pnpm --filter @chainops/api test`; int command from §7 row 4
- Out of scope, don't review: `src/platform/db/database.int.spec.ts` #87 failures

## Fix round 1
- Reason: PR #337 had merge conflicts after `main` gained M1 migrations 0006/0007 (#127). Rebased and regenerated the migrations (DB-31); fixed R132-01 for this file.
- Previous base / reviewed SHA: 2241038eeca71d117783060dcb5d62c20fc95c9e / f88d6d2f8100763797fec45b18a5de86862359e3
- New base SHA: 7c42f8961d1c5e1b024b1a6c8a1a9e5af7cffdf5 (origin/main)
- New reviewed implementation commit SHA: 2f1c6eba7e1188aaf5e47f47d6ffeb850ad3523c
- Range-diff: `git range-diff 2241038e..f88d6d2f 7c42f896..2f1c6eba`

| Finding / item | What changed | Files | Evidence |
|---|---|---|---|
| Merge conflict (DB-31) | Our migrations deleted and regenerated on top of `main`: `0006_m5_add_audit_events` → `0008_m5_add_audit_events`, `0007_m5_audit_append_only` → `0009_m5_audit_append_only` (same SQL); journal and snapshots 0006/0007 taken from `main`, 0008/0009 new. §4 migration paths are replaced by these. | apps/api/db/migrations/0008_m5_add_audit_events.sql, apps/api/db/migrations/0009_m5_audit_append_only.sql, apps/api/db/migrations/meta/0008_snapshot.json, apps/api/db/migrations/meta/0009_snapshot.json, apps/api/db/migrations/meta/_journal.json | `drizzle-kit check` "Everything's fine"; generate "No schema changes"; 0008 touches only `platform.audit_events` |
| R132-01 | The audit integration tests seed their own users, org and project (own IDs and e-mails) instead of the shared fixtures, so this file no longer takes locks on the shared fixture users. | apps/api/src/modules/m5-platform/public/audit.int.spec.ts | 40P01 now appears only between `tenancy.int.spec.ts` and `permission.service.int.spec.ts`, never in this file |

- Commands re-run:
  - `pnpm lint` / `pnpm typecheck`: PASS
  - `pnpm test`: PASS (api 264, contracts 611)
  - `cd apps/api && pnpm exec vitest run --project integration src/modules/m5-platform/public/audit.int.spec.ts`: PASS, 16 tests
  - `cd apps/api && pnpm exec vitest run --project integration`: 4 runs, 2 PASS (187/187) and 2 FAIL (1 and 2 deadlocks in `tenancy.int.spec.ts` / `permission.service.int.spec.ts`). The #87 failures are gone (fixed on `main`)
  - same command on `origin/main` 7c42f896: 4 runs, 1 FAIL from a deadlock, so the flake exists without this branch
  - `cd apps/api && pnpm exec vitest run src/modules/m5-platform`: 2 runs, PASS (334/334)
- Not fixed:
  - Shared-fixture deadlock between other M5 files (pre-existing on `main`). Owner: lead (test infra), as in R132-01.
  - R132-02 … R132-05: unchanged, owners as in the review.
