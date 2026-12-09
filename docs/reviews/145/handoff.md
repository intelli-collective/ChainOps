# Review Handoff - #145 feat(m5): add sign-in and sign-up screens

## 1. Phase
- Ticket: #145 / T-M5-015 - feat(m5): add sign-in and sign-up screens
- Module: M5 Platform & Access (web)
- Developer: Fazreen Fathima
- Development tool: Claude Code (Sonnet 5.5)
- Date: 2026-12-09

## 2. Objective
Build the `/sign-in` and `/sign-up` screens so the demo starts in the browser: shared form components, redirect after sign-in, errors shown by code (M5.2.F01, M5.2.F02).

## 3. Implemented
- `apps/web/src/features/m5-platform/auth/`: sign-in form, sign-up form, auth shell (brand panel + card), password field with show/hide, pure validation and parsing (`auth.ts`), API calls through `@chainops/api-client` (`auth-api.ts`).
- `app/(auth)/sign-in` and `sign-up` pages are thin and import `#m5/auth`.
- Server errors map by code (`M5_WRONG_CREDENTIALS`, `M5_EMAIL_ALREADY_REGISTERED`, ...); 400 validation errors go onto fields; `Retry-After` shown for 429.
- Sign-up then signs in with the same credentials (sign-up creates no session).

## 4. Changed files
See `git diff --name-status c602dfc...6c0ec39`: `apps/web/package.json` (alias `#m5/auth`, two spec paths in `test`), two page files, 11 new files under `features/m5-platform/auth/`.

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-003-frontend-nextjs.md - thin routes, api-client only
- docs/predev/01-Decisions/ADR/ADR-019-authentication-sessions-email-signup.md - password policy (r4.2), wrong-credentials message (r5.3)
- docs/predev/04-Contracts/Error-Codes.md - messages per code
- docs/requirements/02-Modules/M5-Platform-and-Access/Acceptance-Criteria.md - M5.2.F01, M5.2.F02
- Figma (file WS4Vdr0VXtoBYKx1FatKyX): finalized frames 6290:39716, 6290:39780
- Not approved / open: no organization-list route exists (see section 8); terms page does not exist.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Match the Figma Sign in / Sign up frames | Partially met | Render tests `[AC-M5.2.F02] the sign-in screen matches the Figma frame`, `[AC-M5.2.F01] ... sign-up ...` check copy and controls. Compared to screenshots by eye only; not viewed in a browser. Brand artwork (hex logo, orbits) and top nav not built. |
| Component tests for validation and server errors | Met | `auth.spec.mjs` (5 tests), `auth-screens.spec.mjs` (7 tests) |
| Redirect to the org list after sign-in | Partially met | `afterSignInPath` test; no org-list route exists, so first org or `/orgs/new` (ASSUMPTION) |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `node --test src/features/m5-platform/auth/auth.spec.mjs` (apps/web) | pure rules | PASS | 5/5 |
| `node --import ./src/components/register-test-modules.mjs --test src/features/m5-platform/auth/auth-screens.spec.mjs` | screens | PASS | 7/7 |
| same loader, `src/components/*.spec.mjs src/lib/**/*.spec.mjs` | existing web tests | PASS | 60/60 |
| `pnpm typecheck` (commit hook, turbo) | all packages | PASS | |
| `pnpm exec eslint .` (apps/web) and commit hook | web | PASS | |
| `pnpm test` (apps/web, whole script) | web | FAIL | `tokens.spec.mjs` fails on a doubled `C:\C:\...` path to `generate-tokens.mjs` on this Windows machine; not touched by this change, not checked against `main` |
- Coverage: UNAVAILABLE - runner prints none.
- Not run: `pnpm test:e2e` (needs the Compose stack); no browser check of the screens.
- Test limitations: render tests use static markup, so submit behaviour (state, redirect) is covered only through the pure functions, not by clicking.

## 8. Known limitations and unfinished items
- ASSUMPTION: "org list" = first organization, else `/orgs/new`. If an org-list route is added, only `afterSignInPath` changes.
- ASSUMPTION: sign-up creates no session (`sign-up.service.ts`), so the client signs in after it. If e-mail verification becomes required first, this step must change.
- Terms link points to `/docs` (no terms page). "Forgot password?" links to the placeholder `/forgot-password`.
- `GET /api/v1/orgs` response is parsed locally (`parseOrgSlugs`) because the generated client has no response types for it.
- No `return` path after `PLATFORM_NOT_AUTHENTICATED` redirects (Error-Codes.md); not in this ticket's scope.
- Open questions for owners: none.

## 9. Git
- Base branch: main
- Base commit SHA: c602dfce760721c67d02ec706a1b1167ab05e688
- Implementation branch: 145-signin-signup-screens
- Reviewed implementation commit SHA: 6c0ec39c5c8e322328a4d63ac1e1d54dfd564a9e
- Pushed to origin: no
- Working tree at handoff: clean apart from this handoff file
- PR: UNAVAILABLE - not opened yet

## 10. Instructions for Claude's review
- Review range: `c602dfc...6c0ec39`
- Focus first on: `auth.ts` (password policy vs ADR-019 r4.2), `sign-up-form.tsx` sign-up-then-sign-in flow, `auth-shell.tsx` error handling
- Security surfaces touched (A-K): none changed server-side; client-side credential forms only (no secrets stored or logged)
- Documentation consistency check needed: no
- Commands to re-run: the three node test commands in section 7, `pnpm typecheck`
- Out of scope, don't review: other `(auth)` placeholder pages, `docs/predev`

## Fix round 1
- Previous reviewed SHA: 6c0ec39c5c8e322328a4d63ac1e1d54dfd564a9e (before autosquash). New reviewed SHA: e24efa95647c0f35f07ee638cad2eab15c9539d2. Base unchanged: c602dfce760721c67d02ec706a1b1167ab05e688 (main has not moved). Fix was a `--fixup` commit, autosquashed; branch force-pushed with lease.
| Finding | What changed | Files | Test evidence |
|---|---|---|---|
| R145-02 | Sign-up flow moved to `runSignUp`; if the sign-in after a successful sign-up fails, the user is sent to `/sign-in` | auth.ts, sign-up-form.tsx | `[AC-M5.2.F01] account created but sign-in fails ...` |
| R145-03 | Client policy mirrors the server: `\p{Nd}` and code-point length | auth.ts | `[AC-M5.2.F01] the client policy matches the server ...` |
| R145-04 | `runSignIn`/`runSignUp` fall back to `/orgs/new` when the organization lookup fails | auth.ts, auth-api.ts, both forms | `[AC-M5.2.F02] signed in but organizations fail to load ...` |
| R145-05 | Full-name `maxLength` 200 | sign-up-form.tsx | none (attribute) |
- R145-01 (Figma match) is not fixed: needs a browser comparison and the owner's decision on the brand artwork and top bar.
- Re-run: `auth.spec.mjs` 11/11 PASS, `auth-screens.spec.mjs` 7/7 PASS, `pnpm typecheck` PASS, eslint and prettier on the auth folder PASS.

## Fix round 2
- Previous reviewed SHA: e24efa95647c0f35f07ee638cad2eab15c9539d2. New reviewed SHA: d3af5693a2a1a018711165aca6a05d88f75909cf (fixup autosquashed). Base unchanged: c602dfce760721c67d02ec706a1b1167ab05e688.
| Finding | What changed | Files | Evidence |
|---|---|---|---|
| R145-01 | Top bar (logo, Product/Workflow/Security/Docs pill) and brand artwork added; layout measurements taken from Figma 6290:39717 and 6290:39763 (card 470 px wide at x 829) | auth-shell.tsx, auth.module.css, public/auth-brand-artwork.webp (27 KB, exported from Figma 6290:39722 and compressed) | `[AC-M5.2.F02] the top bar and brand artwork ...` render test; app run with `next dev` and screenshots taken with Playwright on Edge at 1440x900 (sign-in, sign-up) and 390x800 (no horizontal overflow) |
- Running the app found two defects the render tests could not: the artwork painted over the card, and the dark artwork did not blend with the grey page background. Both fixed (card `z-index`, black screen background). The show/hide toggle was also re-centred in the field.
- Re-run: `auth.spec.mjs` 11/11, `auth-screens.spec.mjs` + `src/components/*.spec.mjs` 52/52, `pnpm typecheck`, `eslint .` all PASS.
- Not done: screenshots are not attached to the PR (no upload route from the CLI); no pixel diff against Figma; the Figma sample placeholders (`you@intellicoders.dev`, `Daniel Smith`) are not copied. The "Product" pill is highlighted statically (not `aria-current`) because the auth pages are not the Product page. Nav links go to the existing placeholder pages.
