# Review Handoff - #411 project-scoped routes resolve the organization

## 1. Phase
- Ticket: #411 / S-01 - project-scoped routes resolve the organization
- Module: M5 Platform & Access; M1/M2 HTTP tests only
- Developer: ACHINTHA JAYAWICKARAMA / achinthailusha
- Development tool: Codex
- Date: 2026-12-12

## 2. Objective
Resolve project-only request scope without requiring an organization slug. Runs and deployments must answer for the caller's project and hide another organization's project.

## 3. Implemented
- Resolve organization from project ID through the verified session user's live organization membership.
- Preserve explicit-slug checks, deleted-resource exclusion, archived-project reads and downstream permissions.
- Use real context resolution and SessionGuard in both HTTP suites; replace only session lookup and unrelated services.
- Add real foreign-tenant fixtures and context regression coverage.

## 4. Changed files
- M apps/api/src/modules/m1-pipeline/http/runs.controller.int.spec.ts
- M apps/api/src/modules/m2-deployment/http/deployments.controller.int.spec.ts
- M apps/api/src/modules/m5-platform/application/call-context.service.spec.ts
- M apps/api/src/modules/m5-platform/application/call-context.service.ts
- M apps/api/src/modules/m5-platform/http/request-scope.ts
- M apps/api/src/modules/m5-platform/infra/projects.repository.ts
- M apps/api/src/modules/m5-platform/public/call-context-factory.int.spec.ts
- M apps/api/test/support/m5/permission-real.ts
- A apps/api/test/support/m5/request-context.providers.ts

## 5. Approved references
- GitHub issue #411 - S-01 acceptance and 12 Dec assignment to Achintha; Fazreen reviews/tests M5 changes.
- docs/predev/07-Development-Plan/redesign-2026-12/ChainOps-Demo-Tickets.md - S-01
- AGENTS.md - R1-R7, sections 6-7
- docs/predev/06-AI-Dev-Kit/modules/M5/AGENTS.md - request scope and tenancy rules
- docs/predev/06-AI-Dev-Kit/modules/M1/AGENTS.md - HTTP regression expectations
- docs/predev/06-AI-Dev-Kit/modules/M2/AGENTS.md - deployment HTTP regression expectations
- docs/predev/02-Platform/Backend-Conventions.md - BE-19-BE-23
- docs/predev/02-Platform/API-Conventions.md - API-06
- docs/predev/02-Platform/Testing-Conventions.md - TST-02, TST-03, TST-04, TST-06, TST-09
- Requirements: C-003; API-06; S-01; AC-M1.4.F02; AC-T-M2-003
- Not approved / open: none. Local plan's owner is stale; the live issue explicitly reassigns this ticket.

## 6. Acceptance criteria
| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
|---|---|---|
| S-01 own-project lists return 200 | Not verified | Both HTTP suites retain list/detail assertions and now inject the real context factory; Docker is unavailable |
| S-01 another organization's project returns 404 | Not verified | Both HTTP suites seed a real foreign project and assert 404; Docker is unavailable |
| S-01 HTTP specs use the real context factory | Met | request-context.providers.ts constructs CallContextFactoryFacade and CallContextService over the real DatabaseService |
| Invalid project scope remains 404 before a DB read | Met | Unit test `[S-01] a malformed project-only scope is 404 before any database read` |
| Database outage remains unavailable | Met | Unit test `[S-01] project-only requests report database outages as unavailable` |
| Non-author runs the ticket's test steps | Not verified | PENDING - manual, non-author (Fazreen) |

## 7. Verification
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
|---|---|---|---|
| pnpm lint | Entire workspace | PASS | 8 tasks successful; Prettier passed |
| pnpm typecheck | Entire workspace | PASS | 7 tasks successful |
| corepack pnpm --filter @chainops/api exec vitest run --project unit src/modules/m5-platform/application/call-context.service.spec.ts src/modules/m5-platform/domain/org-slug.rules.spec.ts | Context and slug unit suites | PASS | 2 files, 9 tests passed |
| corepack pnpm --filter @chainops/api exec vitest run --project integration src/modules/m5-platform/public/call-context-factory.int.spec.ts src/modules/m1-pipeline/http/runs.controller.int.spec.ts src/modules/m2-deployment/http/deployments.controller.int.spec.ts | Real context contract and both HTTP suites | NOT RUN | Attempted; global setup failed: Could not find a working container runtime strategy; no tests executed |
- Coverage: UNAVAILABLE - runner did not produce coverage.
- Not run: database/HTTP/contract tests require Docker/PostgreSQL 18; E2E is not applicable to this enabler.
- Limitations: Windows Node 24.14.0 differs from pinned 24.23.0. Temporary Corepack shims supplied pnpm on PATH for Turbo; no repository tooling configuration changed. Test sessions use fixed lookup; real SessionGuard, CLS, context facade/service and DB queries remain in the HTTP harness.
- Failures: initial typecheck identified a test parameter union; corrected and re-run successfully. Initial tool runs hit pnpm/cache permissions and missing pnpm shim; resolved for final checks.
- Flaky tests: none observed.

## 8. Known limitations and unfinished items
- All database/HTTP acceptance still requires execution with Docker and a non-author test run.
- Required Claude/security review is pending. No claim of ticket completion or permission to merge.
- Open questions for owners: none.

## 9. Git
- Base branch: main
- Base commit SHA: 359b8749784f321fb270ef4fea38eb9818cfdb3e
- Implementation branch: 411-fix-project-route-context
- Reviewed implementation commit SHA: 71aad4b87c963f6852a867746efc012072f8dcaa
- Pushed to origin: yes
- Working tree at handoff: implementation clean; only this handoff is uncommitted before its separate documentation commit
- PR: https://github.com/intelli-collective/ChainOps/pull/444 (draft)

## 10. Instructions for Claude's review
- Review range: `359b8749784f321fb270ef4fea38eb9818cfdb3e...71aad4b87c963f6852a867746efc012072f8dcaa`
- Focus first on: findForUserInTx's membership/deletion filters, explicit-slug behavior, and whether both HTTP harnesses exercise real request scope.
- Security surfaces touched (A-K from the security invariants): B (tenant scope); A is exercised by test SessionGuard only, with no production authentication changes.
- Documentation consistency check needed: no contract/convention changes; request-scope comments updated alongside the fix.
- Commands to re-run: section 7's three affected integration suites with Docker; focused unit suites; pnpm lint and pnpm typecheck if the diff changes.
- Out of scope, don't review: C-05/C-07 screens, S-02 demo seed, permission semantics, sessions, migrations, deployments to any chain.
