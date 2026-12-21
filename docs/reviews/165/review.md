# Claude Review - #165 feat(m5): verify my email address

## 1. Phase and reviewed revision
- Handoff: docs/reviews/165/handoff.md
- Module / developer / tool: M5 / Fazreen Fathima / Claude Code
- Review range: caba7954331bcf4f36dee386d1a8be6b0019f478...c69cf6023963e77fccd7881e89e1729b9b7d0658 (branch 165-verify-email-address, PR https://github.com/intelli-collective/ChainOps/pull/511, draft)
- Revision check: handoff matches the code (base is the merge base, 36 changed files match, only the handoff follows the reviewed SHA, no AI co-author trailers)
- Reviewer: Claude (Claude Sonnet 5.5), 2026-12-21
- Skills applied: code-review + security-deployment-review + documentation-consistency

## 2. Overall decision
**PASS WITH WARNINGS** - the ticket's test steps work on a running stack and CI is green; six Low findings and three owner decisions remain.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R165-01 | Low | apps/api/src/modules/m5-platform/application/email-verification.service.ts:84-91; infra/email-verification-token.store.ts:23-38 | Lock order is reversed. `verify` locks the token row then the user row; the send-email job locks the user row then the open token rows. A click on the older link while a resend or retry job runs can deadlock. Replaying the statement order in PostgreSQL 18 gave `deadlock detected` in `verify` (a 500 for the user; the job then voided the link). The window is a few milliseconds. | In `verify`, find the token's user, lock that user row (`lockProfileInTx`), then consume. | CONFIRMED (SQL replay) | Open (owner: Fazreen) |
| R165-02 | Low | apps/api/src/modules/m5-platform/application/orgs.service.ts:114 | With verification `required`, `GET /api/v1/orgs` still answers an unverified account. ADR-019 r9.3 allows only resend and sign-out. It returns only the caller's own memberships, which an unverified account can have only through invitation acceptance or a mode change. The sign-in redirect needs this route. | Lead decides: record the exception, or gate it and change the redirect. | CONFIRMED (code) | Open (owner: lead) |
| R165-03 | Low | apps/api/src/modules/m5-platform/http/email-verification.controller.ts:38-41 | Resend is limited per IP only. Someone who signs up with another person's address can send it 10 e-mails a minute per IP, and can use up a hosted provider's daily cap. ADR-019 r5.5 does not ask for a per-account limit. | Add a per-account cooldown before a hosted provider is configured. | CONFIRMED (no per-account limit) | Open (owner: Fazreen) |
| R165-04 | Low | apps/web/src/features/m5-platform/auth/verify-email-screen.tsx:28-29 | Signed out on a dead link, "Send a new link" sends nothing: it redirects to sign-in with the dead token in `returnTo`. After sign-in the page shows "Link not valid" again and the button must be pressed a second time. | Also remove the token from the address when the result is `invalid`. | CONFIRMED (browser) | Open (owner: Fazreen) |
| R165-05 | Low | apps/api/src/modules/m5-platform/domain/email-templates.ts:74; apps/web/src/features/m5-platform/auth/verify-email-view.tsx | The page posts the token on load, and the e-mail does not say what to do if the reader did not sign up. A person whose address someone else registered verifies that account by opening the link, and the other person knows its password. The template is unchanged, but the e-mail is first sent by this PR. | Add "If you did not create this account, ignore this e-mail." as the reset e-mail does. An owner can also decide to require a click or a session. | CONFIRMED (behaviour); the risk level is the owner's call | Open (owner: Fazreen; lead for the design) |
| R165-06 | Low | apps/web/src/features/m5-platform/auth/verify-email-view.tsx:71; application/email-verification.service.ts:69 | With verification `off`, opening `/verify-email` by hand says "Open the link we sent to ..." (none was sent), and resend answers `not_needed`, which the page words as "already confirmed". | Return a separate status for `off`, or use neutral wording. | CONFIRMED (code) | Open (owner: Fazreen) |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| Sign up, open the logged link: verified | Met (not run in a browser) | Met | Reviewer run: web, API, worker, PostgreSQL, headless Edge; link taken from the worker log; one POST; token removed from the address |
| Same link again is refused | Met | Met | Same run: "Link not valid"; `[AC-165-02]` |
| Resend: new link works, old does not | Met | Met | Same run, resend pressed on the page; `[AC-165-03]` |
| Expired or used token gives the documented error | Met | Met | `[#165] an expired or unknown token`, `[AC-165-02]` |
| Unverified behaviour per ADR-019 r9 | Partially met | Met for what this ticket owns, with two exceptions (see note) | Browser: organization creation refused with the message and a working link; `[ADR-019 r9.3]` tests; K2 in `permissions.policy.ts` |

Note on the last row: invitation acceptance by an unverified account follows Permission-Catalogue row 35 (K1 only), which disagrees with ADR-019 r9.3. That is a CONFLICT for the lead (R187-02) and this PR does not change it. `GET /orgs` is R165-02. If the lead reads r9.3 strictly for this ticket, this row is Not met.

Not counted as requirements (proposals or open questions): 24 h token life and retry-invalidates (PROPOSED in ADR-019); the all-zero `orgId`.

## 7. Security observations
Surfaces checked: A (auth and e-mail tokens), B (authorization), J (secrets and logging), K (retries and duplicates).

- Token: 32 random bytes, SHA-256 hash stored, single use enforced by one `UPDATE`, older tokens voided under the user row lock. The job payload holds IDs only.
- Routes: both are POSTs under the CSRF guard and throttled; `resend` needs a session and acts only on that session's account.
- Permission bypass: the other session routes of M1 to M5 reach the permission service, where K2 applies. `POST /orgs` was the state-changing exception and is now refused. Remaining: `GET /orgs` (R165-02), invitation acceptance (R187-02), and `GET /auth/me`, resend and sign-out, which are needed.
- All-zero `orgId`: `system.email.send` has lifecycle `none`, so `forJob` looks up no organization. No other consumer of this queue reads it, apart from payload validation.
- Sign-up transaction: the account and the job use one `tx`. On a duplicate e-mail the aborted transaction rolls back and the 409 is still returned (`sign-up.int.spec.ts` passes).
- Send-email job, verify and resend: two jobs serialise on the user row; a retry voids the previous token; a verified account is skipped. The one ordering defect is R165-01.
- Screen: the link is posted once under React StrictMode; no remount or redirect after `replaceState`; the generic client redirects to sign-in on 401.
- The token is in the page URL, so web access logs can record it (already listed in the handoff).

Decisions needed (lead):
1. All-zero `orgId`: ratify the sentinel or make `orgId` optional. Password reset will need the same answer.
2. R187-02: ADR-019 r9.3 against Permission-Catalogue row 35.
3. Whether an unverified account may list its organizations (R165-02).

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `vitest run --project integration` for `email-verification`, `sign-up`, `accept-invitation`, `cleanup`, `send-email`, `orgs`, `app-wiring`, `worker-wiring` (with the two longer timeouts) | PASS (ticket specs) | PASS - 8 files, 70 tests |
| `node --test` for `verify-email.spec.mjs`, `orgs.spec.mjs` | within web PASS | PASS - 11 tests |
| `node --test` for `verify-email-screens`, `verify-email-dom`, `orgs-screens`, `public-pages` | within web PASS | PASS - 13 tests |
| `tsc` build of contracts, api-client, api | typecheck PASS | PASS |
| Full-stack browser check of the three test steps (not part of the repo) | NOT RUN | PASS |
| Full API unit and integration, `pnpm test`, `pnpm test:e2e` | FAIL (Windows) / NOT RUN | not re-run; CI on e462ee93 passes `test-unit`, `test-integration`, `e2e` |

CI on the branch head also passes `build`, `typecheck`, `lint`, `migrations-check`, `openapi-drift`, `contract-names` and commit and PR hygiene.

- Coverage and the quality of the tests: coverage not collected. The API tests use a real database and the real pipeline and cover reuse, expiry, resend, CSRF, throttling and all three modes.
- Missing tests: the organization form's verify link on `M5_EMAIL_NOT_VERIFIED`; no user row when queuing the job fails at sign-up; `verify` running alongside the job (R165-01); Continue and signed-out behaviour on the screen.

## 9. Unverified items
- DoD A19: a non-author has not recorded a run of the test steps on the issue or PR. This review does not replace it.
- Kaveesha's screen check (ticket note): pending. The reviewer checked page text and navigation in headless Edge with `next dev`, not visual design, and not Firefox or Safari.
- SMTP delivery and the hosted profile: not run.
- Migration number 0034 collides with PR #507, which is still open: whichever merges second regenerates.
- The reviewer's local Node is 24.22.1 (the project asks for 24.23.0); CI covers the pinned version.
