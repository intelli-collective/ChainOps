# Claude Review - #201 feat(m1): edit an environment and test its connection

## 1. Phase and reviewed revision
- Reviewer: Claude Code (claude-sonnet-5-5). Note: same tool and session that built the change, so this is not an independent review; a human non-author still has to run the test steps (DoD A19).
- Base `f48eaac` (matches `git merge-base origin/main`). Reviewed code SHA `ae2508e`; later commits change only docs (`git diff --stat ae2508e HEAD`: M1.md, handoff.md).
- Changed-file list matches the handoff. Commits are Conventional with `Refs #201`; no AI trailers; no `.skip`/`.only`.

## 2. Overall decision
**PASS WITH WARNINGS** (Medium R201-01 open at review time; see round 2).

## 3. Critical findings
None.

## 4. High findings
None.

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R201-01 | Medium | `environments.service.int.spec.ts` | `updateEnvironment` and `testConnection` have no archived-project / wrong-role test at service level (DoD A-list; the create test has one at line ~240). The HTTP spec only proves a denied `environment.edit`. | Add the same stand-in `PROJECT_ARCHIVED` and developer-role cases for both methods. | CONFIRMED | Open |
| R201-02 | Low | `environments.service.ts` `testConnection` | No rate limit on Test connection; a PM can trigger many outbound calls. Calls are SSRF-guarded and PM-only. | Leave; consider a throttle in a later ticket. | POSSIBLE | Open (accepted risk pending owner) |
| R201-03 | Low | `environments.service.ts` `resolveRpcUrl` | DNS is checked, then `fetch` resolves again (rebinding gap). Same known gap as create/factory (#375). | Track under #375. | CONFIRMED (pre-existing) | Open |
| R201-04 | Low | `Error-Codes.md` vs test | `M1_RPC_TIMEOUT` is documented as 10 s; Test connection uses 5 s per LATER-M1-013. | Owner confirms 5 s; update the doc line. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Change RPC URL and test: success shows | Met | Met | `[AC-201-01]`, `[AC-201-04]` api; web `[AC-201-04]` |
| Dead URL: clear error in the time limit | Met | Met (fake RPC; real timeout path is the existing `jsonRpcResult`, 5 s passed in) | `[AC-201-05]` |
| Saved RPC URL never shown | Met | Met | response, audit and DB column asserted in `[AC-201-01]`; web form never loads it |
| Decisions recorded for the three LATER items | Partially met | Partially met | PROPOSED in M1.md, needs Trishan |
| Screen built to Figma `6290:40353`, `6290:46591` | not stated | Not verified | No browser check; balance is in the footer, not in the Deployer account block |

## 7. Security observations
- R1/R2: PATCH and test use `environment.edit`; balance uses `project.view` checked in `EnvironmentBalanceService` (the facade does not check). A test caught the missing check during build; confirmed fixed.
- Write-only URL: never in responses, audit (`changedFields` names only), errors (codes only) or web state after save; mutation `gcTime: 0`.
- R10: wei is `bigint` internally and a decimal string in JSON; web uses `BigInt`.
- R11: update and audit share one transaction; network calls are outside it (BE-12).
- Local: `rpcUrl` refused; network cannot change (strict body).

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| api int: environments.controller + environments.service | PASS (20) | re-run in this session, PASS (same session as the author) |
| `pnpm test` api / web | PASS | re-run, PASS |
| `pnpm lint` | FAIL on ignored local file | re-run, same; api/web/contracts lint PASS |

## 9. Unverified items
- Browser rendering, `test:e2e`, and the non-author run of the "How to test" steps.
- Real Sepolia provider behaviour (faked).

## Review round 2 - 2026-12-15
- New reviewed SHA: ca44aea (delta: one test added, no production code).
| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R201-01 | Open | Fixed and verified | `[AC-201-08]` passes: ROLE_INSUFFICIENT and PROJECT_ARCHIVED for both methods |
| R201-02, 03, 04 | Open | Not fixed (Low, tracked) | Owner: Trishan to accept or schedule |
- New findings: none. Decision: **PASS WITH WARNINGS** (Low items, Figma/browser check and non-author test run still open).
