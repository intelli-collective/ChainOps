# Review Handoff - #290 edit, copy and delete an alert rule

## 1. Phase
- Ticket: #290 / P-35 - edit, copy and delete an alert rule; TM14; size S (handoff optional, ADR-031).
- Module: M3 Monitoring & Alerts.
- Developer: Achintha (@achinthailusha).
- Development tool: Claude Code.
- Date: 2026-12-21.

## 2. Objective
A rule page with Edit and Create similar. Editing never rewrites past alerts. Delete waits for a lead decision.

## 3. Implemented
- `GET /alert-rules/:ruleId` (`project.view`) returns the rule with recipients and `canManage`.
- `PUT /alert-rules/:ruleId` (`alertRule.manage`, Idempotency-Key):
  - takes a row lock and checks `expectedVersion`;
  - revalidates target, ABI and recipients;
  - a real change bumps the version and writes one `m3.alert_rule.changed` "edited" audit in the same transaction;
  - no change means no version bump and no audit.
- Alerts keep their copied text and their old rule version (LATER-M3-014).
- Screens:
  - the rule detail page;
  - Edit (form in edit mode);
  - Create similar (a form filled from the rule as a disabled "Copy of …", LATER-M3-016).

## 4. Changed files
Diff `caba795...9ca17ea`: 18 files, see `git diff --stat caba795...9ca17ea`. They cover the M3 rule
service, repository, controller and schema with their tests, the rule screens and pages, and the regenerated
`apps/api/openapi.json` and `packages/api-client/src/schema.ts`.

## 5. Approved references
- docs/predev/07-Development-Plan/redesign-2026-12/ChainOps-Post-Demo-Tickets.md - P-35.
- docs/predev/07-Development-Plan/Deferred-Decisions/M3.md - LATER-M3-014, LATER-M3-016.
- docs/predev/04-Contracts/Jobs-and-Events.md - `m3.alert_rule.changed`.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Editing a rule does not rewrite past alerts | Met | Rule service integration tests (edit creates a new version; alerts keep the old version and text) |
| Create similar: the form is filled in | Met | Rules DOM tests (similar mode prefills a disabled "Copy of …") |
| Delete a rule: it raises no more alerts | Not met - decision pending | See §8 |
| Permission and archive | Met | HTTP tests: outsider/foreign 404, edit refused when archived |

## 7. Verification
| Command | Scope | Result | Key output |
|---|---|---|---|
| `vitest run --project integration` (rule service + HTTP) | M3 rules | PASS | 35 tests |
| `pnpm --filter @chainops/web test:m3` (rules DOM) | M3 UI | PASS | 14 rules tests |
| `pnpm lint && pnpm typecheck` | workspace (pre-commit hook) | PASS | 8/8, 7/7 |
| PR #510 CI | all required checks | PASS | 14/14 |
- Coverage: UNAVAILABLE - not enabled.
- Not run: non-author acceptance, Figma visual comparison.

## 8. Known limitations and unfinished items
- OPEN (lead, AGENTS §8.4/8.5): Delete. LATER-M3-016 records DB-22 (no soft-delete) and that the audit catalogue
  has no delete action.
  - (a) Keep Disable as "delete" for v0.2.0.
  - (b) Hard delete only when no alert references the rule, with a new audit action (ADR-028 change).
  - (c) Defer to post-MVP.
  - ASSUMPTION: (a) until the lead decides. The PR uses `Refs #290`.

## 9. Git
- Base branch: main; base commit SHA: caba7954331bcf4f36dee386d1a8be6b0019f478.
- Implementation branch: 290-edit-copy-alert-rules.
- Reviewed implementation commit SHA: 9ca17eaa (feat(m3): edit a rule and create a similar rule from its form).
- PR: https://github.com/intelli-collective/ChainOps/pull/510

## 10. Instructions for review
- Review range: `caba795...9ca17ea`.
- Focus: version check and row lock on edit, audit only on a real change, recipients revalidation, similar-mode
  prefill without carrying the source rule's ID.
