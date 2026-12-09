# Claude Review - #183 Run Slither through the RunSandbox capability

## 1. Phase and reviewed revision
- Handoff: docs/reviews/183/handoff.md
- Module / developer / tool: M4 / Kaveesha Nethmal / Codex
- Review range: c602dfce760721c67d02ec706a1b1167ab05e688...3553b41de9d10910ad79a09183e2085bb65f8676 (branch 183-run-slither-through-sandbox, PR https://github.com/intelli-collective/ChainOps/pull/397)
- Revision check: handoff matches the code. Base equals the live `main` tip; the 8 changed files match; `3553b41..e522de8` is only `docs/reviews/183/handoff.md`; no AI trailers; both commits use the M4 owner's identity and Conventional format.
- Reviewer: Claude (claude-sonnet-5-5), 2026-12-09
- Skills applied: code-review + security-deployment-review (surfaces B, C, G, J, K) + documentation-consistency

## 2. Overall decision
**PASS WITH WARNINGS** - Both ticket acceptance criteria are Met and no Critical or High defect was found. AC-M4.1.F01-02 (partial) and -03 (not verified) depend on the production M1 sandbox and are not demonstrated here.
Blocking items: none. The human owner must confirm that F01-02/-03 are out of #183 scope (see section 6); if they are required, the outcome is FAIL until #226/T-M1-020 verifies them.

## 3. Critical findings
None.

## 4. High findings
None.

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R183-01 | Medium | `slither-stage.service.ts` (claim insert; `runSlither` catch and CAS `withDatabase`); tests `stage-service.int.spec.ts:553,577` | The claim commits before execution. Any `UnavailableError` afterwards (sandbox outage, CAS write failure) leaves the row `running`. Replay throws `UnavailableError("storage")` forever and M4 never reclaims. The `storage` label is also wrong for a running claim and invites queue retries that cannot succeed. Recovery is delegated to M1, but nothing in this diff shows an M1 recovery that resolves T-22 rows. | M1/#226: provide and test a recovery that finalizes or releases an interrupted claim. M4: use a distinct non-retryable or "in progress" error, or add a lease expiry. | POSSIBLE (confirm that M1 recovery exists) | Open - owner M1 + M4 |
| R183-02 | Medium | `slither-stage.service.ts` `execute`; `slither-output.ts:57` | The 20 MiB cap is checked on `bytes.byteLength` after `readWorkspaceFile` has returned the whole file. It bounds parsing, not the read. Memory protection depends on the capability enforcing its own cap, which only the stand-in demonstrates. | #226: enforce the cap in the production `readWorkspaceFile` and test it. Optionally pass a `maxBytes` argument if C-008 allows. | POSSIBLE | Open - owner M1 (#226) |
| R183-03 | Low | `slither-stage.service.ts` (finalize), comment "#207 can consume the validated detectors here" | The #207 seam is a comment. Finalization is a standalone CAS update, not in the same transaction as any future normalized-finding insert (R11). #207 will need to restructure it. | Record in #207 that finalization and finding persistence must share one transaction. | CONFIRMED | Open - owner M4 (#207) |
| R183-04 | Low | PR #397 title | The `pr-title` check fails. The ticket prescribes a capitalized title and the repo requires a lowercase subject. | The owner decides: lowercase the title or amend the ticket text. | CONFIRMED | Open - owner M4 |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| #183 documented result shape on success, tool failure and timeout | Met | Met | `terminalResult` returns the C-009 shape. Exit matrix is timeout > exit not in {0,255} > output parse. Tests `:49`, `:348`. CI `test-integration` passed on the pinned SHA. |
| #183 oversized output gives a failed scan, not a crash | Met | Met | Oversized bytes return `unreadable_output` (`slither-output.ts:57`); test `:389`. Provider-side rejection is covered by a stand-in only (R183-02). |
| AC-M4.1.F01-01 | Met | Met | Actor and component check, then `system.run.execute` via M5, then `getEvidence`, all before sandbox access. Binding compares runId, projectId, commitSha and branch. Tests `:400`, `:444`, `:464`. |
| AC-M4.1.F01-02 | Partially met | Partially met | M4 persists `timeout` with zero counts (`:348`). `execution_error` and Cleanup dispatch are M1's and use a stand-in. |
| AC-M4.1.F01-03 | Not verified | Not verified | Production Cleanup needs the real capability (T-M1-020/#226). |

Authorization and binding order is correct: nothing from the sandbox or evidence store is read before the permission check. The service ignores caller-supplied commit and branch, and re-derives them from persisted evidence and then compares. Atomic claim is `INSERT ... ON CONFLICT DO NOTHING` on `run_id`. CAS finalization is `WHERE id AND project_id AND status='running'` and re-reads the winner. Terminal replay re-checks the binding, so a cross-project or cross-revision replay returns not-found. Native empty handling is exact: `results: {}` is accepted only with exit 0, and exit 255 with zero detectors or exit 0 with detectors gives `tool_error`. JSON limits (20 MiB, fatal UTF-8, depth 64, 250,000 delimiters, string-aware) run before `JSON.parse`. Worker DI wires `GovernanceJobsModule.withDependencies([PipelineModule])` under the pipeline jobs module; CI worker-wiring integration passed.

- #207 boundary: validated `looseObject` detectors stay in memory only. Counts are derived and stored. No normalization or persistence is leaked into this ticket. Appropriate.
- #226 guarantees (fixed offline argv, remaining run budget, contained fresh retrieval, hostile-repo integrity) are not implemented or proven here. M4 passes only a random relative basename and the configured timeout. They are provider obligations, not M4 guarantees.
- 985-line exception: the diff is 918 insertions and 67 deletions. About 330 lines are production code (`slither-stage.service.ts` 222, `slither-output.ts` 84, wiring about 30) and about 650 are tests and support. The owner authorized the exception in the Checkpoint 2 comment on #183. Justified; no generated files.
- Not counted as requirements: LATER-M4-001/002 (#207), #226 provider guarantees.

## 7. Security observations
- B (authorization): system actor and component are fixed, M5 check precedes evidence access, archived-project re-check tested. No finding.
- C (evidence): binding is tenant/run/revision exact; a replay cannot return another project's scan. No finding.
- G (sandbox): M4 builds no container spec and passes no user field; the argv is `{target: ".", jsonOutPath}` with a random basename. Real containment, offline execution and freshness are M1/#226 and are UNVERIFIED here (stand-in only).
- J (logging): no secrets or raw tool output are logged or returned; errors are generic.
- K (timeouts/retries): configured timeout is honored; timeout wins over valid output. Retry and interruption semantics: see R183-01.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `pnpm --filter @chainops/api test:int stage-service.int.spec.ts worker-wiring.int.spec.ts run-sandbox.int.spec.ts security-scans.int.spec.ts default-policy.int.spec.ts` | PASS (63) | not re-run: no Docker/PostgreSQL in the review container |
| lint, typecheck, unit, build, OpenAPI and migration checks | PASS | not re-run; CI on `3553b41` passed all of them |
| CI | all pass except `pr-title` | seen via the GitHub REST API: `test-integration`, `test-unit`, `lint`, `typecheck`, `build`, `e2e`, `commit-hygiene` success; `pr-title` failure |

- Quality: the matrix is strong (auth ordering, archived project, cross-project replay, concurrent claim, CAS loser, interruption, timeout precedence, oversize). No `.skip` or `.only`. The stand-in sandbox means that results prove M4 logic, not production sandbox behaviour.
- Missing tests: exit 255 with an envelope `success:false`; a depth or delimiter limit exactly at the boundary; a BOM or invalid-UTF-8 fixture (check that these cases exist; not found by name).

## 9. Unverified items
- Local integration re-run (needs Docker); CI evidence is accepted instead.
- Slither 0.11.6 omitting `detectors` on zero findings: relies on the linked source and the owner's approval; I did not fetch the pinned source.
- Production `RunSandbox` behaviour: size-capped reads, Cleanup on timeout and on `execution_error`, M1 recovery of interrupted claims (AC-M4.1.F01-02/-03, R183-01, R183-02). These are verified by #226/T-M1-020.

---

## Review round 2 - 2026-12-09
- Previous reviewed SHA: 3553b41de9d10910ad79a09183e2085bb65f8676; new reviewed SHA: cae7c78de862553488be009487328f4e4964cd03; delta reviewed: `git diff 3553b41 cae7c78` (2 files, +42/-18: `slither-stage.service.ts`, `stage-service.int.spec.ts`).
- Revision and provenance: the PR head `fa9e779` is `cae7c78` plus docs only (handoff, review, fix-round record). Base `c602dfc` is still the live `main` tip. The fixup was autosquashed: `3f3b118` and `cae7c78` have no `fixup!`, no co-author trailers, and the owner's noreply identity. My Round 1 review was replayed as `b8a6ef7`; its blob (`1f30835`) and author timestamp are identical to the original `0c07ab0`, so Round 1 is preserved unedited.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R183-01 | Open (Medium) | **Fixed and verified** (classification). Residual: an interrupted claim still stays `running` until M1's recovery ticket. Owner-accepted, tracked under #226. | A matching running claim now throws `NonRetryableJobError("PLATFORM_INTERNAL_ERROR")` (`slither-stage.service.ts:40`) instead of `UnavailableError("storage")`. M1 `execute-run.handler.ts` converts a stage exception to a failed stage and `execution_error`, then dispatches Cleanup. An exception escaping after the claim is rethrown as `NonRetryableJobError`, so no queue retry can reclaim. `rethrowInfrastructure` and the `withDatabase` paths are unchanged, so genuine database and sandbox outages still surface as `UnavailableError`. Nothing reclaims a row: the claim insert is unchanged and the replay path only reads. Tests `:538` and `:584` assert the non-retryable class and code, and the replay test asserts the row remains `running` with `finishedAt: null`. |
| R183-02 | Open (Medium) | **Accepted - deferred to #226** (not fixed here), owner M1. | Code unchanged: the cap is still checked after the read. The owner's #226 follow-up requires a bounded production read. Accepted by M4 owner Kaveesha Nethmal per the handoff; M1 owner confirmation is pending. |
| R183-03 | Open (Low) | **Accepted - tracked in #207**. | The #207 follow-up requires normalized findings and finalization in one transaction. The code is unchanged, as intended. |
| R183-04 | Open (Low) | **Fixed and verified**. | PR #397 title is now `feat(m4): run slither through the sandbox capability`. `pr-title` passes on the new head. |

- Parser-limit regressions: **verified exact.** I recomputed the same delimiter counter used by `withinJsonLimits` on the test payloads: `nestedOutput(62)` has max depth 64 (accepted) and `nestedOutput(63)` has depth 65 (rejected). `delimiterOutput(250_000)` has exactly 250,000 delimiters (accepted) and `delimiterOutput(250_001)` has 250,001 (rejected). The old fixtures (depth 65 and 250,001 entries) were not boundary-exact; the new accept/reject pairs are.
- New findings: none. One note: the changed-line total is now 1,009, against 985 that the owner authorized "subject to lead confirmation". The lead should confirm the 24 added regression-test lines. This is a process item, not a defect.
- Validation: the Docker daemon is not running here, so the focused integration command was **not re-run**. CI on `b8a6ef7` (same code as `cae7c78`) passed install, lint, typecheck, unit, build, `test-integration`, `e2e`, `pr-title`, `commit-hygiene`, `commitlint`, OpenAPI, contract-names and migrations. I accept that as evidence; it is the same coverage as the focused command plus the full suite.
- Still unverified (unchanged from Round 1): AC-M4.1.F01-02 partial and F01-03 (production sandbox and Cleanup, #226/T-M1-020; owner-accepted as partial/unverified); production bounded read (R183-02); the exact text of the #183, #207 and #226 follow-up comments, which I took from the handoff and did not open.
- Decision: **PASS WITH WARNINGS** - no Critical or High finding; both ticket acceptance criteria stay Met; R183-01 and R183-04 are fixed. Remaining warnings: R183-02 (owner M1, #226), R183-03 (owner M4, #207), the production-sandbox ACs (#226), and lead confirmation of the line-count exception. This is a review verdict only, not an approval or merge.
