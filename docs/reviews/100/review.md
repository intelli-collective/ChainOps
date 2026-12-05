# Claude Review - #100 feat(platform): add call context, error mapping and validation pipe

## 1. Phase and reviewed revision
- Handoff: docs/reviews/100/handoff.md
- Module / developer / tool: platform / Dulmina03 / Claude Code
- Review range: 16131e12cb9230f4efdcd6f0e395f8c77dba9850...1af0b6ec2ccf9b90eabf358fabcd2d048e813e42 (branch 100-call-context-error-mapping, PR https://github.com/intelli-collective/ChainOps/pull/329)
- Revision check: handoff matches the code (merge-base = base SHA; changed-file list matches `git diff --name-status`; after the reviewed SHA only `docs/reviews/100/handoff.md` changes)
- Reviewer: Claude (Opus 5.5), 2026-12-05. Note: the same tool session wrote the implementation, so this is not an independent review; the lead's review on the PR is still required.
- Skills applied: code-review + documentation-consistency (security-deployment-review limited to error disclosure and logging)

## 2. Overall decision
**PASS** - all three acceptance criteria are met and tested; only Low findings remain.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R100-01 | Low | apps/api/src/platform/errors/problem-details.filter.ts:40 | The `http.unexpected_error` log line has the `event` key twice: the pino-http child binding (`http.request`, logger.options.ts customProps) and the filter's own value. JSON parsers keep the last one, but some log tools may not. Observed in a real run. | Lead decides: drop `event` from the pino-http customProps, or log the filter's event under a different key. | CONFIRMED | Open (owner: lead) |
| R100-02 | Low | apps/api/src/platform/errors/problem-details.ts:96 | Nest `HttpException`s with an unlisted status (e.g. 405, 406, 415) become 500 `PLATFORM_INTERNAL_ERROR` and are logged as unexpected. Nest itself does not throw them on current routes. | Map them when a route first needs them (e.g. 415 → 400). | POSSIBLE (no current route throws them) | Open (owner: lead) |
| R100-03 | Low (docs) | apps/api/src/platform/validation/schema-validation.pipe.ts:20 | API-11's example uses field-error code `REQUIRED`, which is not in the catalogue; contracts.d.ts (Rule 0) types `FieldError.code` as `ErrorCode`. The code follows Rule 0 (correct per R5). The example in API-Conventions should be fixed. | Lead updates the API-11 example, or adds field-level codes to the catalogue. | CONFIRMED | Open (owner: lead) |
| R100-04 | Low (docs) | apps/api/src/platform/context/platform-context.module.ts:8 | ADR-002 r10.1 names a `CorrelationInterceptor`; the code uses the nestjs-cls middleware, which runs earlier and also covers guards and 404s. Marked ASSUMPTION. | Lead confirms, or ADR-002 wording is amended. | CONFIRMED | Open (owner: lead) |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| PlatformError → problem+json with `code` from the catalogue | Met | Met | `[AC-T-P-011-01]` in problem-details.spec.ts and problem-details.http.spec.ts (409 body checked field by field, content type checked) |
| Invalid body → 400 with field errors | Met | Met | `[AC-T-P-011-02]` in schema-validation.pipe.spec.ts and problem-details.http.spec.ts (Zod issues, unknown keys, unreadable JSON) |
| Correlation id appears in logs and the response header | Met | Met | `[AC-T-P-011-03]` in correlation-id.spec.ts and problem-details.http.spec.ts; the reviewer's real api run showed one `correlationId` equal to `X-Request-Id`, in the request log and the error log |
Not counted as requirements: Error-Codes §1.1 mapping (PROPOSED; implemented as written)

## 7. Security observations
- Error disclosure (API-14, BE-18): `detail` is a user-written Result message, a field message, or a fixed sentence. Thrown causes, SQL and stack traces never reach the body. Tested for `Error`, `UnavailableError` with a cause, and `PlatformError` with an internal message.
- Logs: the cause and stack go to the logs only, through the existing masking (`maskSecrets`, redact paths); this ticket does not change them.
- Header trust: a client `X-Request-Id` is accepted only as a UUID, lower-cased; any other value is replaced and never echoed back.
- Validation: unknown keys are rejected by strict schemas; field errors are capped at 50; Nest still strips `__proto__` keys.
- Auth, permissions, signer, sandbox, webhooks: not touched. The test-only controller uses `@Public()` and is not in AppModule.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `pnpm lint` | PASS | PASS (pre-commit hook and root run at the reviewed SHA) |
| `pnpm typecheck` | PASS | PASS |
| `pnpm --filter @chainops/api test` | PASS 78/78 | PASS 78/78 |
| `pnpm test:int` | FAIL (2, pre-existing) | Confirmed: the same 2 `database.int.spec.ts` tests fail on clean `main` 16131e1 |
- Coverage and the quality of the tests: the ACs are tested end to end through a real Nest HTTP server and in isolation; the negative cases (bug, unavailable, unknown route, bad JSON, non-UUID header) are covered.
- Missing tests: none needed for this ticket. The worker's `runWithCorrelationId` use is a follow-up.

## 9. Unverified items
- CI for PR #329: build, lint, typecheck and test-unit were still pending at review time; commitlint, pr-title, commit-hygiene and pr-body passed.
