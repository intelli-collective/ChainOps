# Review Handoff - #115 feat(m5): add organization, project, membership and approver tables

## 1. Phase
- Ticket: #115 / T-M5-003 - feat(m5): add organization, project, membership and approver tables
- Module: M5 Platform & Access (lead path: `apps/api/db/migrations/`)
- Developer: Dulmina03
- Development tool: Claude Code (Opus 5.5)
- Date: 2026-12-05

## 2. Objective
Create the tenancy tables (FK targets for M1–M4) and M5 repositories with project-scoped query helpers (ADR-020 r7), with migration and an integration test for the one-Owner-per-organization constraint (BR-024).

## 3. Implemented
- Tables `platform.organizations` (T-04), `organization_members` (T-05), `projects` (T-07), `project_members` (T-08), `project_run_approvers` (T-09); generated migration `0004_m5_add_tenancy_tables`.
- BR-024 backstop: partial unique index `organization_members_organization_id_key` WHERE `role = 'owner'` (ADR-020 r4.5).
- Role/framework codes as `text` + CHECK (DB-19); tombstone/archive actor CHECKs; `projects_deleted_at_check` (delete only when archived, ADR-024 r3).
- Partial unique `organizations_slug_key` and `projects_organization_id_name_key` among non-deleted rows (PROPOSED in T-04/T-07).
- Composite FK `project_run_approvers (project_id, user_id)` → `project_members` with RESTRICT (SC-2 PROPOSED; ADR-027 r4.2 removal stays explicit).
- `OrganizationsRepository` (`OrgScope`) and `ProjectsRepository` (`ProjectScope`): reads filter by scope, hide deleted orgs/projects; private providers in `PlatformAccessModule`, not exported.

## 4. Changed files
- A apps/api/db/migrations/0004_m5_add_tenancy_tables.sql
- A apps/api/db/migrations/meta/0004_snapshot.json
- M apps/api/db/migrations/meta/_journal.json
- A apps/api/src/modules/m5-platform/infra/{organizations.repository.ts, projects.repository.ts, tenancy.int.spec.ts}
- A apps/api/src/modules/m5-platform/infra/tables/{organizations, organization-members, projects, project-members, project-run-approvers}.table.ts
- M apps/api/src/modules/m5-platform/platform-access.module.ts

## 5. Approved references
- docs/predev/03-Shared-Data/Shared-Tables.md - §1 SC-1…SC-10, T-04, T-05, T-07, T-08, T-09, §11 C-1
- docs/predev/03-Shared-Data/Shared-Enums-and-States.md - §1 OrgRole, §2 ProjectRole, §11 Framework
- docs/predev/02-Platform/Database-Conventions.md - DB-1, DB-3, DB-14, DB-17…DB-24, DB-27, DB-29
- docs/predev/01-Decisions/ADR/ADR-020-authorization.md - rule 4.5 (one-Owner backstop), rule 7 (scoping)
- docs/predev/01-Decisions/ADR/ADR-024-project-and-org-lifecycle.md - rules 3, 4.3, 4.7
- docs/predev/01-Decisions/ADR/ADR-029-phase-3-reconciliation.md - R-01 (no `removed_at` on memberships)
- packages/contracts/src/common/context.ts - `ProjectScope`, `OrgScope`
- Requirements: BR-024, DEC-M5-014
- Not approved / open: PROPOSED items from Shared-Tables (slug and project-name uniqueness among non-deleted rows; SC-2 composite FK)

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| `migrations-check` passes | Met (local equivalent; CI job not yet added, T-P-014/015) | `drizzle-kit check` "Everything's fine"; `pnpm db:generate` after commit → "No schema changes"; migrate on empty PG 18 via integration global setup |
| Integration test: exactly one Owner per organization (BR-024) | Met | `tenancy.int.spec.ts` › `[BR-024] rejects a second Owner…`, `[BR-024] allows one Owner in each of two organizations`, `[BR-024] transfers ownership in one transaction…` |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm lint` | repo | PASS | |
| `pnpm typecheck` | repo | PASS | |
| `pnpm test` | unit | PASS | api 83, contracts 611 |
| `pnpm --filter @chainops/api exec drizzle-kit check` | migrations | PASS | |
| `pnpm db:generate --name check` | drift | PASS | "No schema changes, nothing to migrate" |
| `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m5-platform` | M5 integration | PASS | 10 files, 71 tests |
| `pnpm test:int` | all integration | FAIL (pre-existing) | 2 failures in `src/platform/db/database.int.spec.ts`; same 2 fail on clean `main` (5b85218) |
- Coverage: UNAVAILABLE - runner not configured to print coverage
- Not run, and why: `pnpm test:e2e` - no UI or route change
- Test limitations: none (real PostgreSQL 18 via Testcontainers)

## 8. Known limitations and unfinished items
- "At least one Owner" is not a DB constraint (ADR-020 r4.5 names only the partial unique index); it is kept by M5's ownership commands (ADR-024 r4.7), later tickets.
- `project_run_approvers` "developer only" is a service check (T-09), not enforced in the DB.
- Pre-existing failure in `apps/api/src/platform/db/database.int.spec.ts` (hard-coded 3 migrations since #97). Lead path - needs its own ticket.
- Open questions for owners: none

## 9. Git
- Base branch: main
- Base commit SHA: 5b852184395a19d64ebc4a44f609a9afe8ba1b60
- Implementation branch: 115-m5-tenancy-tables
- Reviewed implementation commit SHA: 6c0d95d6511e71f07d4f0cf22715ddd01c982ad4
- Pushed to origin: no
- Working tree at handoff: clean (apart from this file)
- PR: UNAVAILABLE - not opened yet (push pending developer permission)

## 10. Instructions for Claude's review
- Review range: `5b852184395a19d64ebc4a44f609a9afe8ba1b60...6c0d95d6511e71f07d4f0cf22715ddd01c982ad4`
- Focus first on: migration 0004 vs Shared-Tables T-04…T-09; repository scoping (org + project in every WHERE, deleted rows hidden)
- Security surfaces touched (A-K): tenant isolation / authorization data (scoping only; no permission logic)
- Documentation consistency check needed: yes - table fields vs Shared-Tables and enum codes
- Commands to re-run: M5 integration tests, `drizzle-kit check`, lint, typecheck
- Out of scope, don't review: `apps/api/src/platform/db/database.int.spec.ts` (pre-existing)

## Fix round 1
- Previous reviewed SHA: 6c0d95d6511e71f07d4f0cf22715ddd01c982ad4; new reviewed SHA: cd8c258838deb6aaab5f92fb974b667994bb921a (the fixup was autosquashed into the repositories commit; base unchanged 5b852184395a19d64ebc4a44f609a9afe8ba1b60; branch not pushed before this rewrite)
- Range-diff pair: old `5b85218..6c0d95d`, new `5b85218..cd8c258`

| Finding | What changed | Files | Test evidence |
|---|---|---|---|
| R115-01 | `inScope` also requires `organizations.deleted_at IS NULL`; all three project reads join `organizations` | apps/api/src/modules/m5-platform/infra/projects.repository.ts | `[ADR-024 r4.3] treats every project of a deleted organization as not found` in tenancy.int.spec.ts |
| R115-02 | Not fixed: the shared helper belongs in `apps/api/test/support/` (lead path), for a later ticket | - | - |

- Commands re-run: `vitest run --project integration src/modules/m5-platform` PASS (10 files, 72 tests); `pnpm lint` PASS; `pnpm typecheck` PASS; `pnpm test` PASS.
