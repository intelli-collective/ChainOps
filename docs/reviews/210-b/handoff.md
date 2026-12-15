# Review Handoff - #210 Build stage in the sandbox (part b: the stage)

## 1. Phase
- Ticket: #210 / F-01b - feat(m1): build stage in the sandbox (final part; part a was PR #473, merged)
- Module: M1 Pipeline & Execution (config and docs lines are `platform`/`infra`)
- Developer: Trishan
- Development tool: Claude Code (claude-sonnet-5-5)
- Date: 2026-12-15
- Folder is `210-b` so that the part a report in `docs/reviews/210/` is not read as a re-review.

## 2. Objective
The run's Build stage does real work: install and compile with the network on, cut the network, then read and store the artifacts before Test. A failed install or compile ends the run as Compile failed. No screen code changed: the run page already shows stages, summaries, logs and the Compile failed badge (`runs-screen.tsx`), and the demo seed has a passed run (128) and a compile-failed run (132).

## 3. Implemented
- `BuildStageService`: install, compile, kill leftovers, cut and verify the network, download `artifacts/` with a byte cap, ingest. One stage time limit; the settings version pinned to the run (`pipeline_runs.config_version_id`).
- `RunDockerClient`: `attachBuildNetwork` (creates the labelled network on first use; leaves `none` first, because Docker refuses a second network for a `none` container), `detachNetworks` (reads the container back), `getArchive` (streams with a cap).
- `network-spec.ts`: fixed request bodies and the network-name rule.
- Config: Build, Test and Slither limits at most 9 minutes (default 9); new `CHAINOPS_RUN_BUILD_NETWORK`.
- Review leftovers: R210-04 wording, R210-05 comment.
- #197: a stored log masks a value echoed by a build command (test-only value, through `ExecuteRunHandler` and `RunLogStore`).

## 4. Changed files
- M	.env.example
- A	apps/api/src/modules/m1-pipeline/application/build-stage.service.spec.ts
- A	apps/api/src/modules/m1-pipeline/application/build-stage.service.ts
- M	apps/api/src/modules/m1-pipeline/application/stage-runner.service.ts
- M	apps/api/src/modules/m1-pipeline/domain/artifact-extraction.spec.ts
- M	apps/api/src/modules/m1-pipeline/domain/artifact-extraction.ts
- M	apps/api/src/modules/m1-pipeline/infra/docker/container-spec.ts
- A	apps/api/src/modules/m1-pipeline/infra/docker/network-spec.spec.ts
- A	apps/api/src/modules/m1-pipeline/infra/docker/network-spec.ts
- M	apps/api/src/modules/m1-pipeline/infra/docker/run-docker.client.int.spec.ts
- M	apps/api/src/modules/m1-pipeline/infra/docker/run-docker.client.ts
- M	apps/api/src/modules/m1-pipeline/jobs/execute-run.handler.int.spec.ts
- M	apps/api/src/modules/m1-pipeline/pipeline.jobs.module.ts
- M	apps/api/src/platform/config/config.schema.ts
- M	apps/api/src/platform/config/load-config.spec.ts
- M	docs/predev/02-Platform/Configuration-List.md
- M	infra/compose/Runner-Control.md
- M	infra/compose/compose.yaml

## 5. Approved references
- `docs/predev/01-Decisions/ADR/ADR-015-run-sandbox.md` - rules 4, 6, 7, 9, 10, 11
- `docs/predev/01-Decisions/ADR/ADR-026-pipeline-rules.md` - rules 1, 3, 4
- Owner decisions (Trishan0, M1 owner and lead), 2026-12-15, issue #210 comment 7722137254: network on for install and compile, cut before Test; #197 proved with a test-only value. Plan approved in chat the same day: the worker creates the build network on first use (instead of declaring it in Compose, where an unused network is never created and the worker must not join it); the Build, Test and Slither limits are capped at 9 minutes instead of changing the proxy (R210-03).
- Not approved / open: none

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| ChainVault builds; broken package.json has the documented outcome | Met (see limits) | Unit: install failure gives `Dependency install failed` / compile_failed and no compile. Manual, runner image: `npm ci` with network and `hardhat compile` on the ChainVault fixture, 255,641 bytes of artifacts; a broken contract exits 1 |
| Compile error ends Compile failed | Met | `[AC-M1.4.F01] a compile error ends Compile failed...` through the real handler: outcome `compile_failed`, Test to Policy skipped, Cleanup passed |
| Network disconnected after install | Met, worded as owner decision 2 (cut after compile, before Test) | Docker test on a real container: an interface during install and compile, only `lo` after Build, daemon reports no network |
| #197 echoed secret masked in stored logs | Met | `[#197]` handler test reads the stored file: no plain value, no base64, `***` present, value split across chunks |
| Visible result: run page shows Build passing or Compile failed | Met by existing screen | `runs-screen.tsx`, `runs-dom.spec.mjs`; Figma frames `6290:40863` and `6290:46042` NOT compared (no Figma access) - UNVERIFIED |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm exec vitest run m1-pipeline platform m4-governance` (in `apps/api`) | unit + integration, real Docker | PASS except one flake | 1191 passed, 1 failed: `database.int.spec` SIGTERM test; passes alone (22 of 22) |
| `pnpm lint`, `pnpm typecheck` | repository | PASS | |
| Manual: runner image, bridge network, `npm ci` then `hardhat compile` on the ChainVault fixture, then disconnect | real runner image | PASS | amd64, local Docker |
- Coverage: UNAVAILABLE - not collected
- Not run, and why: `pnpm test:e2e` (no web change); a full run from a GitHub push (needs a connected GitHub App and a ChainVault repository); the runner smoke test (image unchanged)
- Test limitations: the Docker tests use the control-plane fixture image with a pass-through `chainops-stage`; the compile in them is a shell command. The real compiler ran only in the manual check above. The artifact ingest and database are faked in the Docker test; the handler test uses the real database and a fake Docker client.

## 8. Known limitations and unfinished items
- #73: the Build network reaches ports published on the host (the local Postgres port) and the LAN. Documented in `infra/compose/Runner-Control.md`.
- The download cap is twice `CHAINOPS_RUN_ARTIFACTS_MAX_MB` (100 MB by default): ASSUMPTION, a real ChainVault archive is about 245 KB.
- `paths.artifacts` changes are not read; a build with no `artifacts` folder ends Compile failed (ASSUMPTION).
- A container stopped by repository code (process limit, R210-05) fails the stage with `Stage unavailable` / Execution error; it is not retried.
- Build variables do not exist (LATER-M1-030): the environment is `{}` except in tests, through the `BUILD_ENV` token.
- The Node version in the pipeline settings is not used; there is one runner image (ASSUMPTION).
- Size: about 1,000 changed lines, about 60 percent tests, above the ~600 guide. A split would be tests from code; it was not done.
- R210-03 is addressed by the 9-minute cap, not by changing the proxy timeout.
- Open questions for owners: ADR-015 r2.5 (isolated Python) is still open from part a.

## 9. Git
- Base branch: main
- Base commit SHA: 3bf2bc0db8e005bd5f73004f3632895c7f4ad0d8
- Implementation branch: 210-build-stage-screen
- Reviewed implementation commit SHA: 575b0d0eeaf685db8879212c910e1ac65c51927a
- Pushed to origin: yes (the last commits are pushed with this handoff)
- Working tree at handoff: `infra/compose/compose.dev.yaml` (local Postgres port, not part of this work)
- PR: https://github.com/intelli-collective/ChainOps/pull/475 (draft)

## 10. Instructions for Claude's review
- Review range: `3bf2bc0db8e005bd5f73004f3632895c7f4ad0d8...575b0d0eeaf685db8879212c910e1ac65c51927a`
- Focus first on: `run-docker.client.ts` (`attachBuildNetwork`, `detachNetworks`, `getArchive`), `network-spec.ts`, `build-stage.service.ts` (order of kill, detach, download; one signal), config cap
- Security surfaces touched (A-K from the security invariants): F, G, J, K
- Documentation consistency check needed: yes, ADR-015 r7 and r10 against `Runner-Control.md` and Configuration-List
- Commands to re-run: `pnpm exec vitest run m1-pipeline` (in `apps/api`, needs Docker)
- Out of scope, don't review: `infra/compose/compose.dev.yaml`

## Fix round 1
- Previous reviewed SHA: 575b0d0eeaf685db8879212c910e1ac65c51927a; new reviewed SHA: 08ec080ff5dde7e567344706e3215ee235a63ec4. Base unchanged: 3bf2bc0db8e005bd5f73004f3632895c7f4ad0d8. Only documents changed.
- Owner decision: @Trishan0, 2026-12-15, asked for R210-07 and R210-08 to be fixed.

| Finding | What changed | Files | Evidence |
|---|---|---|---|
| R210-07 | Recorded as accepted for the local profile only; hosted use is blocked until the ADR-015 r7.5 rules exist and are tested. No firewall rule was added (that is #73) | `infra/compose/Runner-Control.md`; PR body | Documents only |
| R210-08 | ADR-015 status line, rule 6 table and a new rule 6.0 (with the note that `...MINUTES=10` now fails start-up); Security-Decisions table | `docs/predev/01-Decisions/ADR/ADR-015-run-sandbox.md`, `docs/predev/05-Security/Security-Decisions.md` | Documents only; `Configuration-List.md` and `.env.example` already said 9 |

- Not fixed: R210-09 (Low, optional, owner Trishan).
- No code changed, so no tests were re-run in this round.
