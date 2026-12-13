# Review - #175 runs list and run detail with live status

## 1. Phase and reviewed revision
- Handoff: docs/reviews/175/handoff.md, including Fix round 1.
- Module / developer / tool: M1 frontend / achinthailusha / Codex.
- Review range: `20f0a13339c66e13b22881a7b80e40485f7b4a71...607c58ef8c00adb4837b999926471f37cd29379c`.
- Branch / PR: `175-add-live-run-screens` / https://github.com/intelli-collective/ChainOps/pull/449 (draft).
- Revision check: base matches `git merge-base origin/main 607c58e`; implementation paths match the handoff plus its fix-round addition. The range also contains the initial handoff itself. HEAD `63f0ecc104c3caf46152dfec88efefd6e58c8127` adds only handoff documentation after the reviewed revision.
- Reviewer: Codex, 2026-12-12. This is the implementing assistant's self-review, not an independent Claude review or a non-author acceptance run.
- Skills applied: chainops-code-review, chainops-documentation-consistency (phase mode), chainops-security-deployment-review (A/B only); testing rules consulted.
- Review organization: screen/data/hooks, tests/adapters, routes/shell, then E2E/config commits. All changed text implementation/test files inspected; screenshot fidelity not independently verified.

## 2. Overall decision
**FAIL** - required seeded-stack, outsider, Finalized-frame and non-author acceptance evidence is still missing; automated checks alone cannot approve the ticket.
Blocking item: R175-01. This is an acceptance-evidence gap, not an observed failure of the tested polling path. R175-02 is a confirmed Medium edge-case bug.

## 3. Critical findings
None found within the reviewed changes.

## 4. High findings
### R175-01 Required acceptance checks remain unverified
- File: docs/reviews/175/handoff.md:56 (also lines 58, 61-62); requirement source: docs/predev/07-Development-Plan/redesign-2026-12/ChainOps-Demo-Tickets.md:267.
- Evidence: the handoff explicitly records seeded runs and outsider checks as partially met, Finalized-frame matching as partially met, and the non-author run as not verified. The added E2E covers signed-out redirection; component tests stub the HTTP boundary. Neither supplies signed-in, seeded browser acceptance.
- Impact: every required ticket criterion cannot yet be verified, including real tenant denial and the specified visible result against real demo data. The review rules prohibit PASS while a required criterion is unverified.
- Recommended fix: after S-02 lands, integrate the ticket's run fixtures, run all four ticket steps on the real Compose stack, compare all five Finalized frames, and have a non-author record commit-specific results. Owners: Achintha for fixture integration; Fazreen for the S-02 dependency; Trishan/non-author reviewer for acceptance and visual sign-off. Keep the PR draft until verified.
- Status: CONFIRMED - Open. The handoff accurately discloses this gap; no inflated PASS claim was found.

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R175-02 | Medium | apps/web/src/features/m1-pipeline/runs/runs-screen.tsx:161 (predicate at line 106) | The all-branches sentinel is the valid branch name `all`. Both options have value `all`; selecting that branch leaves runs from other branches visible. | Represent the unfiltered selection separately from branch names, and add a regression using branches `all` and `main`. Owner: Achintha. | CONFIRMED: real-screen DOM experiment selected `all`; both #128 (`all`) and #129 (`main`) remained visible. | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| C-05 step 1: seeded runs show each status | Partially met | Not verified | Runtime types and component fixtures cover enums; actual S-02 seeded stack not exercised. R175-01. |
| C-05 step 2 / original AC: live updates and terminal stop | Met | Met | Re-run live-detail, early-outcome/Cleanup, conditional GET and shared polling tests pass. Terminal predicate checks execution `finished`, consistent with ADR-026 rules 1.3-1.4. |
| C-05 step 3: outsider gets not found | Partially met | Not verified | Mocked 404 and revoked-access cases pass; real signed-in outsider browser scenario missing. R175-01. |
| C-05 step 4: API down error state | Met | Met | Re-run 503 component path renders error state; the polling helper retains retry scheduling. Real stack outage exercise remains pending. |
| C-05 real API integration | Met | Met | use-runs.ts calls generated client at existing runs routes; local validated response fields match RunSummary/StageView and existing controller outputs. Test fixtures are not imported by product code. |
| Original AC: match Finalized frames | Partially met | Not verified | Crosswalk confirms frame IDs 6290:40704, 40785, 46007, 40820, 40995. Token reuse and static previews do not establish visual acceptance. R175-01. |
| Non-author test steps | Not verified | Not verified | This self-review cannot supply non-author sign-off. R175-01. |
| ADR-003 rules 4, 8, 9 | Met | Met | Generated browser client, contract link helpers, stable per-resource callbacks, query scoping and visibility/terminal controls inspected; relevant tests pass. |
| ADR-026 execution/outcome independence | Met | Met | Cleanup continues polling after outcome decision; both badges rendered while execution remains running. Regression passes. |

DECIDED scope clarification: the developer accepted status/summary screens now and raw log storage/read/viewer with F-01a on 2026-12-12; raw logs are not counted as a missing requirement in this review. OPEN: actual seed integration and visual acceptance. No new contract, enum or security decision was introduced.

## 7. Security observations
- A authentication: existing same-origin generated client redirects 401 with a safe return path; exact-revision Compose E2E verifies the signed-out run deep link. No session/cookie/auth policy changed.
- B authorization: existing API reads use `@Requires("project.view")` and project context checks; new frontend code supplies project identifiers and isolates query keys by org/project/resource. Error rendering hides cached run content after denial. Re-run revoked-access test passes. Real outsider acceptance remains unverified (R175-01).
- React renders repository/summary text as text; escaping regression passes. No HTML injection, server permission weakening, new business write, shared contract change, signer or sandbox change found.
- E2E default uses localhost while preserving the environment override; production origin/security settings are unchanged. Test diagnostics run on a signed-out fixture.
- Decisions needed: no new security decisions identified. Existing owner approval and independent review requirements remain in force.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `node --import ./src/components/register-test-modules.mjs --test src/features/m1-pipeline/runs/*.spec.mjs src/lib/polling/*.spec.mjs` from apps/web | Focused C-05 PASS; shared polling previously PASS | PASS: 12 tests, zero failures/skips. |
| Read-only inline DOM reproduction of branch `all` filtering | Not listed | CONFIRMED R175-02: selecting `all` leaves both branch rows visible. |
| Full Linux CI (web tests, lint, typecheck, build, integration/drift) | PASS at 607c58e | Not re-run locally; GitHub REST verified `success` and exact SHA [in run 48988617334](https://github.com/intelli-collective/ChainOps/actions/runs/48988617334). |
| Compose Playwright E2E | PASS at 607c58e in fix round | Not re-run locally; GitHub REST verified `success` and exact SHA [in run 48988617333](https://github.com/intelli-collective/ChainOps/actions/runs/48988617333). |
| Full Windows web script | FAIL: unchanged tokens.spec.mjs path issue | Not re-run; Linux full-script evidence verified. No new claimed-PASS mismatch found. |
| Real seeded member/outsider flows and live Figma comparison | NOT RUN / pending | Not re-run: no local Docker; S-02 integration and non-author/visual acceptance pending. |
| `git diff --check 20f0a13...607c58e` | Not listed | PASS. |

- Local tests used the clean working tree at 63f0ecc; comparison with 607c58e establishes identical implementation/test files, with only handoff documentation differing. No separate worktree was created; no implementation, tests or Git state were changed by this review.
- Tests exercise real React/query/polling code while replacing the HTTP and Next Link boundaries. Useful negative-path coverage: malformed response, invalid run number, unavailable API, escaping, hidden tab, revoked access and 304 reuse. They cannot prove real tenancy, real seed integration or visual fidelity.
- Coverage: UNAVAILABLE - no coverage report emitted. No skipped/only tests found in the added suites. Commit messages inspected: Conventional Commits, `Refs #175`, no AI co-author trailers.
- Missing tests: branch-sentinel regression (R175-02), real seeded browser/member/outsider flows (R175-01). No deployment or external-chain action was run.

## 9. Unverified items
- Independent review is still required; Codex authored these changes and this report is explicitly self-review. Obtain the independent review before treating the phase as approved.
- S-02 seed integration, all four ticket steps by a non-author, and all five live Finalized-frame comparisons: owners and verification listed in R175-01.
- Historical static Chrome screenshot geometry was not reproduced in this pass; it is not used as proof of visual acceptance.
- The issue API lookup timed out; canonical local C-05 ticket acceptance was read directly. Both exact-revision CI lookups succeeded.
- The web module AGENTS points to a missing backend AGENTS path; equivalent M1 instructions were read from the handoff-listed docs/predev/06-AI-Dev-Kit/modules/M1/AGENTS.md. No implementation changes made.

## Review round 2 - 2026-12-12
- Previous reviewed SHA: `607c58ef8c00adb4837b999926471f37cd29379c`; new reviewed SHA: `8c738b7ed56e7a7855a6f4c0650c716b347f53c7`; delta: `607c58e..8c738b7` (two implementation/test files and an intervening handoff-only commit).
- This remains a self-review. The developer requested the actionable fixes; implementation work and this follow-up are recorded separately from the original read-only review.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R175-02 | Open | Fixed and verified | The unfiltered option/state/predicate now use an empty value, leaving `all` available as a distinct branch. Added regression fails on the original code and passes after the fix; selecting `all`, selecting `main`, and resetting All branches are covered. |
| R175-01 | Open | Not fixed | S-02 #193 still OPEN. Docker Desktop is now installed and was started, but the server was not available for validation: initial missing engine pipe, later server-info call hung and was interrupted. No seeded-stack, Finalized or non-author sign-off obtained. |

- Verification: 13 C-05/shared-polling tests PASS; workspace lint PASS (8 tasks); workspace typecheck PASS (7 tasks); normal hooks and whitespace check PASS. No new production API, security, dependency or module-boundary change in the delta.
- Earlier CI/E2E success is evidence for 607c58e only, not this new revision. Full local Compose checks NOT RUN for the reason above; coverage UNAVAILABLE.
- New findings: none in this delta.
- Decision: **FAIL** - R175-01 remains open; independent review and non-author acceptance are still required. R175-02 no longer blocks review.

### Round 2 - subsequent verification evidence
- GitHub REST confirms full CI [48991657892](https://github.com/intelli-collective/ChainOps/actions/runs/48991657892) and real Compose E2E [48991657878](https://github.com/intelli-collective/ChainOps/actions/runs/48991657878) both SUCCESS at `32c4b57535a0792967d15e638ffd9c238853d809`, which differs from code revision `8c738b7` only in review/handoff documentation. All PR checks passed when inspected.
- Docker subsequently became available (29.10.1); initialized the previously missing ignored local configuration through the repository's normal init command. Attempted the documented image build, then canceled the slow additional local download after same-code CI E2E passed. No local-stack result is claimed; this updates the earlier Docker-unavailable observation.
- Outcome unchanged: **FAIL** for R175-01's missing seeded/visual/non-author acceptance evidence; the branch-filter code finding is fixed and automated verification is green.
