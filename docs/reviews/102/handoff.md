# Review Handoff - #102 ci(platform): add e2e workflow with Playwright on the Compose stack

## 1. Phase
- Ticket: #102 / T-P-018 - ci(platform): add e2e workflow with Playwright on the Compose stack
- Module: platform (lead path `.github/`; reviewer @Trishan0)
- Developer: achinim2004
- Development tool: Claude Code (Opus 5.5)
- Date: 2026-12-06

## 2. Objective
Run Playwright tests on the Compose stack on every PR and nightly, so integration slices have a
home.

## 3. Implemented
- `.github/workflows/e2e.yml`: PR to `main`, nightly 02:00 UTC, `workflow_dispatch`.
  `pnpm chainops:init` (throwaway secrets), builds only `deps` (dev image) and `hardhat-node`,
  `up -d --no-build`, waits for `/api/v1/health/ready` and the web root (10 min max), runs
  `pnpm test:e2e`, prints logs (not hardhat-node's) on failure, always `down --volumes`.
- `apps/web/playwright.config.ts`: Playwright 1.65.2, `e2e/**/*.e2e.ts`, one worker, chromium,
  base URL `http://127.0.0.1:3000` (`CHAINOPS_E2E_BASE_URL` overrides).
- `apps/web/e2e/smoke.e2e.ts`: home page answers 2xx and shows its `h1` "Home" (by role).
- `apps/web/e2e/support/stack.ts`: `resetChain()` restarts hardhat-node and waits for its
  healthcheck (genesis state).
- `pnpm test:e2e` in the root and web `package.json`; web `tsconfig.json` includes the e2e files.

## 4. Changed files
```
A	.github/workflows/e2e.yml
A	apps/web/e2e/smoke.e2e.ts
A	apps/web/e2e/support/stack.ts
M	apps/web/package.json
A	apps/web/playwright.config.ts
M	apps/web/tsconfig.json
M	package.json
M	pnpm-lock.yaml
A	docs/reviews/102/handoff.md
```

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-030-git-workflow-main-only.md - rules 7.3, 7.5
- docs/predev/01-Decisions/ADR/ADR-010-testing.md - Playwright 1.65.2, rule 10 (seeders)
- docs/predev/02-Platform/Testing-Conventions.md - TST-01, TST-12, TST-13
- docs/predev/02-Platform/Local-Setup-and-CI-Outline.md - §2, §4 (`pnpm test:e2e`)
- docs/predev/01-Decisions/ADR/ADR-011-ci-images-compose-contract-rule.md - rule 17 (8545 unpublished)
- ASSUMPTION: nightly time 02:00 UTC.
- ASSUMPTION: chain reset by restarting hardhat-node, because Hardhat 3.24 rejects `hardhat_reset`
  ("Method hardhat_reset is not supported", seen in CI). TST-12's example uses `hardhat_reset`;
  the lead may want TST-12 updated.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Smoke test passes in CI | Met | PR #364, run 47679664474: `✓ [AC-T-P-018-01] the home page loads on the Compose stack`, "1 passed" |
| Job is NOT required until Sprint 3 (ADR-030 r7.3) | Met | Ruleset unchanged by this PR; `e2e.yml` header states it |
| Scope: helper to seed fixtures between tests | Not met (blocked) | No `pnpm db:seed` or module seeders exist (ADR-010 rule 10); see 8 |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm lint` | workspace | PASS | |
| `pnpm --filter @chainops/web typecheck` | web | PASS | includes the e2e files |
| `pnpm --filter @chainops/web exec playwright test --list` | e2e | 1 test | |
| CI `e2e`, run 47679664474 | Compose stack | PASS (1 passed) | the squashed head has the same tree |
| CI other jobs on PR #364 | all | PASS (11/11) | |
- Coverage: UNAVAILABLE - not measured
- Not run locally: the stack and the e2e test (no Docker on this machine).

## 8. Known limitations and unfinished items
- Fixture seeding is not in the helper. ADR-010 rule 10: each module provides a seeder and
  `pnpm db:seed` runs them (M5 → M1 → M4 → M2 → M3); none exist yet. Options: (a) follow-up
  ticket for `pnpm db:seed`, then the helper calls it; (b) seed only the M5 tenancy fixtures now.
  Lead decides.
- Existing bug in `infra/compose/compose.dev.yaml` (not changed here): `up --build` builds
  `apps/api/Dockerfile` for api, migrate and worker and tags it `chainops-dev:local`, replacing
  the dev image, so `deps` fails with "pnpm: not found". The `build: !reset null` inside the
  `x-dev` anchor is not applied through `<<:`. The workflow avoids it by building only `deps`
  and `hardhat-node`. `pnpm dev` on a fresh machine may hit the same bug; needs a follow-up.
- `chmod -R a+rwX .` in CI: the dev containers run as uid 1000 and write into the checkout.

## 9. Git
- Base branch: main
- Base commit SHA: 55c1023
- Implementation branch: 102-e2e-playwright-workflow
- Reviewed implementation commit SHA: c01998a
- Pushed to origin: yes
- Working tree at handoff: clean
- PR: #364 (draft)

## 10. Instructions for Claude's review
- Review range: `55c1023...c01998a`
- Focus first on: `e2e.yml` (build only deps and hardhat-node, readiness loop, cleanup), `stack.ts` (restart reset)
- Security surfaces touched (A-K): CI only; `contents: read`, no `pull_request_target`, actions pinned by SHA; hardhat-node logs (public test keys) left out of the failure output; secrets generated per run
- Documentation consistency check needed: yes - TST-12 `hardhat_reset` vs Hardhat 3.24
- Commands to re-run: `pnpm --filter @chainops/web exec playwright test --list`; CI `e2e`
- Out of scope, don't review: the compose.dev.yaml bug in 8
