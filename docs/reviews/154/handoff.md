# Review Handoff - #154 create a run and enqueue it on push to the release branch

## 1. Phase
- Ticket: #154 / T-M1-010 - create a run and enqueue it on push to the release branch
- Module: M1 Pipeline & Execution
- Developer: Trishan
- Development tool: Codex
- Date: 2026-12-08

## 2. Objective
Admit verified pushes to the connected release branch. Commit the delivery, exact-commit run, and execution job together.

## 3. Implemented
- Claim each delivery once, lock the project lifecycle, and bind the latest saved pipeline config to the new Queued run.
- Match pusher email through the real M5 members directory. Keep the ChainOps author nullable and record the GitHub pusher login when present.
- Preserve delivery records for archived projects, disabled runs, quota refusals, and ignored pushes.

## 4. Changed files
Cumulative implementation and verification files, including the review fixes.

| Status | Path |
|---|---|
| A | apps/api/src/modules/m1-pipeline/application/trigger-run.service.ts |
| M | apps/api/src/modules/m1-pipeline/application/webhook.service.ts |
| M | apps/api/src/modules/m1-pipeline/http/environments.controller.int.spec.ts |
| M | apps/api/src/modules/m1-pipeline/http/github-install.controller.int.spec.ts |
| M | apps/api/src/modules/m1-pipeline/http/github-repositories.controller.int.spec.ts |
| M | apps/api/src/modules/m1-pipeline/http/github-setup.controller.int.spec.ts |
| M | apps/api/src/modules/m1-pipeline/http/runs.controller.int.spec.ts |
| M | apps/api/src/modules/m1-pipeline/http/webhook.controller.int.spec.ts |
| M | apps/api/src/modules/m1-pipeline/infra/runs.repository.ts |
| M | apps/api/src/modules/m1-pipeline/infra/webhook-deliveries.repository.ts |
| M | apps/api/src/modules/m1-pipeline/pipeline.http.module.ts |
| M | apps/api/src/modules/m1-pipeline/pipeline.module.ts |
| M | apps/api/src/modules/m5-platform/application/members-directory.service.ts |
| M | apps/api/src/modules/m5-platform/public/members-directory.facade.ts |
| M | apps/api/src/modules/m5-platform/public/members-directory.int.spec.ts |
| M | apps/api/test/support/stand-ins/m5/members-directory.stand-in.ts |
| M | docs/predev/01-Decisions/ADR/ADR-020-authorization.md |
| M | docs/predev/01-Decisions/ADR/ADR-024-project-and-org-lifecycle.md |
| M | docs/predev/01-Decisions/ADR/ADR-026-pipeline-rules.md |
| M | docs/predev/03-Shared-Data/Shared-Tables.md |
| M | docs/predev/04-Contracts/Contract-Catalogue.md |
| M | docs/predev/04-Contracts/contracts.d.ts |
| M | packages/contracts/src/m5/members-directory.ts |

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-018-github-integration-security.md - rules 2 and 3
- docs/predev/01-Decisions/ADR/ADR-019-authentication-sessions-email-signup.md - rules 8.2 and 8.3
- docs/predev/01-Decisions/ADR/ADR-026-pipeline-rules.md - rules 4, 7, and 12
- docs/predev/03-Shared-Data/Shared-Enums-and-States.md - run and webhook delivery codes
- docs/predev/04-Contracts/Contract-Catalogue.md - C-002 and C-033
- docs/predev/04-Contracts/contracts.d.ts - project lifecycle and member directory signatures
- docs/predev/04-Contracts/Error-Codes.md - lifecycle and unavailable error codes
- docs/predev/04-Contracts/Jobs-and-Events.md - m1.execute-run
- docs/predev/02-Platform/Configuration-List.md - §4 run limits
- Requirements: FR-M1-023…028, FR-M1-072…075, FR-M5-090, BR-003, BR-023
- Not approved / open: transaction-aware pusher matching. ASSUMPTION: the daily quota resets at UTC midnight. Adjust the day boundary if the owner specifies a different reset time.

## 6. Acceptance criteria
| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
|---|---|---|
| #154 rollback leaves no run and no job | Met | `[AC-M1.3.F02] rolls back the delivery, run and real queue insert together` |
| #154 same delivery twice produces one run | Met | `[AC-M1.3.F02] queues the exact commit once for concurrent copies of a release push` |
| #154 unmatched pusher leaves run author null | Met | `[AC-M1.3.F02] stores a null run author when the pusher does not match a member` |
| #154 archived project records delivery and creates no run | Met | `[FR-M5-090] records an archived project delivery without creating work` |
| AC-M1.3.F02 ignored branch creates no run | Met | Non-release branch coverage in webhook.controller.int.spec.ts and release-branch condition in webhook.service.ts |
| AC-M1.3.F02 multiple pushes execute one run at a time per project | Not verified | Ingress exercised with concurrent deliveries. Worker execution was outside the focused webhook test. |
| AC-M1.7.F01 job submission uses the durable queue | Met | Webhook integration tests query the actual pg-boss job table and verify its payload and rollback. |

## 7. Verification
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
|---|---|---|---|
| `pnpm lint` | Workspace | PASS | 8 tasks successful |
| `pnpm typecheck` | Workspace | PASS | 7 tasks successful |
| `pnpm --filter @chainops/api test src/modules/m1-pipeline` | M1 API unit tests, sandbox attempt | FAIL | webhook-body-parser.spec.ts could not bind 127.0.0.1 |
| `pnpm --filter @chainops/api test src/modules/m1-pipeline` | M1 API unit tests, with localhost access | PASS | 9 files and 30 tests |
| `pnpm test:int src/modules/m1-pipeline/http/webhook.controller.int.spec.ts` | API, PostgreSQL and pg-boss | PASS | 1 file and 12 tests |
| `pnpm test` and `pnpm test:int` | Full workspace unit and API integration suites | NOT RUN | Focused suites cover the changed M1 ingress. |
| `pnpm test:e2e` | Browser and full runner flow | NOT RUN | No browser or deployed stack changes. |
- Coverage: UNAVAILABLE - test runners did not collect coverage.
- Not run, and why: full unit, integration, and browser suites as noted above.
- Test limitations: signed fixture payloads and real local database/queue. No live GitHub delivery or worker execution in the focused integration suite.
- Failures: the sandboxed parser suite needed a loopback listener. Its retry with localhost access passed.
- Flaky tests: none observed.
- Untested acceptance criteria: per-project worker scheduling.

## 8. Known limitations and unfinished items
- The M5 members directory takes another database connection for its lookup while the webhook transaction holds one. A burst that occupies the API pool can stall lookups until a connection is released. The focused suite exercises two concurrent requests.
- The workspace-wide lint and typecheck passed. Full CI and Claude review are pending.
- Open questions for owners: C-033 calls for pusher matching inside ingress, and the existing M5 directory signature has no transaction argument. M1 and M5 owners should decide whether to approve a transaction-aware lookup (recommended) or explicitly allow a membership read before the write transaction.

## 9. Git
- Base branch: main
- Base commit SHA: cb883de9fa15b9ef5e05732dfe17c44c18b78444
- Implementation branch: 154-trigger-runs-on-push
- Reviewed implementation commit SHA: 2c76c90421b3234e994d0b07eb9fe9149c73dfdf (see Fix round 4)
- Pushed to origin: no
- Working tree at handoff: clean at implementation commit before writing this handoff
- PR: UNAVAILABLE - not opened yet

## 10. Instructions for Claude's review
- Review range: `7aa3ec0c41a35518006a1adb0396e045e90e61eb...70de9783d2e92c2607193ec43be01c4b89b6cea6`
- Focus first on: replay claim and rollback, concurrent archive and quota checks, and pusher lookup pool usage.
- Security surfaces touched: H, webhooks and the GitHub App.
- Documentation consistency check needed: yes, C-033 transaction wording and provider signatures.
- Commands to re-run: `pnpm test:int src/modules/m1-pipeline/http/webhook.controller.int.spec.ts` and `pnpm --filter @chainops/api test src/modules/m1-pipeline`.
- Out of scope, don't review: worker execution, manual and rerun admission, and unrelated workspace files.

## Fix round 1

- Previous reviewed implementation SHA `70de9783d2e92c2607193ec43be01c4b89b6cea6`
- Local fixup SHA `2cd6dd0471d4518064f830ac05f856d36d32041b`
- Base SHA `7aa3ec0c41a35518006a1adb0396e045e90e61eb`

| Finding | What changed | File | Evidence |
|---|---|---|---|
| R154-02 | Covered disabled runs and a tombstoned project. Both produce the documented delivery result and zero runs and jobs. | apps/api/src/modules/m1-pipeline/http/webhook.controller.int.spec.ts | The two HTTP integration cases passed. |
| R154-03 | Added a structured warning for missing pipeline config. Admission rolls back and the same delivery succeeds after the config is restored. T-M5-014 and T-M1-012 specify seeding config v1 in the wizard flow. | apps/api/src/modules/m1-pipeline/application/trigger-run.service.ts, apps/api/src/modules/m1-pipeline/http/webhook.controller.int.spec.ts | `[R154-03] keeps a release delivery retryable when its project has no config` passed. |
| R154-04 | Created the push actor context through the existing M5 system context factory. | apps/api/src/modules/m1-pipeline/application/webhook.service.ts | Typecheck and webhook integration suite passed. |
| R154-05 | Clarified that failed GitHub deliveries require an explicit redelivery through the UI or API. | docs/predev/04-Contracts/Contract-Catalogue.md | [GitHub redelivery documentation](https://docs.github.com/en/webhooks/testing-and-troubleshooting-webhooks/redelivering-webhooks) |

| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
|---|---|---|---|
| `pnpm lint` | Workspace | PASS | 8 tasks |
| `pnpm typecheck` | Workspace | PASS | 7 tasks |
| `pnpm test:int src/modules/m1-pipeline/http/webhook.controller.int.spec.ts` | GitHub webhook API, PostgreSQL and pg-boss | PASS | 15 tests |

R154-01 remains open. AGENTS.md §8.1 and §8.6 require approval before changing a shared facade or editing another module. ASSUMPTION: M1 and M5 should approve a transaction-aware member lookup, so admission can use a single connection and retain the existing transaction boundary. Moving the read before admission would require an approved change to the C-033 timing rule. The burst regression will verify at least 10 distinct deliveries when the approved fix lands. Rebase and re-review remain pending.

## Fix round 2

- Previous reviewed implementation SHA `70de9783d2e92c2607193ec43be01c4b89b6cea6`
- Previous local fixup SHA `2cd6dd0471d4518064f830ac05f856d36d32041b`
- New implementation SHA `5c04a209f335a1430b9fbaffaa0e2763c65564bf`
- Review range `7aa3ec0c41a35518006a1adb0396e045e90e61eb...5c04a209f335a1430b9fbaffaa0e2763c65564bf`
- M5 approval for the C-003/C-033 change was confirmed by the developer in this session.

| Finding | What changed | Files | Evidence |
|---|---|---|---|
| R154-01 | M1 calls `findProjectMemberByEmailInTx` with the existing ingress transaction. The M5 facade and stand-in implement the new method. The existing standalone lookup continues to own its transaction. | apps/api/src/modules/m1-pipeline/application/trigger-run.service.ts, apps/api/src/modules/m5-platform/application/members-directory.service.ts, apps/api/src/modules/m5-platform/public/members-directory.facade.ts, apps/api/test/support/stand-ins/m5/members-directory.stand-in.ts | Both 25-delivery burst cases passed with one accepted delivery, attributed run, and job per push. The M5 contract test exercised normalized email, tenant scope, and a membership change on the caller's transaction. |
| R154-01 contract | Documented the transaction-aware method and aligned the C-033 provider references with the ingress calls. | packages/contracts/src/m5/members-directory.ts, docs/predev/04-Contracts/contracts.d.ts, docs/predev/04-Contracts/Contract-Catalogue.md, docs/predev/01-Decisions/ADR/ADR-026-pipeline-rules.md | Workspace typecheck and lint passed. |

| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
|---|---|---|---|
| `pnpm lint` | Workspace | PASS | 8 tasks |
| `pnpm typecheck` | Workspace | PASS | 7 tasks |
| `pnpm --filter @chainops/api test src/modules/m1-pipeline src/modules/m5-platform/application/members-directory.service.spec.ts` | M1 and members directory units | PASS | 10 files, 34 tests |
| `pnpm test:int src/modules/m1-pipeline/http/webhook.controller.int.spec.ts src/modules/m5-platform/public/members-directory.int.spec.ts` | Webhook bursts and M5 directory contract | PASS | 2 files, 36 tests |

All five review findings have local fixes. Coverage was unavailable because the focused commands did not collect it. Full workspace test suites, rebase onto current main, and Claude re-review remain pending.

## Fix round 3

- Previous reviewed implementation SHA `5c04a209f335a1430b9fbaffaa0e2763c65564bf`
- New implementation SHA `59c824113d7f1ec67f52f90394ed0f10f7c2b9bd`
- Review delta `5c04a209f335a1430b9fbaffaa0e2763c65564bf..59c824113d7f1ec67f52f90394ed0f10f7c2b9bd`
- Base SHA `7aa3ec0c41a35518006a1adb0396e045e90e61eb`

| Finding | What changed | Files | Evidence |
|---|---|---|---|
| R154-06 | Registered and exported the existing M5 project lifecycle and members directory stand-ins in each isolated HTTP test app. All five already provide the call context factory. | apps/api/src/modules/m1-pipeline/http/{environments,github-install,github-repositories,github-setup,runs}.controller.int.spec.ts | Full API integration suite passed across all 59 files. |
| R154-07 | Aligned the lifecycle docs with the existing C-002 `assertProjectActiveInTx` call and the project row lock during webhook admission. | docs/predev/01-Decisions/ADR/ADR-020-authorization.md, docs/predev/01-Decisions/ADR/ADR-024-project-and-org-lifecycle.md, docs/predev/03-Shared-Data/Shared-Tables.md, docs/predev/04-Contracts/Contract-Catalogue.md | Verified the four references against the call in apps/api/src/modules/m1-pipeline/application/trigger-run.service.ts. |

Section 4 lists the complete cumulative implementation diff. The review report remains as supplied by the reviewer.

| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
|---|---|---|---|
| `pnpm lint` | Workspace | PASS | 8 tasks |
| `pnpm typecheck` | Workspace | PASS | 7 tasks |
| `pnpm test` | Full workspace unit suite | PASS | 7 tasks, 1,005 Vitest tests |
| `pnpm test:int` | Full API integration suite | PASS | 59 files, 454 passed, 1 skipped |
| `pnpm test:e2e` | Browser and full stack | NOT RUN | The review findings cover test wiring and documentation. |

The integration suite skipped the Hardhat-dependent RPC case because a local RPC URL was unavailable. Coverage was unavailable because the commands did not collect it. Re-review and verification after rebasing onto current main remain pending.

## Fix round 4 - rebase onto current main

- Old base and head: `7aa3ec0c41a35518006a1adb0396e045e90e61eb`, `59c824113d7f1ec67f52f90394ed0f10f7c2b9bd`
- New base and implementation SHA: `cb883de9fa15b9ef5e05732dfe17c44c18b78444`, `2c76c90421b3234e994d0b07eb9fe9149c73dfdf`
- Fixup commits are squashed. Conflicts in the five HTTP test harnesses were resolved by keeping both sides. The added and removed lines outside `docs/reviews` are identical to the old range.

| Command | Result | Key output |
|---|---|---|
| `pnpm lint`, `pnpm typecheck`, `pnpm test` | PASS | API 55 files |
| `pnpm test:int` | PASS | 62 files, 470 passed, 1 skipped |
| `pnpm openapi:generate` | PASS | no changes |
| `pnpm test:e2e` | NOT RUN | left to CI |

