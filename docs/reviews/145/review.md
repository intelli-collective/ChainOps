# Claude Review - #145 feat(m5): add sign-in and sign-up screens

## 1. Phase and reviewed revision
- Handoff: docs/reviews/145/handoff.md
- Module / developer / tool: M5 / Fazreen Fathima / Claude Code (Sonnet 5.5)
- Review range: c602dfc...6c0ec39 (branch 145-signin-signup-screens, PR none yet)
- Revision check: handoff matches the code (base, reviewed SHA, 14 changed files; only the handoff doc after the reviewed SHA; no AI trailers; both commits carry `Refs #145`; no `.skip`/`.only`)
- Reviewer: Claude (Sonnet 5.5), 2026-12-09
- Skills applied: code-review, documentation-consistency (Error-Codes, ADR-019 r4.2)

## 2. Overall decision
**FAIL** - the AC "Match the Figma Sign in / Sign up frames" is not met or verified (R145-01), and a failed second step after sign-up leaves the user stuck (R145-02).
Blocking items: R145-01, R145-02

## 3. Critical findings
None.

## 4. High findings
### R145-01 Figma match is not met and was never visually checked
- File: apps/web/src/features/m5-platform/auth/auth-shell.tsx:12-30, auth.module.css
- Evidence: the Figma frames (6290:39716, 6290:39780) show the hex-logo artwork with orbits and a top bar (logo, Product/Workflow/Security/Docs). The code builds only a text brand panel and the card. The handoff says the screens were never viewed in a browser; the render tests only check copy.
- Impact: an acceptance criterion is Partially met and Not verified. Layout, spacing and colours are unchecked against the design.
- Recommended fix: run the screens (`next dev` or `pnpm dev`), compare with the frames, and add the artwork and top bar or have the M5 owner record a named, dated acceptance of the gap (artwork asset and shared public header may belong elsewhere). Add a screenshot to the PR.
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R145-02 | Medium | sign-up-form.tsx:55-58 | `signUp` and the follow-up `signIn` share one `try`. If sign-up succeeds but sign-in fails (429, 5xx, network), the error shows on the sign-up form and the account exists. Retrying returns `M5_EMAIL_ALREADY_REGISTERED`, so the user is stuck on a screen that cannot succeed. | Split the steps: after a successful `signUp`, on a sign-in failure send the user to `/sign-in` (with the email) instead of keeping the sign-up form. Add a test for it. | CONFIRMED | Open |
| R145-03 | Low | auth.ts:34-41 | Client policy is stricter than the server: `\d` accepts ASCII digits only, while the server accepts any Unicode decimal digit; `.length` counts UTF-16 units, the server counts code points (sign-up.rules.ts:13-17). A valid password such as `abcdefg٣!` is refused client-side. | Use `/\p{Nd}/u` and `[...password].length`, or drop the client check and rely on `M5_PASSWORD_POLICY_FAILED`. Add a test. | CONFIRMED | Open |
| R145-04 | Low | sign-in-form.tsx:41-43, sign-up-form.tsx:57-59 | If `GET /api/v1/orgs` fails after a successful sign-in, the sign-in form shows an error although the session exists. | On that failure go to `/orgs/new` or show "Signed in, but could not load your organizations" with a link. | CONFIRMED | Open |
| R145-05 | Low | sign-up-form.tsx:79 | `maxLength={100}` on full name; the server allows 200 (sign-up.schema.ts:14). | Use 200. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Match the Figma Sign in / Sign up frames | Partially met | Not met / Not verified | R145-01 |
| Component tests for validation and server errors | Met | Met | auth.spec.mjs (5), auth-screens.spec.mjs (7); wrong credentials, duplicate email, 429, field-mapped 400 and network failure covered. No test for the sign-up-then-sign-in failure (R145-02). |
| M5.2.F01 duplicate email refused, weak password refused, terms represented | n/a | Met (client side) | `validateSignUp` tests; `M5_EMAIL_ALREADY_REGISTERED` message test; terms checkbox sent as `true` |
| M5.2.F02 wrong credentials show an error | n/a | Met | `[AC-M5.2.F02] wrong credentials ...` test, exact message "Wrong email or password." |
| Redirect to the org list after sign-in | Partially met | Met with ASSUMPTION | no org-list route exists; first org or `/orgs/new` (`afterSignInPath`). Owner to confirm. |
Not counted as requirements (proposals): `M5_EMAIL_ALREADY_REGISTERED` and `M5_TERMS_NOT_ACCEPTED` codes are marked PROPOSED in Error-Codes.md.

## 7. Security observations
No server-side security surface changed. Client side: no secrets stored or logged; the password stays in component state; credentials go only to same-origin `/api/v1/auth/*` through the typed client; no redirect target comes from user input (no open redirect); wrong-credentials text is the fixed ADR-019 r5.3 string and server detail is not shown for known codes. The accepted account-enumeration trade-off for `M5_EMAIL_ALREADY_REGISTERED` is documented in Error-Codes.md.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| node --test .../auth.spec.mjs | PASS 5/5 | PASS 5/5 |
| node --import ./src/components/register-test-modules.mjs --test .../auth-screens.spec.mjs | PASS 7/7 | PASS 7/7 |
| pnpm typecheck | PASS | PASS |
| eslint (auth + (auth) pages), prettier --check | PASS | PASS |
| components/lib specs (60) | PASS | not re-run |
| pnpm test (whole script) | FAIL (tokens.spec path) | not re-run |
- Quality: tests are meaningful for the pure rules and error display. Static markup cannot exercise submit, redirect or the two-step sign-up.
- Missing tests: sign-up succeeds then sign-in fails (R145-02); Unicode digit / code-point passwords (R145-03).

## 9. Unverified items
- Visual match to Figma and responsive layout: needs a browser run (R145-01).
- `pnpm test` tokens failure on Windows: not shown to be pre-existing; verify on `main` or in CI.
- Behaviour against the real API (cookie set by sign-in, `GET /api/v1/orgs` shape `{ items: [{ slug }] }`): read from the controller only; needs an e2e or Compose run.

---

## Review round 2 - 2026-12-09
- Previous reviewed SHA: 6c0ec39; new reviewed SHA: e24efa9; delta reviewed: `git diff 6c0ec39 e24efa9` (5 files, base unchanged c602dfc, so no range-diff needed). Only docs commits follow e24efa9.
| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R145-01 | Open | Not fixed | Handoff says so; no browser comparison, artwork or top bar. Needs the owner (build, or accept in writing with name and date). |
| R145-02 | Open | Fixed and verified | `runSignUp` returns `sign-in-needed` and the form routes to `/sign-in` (sign-up-form.tsx); test `account created but sign-in fails` |
| R145-03 | Open | Fixed and verified | `passwordMeetsPolicy` now equals `meetsPasswordPolicy` in the API (`\p{Nd}`, code points); test with U+0663 and emoji at 128/129 code points |
| R145-04 | Open | Fixed and verified | `destination()` falls back to `/orgs/new`; test `signed in but organizations fail to load` |
| R145-05 | Open | Fixed and verified | `maxLength={200}` |
- Re-run by reviewer: `auth.spec.mjs` 11/11 PASS, `auth-screens.spec.mjs` 7/7 PASS, typecheck PASS, eslint and prettier PASS.
- New findings: none. Delta checked for error leaks and unhandled rejections: `runSignIn`/`runSignUp` catch every awaited call; `destination` swallows only the organization lookup, after a successful sign-in.
- Decision: **FAIL** - R145-01 (High) is still open: the Figma-match AC is neither met nor verified.

---

## Review round 3 - 2026-12-09
- Previous reviewed SHA: e24efa9; new reviewed SHA: d3af569; delta reviewed: `git diff e24efa9 d3af569` (auth-shell.tsx, auth.module.css, auth-screens.spec.mjs, test-image-stub.mjs, public/auth-brand-artwork.webp). Base unchanged c602dfc. Only docs commits follow d3af569.
| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R145-01 | Open | Fixed and verified (with warnings) | Top bar and artwork present; layout positions match the frame metadata (card x 829-1299); screenshots of the running app at 1440x900 and 390x800 inspected; render test added |
- Re-run by reviewer: `auth.spec.mjs` 11/11, `auth-screens.spec.mjs` + components 52/52, typecheck, eslint PASS.
- New findings (Low, warnings): 
  - R145-06 Low: `Product` pill highlight is static and not `aria-current`; nav targets are placeholder pages. Owner: M5. Fix when the public pages exist.
  - R145-07 Low: new binary asset `apps/web/public/auth-brand-artwork.webp` (27 KB, from Figma) added; owner to confirm it is the approved artwork and licence-clean. Owner: M5 / lead (public assets).
- Independence note: this round was run by the same agent session that wrote the code. A human owner should look at the screens once before marking the PR ready.
- Unverified: pixel-level match, behaviour against the real API, `pnpm test` tokens failure on `main` (unchanged from round 1).
- Decision: **PASS WITH WARNINGS** - no open Critical or High finding, every acceptance criterion Met (org-list redirect rests on a documented ASSUMPTION); R145-06 and R145-07 are Low warnings owned by M5.
