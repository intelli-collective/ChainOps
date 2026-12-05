# Review Handoff - #100 feat(platform): add call context, error mapping and validation pipe

## 1. Phase
- Ticket: #100 / T-P-011 - feat(platform): add call context, error mapping and validation pipe
- Module: platform (shared infra, lead path)
- Developer: Dulmina03
- Development tool: Claude Code (Opus 5.5)
- Date: 2026-12-05

## 2. Objective
Give every controller and handler the same CallContext, request correlation and error-to-HTTP mapping: nestjs-cls correlation ID, PlatformError/UnavailableError/Result helpers with problem+json mapping, and a Standard Schema validation pipe with field errors.

## 3. Implemented
- `platform/context`: nestjs-cls middleware (all routes) with `correlationIdFor` (UUID `X-Request-Id` kept, else new UUIDv7), `X-Request-Id` response header, log mixin source; `CallContextFactory.create` / `runWithCorrelationId`.
- pino-http `genReqId` now uses the same `correlationIdFor` (the old non-UUID regex is removed).
- `platform/errors`: `UnavailableError`, `ValidationFailedError`, `ResultFailureError`; `ok` / `fail` / `toProblem`; `toProblemResponse` (catalogue status → category default → 500); global `ProblemDetailsFilter` (api runtime only).
- `platform/validation`: `createSchemaValidationPipe()` wraps Nest 12 `StandardSchemaValidationPipe`; at most 50 field errors.
- `main.ts` fallback 404 outside `/api/v1` uses the same Problem Details shape.
- Dependency: `nestjs-cls` 7.1.0 (named by ADR-002 r8 and ADR-008 r26).

## 4. Changed files
- M apps/api/package.json, M pnpm-lock.yaml
- M apps/api/src/main.ts, M apps/api/src/main.spec.ts
- A apps/api/src/platform/context/{call-context.factory.ts, correlation-id.ts, correlation-id.spec.ts, platform-context.module.ts}
- M apps/api/src/platform/errors/platform.error.ts
- A apps/api/src/platform/errors/{problem-details.ts, problem-details.filter.ts, problem-details.spec.ts, problem-details.http.spec.ts, result.ts}
- M apps/api/src/platform/logging/{correlation.ts, logger.options.ts}
- M apps/api/src/platform/platform.module.ts
- A apps/api/src/platform/validation/{schema-validation.pipe.ts, schema-validation.pipe.spec.ts}

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-002-backend-nestjs-modules.md - rules 7 (Result/thrown), 8 (CallContext, cls only for correlation), 10 (pipeline order), 11 (Standard Schema)
- docs/predev/01-Decisions/ADR/ADR-007-api-conventions.md - rules 6-8 (Problem Details members, codes, statuses), 16 (X-Request-Id)
- docs/predev/01-Decisions/ADR/ADR-008-jobs-pg-boss.md - rule 26 (UUIDv7 correlation in cls)
- docs/predev/02-Platform/API-Conventions.md - API-10, API-11, API-13, API-14
- docs/predev/02-Platform/Backend-Conventions.md - BE-13..BE-23
- docs/predev/04-Contracts/Error-Codes.md - §1.1 category → HTTP, §2 rows
- docs/predev/04-Contracts/contracts.d.ts - §3 PlatformError classes, §17 ProblemDetails, FieldError
- Not approved / open: Error-Codes §1.1 mapping is PROPOSED (used as written)

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| PlatformError → problem+json with `code` from the catalogue | Met | `[AC-T-P-011-01]` tests in problem-details.spec.ts and problem-details.http.spec.ts |
| Invalid body → 400 with field errors | Met | `[AC-T-P-011-02]` tests in schema-validation.pipe.spec.ts and problem-details.http.spec.ts (incl. unreadable JSON) |
| Correlation id appears in logs and the response header | Met | `[AC-T-P-011-03]` tests in correlation-id.spec.ts and problem-details.http.spec.ts; a manual run of the real api log line showed one `correlationId` equal to the `X-Request-Id` header |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm lint` (root) | all workspaces + root | PASS | |
| `pnpm typecheck` (root) | all workspaces | PASS | |
| `pnpm --filter @chainops/api test` | api unit, 17 files / 78 tests | PASS | |
| `pnpm test:int` | api integration, 37 tests | FAIL (2) | `database.int.spec.ts` #87 journal-length tests; they fail on clean `main` 16131e1 too, so the failure is older than this change |
- Coverage: UNAVAILABLE - the runner is not set up for coverage
- Not run, and why: e2e (no UI change)
- Test limitations: HTTP pipeline tested with a test-only controller, since no product route takes a body yet

## 8. Known limitations and unfinished items
- `platform/health/problem.ts` still builds its own 503 body (no `detail`/`instance`); switching it changes the exact body that `[AC-T-P-009-03]` checks, so it is left for a follow-up.
- `ProblemDetails` is mirrored in `problem-details.ts` until C-037 is added to packages/contracts.
- Worker job handlers do not call `runWithCorrelationId` yet (QueueService is unchanged); a follow-up adds it with the job envelope.
- Pre-existing: 2 failing integration tests in `database.int.spec.ts` on `main`.
- Open questions for owners (ASSUMPTIONs in code): (1) `FieldError.code` = `PLATFORM_VALIDATION_FAILED` (contracts.d.ts types it `ErrorCode`; the API-11 example uses `REQUIRED`, which is not in the catalogue); (2) `title` comes from the code; (3) Nest 403 → `M5_FORBIDDEN`; (4) a cls middleware is used in place of the `CorrelationInterceptor` from ADR-002 r10.1; (5) non-UUID `X-Request-Id` is replaced; (6) Retry-After 10 s.

## 9. Git
- Base branch: main
- Base commit SHA: 16131e12cb9230f4efdcd6f0e395f8c77dba9850
- Implementation branch: 100-call-context-error-mapping
- Reviewed implementation commit SHA: 1af0b6ec2ccf9b90eabf358fabcd2d048e813e42
- Pushed to origin: yes
- Working tree at handoff: clean
- PR: https://github.com/intelli-collective/ChainOps/pull/329

## 10. Instructions for Claude's review
- Review range: `16131e12cb9230f4efdcd6f0e395f8c77dba9850...1af0b6ec2ccf9b90eabf358fabcd2d048e813e42`
- Focus first on: `problem-details.ts` (no cause leaks, status mapping), `correlation-id.ts` (header trust), `platform-context.module.ts` + `logger.options.ts` (same ID in logs and header)
- Security surfaces touched: error disclosure / logging (secrets masking unchanged); none of signer, sandbox, auth, permissions
- Documentation consistency check needed: yes - FieldError.code vs the API-11 example
- Commands to re-run: `pnpm lint`, `pnpm typecheck`, `pnpm --filter @chainops/api test`
- Out of scope, don't review: module folders, migrations
