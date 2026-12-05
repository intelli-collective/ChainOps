# Review Handoff - #129 feat(m5): add sign-up with argon2id password hashing

## 1. Phase
- Ticket: #129 / T-M5-005 - feat(m5): add sign-up with argon2id password hashing
- Module: M5 Platform & Access (security path: passwords, sign-up mode)
- Developer: Dulmina03
- Development tool: Claude Code (Opus 5.5)
- Date: 2026-12-05

## 2. Objective
Let a person create an account (`POST /api/v1/auth/sign-up`) with a normalized e-mail, the password policy, an argon2id hash (ADR-019 r4) and the sign-up mode switch (ADR-019 r8.1, local default `open`).

## 3. Implemented
- `domain/sign-up.rules.ts`: `normalizeEmail` (trim + lower-case, T-01) and `meetsPasswordPolicy` (8–128 code points, a digit and a symbol).
- `application/password-hashing.ts`: argon2id m=19456, t=2, p=1 via `@node-rs/argon2` 2.2.2 (new dependency, named by ADR-019 r4.1).
- `application/sign-up.service.ts`: mode check (`closed` → `M5_SIGNUP_CLOSED`, `invite` → `M5_SIGNUP_INVITE_REQUIRED`), policy before hashing (`M5_PASSWORD_POLICY_FAILED`), insert, duplicate → `M5_EMAIL_ALREADY_REGISTERED`. Returns `Result`.
- `infra/users.repository.ts`: insert returning public columns only; the unique key `users_email_key` → `"email_taken"` (also covers a race). Any other DB error is re-thrown **without its cause**, because Drizzle's message lists the params (hash included) and PostgreSQL's `detail` can echo the row, and the problem filter logs unexpected errors.
- `http/sign-up.controller.ts` + `http/sign-up.schema.ts`: `@Public` route, strict Zod body (`fullName`, `email`, `password`, `termsAccepted: true`), 201 with `{ id, fullName, email }`. The CSRF guard still applies.
- `platform-access.http.module.ts`: controller and providers registered (api only).

## 4. Changed files
- M apps/api/package.json, pnpm-lock.yaml (`@node-rs/argon2` 2.2.2, prebuilt binary, no build script)
- A apps/api/src/modules/m5-platform/domain/{sign-up.rules.ts, sign-up.rules.spec.ts}
- A apps/api/src/modules/m5-platform/application/{password-hashing.ts, password-hashing.spec.ts, sign-up.service.ts, sign-up.service.spec.ts}
- A apps/api/src/modules/m5-platform/http/{sign-up.controller.ts, sign-up.schema.ts, sign-up.int.spec.ts}
- A apps/api/src/modules/m5-platform/infra/users.repository.ts
- M apps/api/src/modules/m5-platform/platform-access.http.module.ts

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-019-authentication-sessions-email-signup.md - r1.5 (session at sign-in), r3.1 (CSRF), r4.1/4.2 (argon2id, policy), r8.1 (modes), security notes (no hash in logs)
- docs/predev/04-Contracts/Error-Codes.md - `M5_PASSWORD_POLICY_FAILED`, `M5_SIGNUP_CLOSED`, `M5_SIGNUP_INVITE_REQUIRED`, `PLATFORM_VALIDATION_FAILED` (display texts used as messages)
- docs/predev/03-Shared-Data/Shared-Tables.md - T-01 (normalized e-mail, `password_hash` M5-only)
- docs/predev/02-Platform/Configuration-List.md - `CHAINOPS_SIGNUP_MODE` (local `open`, hosted `invite`)
- docs/predev/02-Platform/API-Conventions.md - API-21 (schemas), API-11 (validation)
- docs/requirements/02-Modules/M5-Platform-and-Access/Requirements.md - FR-M5-002, FR-M5-023…025; Interface-Contracts IF-M5-002
- docs/predev/06-AI-Dev-Kit/modules/M5/AGENTS.md
- Not approved / open: `M5_EMAIL_ALREADY_REGISTERED` is PROPOSED in Error-Codes (used as written); M5.2.F01 is PARTIALLY DEFINED in FINAL-IMPLEMENTATION-READINESS (session creation, terms versioning).

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Duplicate e-mail → error code from catalogue | Met | int "[M5.2.F01] duplicate e-mail (any case or spacing) → 409 M5_EMAIL_ALREADY_REGISTERED"; unit "[M5.2.F01] duplicate e-mail → M5_EMAIL_ALREADY_REGISTERED" |
| Hash never logged or returned | Met | int "[M5.2.F01] the hash and the password are never returned or logged" (201 and 409 bodies + all Nest `Logger` calls); int "UsersRepository.insert failure … carries neither the hash nor the row"; unit happy path checks the `Result` |
| [M5.2.F01] happy path test | Met | int "[M5.2.F01] happy path: 201 with the account identity; argon2id hash stored" (normalized e-mail, PHC params, `verify` true, no `set-cookie`) |
| Scope: argon2id parameters ADR-019 r4 | Met | `password-hashing.spec.ts` checks `$argon2id$v=19$m=19456,t=2,p=1$` |
| Scope: sign-up mode switch | Met | unit "[ADR-019 r8.1] closed mode…", "invite mode…"; int runs with `open` |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm lint` | repo | PASS | |
| `pnpm typecheck` | repo | PASS | also run by the pre-commit hook on both commits |
| `pnpm test` | all unit | PASS | api 25 files / 239 tests; contracts 611 |
| `pnpm test:int` | all int | FAIL | 158 passed, 3 failed: 2 in `src/platform/db/database.int.spec.ts` (#87, pre-existing on `main`), 1 in `tenancy.int.spec.ts` [T-05] (an earlier run failed `users.table.int.spec.ts` [T-02] instead). Both are fixed-ID fixture inserts waiting on another file's held transaction; see next row. |
| `pnpm exec vitest run --project integration src/modules/m5-platform/infra/tenancy.int.spec.ts src/modules/m5-platform/infra/tables/users.table.int.spec.ts` (in apps/api) | flaky files alone | PASS | 23 tests |
| `pnpm exec vitest run --project integration src/modules/m5-platform/http/sign-up.int.spec.ts` (in apps/api) | new int tests | PASS | 11 tests |
- Coverage: UNAVAILABLE - coverage not run
- Not run, and why: `pnpm test:e2e` (no UI in this ticket)
- Test limitations: the log check spies on Nest's `Logger`; pino-http request lines log no bodies (ADR-009 r9) and are not captured.

## 8. Known limitations and unfinished items
- ASSUMPTION: the body schema lives in `http/sign-up.schema.ts`, not `packages/contracts` (API-21), because R4 forbids contract changes the ticket does not name. Moving it is an additive change for the lead when the web form is built.
- ASSUMPTION: `invite` mode refuses every sign-up until the invitation tickets add token-based sign-up (ADR-027). Safe for hosted.
- ASSUMPTION: no session at sign-up (ADR-019 r1.5: sessions start at sign-in); the client signs in next. Owner may decide otherwise (M5.2.F01 readiness note).
- ASSUMPTION: no audit event: Jobs-and-Events lists no sign-up action.
- ASSUMPTION: "symbol" = any character that is not a letter, digit or whitespace (Unicode); length in code points; full name 1–200 characters after trim.
- ASSUMPTION: `termsAcceptedAt` is the server time; terms versioning is not stored (no column in T-01).
- A non-duplicate insert failure (incl. DB down) answers 500, not 503, because the error is sanitized to a plain `Error`.
- Per-IP sign-up throttling (ADR-019 r5.5) is not here: it comes with the throttler setup (sign-in) / T-M5-044. E-mail verification: T-M5-021.
- Open questions for owners: confirm "no session at sign-up" and the symbol definition (M5 owner); approve moving the schema to `packages/contracts/src/m5/` (lead).

## 9. Git
- Base branch: main
- Base commit SHA: 76b41466ffa270f74f0c0a9dc61954878d03d455
- Implementation branch: 129-sign-up-argon2id-hashing
- Reviewed implementation commit SHA: 0c636cc7f8c1413c56c76a5b875def3ad4b01ae2
- Pushed to origin: no
- Working tree at handoff: clean (apart from this handoff)
- PR: UNAVAILABLE - not opened yet

## 10. Instructions for Claude's review
- Review range: `76b41466ffa270f74f0c0a9dc61954878d03d455...0c636cc7f8c1413c56c76a5b875def3ad4b01ae2`
- Focus first on: `infra/users.repository.ts` (error sanitizing, unique-key detection), `application/sign-up.service.ts` (mode order, policy before hashing), `http/sign-up.schema.ts` (strict body, `termsAccepted: true`)
- Security surfaces touched (A-K): authentication / passwords, secrets in logs
- Documentation consistency check needed: yes. Schema location (API-21 vs R4); PROPOSED `M5_EMAIL_ALREADY_REGISTERED`.
- Commands to re-run: unit `pnpm --filter @chainops/api test`; int command from §7 last row
- Out of scope, don't review: `src/platform/db/database.int.spec.ts` #87 failures; the parallel fixture-ID contention in other M5 int files
