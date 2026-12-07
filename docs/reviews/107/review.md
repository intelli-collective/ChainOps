# Phase Review - #107 ticket helper and contract-name check scripts

## 1. Phase and reviewed revision
- Handoff: docs/reviews/107/handoff.md
- Module / developer / tool: platform / ACHINTHA JAYAWICKARAMA / Codex
- Review range: 394498a8c000cf16857bac870a38c8c2994ab583...053e5ef87bb7ebf95e5355753cb569eade60f9d5 (branch 107-ticket-contract-checks, PR https://github.com/intelli-collective/ChainOps/pull/386)
- Revision check: handoff matches the five implementation paths; only the handoff follows the implementation commit.
- Reviewer: Codex (self-review; not a Claude review)
- Date: 2026-12-07
- Skills applied: chainops-code-review, security-deployment-review (J), documentation-consistency.
- Method: full pinned diff read; tests and experiments run in isolated checkout `.review-107-053e5ef` with unchanged implementation files and shared installed dependencies.

## 2. Overall decision
**FAIL** - an environment-file exclusion gap must be fixed before Ready; candidate coverage and false-positive fixes are also required by the developer workflow.
Blocking items: R107-03; fix R107-01 and cheap Low findings before the next round.

## 3. Critical findings
None.

## 4. High findings
### R107-03 Hyphenated environment filenames can be opened
- File: scripts/check-contract-names.mjs:148 (environment exclusion in checkChanges).
- Evidence: the exclusion accepts only dot/slash/end after `.env`. A mock diff containing `.env-production.js` reached `git show` exactly once in the throwaway experiment. No actual environment file was created or read.
- Impact: a filename commonly used for environment data can pass the source extension filter and be opened, violating AGENTS.md R7 and the intended J1 protection.
- Recommended fix: conservatively exclude every case-insensitive `.env*` path component; add negative cases for hyphenated and uppercase names.
- Status: CONFIRMED - Open.

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R107-01 | Medium | scripts/check-contract-names.mjs:66 | Lowercase error prefixes and uppercase queue prefixes bypass candidate detection; experiment produced zero warnings for each invalid name | Detect candidate families case-insensitively, but compare against exact canonical values; regression tests | CONFIRMED | Open |
| R107-02 | Low | scripts/check-contract-names.mjs:19 | Valid `m1.execute-run.dead` is warned as unknown; experiment produced one warning despite Jobs-and-Events naming rule | Derive `.dead` names from documented queue names only; test valid dead letters | CONFIRMED | Open |
| R107-04 | Low | scripts/check-contract-names.mjs:51 | State-field heuristic is documented as ASSUMPTION in the workflow but its code comment omits the required label | Label the code assumption and its manual-review consequence | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| AC-T-P-032-01 | Met | Met | Rerun fixtures exclude open/missing/ambiguous dependencies and open PRs; owning-module filter checked |
| AC-T-P-032-02 | Met | Met for explicit PendingApproval AC; coverage gaps above | Source-line/catalogue assertion passes; prefixed-family gaps confirmed separately |
| AC-T-P-032-03 | Met | Met locally | Isolated checker took 2.93 s; live ready CLI observed at 6.21 s; only gh calls use network; timeouts fail incomplete |
| AGENTS.md R7 / no env reads | Implied | Not met for hyphenated filenames | Mocked path experiment R107-03 |
Not counted as requirements: proposed promotion to blocking checks in S3; heuristic precision beyond documented scope.

## 7. Security observations
J1 and AGENTS.md R7 checked: source values are not printed, annotation separators/control characters are escaped, and subprocess arguments avoid shell interpretation. R107-03 is a confirmed file-selection gap. CI keeps read-only permissions, pinned actions, disabled persisted credentials and advisory isolation; no production security design changes. No application authorization/signing/network policy touched.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `node --test .github/scripts/test/ticket-contract-checks.test.mjs` | PASS 10/10 | PASS 10/10 in isolated pinned checkout |
| Throwaway `scripts/review-107-experiment.mjs` | Not in handoff | PASS as reproducer: wrong-case candidates 0/0, valid dead-letter warning 1, mocked environment-source reads 1; real checker 2.93 s |
| `pnpm lint` / `pnpm typecheck` | PASS | Not re-run in isolated checkout; observed successful implementation runs and typecheck hook |
| Full CI-script suite | FAIL 61/62 on Windows | Not re-run yet; original failure traced to unchanged spawnSync('pnpm') in commitlint.test.mjs |
- Coverage: UNAVAILABLE - no coverage output. Tests exercise positive and fail-closed paths; add the case-variant/dead-letter/environment-prefix regressions above.
- The throwaway experiment is untracked and will be deleted after fixed-revision verification; it must never be committed.

## 9. Unverified items
- Linux workflow/full suite must finish on the final pushed revision before Ready.
- Heuristics deliberately do not infer dynamic values or SQL semantics; Trishan0 owns future tuning and any S3 blocking policy.
- Human lead approval remains required. This developer-authorized self-review does not claim independent or Claude approval.

## Review round 2 - 2026-12-07
- Previous reviewed SHA: `053e5ef87bb7ebf95e5355753cb569eade60f9d5`; new reviewed SHA: `9f9fa467b39d585a95399264bff3a4d2704437af`.
- Delta reviewed in full: `053e5ef..9f9fa46`; base remains `394498a8c000cf16857bac870a38c8c2994ab583`. New implementation has the same five paths; subsequent changes are review/handoff documentation only.
| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R107-01 | Open / Medium | Fixed and verified | Candidate regexes use case-insensitive recognition with exact catalogue membership; four case-variant regressions pass; reproducer now observes 1/1 warnings |
| R107-02 | Open / Low | Fixed and verified | Derived dead-letter queue names accepted; regression and reproducer both observe 0 warnings for canonical dead letter |
| R107-03 | Open / High | Fixed and verified | `.env*` component exclusion is case-insensitive and precedes content access; test covers hyphenated, uppercase and nested paths; reproducer observes 0 source reads |
| R107-04 | Open / Low | Fixed and verified | Code comment now explicitly says ASSUMPTION and explains private/UI false positives; aligned with section 14 docs |
- New findings: none.
- Reviewer re-ran `node --test .github/scripts/test/ticket-contract-checks.test.mjs` in isolated checkout at the new SHA: PASS 12/12 (1.56 s). Scoped ESLint: PASS. Original whole-repository lint/typecheck runs also passed against the identical fixed source before autosquash.
- Throwaway experiment re-ran against the fixed pinned code and real Git range: corrected results above, checker 2.33 s; five advisory warnings on intentional labels/fixtures remain within the documented heuristic scope. Experiment deleted, never committed. No real environment file was read.
- No code, permission, schema, dependency or workflow behaviour beyond the listed fixes changed. Annotation escaping and no-source-value logging regressions remain green.
- Decision: **PASS WITH WARNINGS** - all ACs locally verified and all confirmed findings fixed. Remaining limitations: heuristic coverage/false positives require human judgement; full Linux CI must pass on the published head before Ready. Trishan0 owns heuristic tuning and required human approval.
- Final rerun in the primary workspace against the same fixed implementation: frozen install PASS, scoped ESLint PASS, `pnpm lint` PASS (7/7 tasks), `pnpm typecheck` PASS (6/6 tasks). No tracked dependency changes; reviewed code remains `9f9fa467b39d585a95399264bff3a4d2704437af`.
