# Review Handoff - #207 Slither stage with finding counts (F-04a)

**STATUS: DRAFT, NOT READY FOR REVIEW (CP2 not reached).** PR #493 stays a draft. The production scanner path is not active and must not be merged in this state. This file records what exists, what is verified, and what waits on other owners.

## Metadata
- Ticket: #207 (F-04a), absorbs #226 (M1 RunSandbox) and #237. Module: M4 (M1 adapter and a migration still to come, both need lead concurrence).
- Branch `207-slither-stage-finding-counts`, draft PR #493, `Refs #207`.
- Developer: Kaveesha (M4). Development tool: Claude Code.
- Concurrence request to the lead: https://github.com/intelli-collective/ChainOps/issues/207#issuecomment-7768963625.
- 18 Dec: the M4 owner reported Trishan's concurrence with three conditions (separate M1 sandbox PR, M1 owns the Slither argv, `finding_observations` for persistence). **No written reply from Trishan is on GitHub yet.** See `plan.md` (CP1 revision 2) for the decisions and `m1-sandbox-ticket-draft.md` for the M1 work.

## Delivered so far (verified)
| Commit | What | Evidence |
|---|---|---|
| `47b650c` | `finding-normalization.ts`: strict validation, bounded sanitized evidence, repository-relative paths only, versioned fingerprint, fail-closed (`null` = unreadable) | 31 unit tests |
| `f522cf5` | Real `ScanReadService` (C-016) replaces the TEMP-STAND-IN; `GET /projects/:projectId/runs/:runId/scan`; OpenAPI and api-client regenerated | `scan-read.int.spec.ts` 6 tests on real PostgreSQL; C-016 suite runs for stand-in and real |
| `28b0525` | Golden test on the real ChainVault output from the runner image | `finding-normalization.golden.spec.ts` 4 tests; provenance in `apps/api/test/fixtures/slither/README.md` |

Local runs on 18 Dec (Linux filesystem, default timeouts): `pnpm --filter @chainops/api test` 97 files / 829 tests passed; typecheck and lint pass in the commit hook; CI on #493 all green at `28b0525` (build, lint, typecheck, test-unit, test-integration, e2e, openapi-drift, migrations-check, commitlint, commit-hygiene, pr-body, pr-title, contract-names). Green CI covers the tested normalization and read behaviour only; it does not show production sandbox integration.

## Not delivered yet (blocked or pending)
| Item | State |
|---|---|
| M1 RunSandbox production adapter and Slither argv (#226, C-008) | **Moved out of #207** into a separate M1 ticket and PR (D1, D2). Not written. #207 depends on it for production use. |
| `governance.finding_observations` table and migration | Approved in principle (D3). Not generated yet; the lead reviews the table, grants and migration. |
| Atomic persistence (observations + counts + running to succeeded in one transaction, R183-03) | Not written; depends on the table. |
| Zero-contract success rule | Needs `--json-types detectors,console` from M1; the lead has not confirmed that argument (D5, OPEN). Experiment only. |
| Findings tab on run detail (Figma 6290:41116), `/security/scans` | Not started; `/security/scans` proposed to move to #220. |
| Policy result for the fixture (#237) | Needs #219 (F-05). |
| Non-author test run and independent review (CP2/CP3) | Not done. |

`SlitherStageService` still writes counts without observations. It stays disabled in production by the unavailable sandbox stub (`stage-runner.service.ts` passes `unavailableSandbox(runId)`), so no successful scan can be produced today (INV-12).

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
D1 to D3 are recorded as DECIDED (18 Dec, reported by the M4 owner; written lead confirmation pending) in `plan.md` and in `Deferred-Decisions/M4.md` (LATER-M4-002). D5 (the console argument for the zero-contract guard), `/security/scans` moving to #220 and the migration order stay OPEN.

## ASSUMPTION and OPEN
- OPEN: lead concurrence on all items of the request comment.
- ASSUMPTION: build output forged by repository code can still look like a valid scan (ADR-021 r4.4). Residual risk, not removable by the scan stage.
- ASSUMPTION: org members without project access get 404 from the scan route (tested). `@Requires` is metadata only until T-M5-007; see `m4-authorization-audit.md`.
