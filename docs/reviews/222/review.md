# Claude Review - #222 follow a finding across runs

## 1. Phase and reviewed revision
- Handoff: docs/reviews/222/handoff.md
- Module / developer / tool: M4 / Kaveesha / Claude Code
- Review range: ff53a99fdbfdc7b59edc6cbe3fdf4e1355cb28d0...8b98b6556c5f76eb8a87f43ea20f8954521842f8 (branch 222-track-finding-presence, PR #573, draft)
- Revision check: handoff matches the code. Merge base and file list match; only the handoff was added after the reviewed commit (70618c3f).
- Reviewer: Claude (claude-sonnet-5-6), 2026-12-29
- Skills applied: code-review (tenant scoping and T-23 / SM-5 consistency checked inline)

## 2. Overall decision
**PASS WITH WARNINGS** - the three ticket steps are met in tests and there is no open Critical or High finding; the Medium findings below should be fixed or accepted before merge.
Blocking items for merge (outside the verdict): CI `test-unit` is red (section 8), and migration 0047 needs @Trishan0's approval.

## 3. Critical findings
None.

## 4. High findings
None.

## 5. Medium and Low findings
Paths are under `apps/api/src/modules/m4-governance/` unless they start with `docs/`.

| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R222-01 | Medium | infra/finding-tracking.repository.ts:146 | Stored `first_seen_run_id` is wrong when an older run finishes after a newer one that also has the finding (parallel or slow runs). The upsert never updates it and the 0022 trigger forbids it. Probe: finish `next` [a], then `first` [a]; the row has `first_seen_run_id = next`, while the API's computed `firstSeen` is `first`. This contradicts plan D3 and the "cannot disagree" comment. No reader of the column exists yet. The author's late-run test misses it because its newer scan is empty. | Owner decision (Kaveesha, lead for a migration): relax the trigger so the column can only move to an earlier run, or define it as "first recorded" in Shared-Tables T-23 and the comments. | CONFIRMED | Open |
| R222-02 | Medium | infra/finding-tracking.repository.int.spec.ts:188 | Flaky test. "two scans finishing together" asserts `firstSeenRunId = first`, which holds only if `first` takes the advisory lock first. With `first` delayed 700 ms the test fails (R222-01). It can fail at random in CI. | Fix with R222-01. Run both orders deterministically instead of relying on `Promise.all`. | CONFIRMED | Open |
| R222-03 | Medium | infra/scan-observations.repository.ts:81 | Any reconcile failure rolls back a good scan and leaves it `running` for good. Probes with a temporary trigger raising 23514, 40P01 and 57014 on `findings`: `runSlither` threw `UnavailableError`, the row stayed `running`, the retry got "already has a running claim". If the cause is deterministic, every later `main` scan of the project fails. No realistic trigger was found in today's data, so this is a hazard, not a live bug. | Run reconcile in a savepoint (nested transaction), log the failure and let the scan succeed; the next `main` scan recomputes everything. Land this before or with R222-04: fixing R222-04 alone would mark a good scan `failed` / `unreadable_output` on a class 23 reconcile error. By code trace (not run), `execute()` in execute-run.handler.ts turns the throw into a non-retryable job error and the dead letter ends the run as interrupted; the scan row is not touched. | CONFIRMED | Open |
| R222-04 | Medium (pre-existing, 93cf7775) | application/slither-stage.service.ts:161, :255 | The `unreadable_output` fallback for constraint violations never runs: `withDatabase` rethrows a new `UnavailableError` without `cause`, so `isConstraintViolation(error.cause)` is always false. The 23514 probe above shows it. | Separate ticket: keep the cause in `rethrowInfrastructure` / `withDatabase` and add a test. | CONFIRMED | Open |
| R222-05 | Low (fix before P-24) | infra/finding-tracking.repository.ts:138 | An acknowledgement survives a Fixed that arrives late. Run 1 [a], acknowledge, run 3 [a], then run 2 [] finishes: presence `new` (reappeared) and the note is kept, against ADR-027 r1.4. Nothing writes acknowledgements yet. | Clear it when the history has a `fixed` event after the run current at acknowledgement time, or settle this in #233. | CONFIRMED | Open |
| R222-06 | Low | infra/finding-tracking.repository.ts:107 | Reconcile cost grows with scans x findings and holds the per-project lock and the scan transaction. Measured: 200x200 0.34 s; 500x500 3.4 s; 1000x500 6.1 s (worker timeout 300 s). The detail read is 0.21 s at 1000x500 (API timeout 30 s). `finding_observations` has only `scan_id`-led indexes. | Accept for now; record a follow-up (reconcile incrementally, or bound the history window). | CONFIRMED | Open |
| R222-07 | Low | application/project-scans-query.service.ts:236 | History is cut at 50 entries and neither the response nor the screen says so. | Add a "showing latest 50" flag or note. | CONFIRMED | Open |
| R222-08 | Low | domain/finding-normalization.ts (fingerprint) | Two identical occurrences share one fingerprint, so fixing one still shows Still present. Not in the handoff's limitations. | Note it in the handoff or M4 deferred decisions. | CONFIRMED (by trace) | Open |
| R222-09 | Low | docs/predev/07-Development-Plan/Deferred-Decisions/M4.md:25,28 | Older T-23 and "Stable identity" bullets still say the fingerprint algorithm is open, next to the new DECIDED entry. | Point them to the #222 entry. | CONFIRMED | Open |

| R222-10 | Low | infra/finding-tracking.repository.ts (`mainScans` order) | Run id order can differ from commit order. A manual run resolves its commit at checkout, so it can scan newer code than a later-created push run, which then counts as "latest". `rerun` exists in the schema but nothing inserts it; a rerun of an old commit would have the same effect. | Revisit when reruns are built; note it under plan D3. | POSSIBLE | Open |

Owners: R222-01 to R222-03 and R222-05 to R222-10 - Kaveesha (M4 owner); the trigger migration option in R222-01 also needs @Trishan0. R222-04 - Kaveesha. Unverified items and the two merge blockers - see section 9.

## 6. Requirements compliance
Basis for Met: the integration, API and DOM tests are accepted as verification of the three steps. The live non-author run (DoD A19) is a separate gate and is still open.

| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Scan twice: Still present | Met in tests, not live | Met (tests) | finding-tracking.repository.int.spec.ts, scans-dom.spec.mjs |
| Fix and push: Fixed | Met in tests, not live | Met (tests) | same; public/project-scans.int.spec.ts |
| Bring it back: came back | Met in tests, not live | Met (tests). The badge reads "New" per SM-5; "Came back" appears in the history. | same |
| [#222] Reappearance across three runs | Met | Met | finding-tracking.repository.int.spec.ts |
| ADR-027 r1.2 (only succeeded `main` scans) | - | Met | non-`main` test; `mainScans` filter |
| ADR-027 r1.4 (acknowledgement cleared at Fixed) | - | Met in order; not for late runs (R222-05) | probe |

Not counted as requirements: nullable T-23 `file` / `line` / `contract` (PROPOSED); Figma 6290:41160 list (not built).

## 7. Security observations
- Tenant scoping: the route checks project visibility and loads the scan by project before `tracking`; `mainScans`, `trackFindings` and `getRunSummaries` all filter by project. No new route or permission change.
- Scanner text stays rendered as React text. The new response carries only run numbers, commit SHAs, times and ids.
- Migration 0047 only drops three NOT NULLs; the CHECK constraints accept NULL, and grants and triggers are unchanged.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| finding-tracking.repository.int.spec.ts, project-scans.int.spec.ts, stage-service.int.spec.ts | PASS (first two) | PASS (run together with probe cases) |
| Unit: M4 domain (+ M1 run-sandbox spec) | PASS | PASS (132) |
| `pnpm --filter @chainops/web test` | PASS | PASS |
| CI on PR #573: lint, typecheck, build, test-integration, e2e, migrations-check, openapi-drift | - | PASS. test-integration: 1305 passed, 16 skipped, so the handoff's 6 local failures did not reproduce in CI. |
| CI on PR #573: test-unit | - | **FAIL**: `m1-pipeline/application/run-sandbox.service.spec.ts` "[C-008] a detachment that outlives the run's budget..." (`UnavailableError: docker`). The PR does not touch it and it passes locally, so it looks flaky. Re-run the job before merge. |

- Coverage: not collected. Tests are good for in-order behaviour.
- Missing tests: late older run that has the finding (R222-01, R222-05); reconcile failure (R222-03).

## 9. Unverified items
| Item | Owner |
|---|---|
| Live run of the three "How to test" steps and the screen in a browser (DoD A19) | a non-author, arranged by Kaveesha |
| Figma fidelity of 6290:41393: not compared | Kaveesha |
| Lead approval of the nullable T-23 columns (merge blocker) | @Trishan0 |
| Red CI `test-unit`: re-run, and triage if it fails again (merge blocker) | Kaveesha re-runs; M1 (@Trishan0) triages the spec |

---

## Review round 2 - 2026-12-29
- Previous reviewed SHA: 8b98b6556c5f76eb8a87f43ea20f8954521842f8; new reviewed SHA: 4edee0834994c8e925475212016ce2a17c4afe9b; delta reviewed: 8b98b655..4edee083 (autosquashed, base unchanged; range-diff checked). Only the handoff and this report follow it (HEAD e6fd2dc7).

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R222-01 | Open | Fixed and verified (by definition) | T-23 and the M4 decision now say "first run recorded"; the guard is unchanged. The lead sees the T-23 wording in the same approval. |
| R222-02 | Open | Fixed and verified | The assertion that depended on lock order is gone; presence and last seen hold in either order. |
| R222-03 | Open | Fixed and verified | `scan-observations.repository.ts` runs reconcile in a savepoint. Re-probed through `runSlither` with 23514, 40P01 and 57014: scan `succeeded`, 8 observations kept, replay `succeeded`. The new lock-timeout test passes (55P03 logged, next scan repairs). The log line carries no error message or scanner text. |
| R222-04 | Open | Not fixed (pre-existing) | Needs its own ticket. It is now safe to fix: the savepoint keeps reconcile errors out of it. Owner: Kaveesha. |
| R222-05 | Open | Not fixed, deferred to #233 | Recorded in Deferred-Decisions/M4.md. Nothing writes acknowledgements yet. Owner: Kaveesha. |
| R222-06 | Open | Not fixed, proposed accept | Measurements unchanged. Owner: Kaveesha; accepting it needs her name and date, which are not recorded. |
| R222-07 | Open | Fixed and verified | The screen notes "latest 50" when the list has 50 entries. No component test for the note. |
| R222-08 | Open | Documented as a known limit | Deferred-Decisions/M4.md. Owner: Kaveesha. |
| R222-09 | Open | Fixed and verified | Both older bullets now point to the #222 entry. |
| R222-10 | Open | Documented as a known limit | Deferred-Decisions/M4.md. Owner: Kaveesha. |

- New findings:

| ID | Severity | File | Issue | Recommended fix | Status |
|---|---|---|---|---|---|
| R222-11 | Low | apps/api/src/modules/m4-governance/infra/scan-observations.repository.ts:37 | The new log line has no `event` name and puts data in the message (LOG-02, LOG-03). A skipped reconcile is therefore hard to search or count, and the stored T-23 stays stale until the next `main` scan. CONFIRMED. Owner: Kaveesha. | `logger.error({ event: "m4.findings.reconcile_failed", projectId, sqlState })` | Open |

- Tests re-run: `m4-governance/infra`, `project-scans.int.spec.ts`, `stage-service.int.spec.ts` with three temporary probe cases - 103 passed; web tests passed. CI on PR #573: all checks pass, including `test-unit` (the earlier red run is cleared) and `test-integration`; `e2e` was still pending at the time of writing.
- Still open outside the findings: lead approval of migration 0047 and the T-23 wording (@Trishan0); the live non-author run of the three test steps (DoD A19); Figma comparison (not done).
- Decision: **PASS WITH WARNINGS** - no open Critical or High finding; all Medium findings from round 1 are fixed except the pre-existing R222-04.
