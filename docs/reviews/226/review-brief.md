# Independent security review brief - #226 (PR #502) and #207 (PR #493)

Checklist for the GitHub reviewers. No independent Codex review will be done (M4 owner, 21 Dec), and the author must not fill in `review.md`. State 21 Dec: rebased on `main`, ready for code-owner review. Merge order: #493 first, then #502.

## What to read first
`docs/reviews/226/plan.md`, `docs/reviews/226/handoff.md`, `docs/reviews/207/handoff.md`, `docs/reviews/207/evidence/real-runner-experiments.md`. Check claims against the diff, not against these files.

## Invariants to check (each: where, and what would break it)
1. **No Docker access for M4.** `RunSandboxService.open` returns `{ capability, close }`; M4 gets only `capability` (frozen, four members). Look for any path that hands out the class, the Docker client or the container id. Test: `stage-runner.service.spec.ts` (Reflect.ownKeys).
2. **One exec builder, no shell, no user field.** `infra/docker/exec-spec.ts`: `slitherExecSpec`, `slitherOutputCleanupSpec`, `workspaceRealpathExecSpec`, `slitherVersionExecSpec`. Check the strict schemas, the flat output name regex, and that `Env` is empty. Snapshots in `exec-spec.spec.ts`.
3. **Fixed flags** (`SLITHER_FLAGS`): config bypass (`--config-file /dev/null`), suppressions visible, `--fail-pedantic`, forced Hardhat, `--hardhat-ignore-compile`. `--json-types detectors,console` is fixed for D5; check that M4's guard (#493 `slither-output.ts`) cannot be satisfied by a forged summary you can construct.
4. **Fail-closed order in `runTool`:** closed check, argument validation, timeout clamp, detach networks and read back, kill leftovers, remove the output path, run, timeout kills. Any step that can be skipped?
5. **`readWorkspaceFile`:** path charset, `realpath -e` equality (symlinked parents), 20 MiB cap during streaming (`getArchive`), exactly one regular file whose name equals the requested base name, tar refusals.
6. **Atomic success (M4):** `finishSucceededScanInTx` writes rows, counts and `succeeded` in one transaction; migration 0035 refuses a succeeded scan whose counts differ from its rows and refuses rows on a non-running scan; the app role cannot UPDATE/DELETE observations. Look for a production path that creates a succeeded scan without rows (INV-12).
7. **Tenant isolation of the new routes:** `RunScanQueryService` checks `project.view`, `ctx.projectId`, lifecycle, and run-in-project itself, because `@Requires` is metadata only until T-M5-007.
8. **Untrusted text:** normalization bounds, repository-relative paths, Findings tab renders text only.

## Known gaps (do not treat as passed)
- **Real-runner evidence is local.** `run-sandbox.real.int.spec.ts` (6 tests, including a nested project next to a same-named root file) passed on the author's machine on image `chainops-runner:207-unmodified` (`sha256:15d16446f0f4...`); CI skips it. Re-run it on your own image: `CHAINOPS_REAL_RUNNER_IMAGE=<image> pnpm --filter @chainops/api exec vitest run --project integration src/modules/m1-pipeline/infra/docker/run-sandbox.real.int.spec.ts`.
- **Path base (open for the lead).** Slither runs from `/workspace/<rootDirectory>` with target `.`; M4 derives repository paths from `filename_absolute` below `/workspace/` and refuses ambiguous evidence. The 18 Dec repository-root design was dropped (collision experiment). Confirmation requested on #226. ASSUMPTION: the mount stays `/workspace`.
- **D5 is implemented but its written decision is pending.** Flag in M1, guard in M4 (`readSlitherOutput`). Residual risk: the console summary is Slither's own claim, not proof that the build-info is authentic; a forged build-info that still lists contracts is not detected here.
- `excludeDetectors` and `filterPaths` are refused; the lead has not confirmed that.
- **Browser check is fixture-backed**, local, not a CI e2e and not a real pipeline run (see `docs/reviews/207/handoff.md`). No non-author run of the ticket steps. Policy result needs #219; `/security/scans` is proposed for #220.
- The trigger on T-22 `security_scans` and migrations 0034/0035 are lead-reviewed paths (DB-36). Migration numbers must be regenerated if main gains a migration (DB-31). `@Fazreen11` has not confirmed the `platform.projects` FK.
- Lead answers on D1, D2, D3 (conditional on reading the custom migration) and D5 were given verbally, reported by the M4 owner; there is no written approval on GitHub yet. The path design changed after the verbal answer. Confirmation requests are on #226.
- Run budget starts at the run row's `started_at`, not at container creation (the container's own deadline label counts from creation). Noted for the lead.

## Evidence by kind
| Claim | Evidence | Kind |
|---|---|---|
| Slither argv, flags, no user field | `exec-spec.spec.ts` snapshots, `sandbox-args.spec.ts` | unit |
| Capability is four members only; budget clamp; close aborts | `run-sandbox.service.spec.ts` (fake Docker) | unit, mocked Docker |
| C-008 behaviour | `run-sandbox.int.spec.ts` (adapter over fake Docker, and stand-in) | integration, mocked Docker |
| Real image: findings, config bypass, suppressions, symlink, oversize, nested paths | `run-sandbox.real.int.spec.ts` | real runner, local only |
| Atomic finish, counts equal rows, rollback, concurrent finishers, failed scan without rows | `scan-observations.repository.int.spec.ts`, `finding-observations.int.spec.ts`, `stage-service.int.spec.ts` | PostgreSQL (Testcontainers), CI |
| Scan read routes and tenant isolation | `scan-read.int.spec.ts` | integration, CI |
| Findings tab states | `findings*.spec.mjs`; browser check in the #207 handoff | unit and local browser, fixture data |
| Full pipeline run on a real stack | not done | none |

## Output
`docs/reviews/<issue>/review.md` with PASS, PASS WITH WARNINGS or FAIL, per the `chainops-code-review` skill. Findings must cite file and line.
