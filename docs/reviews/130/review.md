# Claude Review - #130 feat(m5): add sign-in, sign-out and login rate limiting

## 1. Phase and reviewed revision
- Handoff: docs/reviews/130/handoff.md
- Module / developer / tool: M5 / Dulmina03 / Claude Code (Opus 5.5)
- Review range: f5e6b3cb8db49c8e10e943866b59de99caf0f801...bc7e08aab3f7ddf17ded4e927d6758c8fe207515 (branch 130-sign-in-out-rate-limiting, PR none)
- Revision check: handoff matches the code (merge-base = stated base; 19 changed files match §4; only `docs/reviews/130/handoff.md` after the reviewed SHA; no co-author trailers; every commit has `Refs #130`)
- Reviewer: Claude (Opus 5.5), 2026-12-05
- Skills applied: code-review + security-deployment-review (auth, sessions, rate limiting) + documentation-consistency

## 2. Overall decision
**PASS WITH WARNINGS** - all three acceptance criteria are met and re-verified; the open items are one owner decision on R2 for `/auth/me` and small edge cases.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R130-01 | Medium | apps/api/src/modules/m5-platform/http/sign-in.controller.ts:99 | `GET /auth/me` has neither `@Requires` nor `@Public`, which root rule R2 forbids. It is protected by the global SessionGuard (401 without a session, tested), but no `@Requires` decorator exists yet, and `account.self` (row 34) requires a verified e-mail (K2), so using it would hide `/me` from unverified users. A future route-enumeration test (R-21) will flag this route. | Owner + lead decide: (a) `@Requires('account.self')` with a K2 exception for `/me`, or (b) a documented "session-only" marker; record the decision in Permission-Catalogue. | CONFIRMED | Open (owner: M5 + lead) |
| R130-02 | Low | apps/api/src/modules/m5-platform/application/sign-in.service.ts:64 | A wrong password for an **existing** account adds 1–2 UPDATEs after the argon2 run; an unknown e-mail adds none. The body is identical, but the extra milliseconds are a weak timing signal for account existence. ADR-019 already accepts that sign-up reveals existing e-mails (residual risk), so the impact is small. | Optional: accept as residual, or do the failure write without awaiting it before answering (needs care with errors). | POSSIBLE - measure p50 latency of both paths over ~200 requests | Open (accept or follow-up) |
| R130-03 | Low | apps/api/src/modules/m5-platform/application/password-hashing.ts:53 | The decoy hash is made lazily, so the first unknown-e-mail or locked attempt per process costs two argon2 runs (hash + verify). A one-off timing outlier. | Optional: warm it at module init (`onModuleInit`). | CONFIRMED | Open (accept or follow-up) |
| R130-04 | Low | apps/api/src/modules/m5-platform/application/sign-in.service.ts:80 | Re-hash and profile read run after the session commits. If `updatePasswordHash` throws, the client gets 500 without a cookie while a session row exists (orphaned until `m5.cleanup-sessions`). Recorded in handoff §8. | Catch and log the re-hash failure (no hash in the log) and continue; the next sign-in retries. | CONFIRMED by reading | Open (accept or follow-up) |
| R130-05 | Low | apps/api/src/modules/m5-platform/platform-access.http.module.ts:31 | `ThrottlerModule.forRoot` lives in the M5 module. When the lead adds the global 300/min throttler (ADR-007 r13), two `forRoot` registrations would each provide the storage and options tokens. | When the global throttler lands, move `forRoot` to platform wiring with both `default` and `auth` throttlers; M5 keeps only `@Throttle`/guard. Note it on that ticket. | POSSIBLE - depends on how the platform ticket registers it | Open (owner: lead) |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Wrong password → generic error (no user enumeration) | Met | Met | `sign-in.int.spec.ts` "[AC-T-M5-006-01] wrong password and unknown e-mail…": same 401 body apart from `correlationId`; locked account also `M5_WRONG_CREDENTIALS` (int lock test, service spec) |
| Limit hit → 429 code | Met | Met | int "[AC-T-M5-006-01] the 11th sign-in…": 429, `PLATFORM_RATE_LIMITED`, `Retry-After` > 0, problem+json |
| Sign-out revokes the session | Met | Met | int "[AC-T-M5-006-02] …": row deleted by token hash, cookie `Max-Age=0`, old cookie → 401 |
| ADR-019 r5.2 lockout (scope) | Met | Met | `sign-in.rules.spec.ts` 1/2/4/8/15 min and no permanent lock; int lock + recovery |
| ADR-019 r5.5 sign-up throttling (R129-02) | Met | Met | int "[ADR-019 r5.5] sign-up has its own per-IP limit" |
| FR-M5-003/026/027, M5.2.F02 "does not expose organizations" | Met | Met | `/me` returns `{ id, fullName, email, emailVerifiedAt }` only (int test asserts exact keys) |
Not counted as requirements (proposals or open questions): `trust proxy` hop (r5.4, deferred to T-P-029); sign-up limit value; `/auth/me` shape.

## 7. Security observations
- Authentication: argon2 verify on every path, including the decoy, so cost is uniform; malformed stored hash → mismatch, not 500. Lock attempts neither verify the real hash nor extend the lock; never permanent (r5.2). Message exactly "Wrong email or password." (r5.3, Error-Codes).
- Sessions: new random token per sign-in (r1.5, tested); only the SHA-256 is stored; sign-out deletes by hash and always clears the cookie; CSRF guard runs before the throttler and refuses cross-site sign-in/sign-out (tested).
- Rate limiting: per-route guard after the global CSRF/session guards; separate buckets per handler (key = class + handler + IP). The `trust proxy` gap is documented and harmless while there is no proxy; it **must** be closed with T-P-029, otherwise all proxied clients share one bucket (a 10/min sign-in limit for everyone).
- Secrets in logs/responses: no password or hash in responses (tested); `updatePasswordHash` drops the error cause like `insert`. Fixtures use `<TEST_PASSWORD>1`.
- No permission (`can()`) changes, no contract, shared-table, enum or error-code changes.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `pnpm --filter @chainops/api test` (unit) | PASS 254 | PASS (27 files, 254 tests) |
| int: sign-in + sign-up specs | PASS 21 | PASS (with session-guard spec: 3 files, 33 tests) |
| `pnpm lint` / `pnpm typecheck` | PASS | not re-run (commit hooks ran typecheck on both commits) |
| full int suite | FAIL 2 (#87, pre-existing) | not re-run |
- Coverage and the quality of the tests: good negative coverage (unknown e-mail, wrong password, lock, during-lock right password, recovery, cross-site, no cookie, anonymous `/me`). Tests would fail without the change (endpoints are new).
- Missing tests: none blocking. Optional: timing comparison (R130-02); throttler behind a proxy (with T-P-029).

## 9. Unverified items
- Timing equality between existing and unknown accounts: by design only; verify with a latency sample (R130-02).
- The #87 `database.int.spec.ts` failures being pre-existing: taken from the handoff (developer ran it on `main`); verify with CI on `main`.
