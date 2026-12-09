# Review Handoff - #96 Node 24 runner and pre-warmed compilers

## 1. Phase
- Ticket: #96 / T-M1-013 - build runner image with Node 24, Hardhat and pre-warmed solc
- Module: M1 Pipeline & Execution; lead-owned runner/CI paths
- Developer: ACHINTHA JAYAWICKARAMA (achinim2004)
- Development tool: Codex
- Date: 2026-12-09

## 2. Objective
Build/test an amd64 runner with a pinned Node/Hardhat/Slither toolchain, offline compiler caches and non-root read-only-root operation. Include the binding cache-integrity and transitive-solc-select requirements from the accepted SP-05a disposition.

## 3. Implemented
- Digest-pinned Node 24.23.0 Bookworm, runner UID/GID 10001, immutable root-owned npm/Python tools, no venv bin directory on PATH.
- Exact dependency locks reused from the accepted spike; curated upstream SHA-256 compiler metadata and real Hardhat 2/3 cache preparation.
- Fixed-path stage cache copy/inventory/hash verification; immutable manifest, no symlink traversal, integrity failure exit 70 before executing commands.
- Dedicated read-only-token amd64 build workflow with offline HH2/HH3, all curated native compilers/WASM, Slither/no-recompile/empty-solc-select-artifacts and tamper/symlink checks. No image push.

## 4. Changed files
- A .github/workflows/runner-image.yml
- A docker/runner/.dockerignore
- A docker/runner/.gitignore
- A docker/runner/README.md
- A docker/runner/compilers.lock.json
- A docker/runner/hh2/package.json
- A docker/runner/hh2/package-lock.json
- A docker/runner/hh3/package.json
- A docker/runner/hh3/package-lock.json
- A docker/runner/node24/Dockerfile
- A docker/runner/requirements.lock
- A docker/runner/scripts/cache.py
- A docker/runner/scripts/chainops-stage
- A docker/runner/scripts/chainops-verify-cache
- A docker/runner/scripts/slither
- A docker/runner/scripts/update-compilers.py
- A docker/runner/scripts/warm-compilers.cjs
- A docker/runner/test/cache_test.py
- A docker/runner/test/smoke.py
- Diff size: 5,295 lines; most are generated npm locks (4,243) and compiler/Python metadata (510). Review source separately and verify metadata mechanically.

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-015-run-sandbox.md - rules 1.1-1.6, 2.1-2.5, 4.1 and 5; #96 scopes amd64, arm64 after SP-05b.
- docs/predev/07-Development-Plan/Spikes.md - SP-05 scope and separate SP-02/SP-08/SP-09 limitations.
- docs/predev/07-Development-Plan/Spike-Results/SP-05a.md - sections 4-5, 11-14; accepted D2/D4 requirements and cache on executable workspace.
- Issue #96 binding requirement: https://github.com/intelli-collective/ChainOps/issues/96#issuecomment-7490209072 (2026-12-07, lead/M4 concurrence); newer ADR-015 r2.5 selects fresh copy only, not host binds.
- docs/predev/02-Platform/Testing-Conventions.md - negative/security tests and no real secrets.
- docs/predev/06-AI-Dev-Kit/modules/M1/AGENTS.md - sandbox boundary and image ownership; runtime module AGENTS.md absent.
- Dependency provenance: spike revision 647e34d211b97342042c031abd022ad3a4506d2c requirements and HH2 locks; existing infra/compose/hardhat-node HH3 lock. Only package-name metadata changed; no experimental harness imported.
- Compiler metadata: official Solidity repository mirror https://raw.githubusercontent.com/ethereum/solc-bin/gh-pages; primary metadata endpoint returned HTTP 403 locally. Original downloader URLs/validation remain unchanged.
- Not approved / open: hosted cgroup/rootless/quota validation (SP-02), arm64 (SP-05b), hostile repository configuration integrity (SP-09) and actual RunSandbox/stage wiring (#226) remain later work.

## 6. Acceptance criteria
| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
|---|---|---|
| ChainVault compiles offline in image | Not verified | smoke.py adds real network-none HH2/HH3 fixture compilation; runner CI pending. |
| Non-root and read-only root | Not verified | Image USER runner; smoke asserts UID/GID, immutable tools and denied root writes; runner CI pending. |
| Binding D4: fresh verified compiler cache and tampered-copy refusal | Partially met | Three local cache unit tests PASS; real image command-gate/tamper/symlink tests pending CI. |
| Binding D2: transitive-only solc-select, absent from PATH, empty artifacts after scan | Not verified | Hash pin and PATH boundary implemented; real Slither/empty-artifacts checks pending CI. |

## 7. Verification
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
|---|---|---|---|
| python -m unittest discover -s docker/runner/test -p '*_test.py' -v | Cache boundary | PASS | 3/3; Windows uses Git's real sha256sum on PATH. |
| node --check docker/runner/scripts/warm-compilers.cjs | Warm-up syntax | PASS | Exit 0. |
| Python ast.parse for scripts and embedded smoke commands | Script syntax | PASS | All parsed. |
| pnpm lint | Repository | PASS | 8 tasks, formatting/boundaries/type-aware lint. |
| pnpm typecheck | Repository | PASS | 7 tasks, also repeated by commit hook. |
| runner-image / runner-amd64 | Real image/offline tests | NOT RUN | Docker absent locally; same-head CI pending. |
- Coverage: UNAVAILABLE - no coverage report produced.
- Not run locally: all Docker/runner checks; no Docker installation on the developer's laptop.
- Initial local failures corrected: Windows CRLF checksum manifest, embedded smoke string delimiters and warm-script formatting. No checker/hash verification disabled.
- Limitations: trusted fixture, amd64 only; no shared database, RPC, signing, deployment or hostile-repository execution.

## 8. Known limitations and unfinished items
- ASSUMPTION: downstream RunSandbox/stage tickets invoke chainops-stage for each controlled exec and map integrity exit 70 to run outcome execution_error. Current stub executor wiring is outside the image ticket; README makes this requirement explicit.
- Compiler set is frozen from official metadata: 0.8.20 through 0.8.39 plus latest 0.9.0. Updates require explicit reviewed hash/lock changes and full image CI.
- Production image publishing, other Node majors, arm64 and hosted enforcement are separate tickets. Monthly workflow rebuilds/test only, never pushes images or floats tool pins.
- Open questions for owners: validate downstream wrapper/exit-code integration in #226; human M1/M4 lead review required.

## 9. Git
- Base branch: main
- Base commit SHA: e4fcc2288521e0107efcbe2334623c97ca597fd3
- Implementation branch: 96-node24-offline-runner
- Reviewed implementation commit SHA: bb2f88cdc2ef6dd0e466007516ac752e33769d28
- Pushed to origin: yes
- Working tree at handoff: implementation committed/pushed; only this handoff uncommitted.
- PR: https://github.com/intelli-collective/ChainOps/pull/399

## 10. Instructions for independent review
- Review range: e4fcc2288521e0107efcbe2334623c97ca597fd3...bb2f88cdc2ef6dd0e466007516ac752e33769d28
- Focus: Docker build/runtime ownership, cache inventory/symlinks/hash gate, downloader behavior and provenance, venv PATH/Slither behavior, actual smoke CI and clearly bounded later-ticket assumptions.
- Security surfaces touched: G (runner sandbox), I (amd64/local/hosted separation), J (tool inputs/logs), K (fail-closed stage cache).
- Documentation consistency: yes, ADR-015/SP-05a binding requirements versus image-only scope.
- Commands to re-run: cache unit suite, syntax checks; verify real same-head runner-amd64 CI and repository checks. Docker unavailable locally.
- Out of scope: application modules, execution orchestration, real chains/secrets, hosted configuration and hostile-repository experiments.
- Reviewer: independent Codex reviewer requested by developer; Claude CLI unavailable. Record actual access/provenance and do not claim Claude or human approval. Do not issue final PASS until real-image ACs are verified in CI.

## 11. Final same-head verification
- Reviewed implementation remains bb2f88cdc2ef6dd0e466007516ac752e33769d28; no source changes after the handoff. Base main remains e4fcc2288521e0107efcbe2334623c97ca597fd3.
- All four acceptance rows above are now Met, superseding their initial pending statuses.
- Real amd64 image build and smoke PASS: https://github.com/intelli-collective/ChainOps/actions/runs/48301663331/job/148295267226.
- CI verified offline HH2/HH3 ChainVault compilation, all 21 curated native compiler versions plus 0.8.31 WASM, UID/GID 10001/read-only root, Slither findings with unchanged artifacts and empty solc-select artifacts, and byte-tamper/symlink refusal with exit 70 before command execution followed by fresh-copy recovery.
- Tested image config ID: sha256:db2e22e09d62184b148022767f6eb9c94ee06409eefc3b639e43908408ae8d6f. Image was tested in CI and not published.
- All 15 PR checks PASS at implementation SHA: repository CI https://github.com/intelli-collective/ChainOps/actions/runs/48301663176 and e2e https://github.com/intelli-collective/ChainOps/actions/runs/48301663181, plus runner-image above.
- Independent review PASS with no confirmed findings: docs/reviews/96/review.md. Actual reviewer is Codex; human lead/security approval is still pending.
- Docker remains absent locally. No runtime orchestration, hosted enforcement, arm64 or hostile-repository claims are added by these results.
