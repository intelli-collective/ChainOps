# Plan - #226 (T-M1-020) real RunSandbox for M4's Slither stage

Status: PLAN, written before code. M1 owner and reviewer: Trishan (`@Trishan0`). Author: Kaveesha (M4 owner, backup M1 reviewer; the owner is not the author). Size M by the ticket, security path by nature (R9, ADR-015, C-008), so the lead reviews the plan before the adapter is trusted.
Provenance: the scope comes from the lead's concurrence, given verbally and reported by the M4 owner (D1, D2). There is no written GitHub approval yet. Items below marked OPEN are not decided.

Merge order: PR #493 (#207, M4 persistence) merges first. Until then `main` has no production path that creates a successful scan without observation rows only because the sandbox is the unavailable stub.

## What changes
- `infra/docker/exec-spec.ts` (the sole exec builder): add `slitherExecSpec` and `removeFileExecSpec`. Both take an argv array. No shell. `User: runner`, `Privileged: false`, `Env` empty (ADR-015 r9.1: Slither gets no variables).
- `application/run-sandbox.service.ts` (new): opens one `RunSandbox` for a run container, passed as an argument to M4 and never injected (C-008). `runTool`, `readWorkspaceFile`, `toolVersions`, and a `close()` that makes every method throw `M1_SANDBOX_CLOSED`.
- `application/stage-runner.service.ts`: replaces `unavailableSandbox` with the real sandbox for the Slither stage; closes it after the stage and in `dispose` (Cleanup). The executor already calls `stages.dispose()` in a `finally` (`execute-run.handler.ts`), which is what R155-01 asked for; a test pins it.
- Contract suite (`public/run-sandbox.int.spec.ts`) gains the real side next to the stand-in, and `stage-service.int.spec.ts` stays on test doubles.
- No change to `packages/contracts/**`, no migration, no change to M4.

## Fixed Slither argv (D2), built only by M1
```
chainops-stage slither . --hardhat-ignore-compile --config-file /dev/null --show-ignored-findings \
  --fail-pedantic --compile-force-framework hardhat --json-types detectors,console --json /workspace/<jsonOutPath>
```
- **Path base (revised 19 Dec; lead confirmation requested on #226).** Finding paths must be repository-relative (T-23, #222). Slither runs from `/workspace/<rootDirectory>` (the run's own config version, never `SlitherArgs`) with target `.`, like Build and Test. The output file and `readWorkspaceFile` paths are relative to the repository root. The 18 Dec design (run from `/workspace` with the root directory as target) was dropped: with a same-named file at the repository root Slither failed or, for identical files, mapped the nested project's findings onto the root file (real image, experiment 19 Dec). From the project directory, Slither's `filename_absolute` is `/workspace/<rootDirectory>/...`, and M4 derives the repository path from it, refusing anything that does not agree with `filename_relative` (#493).
- `--config-file /dev/null`: a repository `slither.config.json` otherwise cuts findings (experiment: 8 to 2). `--show-ignored-findings`: in-source suppressions stay visible. `--fail-pedantic`: exit 255 for any finding, the exit code M4 already maps. `--compile-force-framework hardhat`: a `foundry.toml` in the repository otherwise breaks the scan (experiment: exit 1 without it, 8 findings with it). `--hardhat-ignore-compile`: ADR-015 r2.3.
- D5 (19 Dec): `--json-types detectors,console` is fixed in `SLITHER_FLAGS`, and #493 refuses a clean scan whose console summary does not show an analysed contract. Trishan agreed verbally (reported by the M4 owner); the written decision is pending. M4 keeps treating the output as untrusted.
- `SlitherArgs` stays as it is. M1 accepts `target` `"."` only, a flat `jsonOutPath` (`[A-Za-z0-9._-]{1,100}\.json`), and refuses non-empty `excludeDetectors` and `filterPaths` with `M1_SANDBOX_ARGS_REJECTED` because they can hide findings (INV-03). M4 sends neither today. OPEN for the lead: allow a fixed list of detector names later.
- Experiments on the real image are in `docs/reviews/207/evidence/real-runner-experiments.md`; they show what the tool did, not a guarantee.

## runTool, in order (fail closed at each step)
1. Closed check. 2. Validate arguments (strict schema). 3. Clamp `timeoutMs` to the earliest of: `CHAINOPS_STAGE_TIMEOUT_SLITHER_MINUTES` (at most 9 min), and the run's remaining whole-run budget (`CHAINOPS_RUN_TIMEOUT_MINUTES` counted from the run row's `started_at`, ADR-015 r6: Whole run 30 or 20 min). No scan starts after the budget is spent. Side commands use the same budget. `close()` aborts a running call. Refuse values below 1 ms. 4. `detachNetworks` (reads the container back; ADR-015 r7.3 says none during Slither). 5. `killProcesses` to stop what Test left running. 6. Remove any file already at the output path with a fixed `rm -f` exec, so a planted JSON cannot pass as Slither's result. 7. Run Slither with an `AbortSignal` timeout; on timeout kill processes and return `timedOut: true`. 8. Output goes through the run's `StageLog` (ANSI removed, masked, capped); `stdoutRef` and `stderrRef` are one stable reference to that log because the exec stream merges both.

## readWorkspaceFile
Path relative to the repository root, checked as today (no `..`, absolute, drive letters, NUL, empty segments). Read with `getArchive`, which stops reading at the cap while streaming (R183-02), cap 20 MiB plus tar overhead. Exactly one regular-file entry is accepted; a symlink entry, a directory or several entries give `M1_SANDBOX_PATH_REJECTED`; an oversized file gives `M1_SANDBOX_FILE_TOO_LARGE` without materialising it. A symlinked parent directory is tested too.

## toolVersions
Fixed exec of `slither --version`; the version string is validated and the image's recorded versions are used for the rest (ADR-015 r1.7).

## Tests
- Snapshot of the exec spec for Slither and for the file removal; any extra or user-controlled field fails it (R9, TST-14).
- Unit: arguments schema table (accepted and refused), timeout clamp, closed state for every method, order of steps with a fake docker client.
- Contract suite C-008 against the real sandbox and the stand-in.
- Real runner (runs in `test-integration` where the runner image exists; otherwise local only and the handoff says so): output file planted before the call is not returned; repo `slither.config.json` does not change the findings; a Foundry file does not break the scan; no network (a connection attempt fails); symlinked output and symlinked parent are refused; an output above 20 MiB is refused during retrieval.
- Storage: each real `chainops-stage` call copies a 1.4 GB compiler cache into the workspace, so real-runner tests are few and share one container.

## Not in this PR
M4 normalization and persistence (#493). Policy (#219). `/security/scans` (#220, proposed). The zero-contract guard and the path derivation (#493).

## ASSUMPTION
- `chainops-stage slither` accepts a plain argv (the wrapper passes `"$@"`). Verified on the real image in #207 experiments. If the wrapper changes, the snapshot test fails.
- Slither writes the JSON file even when it exits 255. Verified for findings; for exit 1 no file is written, and a stale file is removed in step 6.
