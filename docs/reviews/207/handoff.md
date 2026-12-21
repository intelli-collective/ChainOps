# Review Handoff - #207 Slither stage with finding counts (F-04a)

**STATUS: READY FOR CODE-OWNER REVIEW ON GITHUB (21 Dec), NOT READY TO MERGE ON ITS OWN SAY-SO.** Rebased on `main` after PR #477. No independent Codex (or other AI) review was or will be done, so CP2 as an independent review is **not** passed; the code-owner reviews are the review (M4 owner, 21 Dec). Merge needs those approvals; #502 merges after this PR.

## Metadata
- Ticket: #207 (F-04a), absorbs #226 (M1 RunSandbox) and #237. Module: M4 (M1 adapter and a migration still to come, both need lead concurrence).
- Branch `207-slither-stage-finding-counts`, PR #493, `Refs #207`.
- Developer: Kaveesha (M4). Development tool: Claude Code.
- Concurrence request to the lead: https://github.com/intelli-collective/ChainOps/issues/207#issuecomment-7768963625.
- 18 Dec: the M4 owner reported Trishan's concurrence with three conditions (separate M1 sandbox PR, M1 owns the Slither argv, `finding_observations` for persistence). **No written reply from Trishan is on GitHub yet.** See `plan.md` (CP1 revision 2) for the decisions and `m1-sandbox-ticket-draft.md` for the M1 work.

## Delivered so far (verified)
| Commit | What | Evidence |
|---|---|---|
| `47b650c` | `finding-normalization.ts`: strict validation, bounded sanitized evidence, repository-relative paths only, versioned fingerprint, fail-closed (`null` = unreadable) | 31 unit tests |
| `f522cf5` | Real `ScanReadService` (C-016) replaces the TEMP-STAND-IN; `GET /projects/:projectId/runs/:runId/scan`; OpenAPI and api-client regenerated | `scan-read.int.spec.ts` 6 tests on real PostgreSQL; C-016 suite runs for stand-in and real |
| `28b0525` | Golden test on the real ChainVault output from the runner image | `finding-normalization.golden.spec.ts` 4 tests; provenance in `apps/api/test/fixtures/slither/README.md` |
| commits `add the finding observations table and its guards`, `persist findings and counts in one transaction` | `governance.finding_observations` (migrations 0034 generated, 0035 custom): no UPDATE/DELETE/TRUNCATE for the app role, insert guard, counts-equal-observations trigger, failed scans keep no rows; `finishSucceededScanInTx` writes rows, counts and `succeeded` in one transaction; a constraint violation becomes `unreadable_output` | `finding-observations.int.spec.ts`, `stage-service.int.spec.ts` (stored rows, concurrent deliveries, fault injection); CI integration is the evidence, not yet run locally |
| commit `list the stored findings of a run's scan` | `GET …/runs/:runId/scan/findings` (cursor paging, succeeded scan only, own visibility check, 404 for other projects) | `scan-read.int.spec.ts` seeds real ChainVault observations |
| commit `add the findings tab to the run page` | Findings tab and route (Figma 6290:41116); states: no scan, running, failed, clean, findings, API failure; scanner text rendered as text. Adds one `Findings` entry to M1's `RunTabs` (needs M1 review) | `findings.spec.mjs`, `findings-dom.spec.mjs`; one full web run: an unrelated notifications test failed once and passed alone twice (timing) |

Local runs on 18 Dec (Linux filesystem, default timeouts): `pnpm --filter @chainops/api test` 97 files / 829 tests passed; typecheck and lint pass in the commit hook; CI on #493 all green at `28b0525` (build, lint, typecheck, test-unit, test-integration, e2e, openapi-drift, migrations-check, commitlint, commit-hygiene, pr-body, pr-title, contract-names). Green CI covers the tested normalization and read behaviour only; it does not show production sandbox integration.

## Not delivered yet (blocked or pending)
| Stage A gates | **DB-29:** one generated (0034, including the same-schema foreign key to `security_scans`, declared in Drizzle like `policy_evaluations`) plus one `--custom` (0035: foreign key to `platform.projects`, grants, insert guard, counts trigger), the pattern of the M4 precedent `0022_m4_security_scan_finding_integrity.sql`. The counts trigger on T-22 `security_scans` extends a shared table's behaviour: flagged to the lead on PR #493, not yet confirmed. **Ordering:** regenerate if main gains a migration first (DB-31). **M1 review of `RunTabs`:** requested in a PR comment, not given. **Browser check and Findings e2e:** outstanding. **D5 and the zero-contract guard:** outside the approved baseline until the lead decides. **Merge order:** #493 before #226. |
| Item | State |
|---|---|
| M1 RunSandbox production adapter and Slither argv (#226, C-008) | **Moved out of #207** into a separate M1 ticket and PR (D1, D2). Not written. #207 depends on it for production use. |
| Migration ordering | Regenerated on 21 Dec after #477 merged: ours are now 0034 (generated) and 0035 (custom), on top of M3's 0032/0033 (DB-31). `drizzle-kit check` passes. The lead reviews the table, grants and migration (DB-36). |
| Zero-contract success rule | **Implemented (19 Dec), lead's written decision still pending.** A forged empty build-info gave exit 0 and `results: {}` (experiment, 18 Dec). M1 now passes `--json-types detectors,console` (#502). `readSlitherOutput` accepts a clean scan only when exit is 0 and `results` is exactly `{console}` whose summary shows at least 1 analysed contract, at least 1 detector and `0 result(s) found`; an empty result without the summary is now unreadable. Tests: `slither-output.spec.ts` and the failed-scan rows in `stage-service.int.spec.ts`. The console text is Slither's own claim, not proof that the build-info is authentic. Trishan's agreement was relayed by the M4 owner; it is not written on GitHub yet. |
| `/security/scans` | Proposed to move to #220 (OPEN). The Findings tab was seen in a local browser with fixture data (below); it has no CI e2e. |
| Policy result for the fixture (#237) | Needs #219 (F-05). |
| Non-author test run and independent review (CP2/CP3) | Non-author run of the ticket steps: not done. Independent Codex review: will not happen (M4 owner, 21 Dec). CP3: open. |

`SlitherStageService` now persists observations with the counts. It stays disabled in production by the unavailable sandbox stub (`stage-runner.service.ts` passes `unavailableSandbox(runId)`), so no successful scan can be produced today (INV-12).

## Acceptance traceability (no item is satisfied yet unless marked)
| Criterion | Evidence | Status |
|---|---|---|
| [#207] Golden test on ChainVault output | `finding-normalization.golden.spec.ts` on real 0.11.6 output (8 findings: 1 High, 2 Medium, 1 Low, 4 Informational) | Met for normalization. Full path (sandbox + persistence) not yet. |
| [#207] Malformed JSON test | #183 parser tests plus normalization rejection tests | Met for parser and normalizer. |
| [#226] Contract suite passes | C-008 suite exists for the stand-in only | **Open** (no real adapter). |
| [#226] M4 cannot run outside the run's container | none | **Open**. |
| [#237] Run outcome and policy result match the fixture | none | **Open** (#219). |
| [#237] Scan visible on `/security/scans` | none | **Open** (route is a placeholder). |
| How to test: a real run produces findings on run detail | none | **Open**. |
| How to test: a scanner crash ends as Execution error | existing stage service behaviour only | **Open** for the real path. |

## Real runner experiments (Slither 0.11.6)
Image `chainops-runner:207-unmodified`, id `sha256:15d16446f0f41b1f1fca28968acfe581dd31224056130e624eba220fed4ed78b`, built from unmodified `docker/runner` at repository `d1fd61b`; `docker/runner/test/smoke.py` exit 0. Hardening flags as in the smoke test. Raw results: `docs/reviews/207/evidence/real-runner-experiments.md`. Experiment code is not committed; it is a script outside the repository.
Observed: baseline 8 findings, byte-identical twice; a repository `slither.config.json` cut 8 to 2 and `--config-file /dev/null` restored 8; a `foundry.toml` fails the scan (exit 1) unless the framework is forced; `--json-types detectors,console` adds the line `analyzed (3 contracts with 102 detectors), 8 result(s) found`; a nested project scanned from the repository root yields `packages/c/contracts/...` paths. Still to run on this image: balanced suppression comments with and without `--show-ignored-findings`, and a forged zero-contract build output.

## Decisions
D1 to D3 are recorded as DECIDED (18 Dec, reported by the M4 owner; written lead confirmation pending) in `plan.md` and in `Deferred-Decisions/M4.md` (LATER-M4-002). D5 is implemented (see the zero-contract row) but its written lead decision is pending. `/security/scans` moving to #220 and the migration order (PR #477 also adds 0032 and 0033) stay OPEN.

## ASSUMPTION and OPEN
- OPEN: lead concurrence on all items of the request comment.
- ASSUMPTION: build output forged by repository code can still look like a valid scan (ADR-021 r4.4). Residual risk, not removable by the scan stage.
- ASSUMPTION: org members without project access get 404 from the scan route (tested). `@Requires` is metadata only until T-M5-007; see `m4-authorization-audit.md`.

## Browser check of the Findings tab (18 Dec, local, fixture-backed)

Run in headless Chromium against `next dev` and a throwaway API on a Testcontainers database, with a signed-in fixture developer session. The data is **fixture data**: the real ChainVault Slither 0.11.6 output, normalized and stored through `finishSucceededScanInTx`. It is not a pipeline run on a real stack, and it is not a Playwright e2e in CI.

| Run state | Result seen in the browser |
|---|---|
| Succeeded with findings | counts `1 High 2 Medium 1 Low`, `4 Informational · 0 Optimization`, 8 rows with file, line, detector and confidence |
| Succeeded, no findings | all-zero counts, no rows |
| Scan running | "Scan running", "The findings appear here when the scan completes." |
| Scan failed (`timeout`) | "The scan did not complete", "Slither ran out of time." |
| No scan yet | "No scan yet", "Slither runs after Build and Test pass." |
| Findings request aborted | "Findings could not be loaded" |

No page errors in any state. Not checked: pixel comparison with Figma frame `6290:41116`, keyboard and screen-reader behaviour, narrow viewports. Observation: the subtitle "Security evidence from the completed Slither scan." also shows for running, failed and no-scan runs. It is a wording nit, not changed here.

## Finding paths (19 Dec)
Slither now runs from the project's own directory (#502). Experiment on the real image, project `packages/c` next to a different same-named root file: from the repository root Slither failed (exit 1, no output) or, when the two files were identical, reported root-relative names; from the project directory it analysed only the project and reported `filename_absolute` `/workspace/packages/c/contracts/Escrow.sol` with `filename_relative` `contracts/Escrow.sol` and the right lines. So the repository-root design gave wrong attribution, not wrong artifacts, and was dropped.
M4 now takes the repository-relative path from `filename_absolute` below `/workspace/` and requires Slither's relative name to be its tail. A missing or outside-workspace absolute path, `..`, an empty segment or a mismatched tail makes the whole output unreadable (failed scan, never a guessed path). ASSUMPTION: the sandbox mount stays `/workspace`; if it changes, located findings fail closed. The golden fixture was recorded in `/workspace/hh3`, so its paths now read `hh3/contracts/...`. Tests: `finding-normalization.spec.ts` (nested project, traversal, absolute, lookalike, empty segment, mismatched tail, missing location, stable fingerprint), golden spec, stage-service rows.

## Confirmations given verbally (recorded 21 Dec)
Reported by the M4 owner as given verbally by Trishan (M1 owner and lead). They are **not** written GitHub approvals; the PR review is where they become written.

| Point | Verbal answer | Still open |
|---|---|---|
| D1: M1-owned sandbox in #502 | Confirmed, provided containers are built only by the one M1 container-spec function (R9) | check in the diff |
| D2: M1 builds the argv; non-empty excludes and filters refused | Confirmed | nothing |
| D3: `finding_observations` and atomic counts | Confirm **only after reading the custom migration** (now 0035) and its trigger on `security_scans` | the lead's reading of 0035 |
| Path base | Accepted the approach, with concern about misattribution for same-named root files; asked for a failure or a labelled assumption | the design changed after this answer (project directory plus `filename_absolute`, fail closed); the new design is **not** yet confirmed |
| D5: `--json-types` and the zero-contract guard | Would accept it | nothing beyond the PR review |

No confirmation was given by `@Fazreen11` (the `platform.projects` foreign key).
