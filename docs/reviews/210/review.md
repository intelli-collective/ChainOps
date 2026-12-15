# Claude Review - #210 Build stage in the sandbox (part a: foundations)

## 1. Phase and reviewed revision
- Handoff: docs/reviews/210/handoff.md
- Module / developer / tool: M1 / Trishan / Claude Code
- Review range: 8255946c43487da6d0dd781358938e9838fb9e99...46b54726202118ef571e5123b980d203cbcd324a (branch 210-build-stage-in-sandbox, PR https://github.com/intelli-collective/ChainOps/pull/473)
- Revision check: handoff matches the code. Merge base and file list agree; only the handoff was added after the reviewed SHA.
- Reviewer: Claude (claude-sonnet-5-5), 2026-12-15
- Skills applied: code-review + security-deployment-review + documentation-consistency

## 2. Overall decision
**PASS WITH WARNINGS** - part a does what its approved scope says and its claims reproduce; two Medium sandbox weaknesses must be fixed before part b wires stages to the worker.
Blocking items: none

This judges part a only, under the lead's partial-delivery approval (https://github.com/intelli-collective/ChainOps/issues/210#issuecomment-7722137254). #210 stays open: its visible result, "How to test" steps and the non-author run (DoD A19) are still due in part b.

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R210-01 | Medium | apps/api/src/modules/m1-pipeline/infra/docker/container-spec.ts:59-62 | Repository code can stop the run container with `kill -INT 1` (exit 130), so the comment "Repository code cannot kill it" is false and ADR-015 r4.1/r4.2 (PID 1 stays up between stages) is not fully met. Through `StageCommandService` the stage returned a plain `failed`; later execs would hit a stopped container and raise `UnavailableError`. Effect is limited to the repository's own run. Owner: Trishan (M1) | Start the loop with `trap '' INT;` (checked: HUP, INT, TERM, KILL and `kill -KILL -1` then leave it running), update the snapshot, and add the signal to the Docker test. In part b, report a stopped container as an Execution error, never a retry (K1) | CONFIRMED | Open |
| R210-02 | Medium (pre-existing, #96) | docker/runner/scripts/chainops-stage:3 (reached through infra/docker/exec-spec.ts:56) | Breaks ADR-015 r2.5: the compiler-cache check can be skipped. `$HOME` is a tmpfs that lasts across execs and `python3` loads `usercustomize.py` from it, so an earlier stage can run code inside `cache.py`. In the runner image, a planted module replaced the `sha256sum` call: the next stage ran with a changed cache file and exit 0. Owner: Trishan (M1, lead path) | Run `/usr/bin/python3 -I` in `chainops-stage` and `chainops-verify-cache` (checked: `-I` does not load the module). Add a runner smoke test that plants one. `slither` runs from `/opt/venv`, where user site-packages are off, so it does not load the module. Fix before part b calls `exec` | CONFIRMED | Open |
| R210-03 | Low | infra/compose/compose.yaml:222 (socket proxy) | The proxy image has `timeout client 10m` and `timeout server 10m` for the backend that serves exec (only the events backend sets `timeout server 0`). A stage limit above 10 minutes with a silent command would probably end as `UnavailableError`, not `timed_out`. The default limit is 10 minutes. Owner: Trishan (M1) | In part b, cap the stage limits at the proxy timeout or raise the timeout; confirm with a silent run longer than 10 minutes | POSSIBLE | Open |
| R210-04 | Low | apps/api/src/modules/m1-pipeline/domain/artifact-extraction.ts:127-131 | A Hardhat 2 artifact with no `.dbg.json` now reports "Bad build-info path" instead of "No build-info". The reason code is unchanged. Owner: Trishan (M1) | Use "No build-info" when `debugBuildInfoPath` returns null | CONFIRMED | Open |

## 6. Requirements compliance
Rows marked *required* are this phase's criteria. The three ticket rows are outside it: partial delivery is allowed by ADR-030 r4.1 and DoD A22-A23, with the lead approval linked in section 2.

| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| *Required* - part a: read Hardhat 3 build output; Hardhat 2 still reads | Implemented | Met | Unit tests; a real Hardhat 3 compile (2 contracts, solc 0.8.31) in the runner image extracted correctly |
| *Required* - part a: run commands in the run container, environment values masked | Implemented | Met | Docker test through the socket proxy; a 15 s silent command also completed |
| *Required* - part a: ADR-015 r4.1 PID 1 change, `kill -KILL -1` leaves the container up | Implemented | Met, see R210-01 | Probe: no zombies, container running after the kill |
| Ticket: ChainVault builds; broken project has the documented outcome | Not met | Not met - deferred to part b under the recorded approval | |
| Ticket: network cut after install and compile | Not met | Not met - deferred to part b | |
| Ticket: #197 secret masked in stored logs | Partially met | Not met for stored logs - deferred to part b; masking of output verified | |

Not counted as requirements (proposals or open questions): none

Hygiene: 4 Conventional commits with `Refs #210`, no co-author trailers, `commit-hygiene` passes, 585 changed lines (guide ~600), lead-path document edits covered by the recorded owner/lead decisions.

## 7. Security observations
- Surfaces: F, G, J, K.
- F: `buildInfoId` is a bounded file name used only as an in-memory key under `artifacts/build-info/`. Skipped `.output.json` entries still pass the type, path, duplicate and size checks.
- G: the exec body is fixed (`Privileged: false`, `User: runner`, strict schema, root directory re-checked); exec runs only after the ownership labels match. Container hardening and `NetworkMode: none` are unchanged. See R210-01 and R210-02.
- J: every environment value is registered with the masker before the exec starts. The limits the handoff names (value split across stdout and stderr, under 4 characters, transformed values) are accepted by ADR-015 r9 or listed for part b. The secret-pattern search of the diff found nothing.
- K: a stream that ends while the command is still running is not reported as success. Nothing calls `exec` from the worker yet.
- Documentation: ADR-015 r4.1 and Security-Decisions agree. `docs/predev/01-Decisions/discovery/P1-Security.md` still says `tini`; it is a discovery record.

Decisions needed (owner: Trishan, M1 owner and lead): whether the R210-02 fix in `docker/runner` goes into part a or part b, and whether ADR-015 r2.5 should require isolated Python.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `pnpm exec vitest run m1-pipeline` (clean worktree of 46b54726) | PASS, 384 passed, 1 skipped | PASS, same counts (52 files; includes the Docker tests) |
| `pnpm exec vitest run run-docker.client.int` | PASS, 4 passed | PASS as part of the run above |
| `pnpm lint`, `pnpm typecheck` | PASS | Not re-run; CI `lint` and `typecheck` pass |
| CI on PR #473 (head 9002c2ed) | - | All 15 checks pass |

- Quality: the tests cover the refused exec inputs, split output frames, real masking, leftover processes and the time limit. No `.skip` or `.only` added.
- For R210-01, the reviewer added a probe line to a scratch copy of the Docker test; its expected value was a placeholder, so that run "failed" by design and showed the stage result. No committed test failed.
- Missing tests: `kill -INT 1` (R210-01), a planted user-site module (R210-02). No committed test reads a real Hardhat 3 archive.

## 9. Unverified items
- R210-03: needs a silent command longer than 10 minutes through the proxy.
- ChainVault itself was not compiled; the real-archive check used two small contracts.
- amd64 only, on a local Docker daemon; rootless and arm64 behaviour was not checked.

## Review round 2

- Reviewed revision: e7a798b13c151a7a92810a06975363ff83d89807 (delta from 46b54726202118ef571e5123b980d203cbcd324a). Base unchanged: 8255946c43487da6d0dd781358938e9838fb9e99.
- Revision check: the delta matches the "Fix round 1" table; only `docs/reviews/210/` changed after the reviewed SHA.
- Reviewer: Claude (claude-sonnet-5-5), 2026-12-15

### Decision
**PASS WITH WARNINGS** - both Medium findings are fixed and verified; four Low findings are open: R210-03, R210-04, R210-05 and R210-06 (owner: Trishan, M1).
Blocking items: none. This still judges part a only; the three ticket criteria stay deferred to part b.

### Earlier findings
| ID | Outcome | Evidence |
|---|---|---|
| R210-01 | Fixed and verified (signal path) | In a freshly built runner image (`/bin/sh` is dash) with the new `Cmd`, signals 1-64 and `kill -KILL -1` sent from inside left the container running; PID 1 handles only SIGCHLD and ignores SIGINT. A second way to stop PID 1 is R210-05 |
| R210-02 | Fixed and verified | New `smoke.py` passes on an image built from e7a798b1 and fails on the pre-fix image at `test ! -e /workspace/user-site-loaded`. CI `runner-amd64` prints the `[ADR-015 r2.5]` line. `cache.py` calls `sha256sum` through PATH, but no PATH directory is writable in the runner image, and `exec-spec.ts` refuses caller values for `HOME`, `PATH`, `XDG_CACHE_HOME`, `LD_*` and `PYTHON*` |
| R210-03 | Not fixed (Low, owner Trishan) | Belongs with part b's stage time limits |
| R210-04 | Not fixed (Low, owner Trishan) | Message wording only |

### New findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R210-05 | Low | apps/api/src/modules/m1-pipeline/infra/docker/container-spec.ts:59-63 | Repository code can still stop the run container: if it holds every process slot when PID 1 starts its next `sleep`, dash exits 2 with `Cannot fork`. Seen at `--pids-limit 64` with a command that kept taking free slots for 75 s. So the comment "repository code cannot stop the container" is too strong. It only affects the repository's own run. Low, not Medium like R210-01: it needs a sustained race for the last process slot, not one command. It came with 4b3ebc6a, so round 1 missed it; the fix delta did not add it. Owner: Trishan (M1) | Correct the comment. In part b, report a stopped container as an Execution error, never a retry (K1). A PID 1 that reaps without forking would close it (not tried) | CONFIRMED | Open |
| R210-06 | Low | commit 9a73705c | `fixup! fix(m1): keep the run container up between stages` is still on the branch and has no `Refs #210`. ADR-030 requires autosquash before re-review and no fixup commits on `main`; CI does not catch it | Before merge: `GIT_SEQUENCE_EDITOR=: git rebase -i --autosquash origin/main`, then `git push --force-with-lease`. SHAs change, so record the new ones and check with `git range-diff` | CONFIRMED | Open |

### Testing
| Command | Result |
|---|---|
| `pnpm exec vitest run m1-pipeline` (clean worktree of e7a798b1) | PASS, 52 files, 384 passed, 1 skipped |
| `python3 docker/runner/test/smoke.py` (image built from e7a798b1, amd64) | PASS |
| Same smoke test, pre-fix image | Fails as expected on the user-site check |
| `pnpm lint`, `pnpm typecheck` | Not re-run; CI passes |
| CI on PR #473 (head 699decba) | All 15 checks pass |

### Still open or unverified
- R210-03 is still POSSIBLE: no silent command longer than 10 minutes was run through the proxy.
- R210-05 was reproduced with plain `docker run` using the new `Entrypoint` and `Cmd`, not the full container spec.
- A host with `kernel.yama.ptrace_scope=0` was not checked (this host has 1); there a process with the same user might attach to PID 1 and stop it.
- arm64 and rootless Docker were not checked.
- Owner question, unchanged: should ADR-015 r2.5 require isolated Python?

### R210-06 update (2026-12-15)
- Fixed and verified: autosquashed and pushed with `--force-with-lease`; head is now bef9b4aa. No `fixup!` commit is left and every commit has `Refs #210`.
- The tree is the same as the old head 699decba (826e27a1894c7e3212c95ae6fd3afaa921562576), checked with `git diff` and `git range-diff`. The PID 1 test lines moved into the test commit 08f63892.
- The reviewed commit e7a798b1 is now 1c3472d6, with the same content outside `docs/reviews/210/`. The handoff still cites the old SHAs.
- CI had not finished on bef9b4aa when this was written. Open Low findings: R210-03, R210-04, R210-05.
