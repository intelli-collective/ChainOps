# Review Handoff - #88 feat(platform): add config validation, masked logging and health checks

## 1. Phase
- Ticket: #88 / T-P-009 - feat(platform): add config validation, masked logging and health checks
- Module: platform (shared infra, lead path `apps/api/src/platform/`; reviewer: lead)
- Developer: Dulmina03
- Development tool: Claude Code (Opus 5.5)
- Date: 2026-12-05

## 2. Objective
Fail fast on bad configuration, log safely with secret masking, and expose liveness and readiness endpoints for Compose and CI (ADR-009).

## 3. Implemented
- `platform/config`: Zod schemas for api, worker and migrate from Configuration-List (services, types, profile defaults, hosted refusals, api wallet-key refusal); `loadConfig()` with names-only `ConfigError`; global typed `ConfigService` from validated values only (`skipProcessEnv`).
- `platform/logging`: nestjs-pino params, ADR-009 r10 redact paths, `maskSecrets()` by value on every written line, `service`/`level`/`correlationId` fields, correlation hook for #100, pretty output for `CHAINOPS_LOG_FORMAT=pretty`.
- `platform/health`: api `/api/v1/health/live` and `/ready` (cached check, 503 Problem Details), worker `/internal/health/live`; `QueueService.isRunning` getter for readiness.
- Entry points validate config before start-up; Nest uses the pino logger.
- Compose api/worker healthchecks use the new endpoints (open item from #86).

## 4. Changed files
- M apps/api/package.json
- M apps/api/src/app.module.ts
- M apps/api/src/main.spec.ts
- M apps/api/src/main.ts
- M apps/api/src/migrate.ts
- A apps/api/src/platform/config/config.schema.ts
- A apps/api/src/platform/config/load-config.spec.ts
- A apps/api/src/platform/config/load-config.ts
- A apps/api/src/platform/config/platform-config.module.ts
- M apps/api/src/platform/db/database.int.spec.ts
- A apps/api/src/platform/health/health.controller.ts
- A apps/api/src/platform/health/health.http.module.ts
- A apps/api/src/platform/health/health.int.spec.ts
- A apps/api/src/platform/health/problem.ts
- A apps/api/src/platform/health/readiness.service.spec.ts
- A apps/api/src/platform/health/readiness.service.ts
- A apps/api/src/platform/health/worker-health.controller.ts
- A apps/api/src/platform/health/worker-health.http.module.ts
- A apps/api/src/platform/logging/correlation.ts
- A apps/api/src/platform/logging/logger.options.spec.ts
- A apps/api/src/platform/logging/logger.options.ts
- A apps/api/src/platform/logging/mask-secrets.ts
- A apps/api/src/platform/logging/platform-logging.module.ts
- M apps/api/src/platform/platform.module.ts
- M apps/api/src/platform/queue/queue.service.ts
- M apps/api/src/worker.module.ts
- M apps/api/src/worker.spec.ts
- M apps/api/src/worker.ts
- M apps/api/vitest.config.ts
- M infra/compose/compose.yaml
- M pnpm-lock.yaml

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-009-config-logging-health.md - rules 1-14, security notes (versions in Sources)
- docs/predev/02-Platform/Logging-and-Health.md - LOG-01..10, HLT-01..04
- docs/predev/02-Platform/Configuration-List.md - CFG-01..05, §1-§9 tables
- docs/predev/04-Contracts/Error-Codes.md - `PLATFORM_UNAVAILABLE` (503)
- docs/predev/02-Platform/API-Conventions.md - API-10 Problem Details shape
- docs/predev/01-Decisions/ADR/ADR-008-jobs-pg-boss.md - rule 26 (X-Request-Id, correlation)
- Not approved / open: `pino-pretty` 13.2.0 dependency (developer OK 2026-12-05, no ADR names it); `CHAINOPS_SETUP_TOKEN` optional in schema (ASSUMPTION)

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Missing required env var → process exits with one clear message | Met | `load-config.spec.ts` `[AC-T-P-009-01]` (2 tests); `env -i node dist/{main,worker,migrate}.js` → one line each, exit 1 |
| A unit test proves a key/token value is masked in log output | Met | `logger.options.spec.ts` `[AC-T-P-009-02] masks a key or token value wherever it appears in a log line` |
| Readiness fails while the database is unreachable | Met | `readiness.service.spec.ts` `[AC-T-P-009-03]` (2); `main.spec.ts` `[AC-T-P-009-03] fails readiness with Problem Details…`; `health.int.spec.ts` 200 with Testcontainers; live stack: `compose stop postgres` → 503, start → 200 |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm lint` | repo | PASS | |
| `pnpm typecheck` | repo | PASS | |
| `pnpm test` | unit | PASS | api 49, contracts 611 |
| `pnpm test:int` | integration (Testcontainers PG 18) | PASS | 23 tests |
| `env -i … node dist/main.js` / `worker.js` / `migrate.js` | config fail-fast | PASS | names only, exit 1 |
| `docker compose … up -d --wait` | dev stack | PASS | api, worker, web, postgres, hardhat-node healthy |
| stop/start `postgres` while polling `/health/ready` | AC 3 live | PASS | 503 with problem+json and `retry-after: 10`, then 200 |
- Coverage: UNAVAILABLE - coverage not configured for the api project
- Not run, and why: e2e (T-P-018 not built); hosted profile only by unit tests
- Test limitations: Linux + Docker Desktop only

## 8. Known limitations and unfinished items
- `process.env` still read in `platform/db`, `platform/queue`, `migrate.ts`; the ADR-009 r4 lint rule is not added (follow-up ticket, developer decision 2026-12-05).
- LOG-04 `module` field helper; migrate still logs with `console`; web `/healthz` (ADR-009 r16) belongs to a web ticket.
- Correlation ID creation (UUIDv7, nestjs-cls) arrives with #100.
- Diff about 1,060 lines (about 330 tests), above the ~600 aim.
- Open questions for owners: confirm `pino-pretty`; confirm `CHAINOPS_SETUP_TOKEN` optional; hosted default `CHAINOPS_EMAIL_TRANSPORT=smtp` makes a hosted worker require SMTP settings before OQ-18 is decided

## 9. Git
- Base branch: main
- Base commit SHA: 513d429353d42da0eb4ead7cf0b919a65b5d4558
- Implementation branch: 88-config-logging-health
- Reviewed implementation commit SHA: 4f56226c13133f60faf256678ec7a014234cdeb1
- Pushed to origin: yes
- Working tree at handoff: clean (except this file)
- PR: https://github.com/intelli-collective/ChainOps/pull/325

## 10. Instructions for Claude's review
- Review range: `513d429...4f56226`
- Focus first on: secret handling in `logger.options.ts` and `mask-secrets.ts`; names-only errors in `load-config.ts`; the api wallet-key refusal; readiness caching and timeout; public routes and internal-only worker route
- Security surfaces touched: secrets and environment separation, logging of secrets, public health routes
- Documentation consistency check needed: yes, schema names, services and defaults against Configuration-List
- Commands to re-run: `pnpm --filter @chainops/api test`; `pnpm --filter @chainops/api exec eslint .`
- Out of scope, don't review: modules m1-m5, `packages/**`, platform/db and platform/queue beyond `isRunning`

## Fix round 1
- Previous reviewed SHA: 4f56226c13133f60faf256678ec7a014234cdeb1
- New reviewed SHA: c2379e40e3874141e530dd179c64cddcaa65d282
- Base unchanged: 513d429353d42da0eb4ead7cf0b919a65b5d4558 (fixups autosquashed, so commit SHAs changed). Delta: `git range-diff 513d429..4f56226 513d429..c2379e4`

| Finding | Change | Files | Evidence |
|---|---|---|---|
| R88-01 | api schema refuses `CHAINOPS_EMAIL_TRANSPORT=console` with `CHAINOPS_EMAIL_VERIFICATION=required` on hosted (ADR-019 r7.5) | `config.schema.ts`, `load-config.spec.ts` | `[ADR-019 rule 7.5] refuses console email…` PASS |
| R88-02 | A timed-out database query is kept and reused; no new query starts while it retries | `readiness.service.ts`, `readiness.service.spec.ts` | `does not start a second database query while a timed-out one still retries` PASS |
| Missing test (section 8) | Unit test for worker liveness and degraded queue | `worker-health.controller.spec.ts` (new) | `[ADR-009 rule 14] stays live…` PASS |

Commands re-run: `pnpm --filter @chainops/api test` PASS (52); `pnpm --filter @chainops/api exec eslint .` PASS; `pnpm --filter @chainops/api typecheck` PASS.

## Fix round 2 (rebase only)
- Previous reviewed SHA: c2379e40e3874141e530dd179c64cddcaa65d282 (base 513d429353d42da0eb4ead7cf0b919a65b5d4558)
- New reviewed SHA: e259c8e4be5a35fa5b6b24daaf5fab4c4aade96b
- New base: db536e97bc3c6ee438656fe287d67f2eec32a6c4 (`main` after #97). Delta: `git range-diff 513d429..c2379e4 db536e9..e259c8e` (all five commits `=`, no code change)
- Why: GitHub "Update branch" added merge commit 6d3b013, and commit 97b69b0 (`.github/scripts/commit-hygiene.mjs`, author Trishan0, committer web-flow, Copilot co-author trailer) was pushed to this branch; `commit-hygiene` failed (ADR-030 rules 3 and 6). Both were dropped by rebasing onto `main`; the hygiene-script change belongs in its own lead PR.
- Commands re-run on e259c8e: `pnpm lint` PASS; `pnpm typecheck` PASS; `pnpm test` PASS (api 52); `pnpm test:int` 26 PASS, 2 FAIL in `database.int.spec.ts` (`[#87 AC1]` expects 3 migrations, #97 added a 4th; `[#87] applies a module's first table migration…` EISDIR). Both fail identically on `main` db536e9 without #88 (checked in a separate worktree), so they are not caused by this PR.

## Fix round 3 (rebase only)
- Previous reviewed SHA: e259c8e4be5a35fa5b6b24daaf5fab4c4aade96b (base db536e97bc3c6ee438656fe287d67f2eec32a6c4)
- New reviewed SHA: 31db60ee47d11de55dc8e9527796f13f480b0e14
- New base: 2069a595c121ec54380c959f06943b3bd92a2c78 (`main` after #321). Delta: `git range-diff db536e9..e259c8e 2069a59..31db60e` (all five commits `=`)
- Why: a second GitHub "Update branch" merge commit (0668acb, author Trishan0) failed `commit-hygiene`; dropped by rebasing onto `main` (ADR-030 rule 6).
- Commands re-run: `pnpm lint` PASS; `pnpm typecheck` PASS; `pnpm test` PASS (api 52).
