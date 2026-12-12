---
name: chainops-testing
description: Plan and run the right ChainOps tests for a change (unit, integration, end-to-end, Hardhat), including negative cases, and report the real commands, results, coverage and not-run tests for the phase Review Handoff. Use when asked to test or verify ChainOps code, or when re-running claimed results in a review. Not for code review or feature work.
---

# ChainOps testing

## 1. Discover; don't assume
- Read the root and app `package.json` scripts. The package manager is pnpm (`pnpm-lock.yaml`).
- Read the test configs (`vitest.config.*`, `playwright.config.*`, `hardhat.config.*`) and the CI workflows in `.github/workflows/`. Use the repo's own commands. CI defines what must pass.
- Rules: `docs/predev/02-Platform/Testing-Conventions.md` (TST-xx): Vitest, Testcontainers PostgreSQL 18, Playwright, Hardhat node; test names start with the AC ID; job handlers get a "delivered twice" test; other modules only through stand-ins in `apps/api/test/support/stand-ins/`. If the repo differs, follow the repo and report the gap.

## 2. Pick tests from the change
- Run `git diff --name-only origin/main...HEAD` and map the files to modules and to their tests: co-located specs, module test folders and contract tests.
- Run in this order:
  1. type-check and lint for the touched packages;
  2. unit tests for the touched modules;
  3. integration tests (database, pg-boss, API routes) when data, jobs, permissions or contracts changed;
  4. end-to-end tests only when a user flow changed, or when asked.
- Include these ChainOps negative cases where they apply:
  - permission denied for each role (Org Owner/Admin/Member, project PM/Developer, run-approver list);
  - an archived project, and wrong org/project scoping;
  - invalid or untrusted input (ABI, constructor arguments, CSV export);
  - a duplicate or replayed request (`Idempotency-Key`, webhook delivery ID), a job retry, a timeout.
- For governance or deployment changes, also cover:
  - approval states and self-approval on/off;
  - a run from a branch other than `main`;
  - Local Hardhat versus Sepolia gating, checked on Local Hardhat only.

## 3. Run
- Run each command and record its exit code and summary. For long suites, run a focused subset first (by file path or `-t`).
- Use only the Local Hardhat node (chain 31337) and Testcontainers or local PostgreSQL. Never use Sepolia keys, real RPC URLs, real funds, the team's shared Neon database or the hosted database.
- If a test needs a real secret, stop and report it. Don't go looking for the secret.
- Don't deploy, push or publish anything.
- Don't change application code to make a test pass; report the failure instead. If the user asked you to write tests, change test files only.
- If a command can't run (no Docker, missing dependencies), report it as NOT RUN with the reason. Never report it as passed.

## 4. Report (this table goes into the phase handoff unchanged)
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
|---|---|---|---|

After the table, list:
- **Coverage:** the coverage the runner printed, by package or file, if it printed any. Otherwise write `UNAVAILABLE - <reason>`. Never estimate coverage.
- **Not run:** each test or suite not executed, with the reason.
- **Limitations:** what the tests can't show (for example: mocked RPC, Local Hardhat only, no Docker, no e2e).
- **Failures:** each failure, with its file and line and the first error.
- **Flaky tests:** any that look flaky.
- **Untested acceptance criteria:** any criterion with no test.

Rules:
- A result is PASS only if you ran the command in this session and saw it succeed, or it comes with a linked CI run for the same commit SHA. Anything else is NOT RUN or UNVERIFIED.
- Demo-path tickets: report each "How to test" step separately. Steps a non-author must run by hand are `PENDING - manual, non-author` until that person records the result (Definition of Done A19).
- Record the commit SHA the tests ran against. Results from another commit don't count for the handoff.

## 5. When Claude re-runs tests in a review
- Re-run only the commands that the handoff's section 10 names, plus any PASS claim that covers a high-risk acceptance criterion. Don't re-run the whole suite unless asked.
- Run them in a worktree at the reviewed SHA (`git worktree add ../review-<issue> <sha>`), never in the developer's dirty working tree.
- For each command, compare your result with the handoff's. A mismatch goes into the review's Testing assessment and becomes a High finding.
