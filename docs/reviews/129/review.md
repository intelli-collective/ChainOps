# Claude Review - #129 feat(m5): add sign-up with argon2id password hashing

## 1. Phase and reviewed revision
- Handoff: docs/reviews/129/handoff.md
- Module / developer / tool: M5 / Dulmina03 / Claude Code (Opus 5.5)
- Review range: 76b41466ffa270f74f0c0a9dc61954878d03d455...0c636cc7f8c1413c56c76a5b875def3ad4b01ae2 (branch 129-sign-up-argon2id-hashing, PR none)
- Revision check: handoff matches the code (merge-base = stated base; 13 changed files match §4; only `docs/reviews/129/handoff.md` after the reviewed SHA; both commits Conventional with `Refs #129`; no AI co-author trailers; lockfile adds only `@node-rs/argon2@2.2.2` and its platform binaries)
- Reviewer: Claude (Opus 5.5), 2026-12-05. Note: the same tool wrote the code, so this is not an independent review; the M5 owner's review still applies.
- Skills applied: code-review + security-deployment-review (passwords, secrets in logs) + documentation-consistency

## 2. Overall decision
**PASS WITH WARNINGS** - all acceptance criteria are met and re-verified; the hash cannot reach a response or the error log. The warnings are owner decisions and small test gaps.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R129-01 | Medium | apps/api/src/modules/m5-platform/http/sign-up.schema.ts:1 | API-21 places request schemas in `packages/contracts`; this one is M5-local, so the web form and the OpenAPI client cannot reuse it. The handoff records it as an ASSUMPTION (R4 forbids an unlisted contract change). | Lead decides: move to `packages/contracts/src/m5/` (additive) in this PR or in the web sign-up ticket. | CONFIRMED | Open (owner: lead) |
| R129-02 | Medium | apps/api/src/modules/m5-platform/application/sign-up.service.ts:60 | Sign-up is unthrottled: each request costs ~19 MiB and one argon2 run, and ADR-019 r5.5 applies per-IP throttling to sign-up. The ticket defers abuse limits, and T-M5-006 sets up the throttler per r5. | Make sure T-M5-006 also covers `POST /auth/sign-up` (r5.5); add a note to that ticket. | CONFIRMED by reading | Open (owner: M5, T-M5-006) |
| R129-03 | Low | apps/api/src/modules/m5-platform/http/sign-up.int.spec.ts:104 | The "never logged" check spies on Nest `Logger`, but the 201 and 409 paths it drives log nothing, so that part of the test is close to vacuous. The real leak path (500 → filter logs `err`) is covered by the separate `UsersRepository.insert failure` test, which proves the error has no cause and no hash. | Optional: drive a 500 through HTTP (e.g. stub the repository to throw the sanitized error) and assert the captured filter log has no hash. | POSSIBLE - confirm by counting `logged` entries | Open (accept or follow-up) |
| R129-04 | Low | apps/api/src/modules/m5-platform/http/sign-up.schema.ts:16 | A password over 1,024 characters gets `PLATFORM_VALIDATION_FAILED` instead of `M5_PASSWORD_POLICY_FAILED`. Both are 400 and the field error points at `password`, so users still see a form error. | Accept, or raise the cap and rely on the policy check (it runs before hashing). | CONFIRMED | Open (accept) |
| R129-05 | Low | apps/api/src/modules/m5-platform/http/sign-up.int.spec.ts:59 | `closed` and `invite` modes are tested only in the unit test (config is read once at construction); no HTTP test shows the 403 problem body. | Optional: a second app instance with `CHAINOPS_SIGNUP_MODE=closed`. | CONFIRMED | Open (accept) |
| R129-06 | Low | apps/api/src/modules/m5-platform/infra/users.repository.ts:66 | Any non-duplicate insert failure, including the database being down, answers 500 rather than 503 + Retry-After (Error-Codes §1.1). Recorded in handoff §8. | Map connection-class pg codes (`08***`, `ECONNREFUSED`) to `UnavailableError("database")` without a cause. | CONFIRMED | Open (accept or follow-up) |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Duplicate e-mail → error code from catalogue | Met | Met | 409 `M5_EMAIL_ALREADY_REGISTERED` for a differently cased/spaced e-mail; one row remains (int test, re-run) |
| Hash never logged or returned | Met | Met | Response is built from 3 named fields (`sign-up.controller.ts`); repository returns public columns only; non-duplicate errors are re-thrown without cause (int test, re-run); 409 is not logged by the filter. See R129-03 for test depth. |
| [M5.2.F01] happy path | Met | Met | 201, normalized e-mail, `$argon2id$v=19$m=19456,t=2,p=1$`, `verify` true, no cookie |
| ADR-019 r4.1 / r4.2 | Met | Met | `password-hashing.ts` parameters; policy checked before hashing (bounds cost) |
| ADR-019 r8.1 modes | Met | Met (unit only, R129-05) | `closed` → `M5_SIGNUP_CLOSED`, `invite` → `M5_SIGNUP_INVITE_REQUIRED` |
| FR-M5-023 (terms acceptance) | - | Met | `termsAccepted: z.literal(true)`; missing/false → 400 |
Not counted as requirements (proposals or open questions): `M5_EMAIL_ALREADY_REGISTERED` (PROPOSED in Error-Codes); session creation at sign-up and terms versioning (M5.2.F01 PARTIALLY DEFINED).

## 7. Security observations
- Passwords: argon2id at the ADR-019 parameters via the ADR-named library; per-hash salt (unit test). The plain password is not stored, returned or put in an error.
- Secrets in logs: pino redacts `*.password`; bodies are not logged at info (ADR-009 r9); validation messages from Zod carry no input values; the one path that could echo the hash (Drizzle params / PG `detail`) is sanitized.
- Route marking (R2): `@Public` with a reason; the CSRF guard still runs (cross-site POST → 403, int test).
- Enumeration: 409 reveals that an e-mail exists; accepted residual risk in ADR-019 security notes and Error-Codes (hosted is invite-only, and `invite` refuses all sign-ups here).
- Abuse: see R129-02.
- `ctx` is not built from the body; no permission check is needed for an anonymous public identity operation (IF-M5-002).

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `pnpm --filter @chainops/api test` | PASS (239) | PASS (25 files / 239 tests) |
| `vitest run --project integration src/modules/m5-platform/http/sign-up.int.spec.ts` | PASS (11) | PASS (11) |
| `pnpm lint`, `pnpm typecheck` | PASS | not re-run (pre-commit hook passed on both commits) |
| `pnpm test:int` | FAIL (#87 + fixture contention) | not re-run |
- Coverage and the quality of the tests: good negative coverage (policy, validation, CSRF, duplicate race via unique key, sanitized error). Tests use placeholders, not real credentials (TST-07).
- Missing tests: R129-03, R129-05.

## 9. Unverified items
- The `pnpm test:int` failure in `tenancy.int.spec.ts` / `users.table.int.spec.ts` is attributed to fixed-ID contention between parallel files; not re-run. Verify: both files pass alone (handoff §7), and the failing test changes between runs.
- Load check (ADR-019 Verification: < ~0.5 s per hash at 1 CPU on the VPS) not done; needs the VPS (F-2).
