# Claude Review - #166 reset a forgotten password

## 1. Phase and reviewed revision
- Handoff: docs/reviews/166/handoff.md
- Module / developer / tool: M5 / Fazreen Fathima / Claude Code (Claude Sonnet 5.5)
- Review range: 8c71b38329ed0ad8678042215bc1588c09d2a526...98716113c092d84359a2c71089fdf1b920a60766 (branch 166-reset-forgotten-password, PR https://github.com/intelli-collective/ChainOps/pull/519)
- Revision check: handoff matches the code. Base is the merge-base with `origin/main`; the changed-file list matches; the only change after the reviewed SHA is the handoff file; no AI trailers; all six commits are Conventional with `Refs #166`.
- Reviewer: Claude (Sonnet 5.5), 2026-12-22. This is the same tool and session that wrote the code, so the review is not independent of the author's assumptions.
- Skills applied: code-review, security-deployment-review (auth, sessions, public routes, tokens), documentation-consistency (ADR-019 rule 6, T-03, Error-Codes, Jobs-and-Events)

## 2. Overall decision
**PASS WITH WARNINGS** - no Critical or High finding; the main path and every acceptance criterion are covered by passing tests; one Medium finding (the per-account limit does not bound queued e-mails) and three Low items remain.
Blocking items: none. CI on PR 519 was still pending at review time.

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R166-01 | Medium | application/password-reset.service.ts:49 | The one-e-mail-per-minute limit reads `password_reset_tokens.created_at`, but the job makes the token only when it runs. Requests that arrive before the job runs all pass the check and each queues a job. Test `[AC-M5.2.F03-09]` hides this: it delivers the job before the second request (http/password-reset.int.spec.ts:265). Only the per-IP limit (10/min) bounds e-mails to one victim. | Record the request itself (a `requested_at` column, or a pg-boss singleton key per user if `QueueService.sendInTx` supports one) and test two requests with no job run between them. Needs lead input: schema or queue option. Same family as R165-03. | CONFIRMED (code and test read) | Open |
| R166-02 | Low | application/password-reset.service.ts:77 | `confirm` runs argon2 before it knows the token exists, so any anonymous caller makes the server do a hash per request. Bounded by 10/min per IP, but behind the reverse proxy all clients share one bucket until `trust proxy` is set (see auth-throttler.guard.ts header). | Look the token hash up first (cheap read, outside the transaction) and hash only when it is live, or accept it as for sign-up. | CONFIRMED | Open |
| R166-03 | Low | http/password-reset.int.spec.ts:280 | The throttle test covers `forgot-password` only; `reset-password` has the same decorator but no test. No test that `PasswordResetTokenStore.prepareInTx` returns null for a deleted user. | Add both cases. | CONFIRMED | Open |
| R166-04 | Low | apps/web/src/features/m5-platform/auth/password-reset-view.tsx | Figma 6290:43858 and 6290:43872 show a centered card under the public header; the screens use the split sign-in layout. The new-password, invalid and done states have no frame. The handoff discloses both. | Owner or designer confirms the layout choice. | CONFIRMED (screenshots compared) | Open, needs owner decision |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| Same message for a known and an unknown e-mail | Met (tests only) | Met | `[AC-M5.2.F03-01]`, `-17`, `-22`; route returns 204 either way; re-run PASS |
| New password signs in, old one fails | Met (tests only) | Met | `[AC-M5.2.F03-02]` |
| A browser signed in before is signed out | Met (tests only) | Met | `[AC-M5.2.F03-03]`: both cookies get 401, session rows gone |
| Used or expired link refused | Met (tests only) | Met | `[AC-M5.2.F03-04]`, `-05`, `-06`, `-08` (two parallel confirms: one 204, one 400) |
| [#166] single use, expiring, sessions revoked | Met | Met | `consumeInTx` is one UPDATE with used/invalidated/expiry conditions; account row locked first |
| [#186] Match Figma; invalid, expired, used states shown | Partly | Met for the states; layout not verified | Request and inbox content match; see R166-04 |
| [#406] dead tokens deleted, live kept, both kinds | Met (tests only) | Met | `[AC-T-M5-042-01]` int: only `live-token` and `live-reset` remain |
| [#406] delivered twice; refused actor | Met (tests only) | Met | `[AC-T-M5-042-02]`, `-03` int; `forJob` runs before either delete |
| DoD A19: a non-author ran the ticket's test steps | Not done | Not verified | PR body says pending. Claude's review does not replace it |

Not counted as requirements (proposals or open questions): 30 minute expiry (PROPOSED in ADR-019 r6.1); the one-per-minute number; R165-02 all-zero org id; clearing the lockout on reset.

## 7. Security observations
Surfaces checked: sessions and password storage; public routes; token handling; user enumeration; transaction and lock order.
- Both routes carry `@Public(reason)`, the CSRF guard (global) and the per-IP throttle. No route lets one account act on another.
- Token: only the SHA-256 is stored; the job payload carries IDs only (asserted in `[AC-M5.2.F03-02]`); the request log paths do not print it. The console transport writes the link to the worker log by design (ADR-019 r7.1).
- Confirm order is user-row lock, then token consume, then password update, then session delete, in one transaction; it matches the send-email job's lock order, so no deadlock. Password hash failures are re-thrown without the hash (`updatePasswordHash`).
- Policy is checked before the token is touched, so a weak password does not burn the link (tested).
- Enumeration: the response body and status match for known and unknown addresses. The unknown path skips the queue write, so a timing difference is possible (disclosed in the handoff, not measured).
- Findings: R166-01 (e-mail volume), R166-02 (anonymous hashing cost).

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `pnpm typecheck` | PASS | PASS (7/7, run at the reviewed SHA before the handoff) |
| `pnpm lint` | FAIL, only `apps/web/next-env.d.ts` | same result; file is not in the diff |
| `vitest run --project unit m5-platform` | PASS 347 | PASS 347 |
| web auth specs | PASS 61 | PASS 61 |
| `vitest run --project integration password-reset cleanup.service` | NOT RUN (Docker down) | PASS, 2 files, 17 tests (Docker running) |
- Coverage: UNAVAILABLE. Tests are named with AC IDs, use real PostgreSQL for the HTTP and cleanup paths, and cover the negative cases (unknown, expired, used, replaced, weak password, parallel confirm, refused actor).
- Missing tests: see R166-01 (two requests with no job between), R166-03.

## 9. Unverified items
- CI on PR 519: pending when reviewed; check `gh pr checks 519`.
- A non-author run of the four test steps in a browser (DoD A19); no browser check was done by the author or by this review.
- Layout against Figma (R166-04) and the timing difference on the unknown-address path.
- Whole API suite and the full web test script were not run.
