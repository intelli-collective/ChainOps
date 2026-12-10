# Review Handoff - #163 feat(m5): add the createProject wizard command

## 1. Phase
- Ticket: #163 / T-M5-014 - feat(m5): add the createProject wizard command
- Module: M5 Platform & Access
- Developer: Fazreen Fathima
- Development tool: Claude Code (Sonnet 5.5)
- Date: 2026-12-08

## 2. Objective
`POST /orgs/{slug}/projects` creates a project in one transaction: project row, creator as PM, M1 setup steps, M4 default policy, first run, audit `m5.project.created`. Any failing step rolls everything back. Idempotency-Key is used.

## 3. Implemented
- `CreateProjectService.createProject(ctx, CreateProjectInput)` (C-031). The M1 reads (granted repositories, `main` check, pipeline validation) run before the transaction (BE-12). The writes run in one transaction: `insertWithCreatorPmInTx` → `linkRepositoryInTx` → `createInitialConfigInTx` → `createDefaultInTx` → `createFirstRunInTx` → `audit.recordInTx`.
- A step that returns a failed `Result` is thrown inside the transaction (`StepFailed`) so that it rolls back, then returned as the result. A step that throws (C-015) propagates the error.
- `createInOrganization`: slug → organization through the caller's membership (404 for non-member, unknown or deleted). `ctx` comes from the session user only (BE-20).
- `ProjectsRepository.insertWithCreatorPmInTx`: `ON CONFLICT DO NOTHING` on the T-07 partial unique index returns `name_taken` → `M5_PROJECT_NAME_TAKEN` (409).
- `ProjectsController` `POST /orgs/:slug/projects`, `@Requires('project.create')`. The Idempotency-Key header is required and used as `requestKey`. Replays are answered by the existing global interceptor.
- `PlatformAccessHttpModule.withDependencies([...])`, composed in `src/app.module.ts` with M1 `PipelineModule` and M4 `GovernanceModule`, the same pattern as `PipelineJobsModule.withDependencies` in `worker.module.ts`.
- OpenAPI spec and api-client regenerated.

## 4. Changed files
```
M  apps/api/openapi.json
M  apps/api/src/app.module.ts                       (lead path: composition root)
A  apps/api/src/modules/m5-platform/application/create-project.service.ts
A  apps/api/src/modules/m5-platform/application/create-project.service.spec.ts
A  apps/api/src/modules/m5-platform/http/projects.controller.ts
A  apps/api/src/modules/m5-platform/http/projects.schema.ts
A  apps/api/src/modules/m5-platform/http/projects.int.spec.ts
M  apps/api/src/modules/m5-platform/infra/projects.repository.ts
M  apps/api/src/modules/m5-platform/platform-access.http.module.ts
M  packages/api-client/src/schema.ts                (generated)
```

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-024-project-and-org-lifecycle.md - §6 (6.2 one transaction and step order, 6.4 requestKey)
- docs/predev/04-Contracts/Contract-Catalogue.md - C-031, C-015
- packages/contracts/src/m5/project-commands.ts (`CreateProjectInput`, `ProjectLifecycleCommands`), m1/project-setup.ts, m4/policies.ts
- docs/predev/04-Contracts/Jobs-and-Events.md - #33 `m5.project.created` (details: name, repositoryId, repositoryFullName, firstRunId)
- docs/predev/04-Contracts/Permission-Catalogue.md - row 8 `project.create` (Owner/Admin)
- docs/predev/04-Contracts/Error-Codes.md - `M5_PROJECT_NAME_TAKEN`, `M5_FORBIDDEN`, `PLATFORM_NOT_FOUND`, `PLATFORM_VALIDATION_FAILED`
- docs/predev/07-Development-Plan/Deferred-Decisions/M5.md - LATER-M5-013 (no drafts)
- Requirements: M5.4.F01, M1.3.F01, FR-M5-009
- Not approved / open: `M5_PROJECT_NAME_TAKEN` is PROPOSED in Error-Codes.md (name unique per org); ADR-024 6.3 (commit resolved at checkout) is PROPOSED and is M1's job.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Any step failing rolls back everything (integration test) | Met | `projects.int.spec.ts` "[T-M5-014-AC1] a failure at step %s…" (link, config, policy throws, firstRun): project/member/audit row counts unchanged, and the same name is free afterwards. Unit tests: `create-project.service.spec.ts` AC1 ×2 |
| Creator is PM | Met | `projects.int.spec.ts` "[T-M5-014-AC2] creates the project with the creator as its only PM…" (`project_members` = [{admin, pm}]) |
| Uses Idempotency-Key | Met | `projects.int.spec.ts` AC3 ×3: same key replay → same 201 body and one project, one first run; same key with a different body → `PLATFORM_IDEMPOTENCY_KEY_REUSED`; no key → 400 |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm lint` | repo | PASS | 8/8 tasks, at ca17b96 |
| `pnpm typecheck` | repo | PASS | 7/7 tasks, at ca17b96 |
| `npx vitest run --project unit` (apps/api) | all API unit | PASS | 58 files, 423 tests (13 new) |
| `npx vitest run --project integration src/modules/m5-platform/http/projects.int.spec.ts` | new int test | PASS | 13/13, private Testcontainers DB |
| `npx vitest run --project integration` (apps/api) | all API int | FAIL (unrelated) | 469 passed, 18 skipped, 1 failed: `webhook.controller.int.spec.ts` rate-limit test (5 s timeout under full-suite load; passes when run alone). `database.int.spec.ts` fails to load: `spawn pnpm ENOENT` (Windows spawn, untouched file) |
| `npx vitest run --project integration src/app-wiring.int.spec.ts …webhook… …database…` | re-run | PASS except database.int.spec (same ENOENT) | `AppModule` boots with the new wiring |
| `pnpm openapi:generate` | spec drift | PASS | output committed in ca17b96 |
- Coverage: UNAVAILABLE - not run with coverage.
- Not run, and why: `pnpm test:e2e` (no UI in this ticket; the stack's M1/M4 bindings are fail-closed placeholders).
- Test limitations: M1 `ProjectSetupService` and M4 `PolicyService` are test stand-ins that ignore `tx`, so the rollback test proves the M5 rows only. M1/M4 rows roll back with the same `tx` once the real services land.

## 8. Known limitations and unfinished items
- In the running app, `PROJECT_SETUP_SERVICE` and `POLICY_SERVICE` are still M1/M4 TEMP-STAND-INs that reject every call, so the route returns 500 until T-M1-012 and T-M4-005 merge (fail-closed, nothing is written).
- Invitations: the `invitations` body field is refused (strict schema), and the service also refuses a non-empty list. `invitationIds` is always []. This moves to the invitations ticket (T-06 table, ADR-027).
- `m5.PROJECT_LIFECYCLE_COMMANDS` stays bound to the M5 TEMP-STAND-IN. Its only consumer is web over HTTP, and `CreateProjectService` lives in the HTTP module, so binding it in `PlatformAccessModule` would need M1/M4 imports there. ASSUMPTION; to settle when archive/restore are built.
- ASSUMPTIONs in code: framework fixed to `hardhat`; name ≤100 / description ≤500 / commands ≤1000 characters; M1 field reasons pass through via a `Failure<string>` → `Failure` cast (`passThrough`); the Idempotency-Key header is required on this route.
- `m1.run.started_manually` is left to M1's `createFirstRunInTx` (M1 owns that audit action).
- Open questions for owners: (1) Lead: is `withDependencies` in `src/app.module.ts` the wanted composition pattern for API modules? (2) M5 owner: confirm the description and command length limits.

## 9. Git
- Base branch: main
- Base commit SHA: bf4a0b313b9c3020d1805b4fd8dd4e31cc41bcef
- Implementation branch: 163-create-project-wizard-command
- Reviewed implementation commit SHA: ca17b96c19698b1036a5762bd66359e95dcebada
- Pushed to origin: no
- Working tree at handoff: clean (apart from this handoff)
- PR: UNAVAILABLE - not opened yet

## 10. Instructions for Claude's review
- Review range: `bf4a0b3...ca17b96`
- Focus first on: transaction and rollback logic in `create-project.service.ts` (StepFailed, the order of calls, no network call inside the transaction); tenant scoping in `createInOrganization`; the `ON CONFLICT` target and predicate matching the T-07 partial index; `app.module.ts` wiring.
- Security surfaces touched: B (authorization: `project.create`, 404 across tenants), C (M4 default policy v1 created in the same transaction), K (Idempotency-Key, duplicates).
- Documentation consistency check needed: yes. Check C-031's `invitations[]` against the ticket's "members only" scope, and the C-031 `ReasonCode` typing against M1's `Result<…, string>` from `validatePipelineConfig`.
- Commands to re-run: `npx vitest run src/modules/m5-platform/application/create-project.service.spec.ts`; `npx vitest run --project integration src/modules/m5-platform/http/projects.int.spec.ts src/app-wiring.int.spec.ts` (from apps/api).
- Out of scope, don't review: `apps/api/openapi.json` and `packages/api-client/src/schema.ts` (generated).

## Fix round 1
- Previous reviewed SHA: ca17b96c19698b1036a5762bd66359e95dcebada; new reviewed SHA: f81da67 (`git rev-parse f81da67`)
- Base unchanged: bf4a0b313b9c3020d1805b4fd8dd4e31cc41bcef. History rewritten by fixup + autosquash: `git range-diff bf4a0b3..ca17b96 bf4a0b3..f81da67` (commit 1 unchanged, commits 2 and 3 amended).

| Finding | What changed | Files | Test evidence |
|---|---|---|---|
| R163-03 | `@ApiHeader` declares `Idempotency-Key` as a required uuid header; OpenAPI and api-client regenerated (`header: { "Idempotency-Key": string }`) | apps/api/src/modules/m5-platform/http/projects.controller.ts, apps/api/openapi.json, packages/api-client/src/schema.ts | `pnpm openapi:generate` (output committed); `npx vitest run src/platform/openapi` PASS 4/4 |
| R163-05 | The test double fails `M1_REPOSITORY_NOT_GRANTED` with category `notFound` (catalogue value) | apps/api/src/modules/m5-platform/http/projects.int.spec.ts | `npx vitest run --project integration src/modules/m5-platform/http/projects.int.spec.ts src/app-wiring.int.spec.ts` PASS 14/14 |

- Re-run: `npx tsc --noEmit` and eslint on m5-platform/http PASS; pre-commit hook (lint + typecheck) PASS on both fixup commits.
- Not fixed here: R163-01 (follow-up ticket, M5 owner), R163-02 (Deferred-Decisions update, lead) and R163-04 (contract typing, lead + M1). These are owner actions, not code in this ticket.
