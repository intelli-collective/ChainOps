# Review Handoff - #79 feat(platform): add NestJS api, worker and migrate entry points

## 1. Phase
- Ticket: #79 / T-P-002 - add NestJS api, worker and migrate entry points
- Module: platform (reviewer: lead)
- Developer: trishan-dev
- Development tool: Claude Code (Claude Sonnet 5.5)
- Date: 2026-12-04

## 2. Objective
Create `apps/api` with three entry points and an empty skeleton for each of the five modules.

## 3. Implemented
- `main.ts` (`rawBody: true`, `/api/v1` prefix, `CHAINOPS_API_PORT`, JSON 404), `worker.ts` (application context, SIGTERM), `migrate.ts` (stub)
- `AppModule`, `WorkerModule`, empty `PlatformModule`; five module skeletons with `public/` and `infra/tables/`
- Unit test per entry point (Vitest 5 with SWC)
- `apps/api/Dockerfile` and `.dockerignore`
- Outside ticket text (user accepted): empty `m1-pipeline/signer-internal/index.ts` (Scaffold Spec b.3), no import alias

## 4. Changed files
```
A  .dockerignore
A  apps/api/{Dockerfile,package.json,tsconfig.json,tsconfig.build.json,vitest.config.ts}
A  apps/api/src/{main,worker,migrate}.ts and .spec.ts
A  apps/api/src/{app,worker}.module.ts
A  apps/api/src/platform/platform.module.ts
A  apps/api/src/modules/m{1..5}-*/ (3 module files, public/index.ts, public/tokens.ts, .gitkeep folders)
A  apps/api/src/modules/m1-pipeline/signer-internal/index.ts
M  pnpm-lock.yaml
M  pnpm-workspace.yaml
M  tsconfig.json
```

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-001-repository-tooling.md - r1, r3, r5, r6
- docs/predev/01-Decisions/ADR/ADR-002-backend-nestjs-modules.md - r1-r4, r9
- docs/predev/01-Decisions/ADR/ADR-010-testing.md - r1, r7
- docs/predev/01-Decisions/ADR/ADR-017-signing-and-nonce.md - r1.2
- docs/predev/06-AI-Dev-Kit/Repository-Scaffold-Spec.md - b.3
- docs/predev/02-Platform/Repository-Structure.md - sections 2, 3, 6
- docs/predev/02-Platform/Backend-Conventions.md - BE-1, BE-2, BE-33, BE-36
- Requirements: UNAVAILABLE - ticket cites ADR-002 and RS sections only
- Not approved / open: base image codename (trixie); Scaffold Spec b.3 lists more than the ticket (see section 8)

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| `pnpm --filter api build` passes | Met | command run, PASS |
| api answers an unknown path with a JSON 404 | Met | apps/api/src/main.spec.ts (inside and outside `/api/v1`); curl against the container |
| worker starts and stops cleanly on SIGTERM | Met | apps/api/src/worker.spec.ts; `docker stop` on the worker container, exit 0 |
| a unit test per entry point runs in `pnpm test` | Met | 3 spec files, 4 tests |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| pnpm exec turbo run lint lint:root typecheck test build --force | 56d199e | PASS | 14 tasks; api 4 tests, config 24 tests |
| pnpm --filter api build | working tree before commit | PASS | |
| pnpm install --frozen-lockfile | 56d199e | PASS | |
| pnpm exec commitlint --from origin/main --to HEAD | 2 commits | PASS | |
| docker build -f apps/api/Dockerfile . | 56d199e | PASS | |
| container: migrate | 56d199e image | PASS | exit 0 |
| container: api 404 and stop, worker run and stop | image built before commit | PASS | both exit 0; runs as `node` |
- Coverage: UNAVAILABLE - run without coverage
- Not run, and why: integration and e2e (none exist yet); CI (T-P-003); Windows, macOS and arm64 image
- Test limitations: the worker spec signals through an injected emitter; local Node is 24.18.0, pin is 24.23.0 (the image uses 24.23.0)

## 8. Known limitations and unfinished items
- Scaffold Spec b.3 items left to their tickets: config, logging, health (T-P-009), db and drizzle config (T-P-008), queue (T-P-010), errors, context, validation (T-P-011), test support (T-P-012), module AGENTS.md/CLAUDE.md (T-P-016)
- The JSON 404 fallback is registered after `app.init()`; later middleware must be added before it. T-P-011 replaces the body with problem+json
- On SIGTERM the api closes through Nest shutdown hooks; a host process then ends by signal
- Signer alias `@chainops/m1/signer-internal` still does not resolve: M1 signer ticket
- New dependencies not named by package in an ADR: unplugin-swc 2.0.0, @swc/core 1.16.22 (user accepted); `allowBuilds` disables the @swc/core install script
- Commit and PR titles write "nestjs": `subject-case` rejects the ticket title
- Open questions for owners: none

## 9. Git
- Base branch: main
- Base commit SHA: 237c0312693ca6027a07d52790e55868510d6be5
- Implementation branch: 79-api-worker-migrate-entry-points
- Reviewed implementation commit SHA: 56d199e0ee5e1b158be2bba6c8b217cf86ec5117
- Pushed to origin: yes
- Working tree at handoff: clean
- PR: https://github.com/intelli-collective/ChainOps/pull/309 (draft)

## 10. Instructions for Claude's review
- Review range: `237c0312693ca6027a07d52790e55868510d6be5...56d199e0ee5e1b158be2bba6c8b217cf86ec5117`
- Focus first on: apps/api/src/main.ts (404 fallback), worker.ts (shutdown), Dockerfile, .dockerignore
- Security surfaces touched (A-K from the security invariants): signer placeholder and secrets hygiene in the image; letters UNAVAILABLE - reviewer to map
- Documentation consistency check needed: yes, Scaffold Spec b.3 against the ticket scope
- Commands to re-run: pnpm lint, pnpm typecheck, pnpm test, pnpm --filter api build, docker build
- Out of scope, don't review: pnpm-lock.yaml contents
