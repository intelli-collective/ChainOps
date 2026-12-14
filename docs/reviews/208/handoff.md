# Review Handoff - #208 / F-07 approve or reject a run

## 1. Phase

- Ticket #208 / F-07, TM6 Approval, size M.
- Module M4 Security & Governance. Developer Kaveesha Nethmal. Date 2026-12-14.
- Partial draft. Full CP2 is blocked.

## 2. Objective

Record one authorized Human decision for a run with immutable evidence, an audited outcome and author notification. Let permitted reviewers act from the Approvals review page and inspect recorded attribution.

## 3. Implemented

- Published the reusable C-012 contract suite and updated the stand-in on a branch from verified `main`.
- The detached F-06 worktree contains the Human decision transaction, scoped review API, guarded decision API, typed client, Approvals navigation, review experience and fixture-driven tests.
- The local transaction locks T-26 after the project lifecycle check, validates the exact evidence projection, appends T-27, advances the row version and writes the decision audit and notification atomically. Permission and archive refusals are audited standalone.
- The decision endpoint follows the C-012 catalogue at `POST /api/v1/projects/{projectId}/runs/{runId}/approvals`. The review page uses the existing run-number route and resolves the run through the M1 read API.
- The local review screen shows bound policy context, stage evidence, permissions and Human attribution. It confirms decisions, validates rejection reasons, suppresses duplicate clicks and refreshes state.

## 4. Changed files

| Revision | Paths |
| --- | --- |
| Published | `apps/api/src/modules/m4-governance/public/approval-service.int.spec.ts`, `apps/api/test/support/approval-service-contract.ts`, `apps/api/test/support/stand-ins/m4/approval.stand-in.ts` |
| Detached API | M4 `application/decide-approval.service.ts`, `application/approvals-query.service.ts`, `application/governance.service.ts`, `application/run-notification-event-id.ts`, `infra/governance.repository.ts`, `http/approval-decision.controller.ts`, `http/approvals.{controller,schema}.ts`, module bindings and generated API definitions |
| Detached tests and web | M4 governance integration tests, M1 governance test helpers, `apps/web/src/features/m4-governance/approval-review/`, Approvals list and `approvals/[runNumber]/page.tsx` |

## 5. Approved references

- F-07 in `docs/predev/07-Development-Plan/redesign-2026-12/ChainOps-Demo-Tickets.md` and the Working Plan. S-02 (#193) is closed. F-06 (#184) is the acceptance dependency.
- ADR-007 rule 12, ADR-020, ADR-022 rule 4, ADR-028, and C-001, C-002, C-004, C-005, C-007 and C-012 in the Contract Catalogue.
- T-12, T-26 and T-27. Rule-0 state, permission, event and error catalogues. DoD A19–A23, TST-09 and TST-11.
- OPEN: D1 remains marked proposed in current `main`. Local code honors the closure fields and behavior published by #184. Formal disposition remains with the lead.

## 6. Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| #208 concurrent Human decisions | Partially met | Detached PostgreSQL fixture verifies one winner, `M4_ALREADY_DECIDED` and one set of effects. |
| #208 reason, role, unlisted Developer, self-approval and policy/branch refusals | Partially met | Detached integration covers the documented codes, archived HTTP and concealed out-of-scope requests. |
| #208 immutable history, historical binding, D1 and rollback | Partially met | Detached PostgreSQL integration covers Human approval and rejection after System, C-011 eligibility, blocked closure and rollback after an outbox failure. |
| #232 review, approved, rejected and own-run frames | Partially met | Four Figma frames inspected. Component tests cover attribution, escaped text, self-approval visibility and list navigation. Running-browser comparison is pending. |
| #232 double-click protection and C-012 replay | Partially met | Frontend double-click and existing HTTP replay pass. Direct facade replay fails in the shared suite. |
| #238 running-app approval and audit | Not verified | Fixture-driven HTTP and PostgreSQL audit checks pass. Live pipeline and non-author acceptance are pending. |

## 7. Verification

| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
| --- | --- | --- | --- |
| `pnpm lint`, `pnpm typecheck` | Published code revision | PASS | Workspace checks and pre-commit hook passed. |
| Focused `pnpm --filter @chainops/api test:int src/modules/m4-governance/public/approval-service.int.spec.ts` | Published code revision | PASS | 9 tests passed. |
| Focused governance and decision suites | Detached F-06 candidate | FAIL | 35 passed and 1 failed. Same-key facade retry returned `M4_ALREADY_DECIDED` in place of the original record. The HTTP replay assertion passed. |
| Node test runner, Approvals and approval-review specs | Detached F-06 candidate | PASS | 5 passed. Tests exercise rendered React interactions. |
| Migration journal and `drizzle-kit check` | Detached F-06 candidate | PASS | No schema changes in #208. |
| Workspace validation | Detached F-06 candidate | FAIL | See exact commands and results below. |
| `pnpm test:int` | Detached F-06 candidate | FAIL | The C-012 direct facade replay case failed in the workspace suite. |
| `pnpm test:e2e` | Isolated local Compose | NOT RUN | Compose images built. The stack could not start because Docker ran out of disk space creating the worker container. |

- Coverage unavailable. The runners did not produce a coverage report for this session.
- Workspace evidence: `pnpm lint`, `pnpm typecheck`, `pnpm build` and `pnpm openapi:generate` passed. `pnpm test` failed when the unrelated artifact-store suite could not create its temporary directory (ENOSPC). The isolated rerun of that file passed all 17 tests after cleanup..
- CI and E2E smoke passed on the published stand-in code SHA. [CI](https://github.com/intelli-collective/ChainOps/actions/runs/49273709957) · [E2E](https://github.com/intelli-collective/ChainOps/actions/runs/49273709909)
- Live F-07 scenarios are pending manual non-author acceptance, after F-06 is available.

## 8. Known limitations and unfinished items

- **Decision required from M5 and the lead:** approve a public in-transaction replay operation using M5's existing T-12 keys. The current interceptor owns HTTP-only replay and C-012 cannot access T-12 through an approved facade. Use one M5-owned claim/completion path for both the facade and its HTTP route. Scope the fingerprint to actor, organization, project, run and decision payload. Store success in the same transaction and replay the stored response. Prevent the interceptor and facade from claiming the same key independently. This needs a public interface and a route integration point, with no T-27 schema change. Until then, retain the failing real-provider replay case.
- PR #465 remains open at `2b73e20ad65a5278fc05386aa779ebccb48b99d1`. Its latest mandatory CI passed. R184-02 still blocks live acceptance and depends on #219 and #224. Published changes stay based on main. The detached work was authorized for local validation. PR #461 has a competing F-06 migration number and PR #456 consumes downstream deployment behavior. #208 does not change migrations or deployment.
- The review uses one Human decision and the approved Local/Sepolia rules. Quorum counts and separate deployment-approval language in Figma are omitted. Changes, findings and artifact details link to the existing run evidence. The outcome uses the design system's existing status colors and icons.
- ASSUMPTION: the notification inbox link follows the F-06 interim destination until an approved organization-slug path is available.
- The GitHub integration could not read the Project item. The owner needs to update its status manually.

## 9. Git

- Base branch `main`, verified at `d613587aa54f36f7c8cd767a6f082f60250839cb`.
- Issue-linked branch `208-approve-or-reject-run`. Published code SHA `6478980e379c43e05a167d9a672b78377de872bd`, pushed. Handoff is a docs-only follow-up.
- Detached F-06 base `2b73e20ad65a5278fc05386aa779ebccb48b99d1`. Local candidate `dba65452944cc801f316ee43a547165c32840f8a`, retained in the attached worktree `/workspace/scratch/chainops-208-integration`.
- Draft PR [#467](https://github.com/intelli-collective/ChainOps/pull/467). Full source review and merge await dependency integration and the approved replay operation.

## 10. Instructions for Claude's review

- Published review range `d613587aa54f36f7c8cd767a6f082f60250839cb...6478980e379c43e05a167d9a672b78377de872bd`. Local reference range `2b73e20ad65a5278fc05386aa779ebccb48b99d1...dba65452944cc801f316ee43a547165c32840f8a`.
- Focus on C-012 replay and authorization, T-26 lock ordering, T-27 evidence and rollback, account/tenant scope and refusal audit. Check the D1 representation and exact policy binding against #184.
- Rerun the two M4 integration specs and approval-review component specs at the final reviewable SHA. Exercise two eligible reviewer sessions and record the non-author user, revision and outcome.
- C-013, deployment, reevaluation writing and M1 finalization are outside this review.
