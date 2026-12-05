# Review Handoff - #117 feat(m5): add idempotency keys table and Idempotency-Key interceptor

## 1. Phase
- Ticket: #117 / T-M5-012 - feat(m5): add idempotency keys table and Idempotency-Key interceptor
- Module: M5 Platform & Access (lead path: `apps/api/db/migrations/`)
- Developer: Dulmina03
- Development tool: Claude Code (Opus 5.5)
- Date: 2026-12-05

## 2. Objective
Make retried POST commands safe (ADR-007 r12): the same user + same `Idempotency-Key` + same request gets the first response and one effect; a different request with the same key is refused.

## 3. Implemented
- Table `platform.idempotency_keys` (T-12) + migration `0005`: PK `(actor_user_id, key)`, FK to `users` (restrict, as `sessions`), `state` check (`in_progress`/`completed`), index on `expires_at` for the cleanup job (T-M5-042).
- `IdempotencyKeysRepository`: `claim` (insert, or take over an expired row, in one `INSERT … ON CONFLICT DO UPDATE … WHERE expires_at <= excluded.created_at`), `find`, `complete`, `release` (deletes `in_progress` rows only).
- `IdempotencyService`: UUID parsing (lower-cased), fingerprint = SHA-256 hex of method + path (no query) + JSON body, `decideExisting` (API-19), 24 h TTL, 64 KiB body cap.
- `IdempotencyInterceptor` (global `APP_INTERCEPTOR`, after the CSRF and session guards): applies to every signed-in POST with the header. Replays the stored body, 409 `PLATFORM_IDEMPOTENCY_IN_PROGRESS`, 422 `PLATFORM_IDEMPOTENCY_KEY_REUSED`, 400 `PLATFORM_VALIDATION_FAILED` for a non-UUID key. Error responses release the key.
- Providers registered in `PlatformAccessHttpModule` (API only), not exported.

## 4. Changed files
- A apps/api/db/migrations/0005_m5_add_idempotency_keys.sql
- A apps/api/db/migrations/meta/0005_snapshot.json
- M apps/api/db/migrations/meta/_journal.json
- A apps/api/src/modules/m5-platform/application/{idempotency.service.ts, idempotency.service.spec.ts}
- A apps/api/src/modules/m5-platform/http/{idempotency.interceptor.ts, idempotency.int.spec.ts}
- A apps/api/src/modules/m5-platform/infra/idempotency-keys.repository.ts
- A apps/api/src/modules/m5-platform/infra/tables/idempotency-keys.table.ts
- M apps/api/src/modules/m5-platform/platform-access.http.module.ts

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-007-api-conventions.md - r8 (409/422), r12 (key per actor, fingerprint, 24 h, three outcomes), Verification
- docs/predev/02-Platform/API-Conventions.md - API-18, API-19
- docs/predev/03-Shared-Data/Shared-Tables.md - T-12, SC-7 (24 h deletion), §3 row "Any listed POST"
- docs/predev/03-Shared-Data/Shared-Enums-and-States.md - §7 `IdempotencyState`, SM-20
- docs/predev/04-Contracts/Error-Codes.md - `PLATFORM_IDEMPOTENCY_IN_PROGRESS` (409), `PLATFORM_IDEMPOTENCY_KEY_REUSED` (422), both DECIDED
- docs/predev/06-AI-Dev-Kit/modules/M5/AGENTS.md - owned table T-12
- Not approved / open: Shared-Tables T-12 names an `IdempotencyStore` public interface; none exists in `contracts.d.ts`. The store stays M5-internal because the interceptor lives in M5, so no contract was added.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| AC-T-M5-012-01 same key + same body → same response, one effect | Met | `idempotency.int.spec.ts` "[AC-T-M5-012-01] same key + same body → same response, one effect" and "...replays with the route's own status code"; unit `decideExisting` replay test |
| AC-T-M5-012-02 same key + different body → conflict error code | Met | `idempotency.int.spec.ts` "[AC-T-M5-012-02] same key + different body → 422 PLATFORM_IDEMPOTENCY_KEY_REUSED" and "...different path → 422"; unit `decideExisting` reused test |

Extra: in-progress → 409, error → key released, per-user keys, no header, non-UUID → 400, expired row taken over, `@Public` pass-through, anonymous → 401.

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm lint` | repo | PASS | |
| `pnpm typecheck` | repo | PASS | also run by the pre-commit hook on both commits |
| `pnpm test` | all unit | PASS | api 21 files / 106 tests; contracts 611 tests |
| `pnpm exec vitest run --project integration src/modules/m5-platform/http/idempotency.int.spec.ts` (in apps/api) | new int tests | PASS | 12 tests, Testcontainers PostgreSQL 18 |
| `pnpm test:int` | all int | FAIL | 126 passed, 2 failed in `src/platform/db/database.int.spec.ts` (#87: expects 3 migration rows; EISDIR). Same 2 failures with this branch's changes stashed → pre-existing on `main` (also noted in #116) |
- Coverage: UNAVAILABLE - coverage not run
- Not run, and why: `pnpm test:e2e` (no UI change; the typed client header is API-18, a later ticket)
- Test limitations: test-only controller instead of real command routes (none use the key yet: T-M4-008, T-M2-004)

## 8. Known limitations and unfinished items
- ASSUMPTION (deviation from the approved plan): error responses are **not** stored; the key is released so a retry runs again. Nest sets the status after interceptors, so replaying a stored Problem Details body would need a change to the lead-owned `ProblemDetailsFilter`. A failed command has rolled back (R11), so one effect still holds. If errors must be replayed, the lead adds a replay path in the filter.
- ASSUMPTION: success status comes from `@HttpCode` metadata (`"__httpCode__"`, not exported by Nest) or 201; a replay goes through the same route, so Nest sends the same status.
- ASSUMPTION: body cap 64 KiB (T-12 gives no number); a larger body is not stored and the key is released.
- ASSUMPTION: fingerprint uses the re-serialised parsed body and the path without query; a retry with different key order gets 422.
- ASSUMPTION: a request that crashes the process leaves the key `in_progress` → 409 until it expires (24 h). If the response store fails, the same happens (logged as `idempotency.store_failed`).
- Ticket says "routes marked idempotent"; ADR-007 r12 says any POST. Developer chose the ADR (no opt-in decorator).
- Cleanup of expired rows → T-M5-042 (`m5.cleanup-idempotency-keys`).
- Pre-existing `database.int.spec.ts` failure on `main` → needs its own lead ticket.
- Open questions for owners: should `IdempotencyStore` be added to `contracts.d.ts` or removed from T-12 (lead)? Should errors be replayed (lead, see first item)?

## 9. Git
- Base branch: main
- Base commit SHA: f22fc0b1d78ee046e45478016af613be3c3778a9
- Implementation branch: 117-idempotency-keys-interceptor
- Reviewed implementation commit SHA: 08ab5ead6b16ecff04f629af3d761ba2c0828741
- Pushed to origin: no
- Working tree at handoff: clean (apart from this handoff)
- PR: UNAVAILABLE - not opened yet

## 10. Instructions for Claude's review
- Review range: `f22fc0b1d78ee046e45478016af613be3c3778a9...08ab5ead6b16ecff04f629af3d761ba2c0828741`
- Focus first on: `http/idempotency.interceptor.ts` (order after guards, actor from session only, error release, replay), `infra/idempotency-keys.repository.ts` (`claim` race and expired takeover), migration `0005` vs T-12
- Security surfaces touched (A-K): auth/sessions (reads the verified session; no change to guards)
- Documentation consistency check needed: yes — `IdempotencyStore` named in T-12 but absent from `contracts.d.ts`; ticket "routes marked idempotent" vs ADR-007 r12 "any POST"; API-14 note "errors … stored in idempotency records"
- Commands to re-run: unit `pnpm --filter @chainops/api test`; int `pnpm exec vitest run --project integration src/modules/m5-platform/http/idempotency.int.spec.ts` (in apps/api)
- Out of scope, don't review: `src/platform/db/database.int.spec.ts` failure (pre-existing)
