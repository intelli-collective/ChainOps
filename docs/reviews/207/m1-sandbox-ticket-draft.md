# DRAFT M1 ticket: real RunSandbox adapter and Slither argument builder

Not created on GitHub. Proposed handling: reopen #226 (T-M1-020) and retitle it; if the lead prefers a new issue, link it to #226 and #207. Branch name once the number exists: `<issue>-run-sandbox-adapter`.
Owner: Trishan (M1). Author: Kaveesha under the lead's review. Size L, security path (plan mode, review handoff required).

## Outcome
M4's Slither stage can run the pinned Slither against one run's own workspace through `RunSandbox` and read the result, with every guarantee of C-008.

## Scope
- A production `RunSandbox` for M1 (`m1-pipeline/`), created per run, closed after Cleanup (`M1_SANDBOX_CLOSED`), replacing `unavailableSandbox(runId)` in `stage-runner.service.ts`.
- A fixed argv builder from `SlitherArgs`; unknown fields, non-empty `excludeDetectors` and `filterPaths`, and paths outside the workspace are refused with `M1_SANDBOX_ARGS_REJECTED`. Fixed arguments are those approved by the lead (see Open points).
- Execution only as `chainops-stage` in the run's existing container, built by the one container-spec function; no network, no Docker socket, no new user-controlled spec field.
- `readWorkspaceFile` with containment, symlink and hard-link refusal and the 20 MiB limit enforced while reading (`M1_SANDBOX_FILE_TOO_LARGE`).
- Time capped by the lower of the requested timeout and the remaining run budget; kill leftover processes from the previous stage first; cancellation and cleanup races never yield a successful run.
- `toolVersions()` from the image.

## Out of scope
Interpreting Slither output (M4), persistence (M4), policy (#219).

## Acceptance
- C-008 contract suite passes against the real adapter and the stand-in.
- M4 cannot run Slither outside the run's container (test).
- Snapshot tests for every affected container-spec field.
- Real sandbox security tests on the runner image: no network, non-root, read-only root, no socket, symlink and oversize refusal, timeout kill.
- Archived-project and delivered-twice behavior unchanged.

## Open points (need the lead before coding)
- Exact fixed argument list: the 16 Dec request proposed `--hardhat-ignore-compile --config-file /dev/null --show-ignored-findings --fail-pedantic --compile-force-framework hardhat` and, for M4's zero-contract guard, `--json-types detectors,console`. Evidence: `docs/reviews/207/evidence/real-runner-experiments.md`.
- How `target: "."` maps to the run's Hardhat `rootDirectory`.
- Any `SlitherArgs` / `runTool` contract change needs its own review (none is planned).
