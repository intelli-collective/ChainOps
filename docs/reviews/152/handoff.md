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
| Hosted, no invitation: refused with a clear message | Met | API: sign-up.service.spec.ts, accept-invitation.int.spec.ts (existing); screen: `signUpView` test `[AC-P-65-02]` |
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
