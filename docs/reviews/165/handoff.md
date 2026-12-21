# Review Handoff - #165 feat(m5): verify my email address

## 1. Phase
- Ticket: #165 / P-01 - verify my email address
- Module: M5 Platform & Access (TM10)
- Developer: Fazreen Fathima
- Development tool: Claude Code (Claude Sonnet 5.5)
- Date: 2026-12-21

## 2. Objective
A new user confirms their e-mail address from a link: `/verify-email` says it is confirmed or why the link failed, and offers a new link.

## 3. Implemented
- Token table (migration 0034), repository and `m5.send-email` token store for `email_verification`
- Sign-up queues the e-mail in its transaction unless verification is `off`
- `POST /auth/verify-email` (public) and `POST /auth/resend-verification` (session), both throttled
- Organization creation refused for an unverified account when verification is `required`
- `m5.cleanup-sessions` also deletes used, replaced and expired verification tokens
- `/verify-email` screen; link to it from the organization form

## 4. Changed files
- `apps/api/db/migrations/`: A `0034_m5_add_email_verification_tokens.sql`, A `meta/0034_snapshot.json`, M `meta/_journal.json`
- M `apps/api/openapi.json`, M `packages/api-client/src/schema.ts` (both generated)
- `apps/api/src/modules/m5-platform/application/`: A `email-verification.service.ts`; M `sign-up.service.ts` + spec, `orgs.service.ts`, `cleanup.service.ts` + spec + int spec
- `.../http/`: A `email-verification.{controller,schema,int.spec}.ts`; M `auth-throttler.guard.ts`, `orgs.controller.ts`, `sign-up.int.spec.ts`
- `.../infra/`: A `email-verification-token.store.ts`, `email-verification-tokens.repository.ts`, `tables/email-verification-tokens.table.ts`; M `users.repository.ts`
- `.../`: M `platform-access{,.http,.jobs}.module.ts`
- `apps/web/`: M `package.json`, `src/app/(auth)/verify-email/page.tsx`, `features/m5-platform/auth/{auth-api,index}.ts`, `features/m5-platform/orgs/create-organization-form.tsx`; A `features/m5-platform/auth/verify-email{.ts,-view.tsx,-screen.tsx,.spec.mjs,-screens.spec.mjs,-dom.spec.mjs}`

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-019-authentication-sessions-email-signup.md - rules 3, 5.5, 7.2, 9.3
- docs/predev/04-Contracts/Error-Codes.md - `M5_VERIFICATION_TOKEN_INVALID`, `M5_EMAIL_NOT_VERIFIED`
- docs/predev/04-Contracts/Jobs-and-Events.md - `m5.send-email`, `m5.cleanup-sessions`
- docs/predev/04-Contracts/Permission-Catalogue.md - `account.self` (row 34), `system.email.send`
- docs/predev/03-Shared-Data/Shared-Tables.md - T-01, M5 private tables
- docs/predev/07-Development-Plan/redesign-2026-12/ChainOps-Post-Demo-Tickets.md - P-01
- Not approved / open: all-zero `orgId` for an account without an organization (lead); invitation acceptance by an unverified account (R187-02, lead)

## 6. Acceptance criteria
| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
|---|---|---|
| Sign up, open the logged link: verified | Met (API and screen tested separately; not run in a browser) | `[AC-165-01]`, `verify-email-dom.spec.mjs` |
| Same link again is refused | Met | `[AC-165-02]` |
| Resend: new link works, old does not | Met | `[AC-165-03]` |
| Expired or used token gives the documented error | Met | `[#165] an expired or unknown token`, `[AC-165-02]` |
| Unverified behaviour per ADR-019 r9 | Partially met | `[ADR-019 r9.3]` tests; invitation acceptance stays open (R187-02) |

## 7. Verification
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Notes |
|---|---|---|---|
| `pnpm typecheck` | workspace | PASS | also in the commit hook |
| `pnpm --filter @chainops/api lint`, `pnpm --filter @chainops/web lint` | api, web | PASS | API: M5 folder re-linted after the last test edit |
| `vitest run --project unit` (apps/api) | all API unit | FAIL | 860 passed, 2 skipped, 1 failed: `run-log-store.fs.spec.ts` symlink |
| `vitest run --project integration` (apps/api) | all API integration | FAIL | 3 timeouts and 2 spec files failing setup, see below |
| `vitest run --project integration .../email-verification .../sign-up` | this ticket | PASS | after raising the spec timeout |
| webhook and governance-service specs alone, `--testTimeout 60000 --hookTimeout 120000` | M1, M4 | PASS | 17 and 33 tests |
| web `test` script without `pnpm tokens:check` and `tokens.spec.mjs` | web | PASS | `[#91]` drift test fails on a Windows path |
| `pnpm test` | workspace unit | FAIL | `packages/contracts/src/facades.spec.ts` |
| `pnpm test:e2e` | browser | NOT RUN | |
- Coverage: UNAVAILABLE - not collected
- Not run, and why: e2e and a real-browser pass (local stack not running)
- Test limitations: the worker is stood in for by calling `SendEmailService` on the queued payload; the screen tests stub the API client. `database.int.spec.ts` (`spawn pnpm ENOENT`) and `runs.controller.int.spec.ts` (`CHAINOPS_STORAGE_DIR` invalid) do not run on this Windows machine.

## 8. Known limitations and unfinished items
- The token is in the page URL, so access logs can record it; the page removes it after success
- Migration number collides with PR #507 (`0034`); the second to merge regenerates
- A non-author has not run the ticket's test steps; Kaveesha's screen check is pending
- Open questions for owners: `orgId` for verification and reset e-mail jobs

## 9. Git
- Base branch: main
- Base commit SHA: caba7954331bcf4f36dee386d1a8be6b0019f478
- Implementation branch: 165-verify-email-address
- Reviewed implementation commit SHA: c69cf6023963e77fccd7881e89e1729b9b7d0658
- Pushed to origin: yes
- Working tree at handoff: clean
- PR: https://github.com/intelli-collective/ChainOps/pull/511

## 10. Instructions for Claude's review
- Review range: `caba7954331bcf4f36dee386d1a8be6b0019f478...c69cf6023963e77fccd7881e89e1729b9b7d0658`
- Focus first on: token consume and invalidation races, sign-up transaction, the unverified-account gap, the all-zero `orgId`, the screen's single post of a single-use link
- Security surfaces touched (A-K from the security invariants): authentication and e-mail tokens, permissions
- Documentation consistency check needed: yes, ADR-019 rule 9.3
- Commands to re-run: `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m5-platform/http/email-verification`
- Out of scope, don't review: generated `openapi.json`, `schema.ts`, `0034_snapshot.json`

## Fix round 1

- New reviewed commit SHA: a2a85fc0486b542228718ae7bb9ee5239b448fa0
- Previous reviewed SHA: c69cf6023963e77fccd7881e89e1729b9b7d0658
- Fix-ups squashed on the same base (caba7954331bcf4f36dee386d1a8be6b0019f478): old head 2de7dff3, `git range-diff caba7954..2de7dff3 caba7954..HEAD`

| Finding | What changed | Paths | Test evidence |
|---|---|---|---|
| R165-01 | `verify` locks the account before the token, as the job does | `email-verification.service.ts`, `email-verification-tokens.repository.ts` | `[#165] a click while the job makes a new link waits for it` |
| R165-04 | A refused token is removed from the address; the page says to sign in for a new link. A signed-out visitor still signs in first, then presses the button | `verify-email-screen.tsx`, `verify-email-view.tsx` | `verify-email-dom.spec.mjs` |
| R165-05 | The e-mail says to ignore it if you did not create the account | `email-templates.ts` | `email-templates.spec.ts` |
| R165-06 | Resend answers `off`; neutral wording for an unconfirmed address | `email-verification.service.ts`, `verify-email.ts`, `verify-email-view.tsx` | int spec `off` case, `verify-email-screens.spec.mjs` |

| Command | Result | Notes |
|---|---|---|
| `pnpm typecheck`; api and web lint | PASS | |
| M5 unit tests (apps/api) | PASS | 339 tests |
| M5 integration tests (apps/api) | FAIL | 374 passed, 4 failed in `cleanup.service.int.spec.ts`: it saw rows other specs left in the shared database |
| cleanup and e-mail verification integration specs alone | PASS | 18 tests |
| web verify-email and organization specs | PASS | 22 tests |

- Not fixed: R165-02 (lead), R165-03 (before a hosted provider is configured)
- These fixes have not been re-reviewed.
- `main` has moved since the base: `0034_m4_*` and `0035_m4_*` now take this migration's number. The branch needs a rebase and a regenerated migration.

## Rebase onto main

- New base SHA: b44176827e2f00b7d7f3949223d3af9960863060
- New reviewed commit SHA: cdcb9b0d94bca843cc283e03e61e28d66b0a5ba9
- Old base/head: caba7954331bcf4f36dee386d1a8be6b0019f478..89f09bce; `git range-diff caba7954..89f09bce b4417682..HEAD`
- Migration regenerated as `0036_m5_add_email_verification_tokens` (DB-31); same SQL as before
- Conflicts resolved: the migration journal and snapshot, and the web test list in `apps/web/package.json`

| Command | Result | Notes |
|---|---|---|
| `pnpm typecheck`; api and web lint | PASS | |
| M5 unit tests (apps/api) | PASS | 339 tests |
| e-mail verification, sign-up, invitation, cleanup, send-email and orgs integration specs | PASS | 68 tests |
| web auth and organization specs | PASS | 63 tests |

## Second rebase onto main

- New base SHA: c38c6e8c693073ce9eeae723dee00487712db0f2
- New reviewed commit SHA: 9121559df339259f9a1b236a6a643c285f5332ec
- Migration regenerated as `0038_m5_add_email_verification_tokens`, because main took `0036` and `0037`; same SQL as before
- Conflicts resolved: the migration journal and snapshot only

| Command | Result | Notes |
|---|---|---|
| `pnpm lint`, `pnpm typecheck`, `pnpm test` | PASS | |
| `pnpm openapi:generate` | PASS | no change |
| `pnpm test:int` | NOT RUN | stopped part way locally; CI runs it |
