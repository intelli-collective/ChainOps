# Review Handoff - #234 / P-27 release policy editor

## 1. Phase
- Ticket: #234 / P-27, TM13, size L; policy editing delivered for review, with original
  manual/Figma acceptance pending. C-014's separate reevaluation capability is #253 / P-28.
- Module: M4 Security & Governance. Developer: Kaveesha. Date: 2026-12-26.
- Development tool: repository-standard implementation and independent review workflow.
- Owner authorized autonomous implementation and reports other owners' permissions granted.
  This is not a substitute for their GitHub reviews or recorded non-author tests.

## 2. Objective
Let a project PM save a new immutable release-policy version, reject stale saves,
and configure the existing Local-only human-approval setting. Other members read
the real persisted policy without write controls. Historical evaluations remain unchanged.

## 3. Implemented
- Strict current-policy GET and idempotent POST at `projects/:projectId/security/policy`.
- Existing C-014 signature/schema preserved; supported v1 severity rules only.
- Immutable version allocation with the existing project/version unique constraint;
  concurrent losing saves return `M4_POLICY_VERSION_CONFLICT` and roll back the key claim.
- Backend policy-edit and conditional human-approval-edit permissions, project scope,
  archive protection, transactional policy/toggle audits and replay completion rollback.
- Figma-based policy editor, real API/client, permission-controlled switches, cancel,
  failed-request retry with the same key, explicit conflict reload and save toast.
- Existing scans page links to the editor. Existing demo policies supply its data.

## 4. Changed files
- M `apps/api/openapi.json`
- M `apps/api/src/modules/m4-governance/application/policy.service.ts`
- A `apps/api/src/modules/m4-governance/application/project-policy-query.service.ts`
- A `apps/api/src/modules/m4-governance/domain/policy-save.schema.ts`
- M `apps/api/src/modules/m4-governance/governance.http.module.ts`
- A `apps/api/src/modules/m4-governance/http/project-policy.controller.ts`
- A `apps/api/src/modules/m4-governance/http/project-policy.schema.ts`
- M `apps/api/src/modules/m4-governance/public/default-policy.int.spec.ts`
- M `apps/api/src/modules/m4-governance/public/policy-service.int.spec.ts`
- A `apps/api/src/modules/m4-governance/public/project-policy.int.spec.ts`
- A `apps/api/test/support/m4/policy-service-contract.ts`
- M `apps/web/package.json`
- A `apps/web/public/policy/switch-off.svg`
- A `apps/web/public/policy/switch-on.svg`
- A `apps/web/src/app/orgs/[orgSlug]/projects/[projectId]/security/policies/page.tsx`
- A `apps/web/src/features/m4-governance/policy/policy-editor-dom.spec.mjs`
- A `apps/web/src/features/m4-governance/policy/policy-editor-screen.tsx`
- A `apps/web/src/features/m4-governance/policy/policy-editor.module.css`
- A `apps/web/src/features/m4-governance/policy/test-api-stub.mjs`
- M `apps/web/src/features/m4-governance/scans/scans-screen.tsx`
- M `packages/api-client/src/schema.ts`

Size note: size-L ticket, 1,778 insertions and 66 deletions across 21 implementation,
generated and test files. No unrelated module or migration changes.

## 5. Approved references
- `docs/predev/01-Decisions/ADR/ADR-022-governance-run-approval.md` rules 3–5:
  bound policy version; precedence/default; PM-only edits; Local-only automation.
- `docs/predev/07-Development-Plan/Deferred-Decisions/M4.md`, LATER-M4-006:
  approved stored v1 rule format (#162); no new operators or stored fields.
- `packages/contracts/src/m4/policies.ts`, C-014/C-015; `m5/idempotency.ts`, C-039.
- Rule-0 Permission-Catalogue rows `policy.edit`, `policy.requireHumanApproval.edit`;
  Jobs-and-Events `m4.policy.changed` / `m4.policy.human_approval_changed`;
  Error-Codes `M4_POLICY_INVALID`, `M4_POLICY_VERSION_CONFLICT`.
- Database-Conventions DB-16 and Backend-Conventions transaction/facade rules.
- Requirements AC-M4.3.F01-01–04; FR-M4-048. Definition-of-Done A19–A22.
- Figma page 6290:39578, frames 6290:41435, 6800:22578 and 6800:22935 inspected,
  including screenshots and main policy-frame prototype interactions.
- Not approved / open: new rule operators; D1 reevaluation closure disposition.
  This phase does not resolve those by inference from a permission report.

## 6. Acceptance criteria
| AC | Status | Evidence |
| --- | --- | --- |
| Saved policy has version and project, AC-M4.3.F01-01 | Partially met | Real save/immutable history and UI tests; non-author running-app check pending. |
| Next Policy stage reports exact saved version, AC-M4.3.F01-02 | Met at the stage boundary | Real C-007 evidence and golden Slither observations; saved stricter policy returns Blocked with the exact new version. |
| Shared policy and toggle audits, AC-M4.3.F01-03 | Partially met | PostgreSQL audit and rollback checks; human inspection pending. |
| Unauthorized writes refused, AC-M4.3.F01-04 | Partially met | Developer/owner/admin and toggle permission checks; archived and outsider cases. |
| Concurrent second save shows conflict | Partially met | Real-PG race and interactive conflict/reload tests; running-app test pending. |
| Human approval off: Local automated, Sepolia still human | Partially met | Targeted finalization and Local/System versus Sepolia gate cases PASS; non-author running-app confirmation pending. |
| Policy-page visuals, Figma 6290:41435 | Met — owner-reported visual acceptance | Kaveesha confirmed on 2026-12-26: "visual checks are completed and accepted. for policy page." Functional/non-author acceptance remains separate. |

## 7. Verification
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
| --- | --- | --- | --- |
| `pnpm typecheck` | Monorepo | PASS | Final run: 7 tasks, 23.964 seconds; `/tmp/chainops-234-final-typecheck.log`; commit hook repeats. |
| `pnpm lint` | Monorepo | PASS | 8 tasks, 244.638 seconds; `/tmp/chainops-234-lint-final-complete.log`. |
| `pnpm exec vitest run --project integration --no-file-parallelism src/modules/m4-governance/public/{project-policy,default-policy,policy-service}.int.spec.ts` | C-014/C-015 and HTTP | PASS | Final shared-contract run: 24 tests, 3 files, 70.04 seconds; `/tmp/chainops-234-contracts-final.log`. Includes stage binding, toggle permission, Owner/Admin denial and identical supported C-014 assertions for real/stand-in. |
| Web policy/scans DOM specs | M4 UI | PASS | 37 tests; subsequent editor-only rerun 6/6 includes explicit stale reload. |
| `pnpm openapi:generate` and api-client build | Typed HTTP client | PASS | Generated two project-policy operations; built client types. |
| `pnpm --filter @chainops/api exec vitest run --project integration --no-file-parallelism src/modules/m4-governance/public/governance-service.int.spec.ts src/modules/m4-governance/public/deployment-gate.int.spec.ts -t 'System decision\|Approved/System allows Local only'` | Bound-version auto-approval and target gate | PASS | 2 tests / 56 filtered out, 2 files, 77.55 seconds; `/tmp/chainops-234-local-gate.log`. No Sepolia network access. |
| `node .github/scripts/stand-in-guard.mjs` | Stand-in inventory | PASS | Save's reevaluation branch remains explicitly allowlisted. |

- Coverage: UNAVAILABLE - no coverage report requested/printed.
- Not run: full unit/integration suite, browser E2E and non-author/Figma acceptance;
  focused automated verification first, manual work last per owner request.
- Initial failures: malformed HTTP test body and boolean instead of Date in archive
  fixture corrected without weakening permissions. Real concurrent-save unique-key
  error reproduced and fixed with conflict-aware insert. No test-timeout increase.
- Lint initially found a missing Node URL import in the UI test and an unused schema-version
  destructuring variable. Both corrected; changed-file ESLint also passes.
- Shared C-014 stale-save tests now use a fresh request key for each new command;
  same-key retries are tested separately as replay, not a new stale save.
- A later concurrent verification attempt hit the existing 120-second setup hook
  limit before any test ran. The completed serial run above passes without changing
  hook or test limits; interrupted signal-15 attempts are not counted as passes.
- Test limitations: permission-denial/failure injection uses public M5 contracts;
  all surrounding database effects and the HTTP app are real PostgreSQL/Nest.

## 8. Known limitations and unfinished items
- #253 supplies synchronous pending-run reevaluation. `reevaluatePending: true`
  remains explicitly unavailable and rolls back; the editor sends false and explains
  that existing pending entries keep their policy. No silent no-op or fake reevaluation.
- Scope clarification from the approved ticket split: #253 starts after #234 and #184.
  It is follow-up work, not a prerequisite for accepting #234's own editor/save criteria.
  Full C-014 support and P-27 acceptance are distinct; do not create a dependency cycle.
- Compile/test success and audit recording are always-on safeguards; switches are fixed.
- No Critical finding severity, voting/quorum or separate deployment approval:
  those Figma elements contradict existing ADR/Rule-0 decisions and are not invented.
- No synthetic latest-revision policy-violation banner; policy versions alone do not
  establish the latest revision's security condition.
- Five stored severities each expose Block/Review, preserving supported schema fields.
- ASSUMPTION: local editor route `/security/policies` is derived from the existing scans
  builder until an additive shared link builder is coordinated; contracts unchanged.
- Manual acceptance, human code-owner review and merge remain with people. Do not close #234.

## 9. Git
- Base branch: main.
- Base commit SHA: `5d4b71d4eed87786a80aaefffb4cdf7635a80636`.
- Implementation branch: `234-edit-release-policy`.
- Reviewed implementation commit SHA: `4accabb219e36acdff23e4e37d6df6d08305bd36`.
- Pushed to origin: yes, implementation and initial handoff.
- Working tree at initial handoff: implementation committed; only this handoff was uncommitted.
- PR: [#558](https://github.com/intelli-collective/ChainOps/pull/558), draft partial delivery.

## 10. Instructions for Claude's review
- Review range: `5d4b71d4eed87786a80aaefffb4cdf7635a80636...4accabb219e36acdff23e4e37d6df6d08305bd36`.
- Focus on save concurrency, permission rechecks, replay/error rollback, immutable
  history, honest unsupported reevaluation and client conflict/retry behavior.
- Security surfaces: approval/policy authorization and transaction/replay integrity.
- Documentation consistency: yes, C-014 v1 schema and ADR-022 rules 3–5; do not
  treat deferred #253 behavior as implemented or old Figma governance copy as authority.
- Re-run new project-policy integration spec and editor DOM spec; targeted gate tests
  if needed. Avoid unrelated full suites already known to be expensive locally.
- Out of scope: M1/M2/M3/M5 internals, new shared contracts, #253 implementation,
  existing historical review reports and manual feature acceptance.

## 11. Main update — 2026-12-26

After review round 1, main advanced by twelve commits. The branch rebased cleanly
onto `5d4b71d4eed87786a80aaefffb4cdf7635a80636`; implementation `9cbed899` became `4accabb219e36acdff23e4e37d6df6d08305bd36`.
`git range-diff cc7f43fd..9cbed899 origin/main..4accabb219e36acdff23e4e37d6df6d08305bd36`
reports the implementation patch identical. There was no conflict resolution or
change to the editor's 21 implementation/generated/test files. Earlier test and
lint results above describe the original implementation; they are not mislabeled
as post-rebase whole-suite runs. Independent review round 2 verified the new range and reran the scoped PostgreSQL
spec against main's updated dependencies: 12/12 passed in 131.77 seconds. The
post-rebase commit hook also passed all seven typecheck tasks (2m53.08s).
Original review history is preserved. Latest branch CI must still pass; no human
acceptance, gate sign-off or GitHub approval is inferred from this update.

## 12. Policy-page visual acceptance — 2026-12-26

Kaveesha confirmed: "visual checks are completed and accepted. for policy page."
Record the policy page's visual comparison as accepted. The supporting Governance
frames remain design references; no separate Governance-page acceptance is recorded.
The exact tested commit, browser width and external tester identity were not supplied.
Observed branch/PR head at confirmation was `1620bb41`; this identifies the working
context, not an independently confirmed tested revision.

All 14 GitHub checks, including E2E, were observed passing on `1620bb41`. This is
subsequent passing CI evidence; it does not establish the cause or a fix for the
earlier intermittent Cleanup failure documented in audit/review round 3.

Remaining P-27 acceptance: recorded functional/non-author checks for saving a
stricter policy and its next run, concurrent saves, Local-only automation/Sepolia
human approval and Developer read-only access, plus required human GitHub review.
#253 remains separately sequenced follow-up work. No merge or gate sign-off recorded.

## 13. Sidebar follow-up

The Security Scans group now links directly to the delivered Scans and Policies
routes. Direct policy URLs open the group and select Policies. The route stays
under the existing project shell.

- Scope: M4 destinations in the M5-owned shell. M5 review is required.
- ASSUMPTION: Policies stays beside Scans until a shared route helper is approved.
- Verification: all 12 shell tests passed, including production availability,
  route existence, direct policy entry and selection on a finding detail URL.
- Running-app check: open Scans and Policies from the sidebar, then reload the
  Policies URL to confirm its item stays selected. The earlier visual acceptance
  applies to the policy page before this sidebar change.
