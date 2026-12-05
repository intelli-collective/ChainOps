# Claude Review - #117 feat(m5): add idempotency keys table and Idempotency-Key interceptor

## 1. Phase and reviewed revision
- Handoff: docs/reviews/117/handoff.md
- Module / developer / tool: M5 / Dulmina03 / Claude Code (Opus 5.5)
- Review range: f22fc0b1d78ee046e45478016af613be3c3778a9...08ab5ead6b16ecff04f629af3d761ba2c0828741 (branch 117-idempotency-keys-interceptor, PR none)
- Revision check: handoff matches the code (merge-base = stated base; changed files match; only `docs/reviews/117/handoff.md` after the reviewed SHA)
- Reviewer: Claude (Opus 5.5), 2026-12-05
- Skills applied: code-review + security-deployment-review (session surface only) + documentation-consistency

## 2. Overall decision
**PASS WITH WARNINGS** - both acceptance criteria are met and re-verified; the open items are edge cases and lead decisions, none blocking.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R117-01 | Medium | apps/api/src/modules/m5-platform/http/idempotency.interceptor.ts:105 | Every error releases the key. If a handler throws **after** its transaction committed, a retry with the same key runs the command again. R11/BE-12 make this unlikely, and ADR-007 r12 keeps business uniqueness in the DB as the backstop. | Keep it, and let the lead confirm the ASSUMPTION. Alternatively, store 4xx Problem Details with a replay path in `ProblemDetailsFilter` (lead path). | POSSIBLE - needs a handler that fails after commit; none exists yet | Open (owner: lead) |
| R117-02 | Medium | apps/api/src/modules/m5-platform/application/idempotency.service.ts:94 | No test covers the 64 KiB cap path: the body is not stored and the key is released. That path drops replay protection, so it is worth pinning. | Add a unit test with a fake repository: a body over the cap calls `release` and not `complete`. | CONFIRMED (`git grep IDEMPOTENCY_MAX_BODY_BYTES` hits only the service) | Open (owner: M5) |
| R117-03 | Low | apps/api/src/modules/m5-platform/http/idempotency.interceptor.ts:84 | The path is taken from `originalUrl` as sent. `/x` and `/x/` reach the same Express route but give different fingerprints, so the retry gets 422. | Accept: the typed client always sends the same path (API-18). | CONFIRMED by reading | Open (accept) |
| R117-04 | Low | apps/api/src/modules/m5-platform/http/idempotency.interceptor.ts:32 | `"__httpCode__"` duplicates Nest's internal `HTTP_CODE_METADATA`. A Nest rename would silently fall back to 201 in the stored `response_status`. Replay itself is unaffected because the status comes from the route. | Accept for now; note it for the Nest upgrade checklist. | CONFIRMED | Open (accept) |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| AC-T-M5-012-01 same key + same body → same response, one effect | Met | Met | `idempotency.int.spec.ts` "[AC-T-M5-012-01] …one effect" and "…route's own status code", re-run PASS; claim is one atomic `INSERT … ON CONFLICT` (`idempotency-keys.repository.ts:21`) |
| AC-T-M5-012-02 same key + different body → conflict error code | Met | Met | "[AC-T-M5-012-02] …422 PLATFORM_IDEMPOTENCY_KEY_REUSED" and "…different path → 422", re-run PASS; code and status match Error-Codes.md and ADR-007 r8 |
| ADR-007 r12 / API-19 409 while running | (extra) | Met | "[API-19] …409 IN_PROGRESS" |
| Shared-Tables T-12 fields, PK, 24 h | (extra) | Met | migration `0005` vs T-12: all fields, PK `(actor_user_id, key)`, `expires_at` = +24 h; `db:generate` reports no drift |
Not counted as requirements: `IdempotencyStore` (named in T-12, absent from `contracts.d.ts`); API-14's "errors … stored in idempotency records" (a rationale line, not a rule).

## 7. Security observations
- Auth/sessions surface: the actor comes only from `sessionOf(request)`, set by `SessionGuard` (BE-20). No client field picks the user. The interceptor runs after both global guards, so CSRF and 401 refusals happen before any row is written ("anonymous POST with a key → 401" test).
- Keys are scoped per user (PK includes `actor_user_id`; "keys are per user" test), so one user can't replay another user's stored response.
- Stored bodies: ADR-007 says no endpoint returns secrets, and nothing is logged from the body. Store and release failures log only `err` and an event name.
- No permission, signer, sandbox, webhook or deployment code touched. No new route, so R2 is unaffected.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `pnpm --filter @chainops/api test` | PASS (21 / 106) | PASS (21 / 106) |
| `pnpm exec vitest run --project integration src/modules/m5-platform/http/idempotency.int.spec.ts` | PASS (12) | PASS (12, run together with session-guard.int.spec.ts: 24) |
| `pnpm db:generate` (drift probe) | not claimed | PASS - "No schema changes" |
| `pnpm test:int` | FAIL (2 pre-existing in database.int.spec.ts) | not re-run; the pre-existing failure is already recorded in #116 |
- Quality: real PostgreSQL and the real Nest pipeline with the global guards. Tests cover replay, 422, 409, error release, per-user keys, no header, bad key, expired takeover, `@Public` and anonymous requests. Test names carry AC IDs (TST-02). No `.only`/`.skip`; the fixtures use placeholder hashes (TST-07).
- Missing tests: R117-02 (body cap). There is no truly concurrent double-POST test, but the atomic upsert makes the sequential in-progress test a fair proxy.

## 9. Unverified items
- The behaviour when the process crashes mid-request (the key stays `in_progress` → 409 for up to 24 h) is not tested. It is an ASSUMPTION in the handoff §8, and the lead should confirm it alongside T-M5-042.
- Lead decisions pending: `IdempotencyStore` in contracts vs T-12 wording; whether error responses must be replayed (R117-01).
