# Review Handoff - #155 add the run executor walking skeleton with stub stages

## 1. Phase

- Ticket: #155 / T-M1-011 - add the run executor walking skeleton with stub stages
- Module: M1 Pipeline & Execution
- Developer: Trishan
- Development tool: Codex
- Date: 2026-12-07

## 2. Objective

Register the worker job, claim each Queued run once, and record the six stage results in order.

## 3. Implemented

- Authorize `m1.execute-run` before claiming a project-scoped run. Claim and stage initialization commit together.
- Run the local stubs and call M4's C-009 facade outside M1 transactions. Drop late stage writes that lose the run-state check.
- Preserve the existing heartbeat, expiry, and pre-claim retry settings. Once a claim commits, an infrastructure error cannot restart execution.

## 4. Changed files

- A apps/api/src/modules/m1-pipeline/application/stage-runner.service.ts
- A apps/api/src/modules/m1-pipeline/infra/run-execution.repository.ts
- A apps/api/src/modules/m1-pipeline/jobs/execute-run.handler.int.spec.ts
- A apps/api/src/modules/m1-pipeline/jobs/execute-run.handler.ts
- M apps/api/src/modules/m1-pipeline/pipeline.jobs.module.ts
- M apps/api/src/worker.module.ts

## 5. Approved references

- docs/predev/01-Decisions/ADR/ADR-026-pipeline-rules.md - rules 1, 5, 8 and 13.
- docs/predev/01-Decisions/ADR/ADR-008-jobs-pg-boss.md - rules 15, 17 and 24.
- docs/predev/01-Decisions/ADR/ADR-024-project-and-org-lifecycle.md - rule 2.1 assigns queued cancellation and its audit to the archive transaction.
- docs/predev/04-Contracts/Jobs-and-Events.md and Permission-Catalogue.md - the `m1.execute-run` entry and `system.run.execute`.
- Requirements: M1.4.F01, M1.7.F01, BR-003.
- Not approved / open: none.

## 6. Acceptance criteria

| AC          | Status | Evidence |
| ----------- | ------ | -------- |
| AC-M1.7.F01 | Met    | Two concurrent deliveries execute one run. A later replay preserves every row. Wrong-project jobs and late stage results cannot write. |
| AC-M1.4.F01 | Met    | Six ordered, terminal stage rows on the stub path. Slither failure skips Policy and runs Cleanup. An archived-project refusal prevents a claim. Only the ticket's walking skeleton is covered here. |

## 7. Verification

| Command | Scope | Result | Notes |
| ------- | ----- | ------ | ----- |
| `pnpm lint` | Workspace | PASS | Seven successful tasks. |
| `pnpm typecheck` | Workspace | PASS | Six successful tasks, also rerun by the commit hook. |
| `pnpm test` | Workspace unit tests | PASS | Six successful tasks outside the sandbox. API reported 387 passing tests in 51 files. The first, sandboxed attempt blocked subprocess tests. |
| `pnpm --filter @chainops/api test:int src/modules/m1-pipeline/jobs/execute-run.handler.int.spec.ts` | Executor integration tests | PASS | Five tests with PostgreSQL and the real execution repository. |
| `git diff --cached --check` | Implementation diff | PASS | No whitespace errors. |

- Coverage: UNAVAILABLE - these runs did not collect coverage.
- Not run, and why: full integration and browser E2E suites. Local integration runs focused on the executor and its database records.
- Test limitations: the focused suite calls the registered queue callback with M4 and M5 stand-ins. It does not exercise a real Slither process.

## 8. Known limitations and unfinished items

- The existing M4 fail-closed binding and unavailable sandbox prevent a passing production scan until the real providers land. #226 supplies the sandbox.
- #174 owns the full outcome mapping, approval handoff, and failure notification transaction. #240 owns interrupted-worker recovery and orphan cleanup.
- Archive cancellation and audit remain with the archive flow. This job refuses archived projects before claiming them.
- Open questions for owners: none.

## 9. Git

- Base branch: main
- Base commit SHA: 29d1bfd1138ba4a1e424895f78fba075f4f9a1a6
- Implementation branch: 155-add-run-executor
- Reviewed implementation commit SHA: 63e3d946ea6b21106e9f77b0ec9b0764ac27190b
- Pushed to origin: yes
- Working tree at handoff: implementation clean, handoff pending commit
- PR: https://github.com/intelli-collective/ChainOps/pull/383

## 10. Instructions for Claude's review

- Review range: `29d1bfd1138ba4a1e424895f78fba075f4f9a1a6...63e3d946ea6b21106e9f77b0ec9b0764ac27190b`
- Focus first on: authorization and project scope, atomic claim, stale-write guards, cleanup after failure, and worker-only wiring.
- Security surfaces touched (A-K from the security invariants): authorization and worker execution. The stub adds no container access.
- Documentation consistency check needed: yes, for ADR-026 state ordering and the boundary with #174, #226, and #240.
- Commands to re-run: `pnpm lint`, `pnpm typecheck`, and the executor integration command above.
- Out of scope, don't review: real sandbox tools, approval handoff, archive orchestration, and worker recovery.
