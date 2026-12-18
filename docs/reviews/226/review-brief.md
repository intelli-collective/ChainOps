# Independent security review brief - #226 (PR #502) and #207 (PR #493)

For a fresh-context reviewer (CP2). Not a self-review: the author must not fill in `review.md`. Both PRs are drafts and must stay drafts until the lead has reviewed. State: prepared 18 Dec, waiting for the lead's GitHub review; no rebase or merge has been done. Merge order: #493 first, then #502.

## What to read first
`docs/reviews/226/plan.md`, `docs/reviews/226/handoff.md`, `docs/reviews/207/handoff.md`, `docs/reviews/207/evidence/real-runner-experiments.md`. Check claims against the diff, not against these files.

## Invariants to check (each: where, and what would break it)
1. **No Docker access for M4.** `RunSandboxService.open` returns `{ capability, close }`; M4 gets only `capability` (frozen, four members). Look for any path that hands out the class, the Docker client or the container id. Test: `stage-runner.service.spec.ts` (Reflect.ownKeys).
2. **One exec builder, no shell, no user field.** `infra/docker/exec-spec.ts`: `slitherExecSpec`, `slitherOutputCleanupSpec`, `workspaceRealpathExecSpec`, `slitherVersionExecSpec`. Check the strict schemas, the flat output name regex, and that `Env` is empty. Snapshots in `exec-spec.spec.ts`.
3. **Fixed flags** (`SLITHER_FLAGS`): config bypass (`--config-file /dev/null`), suppressions visible, `--fail-pedantic`, forced Hardhat, `--hardhat-ignore-compile`. `--json-types` is deliberately absent (D5 OPEN).
4. **Fail-closed order in `runTool`:** closed check, argument validation, timeout clamp, detach networks and read back, kill leftovers, remove the output path, run, timeout kills. Any step that can be skipped?
5. **`readWorkspaceFile`:** path charset, `realpath -e` equality (symlinked parents), 20 MiB cap during streaming (`getArchive`), exactly one regular file whose name equals the requested base name, tar refusals.
6. **Atomic success (M4):** `finishSucceededScanInTx` writes rows, counts and `succeeded` in one transaction; migration 0033 refuses a succeeded scan whose counts differ from its rows and refuses rows on a non-running scan; the app role cannot UPDATE/DELETE observations. Look for a production path that creates a succeeded scan without rows (INV-12).
7. **Tenant isolation of the new routes:** `RunScanQueryService` checks `project.view`, `ctx.projectId`, lifecycle, and run-in-project itself, because `@Requires` is metadata only until T-M5-007.
8. **Untrusted text:** normalization bounds, repository-relative paths, Findings tab renders text only.

## Known gaps (do not treat as passed)
- Real-runner test ran once on the author's machine; CI skips it. Re-run it on your own image: `CHAINOPS_REAL_RUNNER_IMAGE=<image> pnpm --filter @chainops/api exec vitest run --project integration src/modules/m1-pipeline/infra/docker/run-sandbox.real.int.spec.ts` (each run copies a 1.4 GB cache several times and grows Docker's disk).
- A forged zero-contract build-info is stored as a successful scan with zero findings (experiment, 18 Dec). Needs D5 or a guard.
- `excludeDetectors` and `filterPaths` are refused; the lead has not confirmed that.
- No e2e or browser check of the Findings tab; no non-author run of the ticket steps; Policy result needs #219; `/security/scans` is proposed for #220.
- The trigger on T-22 `security_scans` and migrations 0032/0033 are lead-reviewed paths (DB-36). Migration numbers must be regenerated if main gains a migration (DB-31).
- Lead concurrence on D1 to D3 was relayed by the M4 owner; there is no written approval on GitHub yet.

## Output
`docs/reviews/<issue>/review.md` with PASS, PASS WITH WARNINGS or FAIL, per the `chainops-code-review` skill. Findings must cite file and line.
