# Review Handoff - #560 Make native runner proxy reachable on loopback

## 1. Phase
- Ticket: #560 / UNAVAILABLE - operational fix found during TM4-GATE #419, not a demo-ticket ID.
- Module: platform infrastructure supporting M1 pipeline execution.
- Developer: Achintha Jayawickarama.
- Development tool: Codex (GPT-6).
- Date: 2026-12-27.

## 2. Objective
Make the existing loopback Docker socket proxy port usable by a native local worker on Docker Engine 29.10.1 without changing the hosted profile or the internal runner-control network.

## 3. Implemented
- Added a dedicated local-only non-internal network to the proxy service in the native Compose overlay.
- Documented the native Checkout troubleshooting step and network requirement.

## 4. Changed files
- M `infra/compose/compose.local.yaml`
- M `docs/predev/02-Platform/Local-Setup-and-CI-Outline.md`

## 5. Approved references
- `docs/predev/01-Decisions/ADR/ADR-015-run-sandbox.md` rule 3 - proxy controls Docker access; run containers cannot access the socket.
- `docs/predev/01-Decisions/ADR/ADR-011-ci-images-compose-contract-rule.md` rule 17 - local Hardhat publication constraint.
- `docs/predev/05-Security/Security-Decisions.md` section 2 - laptop versus hosted Docker control.
- Not approved / open: native local overlay's loopback publication is marked PROPOSED in `docs/predev/02-Platform/Local-Setup-and-CI-Outline.md`. Tester relayed lead approval for this local proxy adjustment; lead PR review is still required. Hosted policy is unchanged.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| #560-1 Proxy loopback port activates | Met | Recreated proxy from commit `977a6e9f`; Docker reports `127.0.0.1:2375->2375/tcp`; GET containers = 200. |
| #560-2 Disabled proxy API remains denied | Met | GET `/v1.47/version` = 403. |
| #560-3 Control network isolation remains | Met | Rendered Compose config: runner-control internal, only proxy on runner-local-host; live network inspect: one container on each network. |
| #560-4 Native push run reaches Build/Test | Partially met | Local TM4 runs #2 and #5 passed using the same overlay diff; a full run was not repeated after committing `977a6e9f`. |

## 7. Verification
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Notes |
|---|---|---|---|
| `corepack pnpm lint` | Whole repo | PASS | 8/8 tasks; 3 cached. |
| `corepack pnpm typecheck` | Whole repo | PASS | 7/7 tasks; 1 cached. |
| `docker compose --env-file <local env> -f infra/compose/compose.yaml -f infra/compose/compose.local.yaml config --quiet` | Native overlay | PASS | Rendered config additionally checked for loopback, internal runner-control and proxy-only local network. |
| `docker compose --env-file <local env> -f infra/compose/compose.yaml -f infra/compose/compose.local.yaml up -d --no-deps --force-recreate run-docker-proxy` | Local Docker | PASS | Recreated from committed worktree without restarting database or worker. |
| `GET /v1.47/containers/json`, `GET /v1.47/version` | Local proxy | PASS | HTTP 200 and 403 respectively; Docker Engine 29.10.1. |
| TM4 push-triggered runs #2-#5 | Local native stack with equivalent overlay | PASS | Passed, Compile failed, Test failed, Passed; artifact SHA-256 exists. See #419 progress comment. |
- Coverage: UNAVAILABLE - no coverage runner was used for a Compose/docs-only change.
- Not run, and why: unit/integration/e2e suites were not run; they do not exercise Docker Desktop host port activation. A full push run was not repeated after the exact commit; live proxy reachability was repeated.
- Test limitations: verification used a local Windows Docker Desktop install and user-provided local credentials. Hosted/rootless Docker and other Docker Engine versions were not exercised. Stored log secret-pattern checks do not prove absence of every possible token format.

## 8. Known limitations and unfinished items
- Any process on the developer laptop can reach the proxy while port 2375 is open; this is the existing native overlay risk requiring lead review. The profile must not be used on a shared or hosted machine.
- Local `.env` webhook channel differed from the shared App's configured channel; a temporary relay was started for TM4 tests. Align the local configuration with the shared App before future native tests.
- Open questions for owners: lead to confirm the local-only network arrangement and decide whether the broader native overlay PROPOSED status should be closed in a separate decision.

## 9. Git
- Base branch: main.
- Base commit SHA: `300fe8d592aa706d171c880315d036ee17e4c2ce`.
- Implementation branch: `560-make-native-proxy-reachable`.
- Reviewed implementation commit SHA: `977a6e9fc74560b397cdcb9e7eeaae3d08c0b98e`.
- Pushed to origin: yes.
- Working tree at handoff: clean after the handoff commit.
- PR: https://github.com/intelli-collective/ChainOps/pull/561

## 10. Instructions for Claude's review
- Review range: `300fe8d592aa706d171c880315d036ee17e4c2ce...977a6e9fc74560b397cdcb9e7eeaae3d08c0b98e`.
- Focus first on: native Compose network reachability and whether the added non-internal network enlarges socket-proxy exposure beyond the already proposed loopback port.
- Security surfaces touched: G (run sandbox and Docker control), I (local versus hosted environment separation).
- Documentation consistency check needed: yes, native setup guidance against ADR-011 rule 17 and ADR-015 rule 3.
- Commands to re-run: `docker compose ... config --quiet`, `corepack pnpm lint`, `corepack pnpm typecheck`; on a Docker laptop, inspect proxy port and network membership.
- Out of scope, don't review: original worktree's unrelated `package.json` native script changes, GitHub App configuration and hosted Compose.
