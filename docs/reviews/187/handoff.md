# Review Handoff - #187 feat(m5): accept an invitation

## 1. Phase
- Ticket: #187 / P-05 - accept an invitation
- Module: M5 Platform & Access
- Developer: Fazreen Fathima
- Development tool: Claude Code (Claude Sonnet 5.5)
- Date: 2026-12-21

## 2. Objective
An invited person joins the organization with the role they were given, through sign-up or sign-in, at `/invitations/accept`.

## 3. Implemented
- `POST /api/v1/invitations/preview` (public): inviter name and organization name only.
- `POST /api/v1/invitations/accept` (`invitation.accept`): membership, invitation accepted, tokens voided, `m5.invitation.accepted`, in one transaction.
- Sign-up in `invite` mode with a usable invitation token for the same e-mail.
- Accept screen; sign-in and sign-up honour an in-app `returnTo`.

## 4. Changed files
`git diff --name-status 6c63af8f...81bdde9f`
- M apps/api/openapi.json, packages/api-client/src/schema.ts (generated)
- A apps/api/src/modules/m5-platform/application/{accept-invitation.service,invitation-token}.ts
- M apps/api/src/modules/m5-platform/application/{invitations.service,sign-up.service,sign-up.service.spec}.ts
- M apps/api/src/modules/m5-platform/domain/{invitation.rules,invitation.rules.spec}.ts
- A apps/api/src/modules/m5-platform/http/{accept-invitation.controller,accept-invitation.schema,accept-invitation.int.spec}.ts
- M apps/api/src/modules/m5-platform/http/{auth-throttler.guard,sign-up.schema}.ts
- M apps/api/src/modules/m5-platform/{infra/invitations.repository,platform-access.http.module}.ts
- M apps/web/package.json
- M apps/web/src/app/(auth)/{invitations/accept,sign-in,sign-up}/page.tsx
- M apps/web/src/features/m5-platform/auth/{auth-api.ts,auth.spec.mjs,auth.ts,sign-in-form.tsx,sign-up-form.tsx}
- A apps/web/src/features/m5-platform/invitations/ (accept.ts, accept-screen.tsx, accept-view.tsx, invitations-api.ts, index.ts, two spec files)

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-019-authentication-sessions-email-signup.md - rules 3, 5.5, 8.1, 9.4
- docs/predev/01-Decisions/ADR/ADR-027-product-rules-findings-invitations-releases.md - rule 2
- docs/predev/04-Contracts/Permission-Catalogue.md - row 35 and the `@Public` preview list
- docs/predev/04-Contracts/Error-Codes.md - `M5_INVITATION_*`, `M5_SIGNUP_INVITE_REQUIRED`
- docs/predev/04-Contracts/Jobs-and-Events.md - audit `m5.invitation.accepted`
- Not approved / open: see section 8

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Signed out, sign up, accept: organization opens | Met | int "sign up with the invitation, sign in and accept"; browser run (section 7) |
| Open the link again: one membership | Met | int "accepting twice…", "two accepts at the same moment…" |
| Signed in with another e-mail: refused | Met | int "another signed-in e-mail is refused…" |
| Expired or revoked link: clear message | Met | int "an expired link…", "a revoked link…"; web `accept-screens.spec.mjs` |
| Screen checked by Kaveesha before merge (ticket note) | Not verified | pending |
| Test steps run by a non-author (DoD A19) | Not verified | pending |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm typecheck` | repo | PASS | |
| `pnpm exec turbo run lint --continue` | workspaces | PASS | |
| `pnpm lint:root` | formatting | FAIL | only `apps/web/next-env.d.ts`, generated and git-ignored |
| `pnpm --filter @chainops/api test` | API unit | FAIL | 842 passed, 2 skipped, 1 failed: M1 symlink test (Windows) |
| `vitest run src/modules/m5-platform src/platform` | unit + integration | FAIL | 796 passed, 18 skipped; `platform/db/database.int.spec.ts` cannot start (`spawn pnpm ENOENT`) |
| `pnpm --filter @chainops/contracts test` | contracts | FAIL | 145 failed, all in one file; package unchanged by this branch |
| web unit and render tests, plus `test:m3` | web | FAIL | 383 passed, 1 failed: `[#91]` token drift (Windows) |
| `pnpm --filter @chainops/web build` | web | PASS | |
| Browser run (Edge, throwaway PostgreSQL, API + web) | four test steps, phone width | PASS | 13 checks; script kept outside the repo |
- Coverage: UNAVAILABLE - not run
- Not run, and why: `pnpm test:e2e` (no spec added for this flow); Compose stack (its database was left untouched)
- Test limitations: local Node 24.22.1, project pins 24.23.0; console e-mail only, so the e-mailed link was not followed

## 8. Known limitations and unfinished items
- An unverified e-mail may accept (Permission-Catalogue row 35, K1 only). ADR-019 r9.3 says unverified accounts can do nothing. Related: Security-Decisions C-6.
- While e-mail verification is off, anyone holding the link who knows the invited address can register with it in `invite` mode.
- The token is in the page URL (`?token=`, and inside `returnTo`), so web or proxy access logs can record it. API calls send it in the body.
- ASSUMPTION: sign-up in `invite` mode requires the invited e-mail; an existing member keeps their role; preview does not show the role; throttle values equal sign-in's.
- Project invitations are not handled (none can be created yet).
- Open questions for owners: confirm the first bullet (lead / M5).

## 9. Git
- Base branch: main
- Base commit SHA: 6c63af8f70c01e5ea51477ef0bd40d9d2f8f2599
- Implementation branch: 187-accept-organization-invitation
- Reviewed implementation commit SHA: 81bdde9f0dbddf50430f1a2536ff51318ff65dc2
- Pushed to origin: yes
- Working tree at handoff: clean
- PR: https://github.com/intelli-collective/ChainOps/pull/506 (draft)

## 10. Instructions for Claude's review
- Review range: `6c63af8f...81bdde9f`
- Focus first on: `accept-invitation.service.ts` (locking, e-mail match), `sign-up.service.ts` (invite gate), `safeReturnPath` in `auth.ts` (open redirect)
- Security surfaces touched (A-K from the security invariants): A, B, J, K
- Documentation consistency check needed: yes - ADR-019 r9.3 against Permission-Catalogue row 35
- Commands to re-run: `pnpm --filter @chainops/api exec vitest run src/modules/m5-platform`; `node --test apps/web/src/features/m5-platform/auth/auth.spec.mjs`
- Out of scope, don't review: generated `openapi.json` and `packages/api-client/src/schema.ts`

## Fix round 1
- New reviewed commit SHA: 221e629c469ba8cbc1b376411b2045bde870daeb
- Previous reviewed SHA: 81bdde9f0dbddf50430f1a2536ff51318ff65dc2

| Finding | What changed | Files | Test evidence |
|---|---|---|---|
| R187-01 | A `returnTo` that cannot be parsed is ignored | auth/auth.ts | `auth.spec.mjs` return path case; browser: sign-in and sign-up load |
| R187-03 | A failed organization lookup is shown on the used-link screen | invitations/accept.ts, accept-screen.tsx, accept-view.tsx | `accept.spec.mjs`, `accept-screens.spec.mjs` |
| R187-04 | A token over 512 characters is shown as an invalid link | invitations/accept.ts | `accept.spec.mjs`; browser |
| R187-05 | Switching account loads sign-in as a new page | invitations/accept.ts, accept-screen.tsx | `accept.spec.mjs`; browser |

| Command re-run | Result |
|---|---|
| `node --test` auth and accept specs | PASS (24) |
| render tests: accept and auth screens | PASS (13) |
| `pnpm typecheck`, web lint, web build | PASS |
| browser run (Edge, throwaway database) | PASS (16 checks) |

- Not fixed: R187-02 and R187-09 (lead decision); R187-06, R187-07 and R187-08 (Low, not requested in this round).
- The fix is a `fixup!` commit: autosquash it before the PR is marked ready (ADR-030 rule 2).

## After the squash (2026-12-21)
The fix commit was autosquashed into the web commit, so sections 9-10, fix round 1 and review.md cite old commit IDs. `main` did not move and the files are unchanged.
- Base: 6c63af8f70c01e5ea51477ef0bd40d9d2f8f2599
- Code head now: 7f994a98fccd3957b77edbfaaf0fb5050e741120 (API commit a1fba57e unchanged)
- Old to new: web commit 81bdde9f plus fix 221e629c -> 7f994a98
- Old head 1c79d9db -> code and docs identical at 29132359
