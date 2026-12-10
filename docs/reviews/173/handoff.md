# Review Handoff - #173 Docker client via socket proxy with hardened containers

## 1. Phase
- Ticket: #173 / T-M1-014 - feat(m1): add Docker client via socket proxy with hardened containers
- Module: M1 Pipeline & Execution; lead-owned Compose configuration
- Developer: ACHINTHA JAYAWICKARAMA (achinim2004)
- Development tool: Codex
- Date: 2026-12-09

## 2. Objective
Provide the worker's Docker control adapter, one constrained container-create specification, and the local socket-proxy service. Verify the requested flags/labels and refusal of image build calls against a real Docker daemon in CI.

## 3. Implemented
- Strict metadata-only builder: non-root runner, pinned image, no capabilities, no-new-privileges, read-only root, named workspace, tmpfs home/tmp, network none, configured CPU/memory/PID limits.
- Proxy HTTP adapter: bounded/sanitized responses, ID validation, managed/install/run ownership before start/remove, repeated cleanup, no raw socket or generic Docker API.
- Worker-only provider; isolated digest-pinned Compose proxy, endpoint ACLs and no published port.
- Complete request snapshot and negative unit tests; real Docker/proxy integration tests using a trusted minimal fixture.

## 4. Changed files
- A apps/api/src/modules/m1-pipeline/infra/docker/__snapshots__/container-spec.spec.ts.snap
- A apps/api/src/modules/m1-pipeline/infra/docker/container-spec.spec.ts
- A apps/api/src/modules/m1-pipeline/infra/docker/container-spec.ts
- A apps/api/src/modules/m1-pipeline/infra/docker/run-docker.client.int.spec.ts
- A apps/api/src/modules/m1-pipeline/infra/docker/run-docker.client.spec.ts
- A apps/api/src/modules/m1-pipeline/infra/docker/run-docker.client.ts
- M apps/api/src/modules/m1-pipeline/pipeline.jobs.module.ts
- A apps/api/test/fixtures/runner-control/Dockerfile
- A infra/compose/Runner-Control.md
- M infra/compose/compose.yaml

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-015-run-sandbox.md - rules 3.2-3.7, 4.1, 5.1-5.5, 6.1-6.2; local control plane only.
- docs/predev/01-Decisions/ADR/ADR-026-pipeline-rules.md - section 5 limits; section 8 repeatable cleanup.
- docs/predev/02-Platform/Configuration-List.md - existing worker runner settings; no new configuration names or defaults.
- docs/predev/02-Platform/Backend-Conventions.md - BE-2/7, worker-only/private infrastructure; no facade changes.
- docs/predev/02-Platform/Testing-Conventions.md - TST-01/02/05/06/07/14.
- docs/predev/06-AI-Dev-Kit/modules/M1/AGENTS.md - sandbox boundary and tests; runtime module AGENTS.md is absent.
- docs/predev/07-Development-Plan/Spikes.md - SP-02 hosted cgroups/rootless and SP-08 laptop reachability remain separate.
- Not approved / open: per-run workspace quota and hosted enforcement depend on SP-02; no claim to implement them here. Runner image #96 and RunSandbox/stage integration are subsequent work.

## 6. Acceptance criteria
| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
|---|---|---|
| Integration test (Docker available): container gets flags and labels | Not verified | Three real Docker tests added in run-docker.client.int.spec.ts; same-head CI pending. Unit snapshot/metadata/client tests pass. |
| Proxy denies image build calls | Not verified | Real proxy integration test checks POST build, image create, system prune and secret create return 403; same-head CI pending. |

## 7. Verification
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
|---|---|---|---|
| pnpm lint | Repository | PASS | 8 tasks; formatting, type-aware ESLint and module boundaries pass. |
| pnpm typecheck | Repository | PASS | 7 tasks; pre-commit also passes. |
| pnpm --filter @chainops/api exec vitest run --project unit src/modules/m1-pipeline/infra/docker | Focused security unit | PASS | 19 tests in two files. |
| pnpm --filter @chainops/api exec vitest run --project unit --maxWorkers=2 | API unit | PASS | 59 files, 429 tests. |
| pnpm test:int | Real Docker/PostgreSQL | NOT RUN | Docker absent locally; PR CI pending. |
- Coverage: UNAVAILABLE - coverage was not requested/printed by the runner.
- Not run locally: Docker integration and Compose e2e; no Docker installation, per developer constraint.
- Initial local failures corrected: fixture import pointed at a nonexistent export; strict lint stream/URL types and generated formatting. The first commit attempt's message format was rejected by the hook and corrected without bypassing hooks.
- Test limitations: trusted fixture image with local content ID substituted only for Image; real create/start/remove flags and proxy endpoints. No untrusted code, production runner image, hosted cgroup/rootless or per-stage network/disk/cache verification.

## 8. Known limitations and unfinished items
- ASSUMPTION: #96 image provides runner UID/GID 10001, /usr/bin/tini and runner-owned /workspace; no writable-root fallback.
- Existing stage runner remains a walking skeleton. #226 supplies RunSandbox integration; subsequent stage/sweeper tickets supply networks, compiler-cache refresh/verification, workspace quota and reconciliation.
- Ambiguous create failures may leave labelled resources; no blind retry or deletion. Remove requires the exact container ID and run identity.
- Only a configured socket-proxy HTTP/TCP endpoint is supported; raw Unix sockets are refused. Hosted/rootless wiring is outside the local Compose service.
- Open questions for owners: confirm runner image path contract with #96; human lead review still required.

## 9. Git
- Base branch: main
- Base commit SHA: 357e2f187f0b086525ccd9eaed76744567dd9473
- Implementation branch: 173-hardened-docker-socket-client
- Reviewed implementation commit SHA: 2bf15cc2248ea2a3531e4df639705c37dfd39639
- Pushed to origin: yes
- Working tree at handoff: implementation committed/pushed; only this new handoff is uncommitted.
- PR: https://github.com/intelli-collective/ChainOps/pull/398

## 10. Instructions for independent review
- Review range: 357e2f187f0b086525ccd9eaed76744567dd9473...2bf15cc2248ea2a3531e4df639705c37dfd39639
- Focus first on: create-body boundary, proxy ACL/network separation, ownership before mutations, cleanup repetition, diagnostic sanitization, test substitutions and same-SHA CI evidence.
- Security surfaces touched: G (sandbox), I (local/hosted separation), J (diagnostics/secrets), K (timeouts/cleanup).
- Documentation consistency check needed: yes, ADR-015 controls versus the stated ticket scope.
- Commands to re-run: focused security unit suite, inspect same-head test-integration/e2e CI; lint/typecheck as needed.
- Out of scope: execution/stages, production runner image and hosted daemon/cgroup setup; no signer, deployment or RPC behaviour changes.
- Reviewer execution: independent Codex review requested by the developer; Claude CLI unavailable. Report actual access limitations and provenance, without claiming a Claude run or human approval. CI evidence is pending; do not issue a passing final report until both ticket ACs have same-head evidence.

## Final verification - original implementation
- Both ticket ACs are **Met** on 2bf15cc2248ea2a3531e4df639705c37dfd39639: [real Docker integration](https://github.com/intelli-collective/ChainOps/actions/runs/48290761769/job/148257619769) executes all three new tests successfully. Inspected flags/labels and denied build calls are verified, not merely added.
- Integration: 69 files, 547 passed, one existing skip. [Unit CI](https://github.com/intelli-collective/ChainOps/actions/runs/48290761769/job/148257619834): focused 19/19, API 60 files/442 tests. [E2E](https://github.com/intelli-collective/ChainOps/actions/runs/48290761843/job/148257313460) passes. All 14 PR checks pass on this original head.
- Local API counts (59 files/429) precede the concurrent M5 #163 merge; CI tested the PR merge with those additional M5 tests. These are distinct recorded runs, not a claim that their counts match.
- Independent review: docs/reviews/173/review.md, PASS with no findings; actual reviewer Codex, no Claude execution or human approval claimed.

## Fix round 1 - concurrent main update
- Main merged #163 (M5 create-project wizard) before final freshness check, so the branch was behind. No #173 file overlaps with that merge.
- Previous base/head: 357e2f187f0b086525ccd9eaed76744567dd9473 / 2bf15cc2248ea2a3531e4df639705c37dfd39639.
- New base/head: b52e5d3878242d73ab9ac88d67a559268b66178a / 36b17771f99fa46a8455e1de092a7d697b5a0b70.
- Mechanical rebase applied without conflicts. Exact diff of all ten #173 paths between old/new heads is empty; no implementation, tests, configuration or fixture changes.
- Review delta: git range-diff 357e2f187f0b086525ccd9eaed76744567dd9473..2bf15cc2248ea2a3531e4df639705c37dfd39639 b52e5d3878242d73ab9ac88d67a559268b66178a..36b17771f99fa46a8455e1de092a7d697b5a0b70.
- Same-head CI and independent delta verification pending below; historical results above remain associated with their original SHA.

## Final verification - rebased implementation
- All 14 checks pass on 36b17771f99fa46a8455e1de092a7d697b5a0b70: [CI](https://github.com/intelli-collective/ChainOps/actions/runs/48291664743), including [real Docker integration](https://github.com/intelli-collective/ChainOps/actions/runs/48291664743/job/148260645635), plus [e2e](https://github.com/intelli-collective/ChainOps/actions/runs/48291664664/job/148260433650).
- Both ticket ACs remain Met. The same independent reviewer verifies the unchanged range-diff and records the delta in review round 2.
- The final documentation commit contains only this handoff and the review report. Its parent remains the reviewed implementation; no source files change after review.
