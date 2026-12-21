# Review Handoff - #226 (T-M1-020) real RunSandbox for M4's Slither stage

Status: READY FOR CODE-OWNER REVIEW ON GITHUB (21 Dec). Do not merge before #493. Plan: `plan.md`. Author: Kaveesha (M4 owner). M1 owner and reviewer: Trishan. No independent Codex (or other AI) review was or will be done; the code-owner reviews are the review. Lead answers on D1, D2, D3 and D5 were given **verbally** (table in `docs/reviews/207/handoff.md` on #493); there is no written GitHub approval yet. The path design changed after the verbal answer and is not yet confirmed.
Merge order: PR #493 (#207) first.

## Delivered (code on the branch)
| What | Where | Evidence |
|---|---|---|
| Fixed exec builders: Slither argv (no shell, no env, user `runner`), output-file removal, real-path check, version query | `infra/docker/exec-spec.ts` | inline snapshots and refusal table in `exec-spec.spec.ts` |
| Argument validation (`target "."`, flat `.json` output name, no `excludeDetectors` or `filterPaths`, plain relative read paths) | `domain/sandbox-args.ts` | `sandbox-args.spec.ts` |
| `RunSandboxService` and `RunContainerSandbox` (C-008): detach networks, kill leftovers, clear output, run, timeout clamp, closed state, single-file bounded read | `application/run-sandbox.service.ts` | `run-sandbox.service.spec.ts` (fake Docker client, 40 tests including `RunSandboxService.open`) |
| Stage runner passes the sandbox to M4 and closes it after the stage and at Cleanup; the unavailable stub is removed | `application/stage-runner.service.ts` | `stage-runner.service.spec.ts` |
| C-008 contract suite on the real adapter (fake Docker) and the stand-in | `public/run-sandbox.int.spec.ts` | 17 tests passed locally |

## Not shown yet
| Item | State |
|---|---|
| Behaviour on the real runner image | Ran once locally on 18 Dec against `chainops-runner:207-unmodified` (image id `sha256:15d16446f0f41b1f1fca28968acfe581dd31224056130e624eba220fed4ed78b`, built from unmodified `docker/runner`, Slither 0.11.6): `run-sandbox.real.int.spec.ts`, 5 passed (version, 8 findings with exit 255, repo `slither.config.json` + `foundry.toml` + planted output file, symlinked file and folder refused, 20 MiB file refused, closed state). It is skipped without `CHAINOPS_REAL_RUNNER_IMAGE`, so **CI does not run it**; a reviewer must run it on their own image. One run grew Docker's disk image on D: by about 7 GB. |
| Docker-level snapshot of the container spec | Existing `container-spec` snapshot is unchanged: this PR adds no container-create field. |
| No network during Slither | `detachNetworks` is called and read back before each scan (unit-tested with a fake). Not exercised on a real daemon here; the existing network spike in ADR-015 covers the policy. |
| Whole pipeline run on the real image (Checkout, Build, Test, Slither) with M4 persistence | Stage C: needs #493 merged, a Compose stack and enough storage. |
| D5 `--json-types detectors,console` and the zero-contract guard | Flag done here (`SLITHER_FLAGS`, argv snapshot, real-image test shows the console summary); guard done in #493. Written lead decision pending. |
| Policy result | #219. |

## Decisions and ASSUMPTIONs
- `readWorkspaceFile` paths are relative to the repository root (`/workspace`), as C-008 says, and so is the Slither output file. Slither itself runs from `/workspace/<rootDirectory>`.
- ASSUMPTION: Docker's archive call follows a symlinked parent folder (from its documented path resolution). The sandbox therefore checks `realpath -e` against the requested path first. The real-runner test shows the symlinked folder is refused; it does not show what the archive call alone would have returned.
- A tool version query uses `chainops-verify-cache`, not `chainops-stage`, so it does not copy the 1.4 GB compiler cache. It fails if the cache no longer matches its manifest.
- `exitCode` is `-1` on timeout (M4 checks `timedOut` first).
- `stdoutRef` and `stderrRef` are one reference to the Slither stage log, because the exec stream merges them.
- Failures to confirm "no network" or to clear the output path throw `PLATFORM_UNAVAILABLE` (the job retries) rather than returning a result.

## Review feedback addressed (18 Dec, relayed paste)
- Run budget: `runTool` and every side exec now end at the earlier of their own limit and the run's remaining time (`CHAINOPS_RUN_TIMEOUT_MINUTES` counted from the run row's `started_at`, because ADR-015 r6 sets "Whole run" at 30 or 20 minutes and Checkout has already used part of it; the container's own deadline label is set later, after the source fetch); no scan starts after the budget is spent. Unit-tested.
- `close()` now aborts a call that is still running, and that call reports `M1_SANDBOX_CLOSED`. Unit-tested.
- Done: path base (below) and the D5 flag. Not confirmed: the lead's written D5 decision; D5

## Questions for the lead
00. For information: the container's `deadline` label (Checkout) counts the whole-run limit from container creation, not from the run's start. The sandbox does not use it. Not changed here; say if it should move.
0. **Path base** (revised 19 Dec, lead confirmation requested on #226): Slither runs from the project's directory with target `.`; M4 derives repository-relative paths from `filename_absolute`. The 18 Dec repository-root design was dropped after the real-image collision experiment (same-named root file: failure, or silent misattribution for identical files). Evidence: `run-sandbox.real.int.spec.ts` (nested project next to a different same-named root file; absolute path, line numbers and contract count asserted).
1. Is rejecting non-empty `excludeDetectors` and `filterPaths` acceptable, or should a fixed list be allowed?
2. Should CI build or pull the real runner image for the real-runner test, or is it an operator-run check?
3. Confirm D5 or reject it.
