# Review Handoff - #107 ticket helper and contract-name check scripts

## 1. Phase
- Ticket: #107 / T-P-032 - build(platform): add ticket helper and contract-name check scripts
- Module: platform (lead-owned); fallback while M3 lane is blocked, per ticket notes and ADR-031 rule 7
- Developer: ACHINTHA JAYAWICKARAMA / achinim2004
- Development tool: Codex
- Date: 2026-12-07

## 2. Objective
Replace mechanical ticket-readiness and Rule-0 name checks with scripts. Add an advisory CI job and usage guidance without changing contracts, shared tables, security policy or dependencies.

## 3. Implemented
- `ticket.mjs ready [--module mX]` / `show <T-id>`; exact issue-title matching, closed dependencies and open-PR exclusions.
- TypeScript-AST string-literal checker using base-revision catalogues and added-line filtering; contract/table/catalogue ownership warnings.
- Escaped workflow annotations, environment-file exclusions, bounded subprocesses, scan deadline and explicit large-file/manual-review warning.
- Warning-only CI job, helper lint step, AC-tagged offline tests and Agent-Workflow section 14 usage guidance.

## 4. Changed files
From `git diff --name-status 394498a8c000cf16857bac870a38c8c2994ab583...053e5ef87bb7ebf95e5355753cb569eade60f9d5`:
- A .github/scripts/test/ticket-contract-checks.test.mjs
- M .github/workflows/ci.yml
- M docs/predev/06-AI-Dev-Kit/Agent-Workflow.md
- A scripts/check-contract-names.mjs
- A scripts/ticket.mjs
- This handoff is added in a separate documentation-only commit.

## 5. Approved references
- AGENTS.md - R4-R7, git workflow, ticket scope and lead review requirements.
- docs/predev/01-Decisions/ADR/ADR-031-ai-tooling-plan-mode-first.md - rules 5 and 7 (mechanical scripts; teammate pool flexibility).
- docs/predev/07-Development-Plan/tickets.json - T-P-032; #80/#85 verified CLOSED and no open 107-prefix PR at start.
- docs/predev/03-Shared-Data/Shared-Enums-and-States.md - E-1/E-2 codes and enum catalogue.
- docs/predev/04-Contracts/contracts.d.ts - literal type aliases and SystemComponent names.
- docs/predev/04-Contracts/Jobs-and-Events.md - queue and audit-name catalogues.
- docs/predev/04-Contracts/Error-Codes.md - code catalogue.
- docs/predev/04-Contracts/Permission-Catalogue.md - action catalogue.
- docs/predev/03-Shared-Data/Shared-Tables.md - owner approval for shared schema changes.
- docs/predev/02-Platform/Testing-Conventions.md - TST-02, TST-05, TST-07. Node test runner follows existing CI-script tests.
- Requirements: AC-T-P-032-01/02/03 are the issue's three unnumbered ACs in order; ADR-031 rule 5.
- Not approved / open: none; heuristic choices below remain explicitly limited and advisory.

## 6. Acceptance criteria
| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
|---|---|---|
| AC-T-P-032-01: ready --module m2 only lists closed-dependency tickets | Met | Positive/negative fixtures in ticket-contract-checks.test.mjs; actual CLI completed with No ready tickets |
| AC-T-P-032-02: PendingApproval warns naming Shared-Enums | Met | Test checks one warning on exact added source line and Shared-Enums-and-States.md reference |
| AC-T-P-032-03: <30 seconds; no network except gh | Met | Live ready CLI 6.21 s; offline tests 1.13 s; two gh-only list calls bounded at 10 s, scanner 27 s budget; CI job verification pending |

## 7. Verification
Node 24.23.0 / pnpm 12.25.1. Implementation content was verified before committing unchanged as `053e5ef87bb7ebf95e5355753cb569eade60f9d5`.
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
|---|---|---|---|
| `pnpm install --frozen-lockfile` | workspace | PASS | Current lockfile; no dependencies added |
| `pnpm exec eslint scripts .github/scripts/test/ticket-contract-checks.test.mjs` | helpers/tests | PASS | No errors |
| `pnpm lint` | repository | PASS | All 7 tasks successful; formatting passes |
| `pnpm typecheck` | repository | PASS | All 6 tasks successful; commit hook repeated successfully |
| `node --test .github/scripts/test/ticket-contract-checks.test.mjs` | new helpers | PASS | 10/10, 1.13 s |
| `node --test '.github/scripts/test/*.test.mjs'` | all CI scripts | FAIL | 61/62; pre-existing commitlint.test.mjs:18 uses spawnSync('pnpm'), whose status is null on Windows |
| `node scripts/ticket.mjs ready --module m2` | live read-only GitHub | PASS | No ready tickets; 6.21 s; earlier transient gh timeout safely returned failure rather than a readiness claim |
| `node scripts/ticket.mjs show T-P-032` | offline CLI | PASS | Correct ticket ID/module; no network |
| `git diff --check` | implementation | PASS | No whitespace errors |
| `pnpm test` / `pnpm test:int` / `pnpm test:e2e` | monorepo/Compose | NOT RUN | Only helper/CI behaviour changed; Docker unavailable; full suites delegated to CI |
- Coverage: UNAVAILABLE - runner did not report coverage.
- Not run: Docker-based integration/e2e and full monorepo suite locally, as above.
- Limitations: GitHub responses are mocked in unit tests; the live CLI also ran. Linux CI must verify the advisory workflow and full CI-script suite.
- Failures: existing Windows pnpm spawning in `.github/scripts/test/commitlint.test.mjs:18`; file unchanged.
- Flaky tests: none observed; live network timeout occurred once and failed safely. Untested ACs: none in local scope; CI execution still pending.

## 8. Known limitations and unfinished items
- ASSUMPTION: status/state-style fields represent shared enum values. The warning-only heuristic can flag UI labels/private states and cannot infer arbitrary dynamic values; human review and TypeScript remain authoritative.
- ASSUMPTION: all `infra/tables/*.table.ts` edits merit ownership review, including private tables. SQL/migration semantics and owner approvals are not automatically proven.
- Explicit module filter means owning module, not suggested-assignee lane. Machine prerequisites such as Docker and author availability are still manual checks.
- Missing/renamed/ambiguous issue titles are excluded rather than guessed. Listing cap, network errors and scan-budget exhaustion fail with an incomplete/unknown result.
- Full phase review is requested as `Reviewer: Codex (self-review; not a Claude review)` by the developer. No Claude or human approval is claimed.
- Open questions for owners: Trishan0 may tune warning heuristics; promoting warnings to required/blocking checks is out of scope until S3.

## 9. Git
- Base branch: main
- Base commit SHA: 394498a8c000cf16857bac870a38c8c2994ab583
- Implementation branch: 107-ticket-contract-checks
- Reviewed implementation commit SHA: 053e5ef87bb7ebf95e5355753cb569eade60f9d5
- Pushed to origin: no (snapshot before authorized draft publication)
- Working tree at handoff: implementation committed; only this handoff is subsequently added.
- PR: UNAVAILABLE - draft publication follows this documentation commit.

## 10. Instructions for phase review
- Review range: `394498a8c000cf16857bac870a38c8c2994ab583...053e5ef87bb7ebf95e5355753cb569eade60f9d5`.
- Focus first on: fail-closed title/dependency matching, added-line parsing, catalogue provenance, candidate coverage, secret-file exclusion, annotation escaping and CI advisory isolation.
- Security surfaces touched: J (no secret values in annotations; no environment reads); subprocess time budgets checked. No application auth/signing/sandbox changes.
- Documentation consistency check needed: yes, ADR-031 rule 5, Rule-0 authority and warning-only until S3.
- Commands to re-run: scoped helper tests and ESLint; actual checker CLI on pinned range; live ready CLI if network available. Write/delete throwaway experiments for doubtful candidate/diff behaviour.
- Out of scope, don't review: other ticket implementation/review files and unrelated existing Windows commitlint test code.
