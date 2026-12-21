# Claude Review - #187 feat(m5): accept an invitation

## 1. Phase and reviewed revision
- Handoff: docs/reviews/187/handoff.md
- Module / developer / tool: M5 / Fazreen Fathima / Claude Code
- Review range: `6c63af8f...81bdde9f` (branch `187-accept-organization-invitation`, PR https://github.com/intelli-collective/ChainOps/pull/506)
- Revision check: handoff matches the code. Base SHA and changed files agree; the only change after `81bdde9f` is `docs/reviews/187/handoff.md`. No AI co-author trailers, no `.skip` / `.only` added.
- Reviewer: Claude (Claude Sonnet 5.5), 2026-12-21
- **Independence limit:** this review ran in the same session that wrote the code, so it is not an independent second reading.
- Skills applied: code-review + security-deployment-review (A, B, J, K) + documentation-consistency

## 2. Overall decision
**PASS WITH WARNINGS** - every acceptance criterion is met and there is no Critical or High finding; two Medium and seven Low findings are open.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R187-01 | Medium | apps/web/src/features/m5-platform/auth/auth.ts:92 | `safeReturnPath` throws on a malformed value (`//[`, `//%`, `//a:99999999`). `/sign-in?returnTo=%2F%2F%5B` and `/sign-up?returnTo=%2F%2F%25` answer HTTP 500 (`ERR_INVALID_URL`) on a built server, so a crafted or mangled link breaks sign-in. New in this change. | Return `undefined` when `new URL` throws; add these values to `auth.spec.mjs`. Owner: Fazreen | CONFIRMED | Open |
| R187-02 | Medium | apps/api/src/modules/m5-platform/application/accept-invitation.service.ts:86 | An unverified account can accept. ADR-019 r9.3 says it can do nothing except resend verification and sign out; Permission-Catalogue row 35 lists only K1. Also, with verification required, the organization page needs a verified e-mail, so accept would not end on a usable organization. | Lead decides and the ADR or catalogue is aligned. Owner: lead | CONFIRMED | Open |
| R187-03 | Low | apps/web/src/features/m5-platform/invitations/accept-screen.tsx:47 | "Open your organizations" swallows every error; when the lookup fails for a reason other than 401 the button does nothing. | Show the error on the screen. Owner: Fazreen | CONFIRMED (trace) | Open |
| R187-04 | Low | apps/api/src/modules/m5-platform/http/accept-invitation.schema.ts:6 | A link token over 512 characters gets a validation error, which the screen shows as a temporary failure with "Try again", not as an invalid link. | Treat it as `M5_INVITATION_NOT_FOUND` on the screen. Owner: Fazreen | CONFIRMED (trace) | Open |
| R187-05 | Low | apps/web/src/features/m5-platform/invitations/accept-screen.tsx:42 | "Sign out and use another account" navigates inside the app. The auth feature relies on sign-out being a full page load so no cached data outlives the account (`auth/use-me.ts`), and the query provider is in the root layout. No stale data is reachable through today's links. | Navigate with a full page load, as `performSignOut` does. Owner: Fazreen | CONFIRMED (convention) | Open |
| R187-06 | Low | apps/api/src/modules/m5-platform/application/accept-invitation.service.ts:130 | For someone already a member, the audit event records the invited role although their role did not change. | Note it for the audit reader, or confirm the field means "invited role". Owner: M5 | CONFIRMED | Open |
| R187-07 | Low | apps/api/src/modules/m5-platform/application/accept-invitation.service.ts:95 | Accept locks the invitation, then voids tokens. A retried e-mail job locks a token row, then needs a key lock on the invitation (foreign key). The two can deadlock and one fails. Resend and revoke from #167 share this order. | Lock the invitation first in the e-mail job too. Owner: M5 | POSSIBLE (confirm with a two-connection test) | Open |
| R187-08 | Low | apps/web/src/features/m5-platform/invitations/accept-screen.tsx | No repo test covers the screen's click wiring, the forms keeping `returnTo`, a deleted organization on preview or accept, accept by an unverified account, or the 429 on the new routes. | Add the tests, or an e2e spec for the flow. Owner: Fazreen | CONFIRMED | Open |
| R187-09 | Low | apps/api/src/modules/m5-platform/application/sign-up.service.ts | In `invite` mode, any signed-in user can create an organization, invite an address and use the copyable link to register it. This follows ADR-019 r8.1 but weakens "invite only" as a limit on who gets accounts. | Lead accepts, or limits who can create organizations on hosted. Owner: lead | CONFIRMED (trace) | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Signed out, sign up, accept: organization opens | Met | Met | `accept-invitation.int.spec.ts` (re-run), auth and accept specs; full browser path reported only, see section 9 |
| Open the link again: one membership | Met | Met | int "accepting twice" and "two accepts at the same moment" (re-run) |
| Another signed-in e-mail: refused | Met | Met | int "another signed-in e-mail is refused" (re-run) |
| Expired or revoked link: clear message | Met | Met | int expired and revoked cases; `accept-screens.spec.mjs` |
| FR-M5-057 one e-mail, one role | not listed | Met | membership gets the invitation's role |
| FR-M5-058 existing users sign in; new users create an account | not listed | Met | `returnTo` flow and invite-mode sign-up |
| FR-M5-059 no access before acceptance | not listed | Met | only `accept` inserts the membership |
| Kaveesha screen check | Not verified | Not verified | process gate, before merge |
| Non-author test run (DoD A19) | Not verified | Not verified | process gate, before the ticket is done |

Not counted as requirements (proposals or open questions): DEC-M5-006 wording in `docs/requirements/` still says invitation expiry and matching are open; ADR-027 r2 and ADR-019 r9.4 settle them.

## 7. Security observations
- A: invite-mode sign-up needs a live token and the matching e-mail; the password policy and throttle still apply (R187-02, R187-09).
- B: accept takes the organization from the invitation the token names, never from the request; queries after that are organization-scoped. The lock, then fresh read, order holds against a second accept, revoke and resend.
- J: only token hashes are stored; audit details carry no token; API calls send it in the body. The token is in the page URL, so web or proxy access logs can record it (stated in the handoff).
- K: repeat and concurrent accepts give one membership and one audit event (R187-07).
- Return path: `//host`, `/\host`, tab tricks and `/..//host` are refused; no open redirect found (R187-01 is a crash, not a redirect).

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `pnpm --filter @chainops/api exec vitest run src/modules/m5-platform` | part of a PASS run | PASS (60 files, 704 tests) |
| `node --test` auth and accept specs | part of a PASS run | PASS (21 tests) |
| CI on PR head `1eda1de2`: unit, integration, e2e, typecheck, lint, build, OpenAPI drift | n/a | PASS (`gh pr checks 506`) |
| Local Windows failures listed in handoff section 7 | FAIL | not re-run; CI passes on Linux |

- Coverage and the quality of the tests: coverage not measured. API tests cover the refusals and the concurrency case against a real database. Web tests cover pure rules and static renders, not interaction.
- Missing tests: see R187-01 and R187-08.

## 9. Unverified items
- Browser run of the four steps (13 checks): reported only; the script is not in the repo and was not re-run for this review. An e2e spec would verify it.
- Behaviour with `CHAINOPS_EMAIL_VERIFICATION=required`: not run.
- The e-mailed link (kind `email`) was not accepted end to end; it takes the same lookup as the copyable link.
