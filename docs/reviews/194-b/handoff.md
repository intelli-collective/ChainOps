# Review Handoff - #194 test(platform): full core flow (PR 2: push to run outcome)

## 1. Phase
- Ticket: #194 / F-17 (TM9)
- Module: platform (test only, over M1, M4, M5)
- Developer: trishan-dev
- Development tool: Claude Code (Sonnet 5.6)
- Date: 2026-12-24

## 2. Objective
Prove that a signed push goes through the real API, queue and worker to a finished run. Partial delivery of #194.

## 3. Implemented
One integration test. No production code changed.

## 4. Changed files
From `git diff --name-status 3e417181...e72f4ba4`:
- apps/api/test/integration/walking-skeleton.int.spec.ts (A)

## 5. Approved references
- #194 original acceptance; ADR-010; Testing-Conventions TST-07, TST-08

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Test green in CI | Met | all checks on PR #545 passed; commits since moved to PR #543 |
| Same webhook delivered twice gives one run | Met | second push in the test: one run, duplicateCount 1 |
| Signed push reaches a run outcome | Met | finished and passed, six stages, approval pending |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm exec vitest run --project integration test/integration/walking-skeleton` (apps/api) | this test, real PostgreSQL | PASS | 1 test |
| `pnpm typecheck` | all workspaces | PASS | |

## 8. Open points
- Faked: GitHub's HTTP answers (token, source archive) and `RunDockerClient`. So container isolation, real Hardhat and real Slither are not exercised here.
- The fake Slither result is clean, so the policy-blocked path is not covered here.
- No audit event is asserted: Jobs-and-Events.md lists none for a push-triggered run that passes and waits for approval (`m1.run.started_manually` is manual only, `m4.run.auto_approved` needs human approval off).
- Local replay of the push fixture is not documented yet.
