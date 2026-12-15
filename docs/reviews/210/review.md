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
