# Review Handoff - #116 feat(m5): add session guard, secure cookie and CSRF protection

## 1. Phase
- Ticket: #116 / T-M5-004 - feat(m5): add session guard, secure cookie and CSRF protection
- Module: M5 Platform & Access (lead path: `apps/api/src/platform/http/`)
- Developer: Dulmina03
- Development tool: Claude Code (Opus 5.5)
- Date: 2026-12-05

## 2. Objective
Authenticate every API request from a server-side session (ADR-019 r1), set the session cookie per r2, refuse cross-site state changes per r3, and make the signed-in user available to build `ctx` in guarded handlers.

## 3. Implemented
- `SessionsRepository` (T-02): insert, find by token hash, touch, delete by id, delete by user except one.
- `SessionService`: `createInTx` (32-byte base64url token, SHA-256 hex hash stored, 7 d idle / 30 d absolute), `lookup` (malformed/unknown/expired → null; last-seen write at most every 10 min; idle slide capped at absolute expiry), `revokeInTx`, `revokeAllForUserInTx` (keep-one for password change, r9.1).
- `session-cookie.ts`: name and attributes (`__Host-chainops_session; Path=/; HttpOnly; SameSite=Lax; Secure`, no Domain), `auto` mode, sign-out clear cookie, Cookie-header reader (no new dependency).
- `CsrfGuard` (global, first): non-GET/HEAD/OPTIONS needs `Sec-Fetch-Site: same-origin`, else `Origin` = origin of `CHAINOPS_PUBLIC_URL`; refuses `Origin: null` and missing headers → 403 `PLATFORM_CSRF_REJECTED`. Also covers `@Public` routes (sign-in).
- `SessionGuard` (global, second): routes without `@Public` need a live session → else 401 `PLATFORM_NOT_AUTHENTICATED`; stores `{ sessionId, userId }` on the request under a symbol; `@CurrentSession()` param decorator.
- `@CsrfExempt(reason)` marker in `apps/api/src/platform/http/` for the GitHub webhook route (r3.3) — lead path, approved by the developer in this session (choice B).
- Guards registered with `APP_GUARD` in `PlatformAccessHttpModule` (API only; the worker never loads it). Session classes are provided there and not exported.

## 4. Changed files
- A apps/api/src/modules/m5-platform/application/{session.service.ts, session.service.spec.ts}
- A apps/api/src/modules/m5-platform/http/{csrf.guard.ts, session.guard.ts, session-cookie.ts, session-cookie.spec.ts, session-guard.int.spec.ts}
- A apps/api/src/modules/m5-platform/infra/sessions.repository.ts
- M apps/api/src/modules/m5-platform/platform-access.http.module.ts
- A apps/api/src/platform/http/csrf-exempt.decorator.ts

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-019-authentication-sessions-email-signup.md - r1.1–1.5, r2.1–2.3, r3.1–3.3, r9.1 (revoke-all helper), Verification (cross-site POST tests)
- docs/predev/04-Contracts/Error-Codes.md - `PLATFORM_NOT_AUTHENTICATED` (401, DECIDED), `PLATFORM_CSRF_REJECTED` (403)
- docs/predev/03-Shared-Data/Shared-Tables.md - T-02 `platform.sessions` (table from #97, unchanged)
- docs/predev/04-Contracts/Contract-Catalogue.md - C-003 (`ctx` built only from the server-side session, BE-20; no roles)
- docs/predev/06-AI-Dev-Kit/modules/M5/AGENTS.md - module rules 1–2
- Not approved / open: `PLATFORM_CSRF_REJECTED` is marked PROPOSED in Error-Codes.md (code already in `packages/contracts`, used as is)

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| AC-T-M5-004-01 no cookie → 401 | Met | `session-guard.int.spec.ts` "[AC-T-M5-004-01] answers 401 PLATFORM_NOT_AUTHENTICATED without a cookie" |
| AC-T-M5-004-01 expired session → 401 | Met | same file, "...idle-expired and an absolute-expired session"; unit: `session.service.spec.ts` r1.1 tests |
| AC-T-M5-004-01 missing CSRF on POST → 403 | Met | same file, "...403 PLATFORM_CSRF_REJECTED on a POST with no Sec-Fetch-Site or Origin" + cross-site / foreign Origin / `null` test |
| AC-T-M5-004-02 CallContext has the user id in a guarded handler | Partially met | "[AC-T-M5-004-02] puts the session's user id in ctx.actor"; org scope from path and `fromRequest` belong to T-M5-011 (choice C, agreed) |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm exec eslint apps/api/src/modules/m5-platform apps/api/src/platform/http` | changed files | PASS | |
| `pnpm --filter @chainops/api exec tsc --noEmit -p tsconfig.json` | api typecheck | PASS | also run by the pre-commit hook on both commits |
| `pnpm --filter @chainops/api test` | all api unit | PASS | 20 files, 99 tests |
| `npx vitest run --project integration src/modules/m5-platform/http/session-guard.int.spec.ts` (in apps/api) | new int tests | PASS | 11 tests, Testcontainers PostgreSQL 18 |
| `pnpm --filter @chainops/api test:int` | all api int | FAIL | 113 passed, 2 failed in `src/platform/db/database.int.spec.ts` (#87 tests expect 3 migrations, repo has 5; EISDIR). Same 2 failures with this branch's changes stashed, so pre-existing on `main` |
- Coverage: UNAVAILABLE - coverage not run
- Not run, and why: `pnpm test:e2e` (no UI or stack change); browser cookie check over `http://localhost` (ADR-019 Verification) — needs sign-in (T-M5-006)
- Test limitations: HTTP tests use a test-only controller, not real auth routes; `fetch` sends no Sec-Fetch-Site by itself, so headers are set explicitly

## 8. Known limitations and unfinished items
- `CallContextFactory.fromRequest` (org/project from path) stays a stand-in → T-M5-011.
- No route-enumeration test (`@Requires`/`@Public` on every route) here; `@Requires` arrives with the permission guard (T-M5-007).
- Expired rows are not deleted on lookup; cleanup is `m5.cleanup-sessions` (later ticket).
- Diff is ~830 lines (aim < 600); about 60 % is tests.
- Pre-existing `database.int.spec.ts` failure on `main` — needs its own ticket (lead).
- ASSUMPTIONs in code: `auto` cookie mode decides by `CHAINOPS_PUBLIC_URL` scheme (choice A); token hash stored as lowercase hex; cookie `Expires` = absolute expiry.
- Open questions for owners: is `PLATFORM_CSRF_REJECTED` now DECIDED (lead)?

## 9. Git
- Base branch: main
- Base commit SHA: ca9aa6145949c267b433fa8ead7dc158149f0f84
- Implementation branch: 116-session-guard-cookie-csrf
- Reviewed implementation commit SHA: d1e8dd864dfa7f0bfbb8f7e8070b8669b9341a8b
- Pushed to origin: no
- Working tree at handoff: clean (apart from this handoff)
- PR: UNAVAILABLE - not opened yet

## 10. Instructions for Claude's review
- Review range: `ca9aa6145949c267b433fa8ead7dc158149f0f84...d1e8dd864dfa7f0bfbb8f7e8070b8669b9341a8b`
- Focus first on: `http/csrf.guard.ts` (rule 3.1 branches, guard order), `http/session.guard.ts` (default-deny, `@Public` bypass, request key), `application/session.service.ts` (expiry and slide maths, token never stored or logged)
- Security surfaces touched (A-K): auth/sessions, CSRF (cookie + Fetch-Metadata)
- Documentation consistency check needed: yes — `PLATFORM_CSRF_REJECTED` PROPOSED status; `@CsrfExempt` not yet named in Backend-Conventions
- Commands to re-run: unit `pnpm --filter @chainops/api test`; int `npx vitest run --project integration src/modules/m5-platform/http/session-guard.int.spec.ts`
- Out of scope, don't review: `src/platform/db/database.int.spec.ts` failure (pre-existing)

## Fix round 1
- Previous reviewed SHA: d1e8dd864dfa7f0bfbb8f7e8070b8669b9341a8b; new reviewed SHA: f2ea336. Base unchanged: ca9aa6145949c267b433fa8ead7dc158149f0f84 (fixup autosquashed into the guard commit).
- New reviewed SHA (full): f2ea336fe73eda622739d9a92ff98d537382526a

| Finding | What changed | Files | Test evidence |
|---|---|---|---|
| R116-02 | PUT, PATCH, DELETE without Sec-Fetch-Site/Origin → 403 `PLATFORM_CSRF_REJECTED`; same-origin DELETE → 200. Probe route `@All("change-any")` added. | apps/api/src/modules/m5-platform/http/session-guard.int.spec.ts | "[ADR-019 r3.1] refuses PUT, PATCH and DELETE without Sec-Fetch-Site or Origin" |

- Commands re-run: `npx vitest run --project integration src/modules/m5-platform/http/session-guard.int.spec.ts` (in apps/api) → PASS, 12 tests; eslint on `apps/api/src/modules/m5-platform/http` → PASS; typecheck via pre-commit hook → PASS.
- Not fixed in this round: R116-01 (owner: lead; belongs in the route-enumeration test, T-M5-007 / M1 webhook ticket); R116-03 (closed by review); R116-04 (owner: lead; check in C-037 work).
