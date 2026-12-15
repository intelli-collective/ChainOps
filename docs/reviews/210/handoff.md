# Review Handoff - #210 Build stage in the sandbox (part a: foundations)

## 1. Phase
- Ticket: #210 / F-01b - feat(m1): build stage in the sandbox
- Module: M1 Pipeline & Execution
- Developer: Trishan
- Development tool: Claude Code (claude-sonnet-5-5)
- Date: 2026-12-15

## 2. Objective
Part a of an approved two-part delivery (`Refs #210`): read Hardhat 3 build output, and run commands inside the run container. The Build stage, network switch and screen are part b.

## 3. Implemented
- Hardhat 3 artifact layout; the compiler `.output.json` is skipped. Hardhat 2 still reads.
- Fixed exec-create builder, streamed exec output, `killProcesses`, and `StageCommandService` with environment-value masking. Not yet called by the worker.
- Run container PID 1 is now a reaping `sh` loop; cleanup stops it with `t=0`. ADR-015 r4.1 amended.
- Root directory rule moved to `domain/root-directory.ts`, shared by the wizard and the exec builder.

## 4. Changed files
- M	apps/api/src/modules/m1-pipeline/application/artifact-ingest.service.ts
- M	apps/api/src/modules/m1-pipeline/application/project-setup.service.ts
- A	apps/api/src/modules/m1-pipeline/application/stage-command.service.ts
- M	apps/api/src/modules/m1-pipeline/domain/artifact-extraction.spec.ts
- M	apps/api/src/modules/m1-pipeline/domain/artifact-extraction.ts
- M	apps/api/src/modules/m1-pipeline/domain/artifact-schema.ts
- M	apps/api/src/modules/m1-pipeline/domain/artifact-tar.ts
- A	apps/api/src/modules/m1-pipeline/domain/root-directory.ts
- M	apps/api/src/modules/m1-pipeline/infra/docker/__snapshots__/container-spec.spec.ts.snap
- M	apps/api/src/modules/m1-pipeline/infra/docker/container-spec.ts
- A	apps/api/src/modules/m1-pipeline/infra/docker/exec-spec.spec.ts
- A	apps/api/src/modules/m1-pipeline/infra/docker/exec-spec.ts
- A	apps/api/src/modules/m1-pipeline/infra/docker/exec-stream.spec.ts
- A	apps/api/src/modules/m1-pipeline/infra/docker/exec-stream.ts
- M	apps/api/src/modules/m1-pipeline/infra/docker/run-docker.client.int.spec.ts
- M	apps/api/src/modules/m1-pipeline/infra/docker/run-docker.client.ts
- M	apps/api/test/fixtures/runner-control/Dockerfile
- M	apps/api/test/support/m1/hardhat-artifacts.ts
- M	docker/runner/README.md
- M	docs/predev/01-Decisions/ADR/ADR-015-run-sandbox.md
- M	docs/predev/05-Security/Security-Decisions.md
- M	infra/compose/Runner-Control.md

## 5. Approved references
- `docs/predev/01-Decisions/ADR/ADR-015-run-sandbox.md` - rules 2.5, 3.7, 4, 5.1, 9, 10.1, 11
- `docs/predev/01-Decisions/ADR/ADR-026-pipeline-rules.md` - rule 6
- Owner decisions, 2026-12-15 (Trishan0, M1 owner and lead): (1) two-part delivery; (2) the network follows ADR-015 r7.2/7.3 (on for install and compile, cut before Test), although the ticket says "cut after install"; (3) #197 is proved with a test-only value, as build variables do not exist; (4) PID 1 change to ADR-015 r4.1. Recorded at https://github.com/intelli-collective/ChainOps/issues/210#issuecomment-7722137254
- Not approved / open: none

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| ChainVault builds; broken package.json has the documented outcome | Not met | Part b |
| Network disconnected after install | Not met | Part b |
| #197 echoed secret is masked in stored logs | Partially met | `[ADR-015 r4, r9] runs stage commands through the proxy...` masks a real container's output; storing it from a run is part b |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm exec vitest run m1-pipeline` (in `apps/api`) | M1 unit + integration | PASS | 52 files; 384 passed, 1 skipped; run before the last test-only commit |
| `pnpm exec vitest run run-docker.client.int` (in `apps/api`) | real Docker, after the last commit's test change | PASS | 4 passed |
| `pnpm lint` | repository | PASS | |
| `pnpm typecheck` | repository | PASS | |
- Coverage: UNAVAILABLE - not collected
- Not run, and why: full `pnpm test`, `test:int`, `test:e2e` (only M1 changed; no screen yet); `docker/runner/test/smoke.py` (image unchanged)
- Test limitations: the exec test uses the control-plane fixture image with a pass-through `chainops-stage`, not the runner image. Hardhat 3 unit fixtures copy the shape seen from a manual offline compile of ChainVault in the runner image; no test reads a real archive.

## 8. Known limitations and unfinished items
- Skipped `.output.json` files have no size limit in `readTarFiles`. Part b's archive download must stop after a fixed number of bytes.
- R225-03 is fixed for Hardhat 3 and still open for Hardhat 2, whose build-info file holds input and output and keeps the 10 MB per-file limit.
- Observed in Docker: a command returns when its shell exits, even if a child still holds the output; closing its own output early does not end it early.
- A repository command that exits 70 is reported as `cache_rejected` (Execution error).
- stdout and stderr share one log; a value split between the two streams would not be masked.
- Build variables do not exist yet (LATER-M1-030); values shorter than 4 characters are not masked (ADR-015 r9.2).
- Open questions for owners: none

## 9. Git
- Base branch: main
- Base commit SHA: 8255946c43487da6d0dd781358938e9838fb9e99
- Implementation branch: 210-build-stage-in-sandbox
- Reviewed implementation commit SHA: 46b54726202118ef571e5123b980d203cbcd324a
- Pushed to origin: yes
- Working tree at handoff: `infra/compose/compose.dev.yaml` (local Postgres port, not part of this work) and this handoff
- PR: https://github.com/intelli-collective/ChainOps/pull/473 (draft)

## 10. Instructions for Claude's review
- Review range: `8255946c43487da6d0dd781358938e9838fb9e99...46b54726202118ef571e5123b980d203cbcd324a`
- Focus first on: `exec-spec.ts`, `run-docker.client.ts` (`exec`), `container-spec.ts`, untrusted `buildInfoId` handling
- Security surfaces touched (A-K from the security invariants): F, G, J, K
- Documentation consistency check needed: yes, ADR-015 r4 against `Security-Decisions.md`
- Commands to re-run: `pnpm exec vitest run m1-pipeline` (in `apps/api`)
- Out of scope, don't review: `infra/compose/compose.dev.yaml`

## Fix round 1
- Previous reviewed SHA: 46b54726202118ef571e5123b980d203cbcd324a
- New reviewed SHA: e7a798b13c151a7a92810a06975363ff83d89807
- Base unchanged: 8255946c43487da6d0dd781358938e9838fb9e99. Between the two reviewed SHAs there are also two docs commits under `docs/reviews/210/`.
- Owner decision: @Trishan0, 2026-12-15: both Medium findings are fixed in part a.

| Finding | What changed | Files | Test evidence |
|---|---|---|---|
| R210-01 | PID 1 ignores SIGINT | `apps/api/src/modules/m1-pipeline/infra/docker/container-spec.ts`, its snapshot, `run-docker.client.int.spec.ts` | The new lines in `[ADR-015 r4, r9] runs stage commands through the proxy...` failed before the fix (`UnavailableError`) and pass after it. Signals 1-64 sent from inside a container with the same command left it running |
| R210-02 | Both cache wrappers run `python3 -I` | `docker/runner/scripts/chainops-stage`, `chainops-verify-cache`, `docker/runner/test/smoke.py`, `docker/runner/README.md` | New `[ADR-015 r2.5]` smoke check failed on the old image and passes on a locally built one |

| Command re-run (before committing, same content) | Result |
|---|---|
| `pnpm exec vitest run m1-pipeline` (in `apps/api`) | PASS, 384 passed, 1 skipped |
| `python3 docker/runner/test/smoke.py <locally built amd64 image>` | PASS |
| `python3 -m unittest discover -s docker/runner/test -p '*_test.py'` | PASS, 3 tests |
| `pnpm lint`, `pnpm typecheck` | PASS |

Not fixed (Low, owner Trishan):
- R210-03: belongs with part b's stage time limits.
- R210-04: message wording only.

Open: whether ADR-015 r2.5 should require isolated Python. The ADR is unchanged.

## History rewrite after review round 2
- 2026-12-15: the `fixup!` commit was autosquashed (R210-06) and the branch force-pushed with lease. The tree did not change.
- Old to new: head 699decba to bef9b4aa; reviewed commit e7a798b1 to 1c3472d6; first reviewed commit 46b54726 to 08f63892. Base unchanged: 8255946c.
- Open Low findings, owner Trishan: R210-03, R210-04, R210-05.
