# Review Handoff - #97 feat(m5): add users and sessions tables

## 1. Phase
- Ticket: #97 / T-M5-002 - feat(m5): add users and sessions tables
- Module: M5 Platform & Access (migration: lead path)
- Developer: achinim2004
- Development tool: Claude Code (Opus 5.5)
- Date: 2026-12-05

## 2. Objective
Create the identity tables every other table points at: `platform.users` and `platform.sessions`,
exactly as Shared-Tables T-01/T-02, with one migration.

## 3. Implemented
- `users.table.ts`: T-01 fields; unique `users_email_key`; checks `users_email_check` (stored e-mail is trimmed and lower-cased) and `users_failed_login_count_check` (>= 0).
- `sessions.table.ts`: T-02 fields; unique `sessions_token_hash_key`; FK `sessions_user_id_fkey` → `users.id` ON DELETE RESTRICT; index `sessions_user_id_idx`.
- Constraint names set explicitly to PostgreSQL's default pattern (DB-21); Drizzle's own defaults (`users_email_unique`, `sessions_user_id_users_id_fk`) do not follow it.
- Migration `0003_m5_add_users_sessions` generated with `drizzle-kit generate` (DB-29).
- Integration tests: duplicate e-mail, non-normalized e-mail (upper case, spaces), session for a missing user, defaults on insert.

## 4. Changed files
```
A	apps/api/db/migrations/0003_m5_add_users_sessions.sql
A	apps/api/db/migrations/meta/0003_snapshot.json
M	apps/api/db/migrations/meta/_journal.json
D	apps/api/src/modules/m5-platform/infra/tables/.gitkeep
A	apps/api/src/modules/m5-platform/infra/tables/sessions.table.ts
A	apps/api/src/modules/m5-platform/infra/tables/users.table.int.spec.ts
A	apps/api/src/modules/m5-platform/infra/tables/users.table.ts
```

## 5. Approved references
- docs/predev/03-Shared-Data/Shared-Tables.md - T-01, T-02
- docs/predev/02-Platform/Database-Conventions.md - DB-1, DB-4, DB-13, DB-17, DB-21, DB-29, DB-31
- docs/predev/01-Decisions/ADR/ADR-019-authentication-sessions-email-signup.md - rules 1, 4, 5.2, 9.3
- docs/predev/02-Platform/Testing-Conventions.md - TST-04, TST-06, TST-07
- Not approved / open: `users_email_check`, `users_failed_login_count_check` and `sessions_user_id_idx` are PROPOSED here (Deferred-Decisions M5: "exact columns, CHECKs, indexes" are decided in this ticket). `terms_version` not added (would change T-01).

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| `migrations-check` passes | Partially met | local `drizzle-kit check`: "Everything's fine"; full migrate on empty PG 18 runs only in CI |
| Integration test: unique normalized e-mail enforced | Not verified | `users.table.int.spec.ts` `[T-01] rejects a second user with the same normalized e-mail`, `[T-01] rejects an e-mail that is not normalized`; not run locally (no Docker) |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm exec drizzle-kit check` | apps/api | PASS | |
| `pnpm typecheck` | apps/api | PASS | after rebuilding `@chainops/contracts` |
| `pnpm exec eslint src/modules/m5-platform/infra/tables` | new files | PASS | |
| `pnpm test` | apps/api unit | PASS | 29/29 |
| `pnpm test:int` | apps/api integration | NOT RUN | Docker not installed on this machine |
- Coverage: UNAVAILABLE - not measured
- Not run, and why: `pnpm test:int` (no Docker); CI `test-integration` and `migrations-check` must pass
- Test limitations: integration tests checked only by typecheck/lint locally

## 8. Known limitations and unfinished items
- `updated_at` has a database default only; keeping it current on update is left to the M5 repository code (later ticket).
- Open questions for owners: is the e-mail CHECK acceptable to M5 (@Fazreen11) and the lead?

## 9. Git
- Base branch: main
- Base commit SHA: 513d429353d42da0eb4ead7cf0b919a65b5d4558
- Implementation branch: 97-add-users-sessions-tables
- Reviewed implementation commit SHA: eb81c49
- Pushed to origin: yes
- Working tree at handoff: clean
- PR: https://github.com/intelli-collective/ChainOps/pull/324

## 10. Instructions for Claude's review
- Review range: `513d429...eb81c49`
- Focus first on: migration SQL vs T-01/T-02; constraint names; the e-mail CHECK; error-code extraction in the test helper
- Security surfaces touched (A-K from the security invariants): sessions/password columns (storage only, no logic)
- Documentation consistency check needed: no
- Commands to re-run: `pnpm exec drizzle-kit check`, `pnpm test:int` (with Docker)
- Out of scope, don't review: other modules
