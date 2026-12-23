# Review Handoff - #152 feat(m5): invite-only sign-up when hosted

## 1. Phase
- Ticket: #152 / P-65 (TM19, absorbs #78) - size L
- Module: M5 Platform & Access
- Developer: Fazreen Fathima
- Development tool: Claude Code (Sonnet 5.5)
- Date: 2026-12-23

## 2. Objective
Hosted sign-up tells a visitor that an invitation is needed (or that sign-up is closed) before they fill the form. Record argon2 hash time for #78.

## 3. Implemented
- Already on main from #129/#130 (not changed): `CHAINOPS_SIGNUP_MODE` (hosted default `invite`), refusal `M5_SIGNUP_INVITE_REQUIRED` / `M5_SIGNUP_CLOSED`, invited-email check, 10/min per IP on sign-up (429 + Retry-After).
- New: `GET /api/v1/auth/sign-up-options` returns `{ mode }` (public, throttled like sign-up).
- Sign-up screen reads the mode: `closed` shows the closed state; `invite` without an invitation link shows "Invitation needed"; with `returnTo=/invitations/accept?token=...` the normal form. A failed lookup keeps the form; the server still refuses.
- `M5_SIGNUP_CLOSED` message added to the web message table.
- `apps/api/scripts/measure-argon2.mjs` for #78.

## 4. Changed files
See `git diff --name-status 9825ffd256e204ef1ed0e311d17cf208d83b6e72...e47d8796dabd0256305296041ee5428bd6d1dd71`. Generated: apps/api/openapi.json, packages/api-client/src/schema.ts.

## 5. Approved references
- ADR-019 r4, r8.1, r5.5; Error-Codes.md (`M5_SIGNUP_CLOSED`, `M5_SIGNUP_INVITE_REQUIRED`); Figma 6290:39780 (no own frame for the closed state, Kaveesha checks).

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Hosted, no invitation: refused with a clear message | Met | API: sign-up.service.spec.ts, accept-invitation.int.spec.ts (existing); screen: `signUpView` test `[#152]` |
| With an invitation it works | Met | existing service + int tests; form shown when a token is in `returnTo` |
| Many quick tries: limit message | Met | sign-in.int.spec.ts "sign-up has its own per-IP limit"; 429 notice in auth-screens.spec.mjs |
| [#78] <= ~0.5 s per hash recorded | PARTIAL | Dev machine only: median 24 ms, p95 39 ms (20 runs). NOT measured on the hosted server; must be run there. |

## 7. Verification
| Command | Scope | Result |
|---|---|---|
| `pnpm exec vitest run src/modules/m5-platform/application/sign-up.service.spec.ts` (apps/api) | unit | PASS 11 |
| `pnpm exec vitest run --project integration .../sign-up.int.spec.ts .../sign-in.int.spec.ts` (apps/api) | int, real PostgreSQL | PASS 22 |
| `node --import ./src/components/register-test-modules.mjs --test src/features/m5-platform/auth/auth-screens.spec.mjs src/features/m5-platform/auth/auth.spec.mjs` (apps/web) | web | PASS 24 |
| `pnpm typecheck` | all | PASS |
| `pnpm lint` | all | FAIL only on `lint:root`: Prettier warns on git-ignored apps/web/next-env.d.ts, not in this diff |
- Not run: full `pnpm test`, `pnpm test:int`, `pnpm test:e2e`; no browser check of the new states; no int test that hits `sign-up-options` in `invite` mode (only `open`).

## 8. Known limitations
- Sign-up limit stays 10/min per IP (existing ASSUMPTION); the owner has not confirmed it for hosted.
- Behind the reverse proxy all clients share one IP bucket until `trust proxy` is set (Caddy ticket).
- The mode is not a secret, but the route lets anyone learn it; accepted.
- #78: hosted-server timing still to do; no parameter change proposed.
- No dom test for the closed / invitation-needed render (only the pure `signUpView`).

## 9. Git
- Base branch: main; base SHA: 9825ffd256e204ef1ed0e311d17cf208d83b6e72
- Branch: 152-invite-only-sign-up; reviewed SHA: e47d8796dabd0256305296041ee5428bd6d1dd71
- Working tree at handoff: clean (before this file)

## 10. Instructions for Claude's review
- Range: `9825ffd256e204ef1ed0e311d17cf208d83b6e72...e47d8796dabd0256305296041ee5428bd6d1dd71`
- Focus: sign-up.controller.ts (new public route), sign-up-form.tsx / auth.ts (`signUpView`), that no refusal depends on the client.
- Security surfaces touched: public auth route, sign-up gating (no signer, sandbox, secrets).
- Out of scope: openapi.json and api-client schema (generated).

## 11. Fix round 1 (after docs/reviews/152/review.md, round 1)
- New reviewed SHA: ff4465ce3236028489f40a12c639170ec2692f3e (delta: e47d8796..ff4465ce, code only)
- R152-01 (High) fixed: `measure-argon2.mjs` imports `performance` from `node:perf_hooks`. The lint row in section 7 was wrong: CI `lint` failed on this file, not on `next-env.d.ts`.
- R152-02 (High) NOT fixed: needs the owner to run `node apps/api/scripts/measure-argon2.mjs 20` on the hosted server.
- R152-03 fixed: `sign-up-dom.spec.mjs` (6 tests: loading, invite without and with a link, closed, open, failed lookup). Also wired `auth.spec.mjs`, `auth-screens.spec.mjs` and the new spec into the apps/web `test` script; the first two were not run by `pnpm test` before.
- R152-04 fixed: the screen shows "Checking sign-up…" until the lookup settles; a failed lookup shows the form. `SignUpForm` takes an optional `initialMode` (skips the lookup; used by the static render tests).
- R152-05 recorded as an ASSUMPTION comment on `signUpOptions` (limit kept; drop it if too noisy behind the proxy).
- R152-06 fixed: integration tests for the three modes and for the 11th call returning 429.
- R152-08 fixed: test names use `[#152]`. R152-07 (response schema in openapi) left open, Low.
- Re-run: eslint on changed files clean; `pnpm typecheck` PASS; sign-up.service.spec 11 PASS; sign-up + sign-in integration 25 PASS; web auth specs 16 + 27 PASS. `pnpm --filter @chainops/web test` stops at `[#91] drift check` (token CSS), which also fails on a clean tree here, so the second half of the script was run by hand.

## 12. Fix round 2
- New reviewed SHA: e91e2da7861fbbd0942a161dcddfc271d0c411ba (delta: ff4465ce..e91e2da7861fbbd0942a161dcddfc271d0c411ba, code only)
- R152-09 fixed: the component doc comment is back above `SignUpForm`.
- R152-10 fixed: after 5 s without an answer the form is shown. The first answer wins, so a late reply does not swap the screen while someone types. Two new DOM tests (timeout, late answer). `lookupTimeoutMs` is a prop for tests only.
- Re-run: eslint and `tsc --noEmit` in apps/web clean; `sign-up-dom.spec.mjs` 8 PASS; `auth-screens.spec.mjs` 8 PASS.
- Still open: R152-02 (server hash time), R152-05, R152-07.

## 13. Non-author test (DoD A19)
- Tested by Dulmina03 on branch 152-invite-only-sign-up (local api, worker, web, Docker infra); report on PR #535.
- Steps 1-5 PASS: no invitation (403 `M5_SIGNUP_INVITE_REQUIRED`, "Invitation needed", no form); with an invitation (form shows, account created, returns to the accept page, other e-mail refused); rate limit (11th request in a minute is 429); closed (also with an invitation link); open (regression). Step 6 (slow lookup, optional) not recorded.
- Notes for the next tester:
  - `pnpm db:seed:demo` refuses any mode except `open`: seed first, then set `invite` and restart the api.
  - A direct API call to `POST /api/v1/auth/sign-up` needs the header `Sec-Fetch-Site: same-origin` (CSRF guard) and the body fields `fullName` and `termsAccepted`.
- Still open: R152-02 (hash time on the hosted server), Kaveesha's Figma check of the two new states, R152-05, R152-07.
- Note: the branch was rebased onto main after this review (head 84388199); the SHAs in sections 9-12 refer to the commits before the rebase. Use the PR diff.

