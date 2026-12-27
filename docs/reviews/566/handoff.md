# Review Handoff - #566 Browser-local timestamp display

## 1. Phase
- Ticket: #566 - fix(web): display timestamps in the browser timezone; standalone display bug, no TM ticket identifier.
- Module: shared frontend; M1-M5 presentation consumers.
- Developer: ACHINTHA JAYAWICKARAMA (@achinthailusha).
- Development tool: UNAVAILABLE - omitted under repository authorship rules.
- Date: 2026-12-27.

## 2. Objective
Display timestamps in the browser timezone consistently across the website. Preserve UTC API/storage values, evidence exports and fixed alert-window calculations.

## 3. Implemented
- Shared LocalTime component uses an SSR-safe UTC snapshot, then the browser timezone; its machine-readable timestamp retains UTC.
- Shared formatter covers full clocks, calendar dates and chart hours, with timezone offsets on full timestamps and UTC source tooltips.
- Pipeline, deployment/registry, monitoring, governance, notifications, dashboard, membership and audit displays use local time.
- Event range fields accept local clock time and convert to the existing UTC filter representation; CSV timestamps are unchanged.
- UTC-second legacy timestamps, invalid inputs, midnight rollover, DST and hydration have regression coverage.

## 4. Changed files
Grouped by directory; A/M and filenames come from the Git diff:
- M apps/web: `package.json`
- A apps/web/src/components: `local-time.spec.mjs`, `local-time.tsx`
- M apps/web/src/features/m1-pipeline/artifacts: `artifact-screen.tsx`, `artifacts-dom.spec.mjs`, `artifacts-panel.tsx`, `project-artifacts-screen.tsx`
- M apps/web/src/features/m1-pipeline/environments: `environment-actions.tsx`, `environments-list-screen.tsx`, `environments.spec.mjs`
- M apps/web/src/features/m1-pipeline/runs: `runs-screen.tsx`
- M apps/web/src/features/m2-deployment/deployments: `deployment-detail-screen.tsx`, `deployments-list-screen.tsx`, `deployments.spec.mjs`
- M apps/web/src/features/m2-deployment/registry: `registry-dom.spec.mjs`, `registry-entry-screen.tsx`
- M apps/web/src/features/m2-deployment/wizard: `choose-artifact-step.tsx`
- M apps/web/src/features/m3-monitoring/alerts: `alerts-dom.spec.mjs`, `alerts-screen.tsx`
- M apps/web/src/features/m3-monitoring/events: `events-dom.spec.mjs`, `events-screen.tsx`
- M apps/web/src/features/m3-monitoring/failures: `failures-dom.spec.mjs`, `failures-screen.tsx`
- M apps/web/src/features/m3-monitoring/overview: `overview-screen.tsx`
- M apps/web/src/features/m3-monitoring/rules: `rule-detail-screen.tsx`
- M apps/web/src/features/m3-monitoring/watchers: `watchers-screen.tsx`
- M apps/web/src/features/m4-governance/approval-review: `approval-review.spec.mjs`, `approval-review.tsx`
- M apps/web/src/features/m4-governance/approvals: `approvals-screen.tsx`
- M apps/web/src/features/m4-governance/policy: `policy-editor-screen.tsx`, `run-policy-screen.tsx`
- M apps/web/src/features/m4-governance/scans: `finding-screen.tsx`, `scan-detail-screen.tsx`, `scan-insight-panels.tsx`, `scans-dom.spec.mjs`, `scans-screen.tsx`
- M apps/web/src/features/m5-platform/audit: `audit-screen.tsx`, `audit.spec.mjs`
- M apps/web/src/features/m5-platform/dashboard: `dashboard-screen.tsx`, `dashboard.spec.mjs`
- M apps/web/src/features/m5-platform/notifications: `notification-bell.tsx`, `notification-inbox-screen.tsx`, `notifications-dom.spec.mjs`
- M apps/web/src/features/m5-platform/people: `members-section.tsx`, `people-screen.tsx`, `people-screens.spec.mjs`
- M apps/web/src/features/m5-platform/team: `team-screen.tsx`
- A apps/web/src/lib/format: `date-time.spec.mjs`, `date-time.ts`
- M apps/web/src/lib/format: `relative-time.ts`

## 5. Approved references
- #566 - user-requested site-wide local-time presentation and manual verification steps.
- AGENTS.md sections 3, 6-8 - boundaries, Git workflow, shared frontend scope.
- docs/predev/01-Decisions/ADR/ADR-003-frontend-nextjs.md rules 1-5 - client rendering and existing API access.
- docs/predev/01-Decisions/ADR/ADR-005-ids-time-numbers.md rules 5-9 - UTC instants and browser-local display with source UTC in tooltips.
- docs/predev/01-Decisions/ADR/ADR-030-git-workflow-main-only.md - ticket branch and draft PR.
- docs/predev/02-Platform/Testing-Conventions.md - co-located regression tests.
- Not approved / open: lead/module-owner review of the requested local-time display on previously UTC-labelled screens (including the FR-M3-044 presentation exception); no backend time rule was changed.

## 6. Acceptance criteria
| AC | Status (Met / Partially met / Not met / Not verified) | Evidence |
|---|---|---|
| #566 step 1: Asia/Colombo clock | Met | date-time.spec.mjs: 12:00 UTC renders 17:30 GMT+5:30 |
| #566 step 2: screens across modules | Partially met | 39 affected frontend suites, 364 tests pass; non-author real-project browser check pending |
| #566 step 3: midnight and DST | Met | explicit Asia/Colombo and America/New_York regression cases |
| #566 step 4: hydration | Met | LocalTime hydrateRoot regression reports no recoverable mismatch errors |
| #566 step 5: UTC evidence | Met | UTC datetime attributes, unchanged CSV export tests and local-input-to-UTC boundary tests |

## 7. Verification
Commands below were run on the implementation tree committed as d2e803d638ad54fe243fb8ea7e73d28cc6af8491; test paths are relative to apps/web.
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
|---|---|---|---|
| `corepack pnpm dev:packages` | workspace package build | PASS | package builds succeeded |
| `corepack pnpm lint` | repository lint, tokens and Prettier | PASS | 8 tasks successful |
| `corepack pnpm --filter @chainops/web typecheck` | frontend | PASS | no diagnostics; final tree also checked by build/hooks |
| `node --import ./src/components/register-test-modules.mjs --test --test-concurrency=2 --test-reporter=spec src/components/local-time.spec.mjs src/features/m1-pipeline/artifacts/artifacts-dom.spec.mjs src/features/m1-pipeline/artifacts/artifacts.spec.mjs src/features/m1-pipeline/environments/environments.spec.mjs src/features/m1-pipeline/runs/runs-dom.spec.mjs src/features/m1-pipeline/runs/runs.spec.mjs src/features/m2-deployment/deployments/deployments.spec.mjs src/features/m2-deployment/registry/registry-dom.spec.mjs src/features/m2-deployment/registry/registry.spec.mjs src/features/m2-deployment/wizard/parameters-dom.spec.mjs src/features/m2-deployment/wizard/parameters.spec.mjs src/features/m2-deployment/wizard/wizard-dom.spec.mjs src/features/m2-deployment/wizard/wizard.spec.mjs src/features/m3-monitoring/alerts/alerts-dom.spec.mjs src/features/m3-monitoring/events/events-dom.spec.mjs src/features/m3-monitoring/failures/failures-dom.spec.mjs src/features/m3-monitoring/overview/overview-dom.spec.mjs src/features/m3-monitoring/overview/overview.spec.mjs src/features/m3-monitoring/rules/rules-dom.spec.mjs src/features/m3-monitoring/watchers/add-event-dom.spec.mjs src/features/m3-monitoring/watchers/watchers-dom.spec.mjs src/features/m3-monitoring/watchers/watchers.spec.mjs src/features/m4-governance/approval-review/approval-review.spec.mjs src/features/m4-governance/approvals/approvals.spec.mjs src/features/m4-governance/policy/policy-dom.spec.mjs src/features/m4-governance/policy/policy-editor-dom.spec.mjs src/features/m4-governance/scans/scans-dom.spec.mjs src/features/m5-platform/audit/audit.spec.mjs src/features/m5-platform/dashboard/dashboard.spec.mjs src/features/m5-platform/notifications/notifications-dom.spec.mjs src/features/m5-platform/notifications/notifications.spec.mjs src/features/m5-platform/people/members-dom.spec.mjs src/features/m5-platform/people/members.spec.mjs src/features/m5-platform/people/people-screens.spec.mjs src/features/m5-platform/people/people.spec.mjs src/features/m5-platform/team/team-dom.spec.mjs src/features/m5-platform/team/team.spec.mjs src/lib/format/date-time.spec.mjs src/lib/format/format.spec.mjs` | 39 affected frontend suites | PASS | 364 passed, 0 failed |
| `corepack pnpm --filter @chainops/web build` | optimized Next.js build | PASS | compiled, TypeScript and all route generation succeeded |
| `git commit` hooks | lint-staged and repository typecheck | PASS | 7 typecheck/build tasks successful |
| Full authenticated browser E2E and non-author manual steps | real project screens | NOT RUN | requires signed-in manual review; component hydration is covered in jsdom |
- Coverage: UNAVAILABLE - the runner did not print coverage.
- Not run: backend/database/contract suites (no changes there); full unrelated frontend suites (39 affected suites run); real-browser/non-author checks remain pending.
- Limitations: UI suites use their existing mocked API responses; automated hydration is jsdom, not a real browser.
- Failures: none outstanding. Iterations corrected old UTC display assertions, UTC-second compatibility and lint diagnostics.
- Flaky tests: none observed.
- Untested acceptance criteria: #566 step 2 manual checks are PENDING - manual, non-author.

## 8. Known limitations and unfinished items
- Keep the PR draft until non-author manual verification, module-owner/lead approval and the required review report are complete.
- SSR markup initially uses UTC to match hydration, then updates to browser time; timestamps are not stored in local time.
- Existing durations, UTC-aligned alert windows and relative-age wording keep their meanings.
- Open questions for owners: approve the user-requested display exception for UTC-labelled screens; reconcile corresponding design/requirement wording separately if needed.

## 9. Git
- Base branch: main.
- Base commit SHA: 0ddbf319dfd3c207fd0a90e5e308072af185c974.
- Implementation branch: 566-display-browser-local-time.
- Reviewed implementation commit SHA: d2e803d638ad54fe243fb8ea7e73d28cc6af8491.
- Pushed to origin: yes.
- Working tree at handoff: code clean; this handoff is added in a separate documentation commit.
- PR: https://github.com/intelli-collective/ChainOps/pull/567.

## 10. Instructions for Claude's review
- Review range: `0ddbf319dfd3c207fd0a90e5e308072af185c974...d2e803d638ad54fe243fb8ea7e73d28cc6af8491`.
- Focus first on: SSR/hydration in components/local-time.tsx; strict UTC parsing and local range conversion; date-only rollovers, chart labels, aria labels and UTC CSV retention.
- Security surfaces touched (A-K): none; no new routes, jobs, permissions, dependencies, contracts or migrations.
- Documentation consistency check needed: yes, UTC-only display wording versus the explicit #566 request; do not change business window alignment.
- Commands to re-run from apps/web: `node --import ./src/components/register-test-modules.mjs --test src/components/local-time.spec.mjs src/lib/format/*.spec.mjs`; affected event/failure/alert DOM suites and deployment/approval-review suites as needed.
- Out of scope: existing local proxy/package/setup edits in the original 419 worktree; React emitter app; GitHub connectivity and DB cleanup work.
