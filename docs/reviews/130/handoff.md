# Review Handoff - #130 feat(m5): add sign-in, sign-out and login rate limiting

## 1. Phase
- Ticket: #130 / T-M5-006 - feat(m5): add sign-in, sign-out and login rate limiting
- Module: M5 Platform & Access (security path: authentication, sessions, rate limiting)
- Developer: Dulmina03
- Development tool: Claude Code (Opus 5.5)
- Date: 2026-12-05

## 2. Objective
Let users sign in (`POST /api/v1/auth/sign-in`), sign out (`POST /api/v1/auth/sign-out`) and read who they are (`GET /api/v1/auth/me`), and slow down password guessing with per-IP throttling and a per-account backoff (ADR-019 r5).

## 3. Implemented
- `domain/sign-in.rules.ts`: `lockoutDurationMs` (0 below 5 failures; 1, 2, 4, 8, then 15 min cap; never permanent) and `isLocked`.
- `application/password-hashing.ts`: `verifyPassword` (malformed hash = mismatch), `needsRehash` (PHC prefix ≠ current argon2id params, r4.3), `decoyPasswordHash` (one per process).
- `application/sign-in.service.ts`: unknown e-mail, wrong password and locked account all return `M5_WRONG_CREDENTIALS` "Wrong email or password." and all cost one argon2 run (decoy hash), so neither body nor timing tells them apart (r5.3). Failure → atomic `failed_login_count + 1`, then `locked_until` from the rule (r5.2). Success → clear the streak only if one exists, create a session in a transaction (r1.5), re-hash after commit if needed (r4.3).
- `application/session.service.ts` + `infra/sessions.repository.ts`: `revokeByToken` (delete by token hash; bad or unknown token is a no-op).
- `infra/users.repository.ts`: `findSignInCredentials`, `findProfile`, `incrementFailedSignIns`, `setLockedUntil`, `clearFailedSignIns`, `updatePasswordHash` (errors re-thrown without the cause, like `insert`).
- `http/sign-in.controller.ts` + `http/sign-in.schema.ts`: sign-in (`@Public`, 200 + `Set-Cookie`), sign-out (`@Public`, 204 + cleared cookie), me (session guard, identity + `emailVerifiedAt`, no orgs).
- `http/auth-throttler.guard.ts`: `@nestjs/throttler` 6.8.0 (new dependency, named by ADR-019 r5.1 / ADR-007 r13), per route, named `auth` limit 10/min/IP; sets the plain `Retry-After` header before the 429 (`PLATFORM_RATE_LIMITED`). Applied to sign-in and **sign-up** (r5.5, closes R129-02).
- `platform-access.http.module.ts`: `ThrottlerModule.forRoot` with only the `auth` throttler; new controller and providers.
- `http/sign-up.int.spec.ts`: a fresh app per test so the new sign-up limit does not leak between tests.

## 4. Changed files
- M apps/api/package.json
- M pnpm-lock.yaml
- M apps/api/src/modules/m5-platform/platform-access.http.module.ts
- A apps/api/src/modules/m5-platform/domain/sign-in.rules.ts
- A apps/api/src/modules/m5-platform/domain/sign-in.rules.spec.ts
- M apps/api/src/modules/m5-platform/application/password-hashing.ts
- M apps/api/src/modules/m5-platform/application/password-hashing.spec.ts
- M apps/api/src/modules/m5-platform/application/session.service.ts
- M apps/api/src/modules/m5-platform/application/session.service.spec.ts
- A apps/api/src/modules/m5-platform/application/sign-in.service.ts
- A apps/api/src/modules/m5-platform/application/sign-in.service.spec.ts
- M apps/api/src/modules/m5-platform/infra/sessions.repository.ts
- M apps/api/src/modules/m5-platform/infra/users.repository.ts
- A apps/api/src/modules/m5-platform/http/auth-throttler.guard.ts
- A apps/api/src/modules/m5-platform/http/sign-in.controller.ts
- A apps/api/src/modules/m5-platform/http/sign-in.int.spec.ts
- A apps/api/src/modules/m5-platform/http/sign-in.schema.ts
- M apps/api/src/modules/m5-platform/http/sign-up.controller.ts
- M apps/api/src/modules/m5-platform/http/sign-up.int.spec.ts

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-019-authentication-sessions-email-signup.md - r1.5 (new session at sign-in, sign-out deletes the row), r2 (cookie), r3.1 (CSRF), r4.3 (re-hash), r5.1–5.3, r5.5
- docs/predev/01-Decisions/ADR/ADR-007-api-conventions.md - r13 (throttler, 429 Problem Details + `Retry-After`); docs/predev/02-Platform/API-Conventions.md API-20
- docs/predev/04-Contracts/Error-Codes.md - `M5_WRONG_CREDENTIALS` (401), `PLATFORM_RATE_LIMITED` (429), `PLATFORM_NOT_AUTHENTICATED` (401)
- docs/predev/04-Contracts/Permission-Catalogue.md - `@Public()` list (sign-in, sign-out), row 34 `account.self`
- docs/predev/03-Shared-Data/Shared-Tables.md - T-01 (`failed_login_count`, `locked_until`), T-02
- docs/predev/05-Security/Security-Decisions.md - throttling bullet
- Requirements: M5.2.F02, FR-M5-003, FR-M5-026, FR-M5-027; IF-M5-003
- Not approved / open: `trust proxy` hop (r5.4) waits for Caddy (T-P-029); `/auth/me` response shape and guard (see §8)

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Wrong password → generic error (no user enumeration) | Met | `sign-in.int.spec.ts` "[AC-T-M5-006-01] wrong password and unknown e-mail: the same 401 body"; `sign-in.service.spec.ts` "[ADR-019 r5.3] …" |
| Limit hit → 429 code | Met | `sign-in.int.spec.ts` "[AC-T-M5-006-01] the 11th sign-in in a minute … 429 PLATFORM_RATE_LIMITED + Retry-After"; "[ADR-019 r5.5] sign-up has its own per-IP limit" |
| Sign-out revokes the session | Met | `sign-in.int.spec.ts` "[AC-T-M5-006-02] sign-out deletes the session: the old cookie no longer works" |
| Lockout per ADR-019 r5.2 (scope) | Met | `sign-in.rules.spec.ts`; `sign-in.service.spec.ts` lock/doubling tests; int "five failures lock the account" |
| `GET /auth/me` (scope) | Met | int "[M5.2.F02] GET /auth/me: the signed-in identity only; 401 without a session" |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm lint` | repo | PASS | |
| `pnpm typecheck` | repo | PASS | |
| `pnpm --filter @chainops/api test` | api unit | PASS | 27 files, 254 tests |
| `cd apps/api && npx vitest run --project integration src/modules/m5-platform/http/sign-in.int.spec.ts src/modules/m5-platform/http/sign-up.int.spec.ts` | new + changed int | PASS | 2 files, 21 tests |
| `cd apps/api && npx vitest run --project integration` | api int | FAIL | 169 pass, 2 fail: `src/platform/db/database.int.spec.ts` (#87 migration-count checks); the same 2 fail on `main` without this branch |
- Coverage: UNAVAILABLE - coverage not run
- Not run, and why: `pnpm test:e2e` (no web screen in scope)
- Test limitations: requests come from 127.0.0.1 only, so the throttler is not tested behind a proxy; timing equality is by design (decoy hash), not measured

## 8. Known limitations and unfinished items
- ASSUMPTION: `trust proxy` (r5.4) is not set; it goes with the Caddy ticket T-P-029 (Caddy is not in compose yet). Until then a proxied deployment would share one bucket per proxy IP. Setting it now with no proxy would let clients spoof `X-Forwarded-For`.
- ASSUMPTION: the throttler guard is per route, not `APP_GUARD`; the global 300/min default (ADR-007 r13) is platform wiring for the lead.
- ASSUMPTION: sign-up uses the sign-in value 10/min/IP (r5.5 gives no number).
- ASSUMPTION: during the lock the real hash is not checked and no failure is added (the lock cannot be stretched; the right password works once it ends).
- ASSUMPTION: `/auth/me` has no `@Requires`: the decorator does not exist yet, and `account.self` needs a verified e-mail (K2), which would hide `/me` from unverified users. R2 says every route has `@Requires` or `@Public`; owner/lead to decide.
- ASSUMPTION: `/auth/me` shape `{ id, fullName, email, emailVerifiedAt }`; the sign-in schema lives in M5 (API-21 vs R4, like sign-up).
- ASSUMPTION: no audit event for sign-in/sign-out (none in Jobs-and-Events; AC M5.2.F02 says none required).
- The re-hash write runs after the session commits; if it fails the request answers 500 although the session exists (the old hash still works).
- Open questions for owners: `/auth/me` guard (M5 owner + lead); `trust proxy` hop with T-P-029 (lead); sign-up limit value (M5 owner).

## 9. Git
- Base branch: main
- Base commit SHA: f5e6b3cb8db49c8e10e943866b59de99caf0f801
- Implementation branch: 130-sign-in-out-rate-limiting
- Reviewed implementation commit SHA: bc7e08aab3f7ddf17ded4e927d6758c8fe207515
- Pushed to origin: no
- Working tree at handoff: clean (apart from this handoff)
- PR: UNAVAILABLE - not opened yet

## 10. Instructions for Claude's review
- Review range: `f5e6b3cb8db49c8e10e943866b59de99caf0f801...bc7e08aab3f7ddf17ded4e927d6758c8fe207515`
- Focus first on: `application/sign-in.service.ts` (enumeration by body or timing, lock logic, transaction scope), `http/auth-throttler.guard.ts` (429 + `Retry-After`, guard order after CSRF), `http/sign-in.controller.ts` (cookie, sign-out as `@Public`, `/me` without `@Requires`)
- Security surfaces touched (A-K): authentication / sessions / rate limiting, secrets in logs
- Documentation consistency check needed: yes. R2 vs `/auth/me` without `@Requires`; `Retry-After` vs named throttler header.
- Commands to re-run: unit `pnpm --filter @chainops/api test`; int command from §7 row 4
- Out of scope, don't review: `src/platform/db/database.int.spec.ts` #87 failures
