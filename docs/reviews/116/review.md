# Claude Review - #116 feat(m5): add session guard, secure cookie and CSRF protection

## 1. Phase and reviewed revision
- Handoff: docs/reviews/116/handoff.md
- Module / developer / tool: M5 / Dulmina03 / Claude Code (Opus 5.5)
- Review range: ca9aa6145949c267b433fa8ead7dc158149f0f84...d1e8dd864dfa7f0bfbb8f7e8070b8669b9341a8b (branch 116-session-guard-cookie-csrf, PR https://github.com/intelli-collective/ChainOps/pull/332)
- Revision check: handoff matches the code (SHA exists; merge-base = stated base; 10 changed files match §4; only `docs/reviews/116/handoff.md` after the reviewed SHA)
- Reviewer: Claude (Opus 5.5), 2026-12-05. Note: the same tool and session wrote the code; the module owner's review stays the independent check.
- Skills applied: code-review + security-deployment-review (auth/sessions, CSRF) + documentation-consistency

## 2. Overall decision
**PASS WITH WARNINGS** - all ticket ACs met and re-verified; only Low findings and unverified proxy-path items remain.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R116-01 | Low | apps/api/src/platform/http/csrf-exempt.decorator.ts:9 | `@CsrfExempt` can be put on any route by any module; nothing limits it to the HMAC-checked webhook (ADR-019 r3.3, R-19). A careless use silently removes the CSRF check from a browser route. | Add an allow-list check to the route-enumeration test (T-M5-007 / M1 webhook ticket): `@CsrfExempt` only on the GitHub webhook route. | CONFIRMED (no guard on its use; `git grep CsrfExempt` shows only the decorator and the test) | Open - owner: lead |
| R116-02 | Low | apps/api/src/modules/m5-platform/http/session-guard.int.spec.ts | CSRF behaviour is tested only with POST; PUT, PATCH and DELETE go through the same `SAFE_METHODS` branch but are not covered. | Add one table-driven case over PUT/PATCH/DELETE expecting 403 without headers. | CONFIRMED (test file has POST only) | Open - owner: M5 |
| R116-03 | Low | docs/reviews/116/handoff.md §6 | AC-T-M5-004-02 is marked "Partially met", but the AC text asks only for the user id in a guarded handler, which the test proves. Org scope from the path is extra (T-M5-011). | None needed for this phase; reviewer records it as Met. | CONFIRMED | Closed by review |
| R116-04 | Low | apps/api/src/platform/errors/problem-details.ts (not in diff) | `PLATFORM_CSRF_REJECTED` has no fixed detail sentence, so `detail` is the derived title "Csrf rejected", not the Error-Codes.md user message. Pre-existing table; the web maps codes to messages (C-037). | When the web error display (C-037) lands, confirm it uses the code, or add the sentence to `FIXED_DETAIL` (lead). | POSSIBLE - confirm in C-037 work | Open - owner: lead |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| AC-T-M5-004-01 no cookie → 401 | Met | Met | int test re-run PASS; 401 + `PLATFORM_NOT_AUTHENTICATED` problem+json |
| AC-T-M5-004-01 expired session → 401 | Met | Met | int test (idle and absolute expiry) + unit `session.service.spec.ts` |
| AC-T-M5-004-01 missing CSRF on POST → 403 | Met | Met | int test; also cross-site, foreign Origin, `Origin: null` |
| AC-T-M5-004-02 user id in ctx in a guarded handler | Partially met | Met | "[AC-T-M5-004-02] puts the session's user id in ctx.actor" (see R116-03) |
| ADR-019 r1.1–1.5 | — | Met | 32-byte base64url token, hex SHA-256 stored, 7 d / 30 d, 10-min touch, slide capped at absolute; new token per create; no roles in session |
| ADR-019 r2.1–2.3 | — | Met | cookie unit tests: `__Host-`, HttpOnly, Secure, SameSite=Lax, Path=/, no Domain; `auto` on http drops Secure + prefix |
| ADR-019 r3.1–3.3 | — | Met | `isSameOriginRequest` matches r3.1 exactly; CSRF guard registered before the session guard and applied to `@Public` routes; exemption marker exists |
Not counted as requirements: `PLATFORM_CSRF_REJECTED` is PROPOSED in Error-Codes.md (already in `packages/contracts`, used unchanged); the three ASSUMPTIONs in the handoff §8.

## 7. Security observations
- Auth (default deny): `SessionGuard` is a global `APP_GUARD`; only `@Public` skips it; failure throws `PLATFORM_NOT_AUTHENTICATED`. Session data sits on the request under a module-private `Symbol`, so client input cannot set it. Only the API loads it (`worker.module.ts` does not import `PlatformAccessHttpModule`).
- Tokens: only the SHA-256 hash is stored; malformed tokens are rejected before the DB; `req.headers.cookie` and `res.headers["set-cookie"]` are already redacted (`platform/logging/logger.options.ts:20-21`). The token is not logged anywhere in the diff.
- CSRF: Fetch Metadata first, then exact Origin match against `new URL(CHAINOPS_PUBLIC_URL).origin`; `Origin: null` and missing headers are refused; GET/HEAD/OPTIONS skipped (no state change on GET is a convention, r3.2). Exemption risk → R116-01.
- Boundaries: no contract, shared table, enum or migration change; session classes are provided in the HTTP module and not exported; `platform/http` change is lead path (label `lead-review` set).
- Fixation (r1.5): `createInTx` always makes a fresh token; enforcing a new session at sign-in is T-M5-006.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `npx vitest run --project unit` (apps/api) | PASS 99 | PASS (20 files, 99 tests) |
| `npx vitest run --project integration src/modules/m5-platform/http/session-guard.int.spec.ts` | PASS 11 | PASS (with `src/platform/health`: 12 tests) |
| `pnpm --filter @chainops/api test:int` | FAIL 2 (pre-existing) | not re-run in full; developer's stash comparison in this session shows the same 2 failures without the change |
| CI `gh pr checks 332` | — | PASS: build, lint, typecheck, test-unit, commitlint, commit-hygiene, pr-title, pr-body |
- Coverage and the quality of the tests: good negative coverage (missing, malformed, unknown, idle-expired, absolute-expired token; cross-site, foreign Origin, `null`, `@Public` CSRF, exemption). Time logic uses fake timers. No `.skip`/`.only`; fixtures use placeholders only.
- Missing tests: R116-02 (non-POST methods).

## 9. Unverified items
- The real request path (browser → reverse proxy / Next.js → API) keeps `Origin` and `Sec-Fetch-Site`. If the proxy strips them, every write would get 403. Verify with the first e2e sign-in flow (T-M5-006 / T-M5-015).
- Browser check of `CHAINOPS_COOKIE_SECURE=auto` over `http://localhost` (ADR-019 Verification) — needs sign-in (T-M5-006).
- `database.int.spec.ts` failure on `main` is outside this range; needs its own ticket (lead).

---

## Review round 2 - 2026-12-05
- Previous reviewed SHA: d1e8dd864dfa7f0bfbb8f7e8070b8669b9341a8b; new reviewed SHA: f2ea336fe73eda622739d9a92ff98d537382526a; delta reviewed: `git range-diff ca9aa61..d1e8dd8 ca9aa61..f2ea336` (base unchanged; commit 1 identical, commit 2 differs only in `session-guard.int.spec.ts`)

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R116-01 | Open (Low) | Not fixed - tracked, owner: lead (route-enumeration test, T-M5-007 / M1 webhook ticket) | no change in delta |
| R116-02 | Open (Low) | Fixed and verified | new test "[ADR-019 r3.1] refuses PUT, PATCH and DELETE without Sec-Fetch-Site or Origin" + same-origin DELETE → 200; re-run `npx vitest run --project integration src/modules/m5-platform/http/session-guard.int.spec.ts` → PASS 12 |
| R116-03 | Closed by review | Closed | — |
| R116-04 | Open (Low, POSSIBLE) | Not fixed - tracked, owner: lead (C-037) | no change in delta |

- New findings: none (delta is test-only; no `fixup!` or AI co-author lines in `ca9aa61..HEAD`)
- Decision: **PASS WITH WARNINGS** - all ACs met; R116-01 and R116-04 (Low) and the §9 unverified proxy-path items stay tracked.
