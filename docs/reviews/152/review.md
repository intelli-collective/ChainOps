# Claude Review - #152 feat(m5): invite-only sign-up when hosted

## 1. Phase and reviewed revision
- Handoff: docs/reviews/152/handoff.md
- Module / developer / tool: M5 / Fazreen Fathima / Claude Code (Sonnet 5.5)
- Review range: 9825ffd256e204ef1ed0e311d17cf208d83b6e72...e47d8796dabd0256305296041ee5428bd6d1dd71 (branch 152-invite-only-sign-up, PR https://github.com/intelli-collective/ChainOps/pull/535)
- Revision check: SHAs exist, merge-base equals the stated base, changed files match the diff; the only commit after the reviewed SHA is the handoff itself. The handoff's lint claim does not match CI (R152-01).
- Reviewer: Claude (Sonnet 5.5), 2026-12-23. Same tool and session as the author, so this is not an independent review; a non-author run of the test steps is still required (DoD A19).
- Skills applied: code-review, documentation-consistency (light), security surface check inline (public auth route)

## 2. Overall decision
**FAIL** - CI `lint` is red on a file this PR adds, and the #78 acceptance line (hash time on the server) is not met.
Blocking items: R152-01, R152-02

## 3. Critical findings
None

## 4. High findings
### R152-01 CI lint fails on the new timing script
- File: apps/api/scripts/measure-argon2.mjs:14 and :16
- Evidence: `gh pr checks 535` shows `lint fail`; the job log reads `'performance' is not defined  no-undef` at 14:17 and 16:16. Reproduced locally with `pnpm exec eslint apps/api/scripts/measure-argon2.mjs`.
- Impact: the PR cannot merge. The handoff (section 7) says lint fails only on `apps/web/next-env.d.ts`, which was wrong: the earlier run stopped at `lint:root` and never reached the api lint.
- Recommended fix: `import { performance } from "node:perf_hooks";` (same style as `import process from "node:process"` in scripts/openapi.mjs). Correct the handoff lint row.
- Status: CONFIRMED - Open

### R152-02 #78: hash time on the server is not measured
- File: docs/reviews/152/handoff.md section 6 (AC row for #78)
- Evidence: the ticket says "password hashing speed measured on the server" and "[#78] <= ~0.5 s per hash recorded or new parameters proposed". Only a dev-machine run exists (median 24 ms, p95 39 ms). The handoff itself marks it PARTIAL.
- Impact: a required acceptance line is Not verified, so the outcome cannot be better than FAIL. A dev laptop number says little about a small VPS with limited memory.
- Recommended fix: run `node apps/api/scripts/measure-argon2.mjs 20` on the hosted server (or the same size VPS) and paste the output in the handoff; propose new parameters only if it is above ~0.5 s (security design change, ask first, AGENTS.md section 8.3). If the owner defers it, record that decision with a name and date.
- Status: CONFIRMED - Open (needs the owner)

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R152-03 | Medium | apps/web/src/features/m5-platform/auth/sign-up-form.tsx (mode effect and `view !== "form"` branch) | The "invitation needed" and "closed" states have no render test; only the pure `signUpView` is tested. The visible result of the ticket is therefore untested. | Add a DOM test with a stubbed `fetchSignUpMode` for `invite` (no token), `invite` (with token) and `closed`. | CONFIRMED | Open |
| R152-04 | Medium | sign-up-form.tsx (initial `mode` is `undefined`) | The form renders first and is replaced once the lookup returns, so on hosted a visitor sees the form flash and can start typing before it disappears. Failing open is deliberate and safe, but the first paint is wrong for the main hosted case. | Render a neutral loading state until the lookup settles (and fall back to the form only on error), or read the mode on the server in the page. | CONFIRMED | Open |
| R152-05 | Medium | sign-up.controller.ts `signUpOptions` (uses `SIGN_UP_LIMIT`) | Behind the reverse proxy every client shares one IP bucket until `trust proxy` is set (auth-throttler.guard.ts comment). Ten page loads a minute across all hosted visitors would make the lookup return 429, and the screen then falls back to the form, so the invitation message would be missing. Throttler keys are per route, so this does not use up the sign-up bucket. | Keep as is until the Caddy ticket, but note it on the PR; or exempt this read-only route from the per-IP limit. | POSSIBLE (depends on the proxy setup) | Open |
| R152-06 | Medium | apps/api/src/modules/m5-platform/http/sign-up.int.spec.ts | The `sign-up-options` integration test runs only in `open` mode; `invite` and `closed` and the 429 are not covered through HTTP. | Add one `it.each` over the three modes, with a fresh app per mode. | CONFIRMED | Open |
| R152-07 | Low | apps/api/openapi.json (`/auth/sign-up-options`) | The 200 response has no schema, so the api-client types it as unknown and the web parses it by hand (`parseSignUpMode`). | Add a small response schema in the controller's M5 http folder and regenerate. | CONFIRMED | Open |
| R152-08 | Low | sign-up.service.spec.ts, sign-up.int.spec.ts | Test names use `[AC-P-65-01]` / `[AC-P-65-02]`, which are not AC IDs from any requirement file (TST-02). Other tests of this area use `[#187]`. | Rename to `[#152] ...`. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Hosted, sign up without an invitation: refused with a clear message | Met | Met (API); screen Not verified in a browser | accept-invitation.int.spec.ts "refuses without a usable invitation" (403 `M5_SIGNUP_INVITE_REQUIRED`); service spec; `signUpView` test |
| With an invitation it works | Met | Met | accept-invitation.int.spec.ts "sign up with the invitation, sign in and accept" |
| Many quick tries: limit message | Met | Met | sign-in.int.spec.ts "sign-up has its own per-IP limit" (11th is 429); auth-screens.spec.mjs 429 notice |
| [#152] Hosted mode refuses open sign-up when configured | Met | Met | config default `byProfile(profile, "open", "invite")` (config.schema.ts:75-77); no config-level test found for the hosted default |
| [#78] <= ~0.5 s per hash recorded | PARTIAL | Not met | R152-02 |
Not counted as requirements (proposals or open questions): the 10/min limit on hosted (ASSUMPTION in auth-throttler.guard.ts); the "Ask the person who runs this instance" wording of the screen (not in Error-Codes.md or Figma).

## 7. Security observations
- Surface: one new public, read-only route and a client-side gate. No auth, session, signer, sandbox or secrets code changed.
- The gate is advisory only. `SignUpService.signUp` still refuses in `closed` and `invite` mode on the server, so a client that ignores the screen gets the same 403. Checked: the service diff adds only the `signUpMode()` getter and does not touch the refusal path.
- The route returns only the mode string; it is `@Public` with a reason, CSRF is not involved (GET), and it is throttled. The mode is operational information, not a secret.
- No R3/R4/R8/R9 issue: no cross-module imports, no `packages/contracts` change, no shared table or enum change.
- No AI co-author or "Generated with" lines in the range (`git log --format=%B` grep is empty).

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `vitest run src/modules/m5-platform/application/sign-up.service.spec.ts` (apps/api) | PASS 11 | not re-run; CI `test-unit` PASS |
| `vitest run --project integration` sign-up + sign-in files | PASS 22 | not re-run; CI `test-integration` PASS (3m14s, Linux) |
| web auth-screens + auth specs | PASS 24 | not re-run; CI `build` and `e2e` PASS |
| `pnpm typecheck` | PASS | CI `typecheck` PASS |
| `pnpm lint` | "FAIL only on next-env.d.ts" | CI `lint` FAIL on measure-argon2.mjs (R152-01); reproduced with eslint |
- Local full runs on Windows (separate from the handoff): unit 1 failure (symlink test, M1) and contracts 145 failures (path separators); integration 3 failures (M1 webhook timeout, M4 governance timeout, `spawn pnpm ENOENT` in database.int.spec.ts). CI on Linux passes `test-unit` and `test-integration`, so these are Windows/environment problems and not caused by this diff.
- Quality: the service and route tests are sound; the screen is covered only through a pure function.
- Missing tests: R152-03, R152-06; no test that the hosted profile defaults `CHAINOPS_SIGNUP_MODE` to `invite`.

## 9. Unverified items
- The new screen states in a browser (Figma 6290:39780 has no frame for them; Kaveesha is to check).
- #78 on the hosted server (R152-02).
- Behaviour behind the Caddy proxy (R152-05).
- Whether the M4 governance F-07 timeout also occurs on `main` on this machine (CI says no failure on Linux).

---

## Review round 2 - 2026-12-23
- Previous reviewed SHA: e47d8796dabd0256305296041ee5428bd6d1dd71; new reviewed SHA: ff4465ce3236028489f40a12c639170ec2692f3e; delta reviewed: e47d8796..ff4465ce (9 files). PR head is 847778c8, which adds only the handoff fix-round section after the reviewed SHA.
- Evidence: `gh pr checks 535` on 847778c8: lint, build, typecheck, test-unit, test-integration (3m20s), e2e and all hygiene checks PASS. Reviewer re-ran `sign-up-dom.spec.mjs` + `auth-screens.spec.mjs` (14 PASS), `auth.spec.mjs` (16 PASS) and eslint on the changed folders (clean). No AI trailers in e47d8796..HEAD.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R152-01 | High, Open | Fixed and verified | `performance` imported from `node:perf_hooks`; CI `lint` now PASS |
| R152-02 | High, Open | Not fixed | No server measurement or owner deferral in the handoff or PR. Still needs `node apps/api/scripts/measure-argon2.mjs 20` on the hosted server |
| R152-03 | Medium, Open | Fixed and verified | `sign-up-dom.spec.mjs`: loading, invite without/with link, closed, open, failed lookup (6 PASS); wired into the web `test` script |
| R152-04 | Medium, Open | Fixed and verified | `sign-up-form.tsx`: `lookup === undefined` renders "Checking sign-up..." and not the form; test "[#152] while the mode is unknown..." |
| R152-05 | Medium, Open | Partially fixed | Only an ASSUMPTION comment was added; behaviour unchanged. No owner has accepted the risk. Stays a warning until the `trust proxy` ticket lands or the owner accepts it |
| R152-06 | Medium, Open | Fixed and verified | `sign-up.int.spec.ts`: `it.each` over open/invite/closed and the 11th call returns 429; CI `test-integration` PASS |
| R152-07 | Low, Open | Not fixed | The route's 200 response still has no schema (the developer chose to leave it) |
| R152-08 | Low, Open | Fixed and verified | Test names now `[#152]`; no `AC-P-65` left in code (handoff text updated) |

- New findings:
  - **R152-09 (Low, CONFIRMED)** `apps/web/src/features/m5-platform/auth/sign-up-form.tsx:29-30`: the doc comment "M5.2.F01. Layout from finalized Figma 6290:39780." now sits above `type Lookup` instead of the component. Move it back above `SignUpForm`.
  - **R152-10 (Low, POSSIBLE)** same file, the effect: there is no timeout, so a lookup that never settles (hung connection) keeps "Checking sign-up..." forever and the form never appears; only an error falls back to the form. Confirm by stubbing a never-resolving fetch (the first DOM test does exactly that). Fix: fall back to the form after a few seconds.
- Decision: **FAIL** - R152-02 (the #78 line, "hash time recorded on the server") is still not met. Everything else is fixed or a Medium/Low warning.
- If the owner records the server timing (or defers it with name and date), the outcome becomes **PASS WITH WARNINGS**, with these open warnings: R152-05 (owner: Fazreen, until the Caddy ticket), R152-07, R152-09, R152-10 (owner: Fazreen).
- Still required, not replaced by this review: a non-author runs the ticket's test steps and Kaveesha checks the closed and invitation-needed states against Figma (DoD A19).

---

## Review round 3 - 2026-12-23
- Previous reviewed SHA: ff4465ce3236028489f40a12c639170ec2692f3e; new reviewed SHA: e91e2da7861fbbd0942a161dcddfc271d0c411ba; delta: sign-up-form.tsx and sign-up-dom.spec.mjs only.
- Checked: reviewer re-ran `sign-up-dom.spec.mjs` (8 PASS), eslint and `tsc --noEmit` in apps/web (clean). CI for this SHA: not yet seen (UNVERIFIED until the PR checks finish).

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R152-09 | Low, Open | Fixed and verified | comment is above `SignUpForm` |
| R152-10 | Low, Open | Fixed and verified | `LOOKUP_TIMEOUT_MS` 5000; tests "never answers shows the form" and "late answer does not replace the form" |
| R152-02 | High, Open | Not fixed | still no server timing or owner deferral |
| R152-05, R152-07 | Medium / Low, Open | Unchanged | see round 2 |

- New findings: none.
- Decision: **FAIL** - only R152-02 blocks; see round 2 for what turns it into PASS WITH WARNINGS.

