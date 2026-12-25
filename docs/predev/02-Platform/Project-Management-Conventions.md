# Project management conventions (GitHub Issues, Projects, milestones)

**Status:** PROPOSED (25 Dec 2026). Becomes DECIDED when the lead approves the PR.

One rule: **each fact lives in exactly one place.** Do not add a second label, field or title suffix that repeats it.

## PM-1 Where each fact lives

| Fact | Where | Format |
|---|---|---|
| Release | Milestone | `vX.Y.Z: Short theme` |
| Release date | Milestone due date | never in the title |
| Time box | Project iteration field | `Sprint N` |
| Status | Project status field | board columns |
| Owner | Assignee | one person |
| Kind of work | Label | one `type:*`, or `spike` |
| Area | Label | `m1`…`m5`, `platform` |
| Size | Label | `size:S` (≤ 2 h), `size:M` (≤ ½ day), `size:L` (≤ 1 day) |
| Testable module | Label | one `TM0`…`TM19` |

## PM-2 Titles

- Issues and PRs: `type(scope): description`, with the types and scopes of ADR-030 (lower case, imperative, no full stop).
- Decision issues: `decision(scope): question` (the Decision template).

✅ `fix(m1): give the first run of a new project its commit`
❌ `[M1][FE] Fix first run`

## PM-3 Labels

- `type:*` matches the title type. Create `type:perf`, `type:style` or `type:revert` only when first needed.
- State flags, only while true: `blocked`, `stand-in`, `lead-review`.
- No GitHub default duplicates (`bug`, `enhancement`, `documentation`).
- No labels naming AI tools, accounts or models.
- A new label needs the lead's agreement and a row on this page.

## PM-4 Milestones

- One milestone per release. Every open issue has one; unplanned work goes to the next release.
- Close a milestone when its release tag exists and no issue is open in it.
- Sprints are not milestones. Closed `Sprint N` milestones stay as history.

## PM-5 A ready issue

Title (PM-2), one `type:*`, at least one area label, a size, a testable module and a milestone. It has an assignee before work starts.

Exception: module sign-off issues carry only `type:test` and their `TM` label, plus a milestone.

## PM-6 Migration

| Item | State |
|---|---|
| `pool:*`, `bug`, `enhancement`, `documentation` labels | removed 25 Dec 2026 |
| Planning scripts and ADR-031 decision 7 (pools) | updated 25 Dec 2026 |
| Release milestone names; `Sprint 2`–`4` milestones | renamed and closed 25 Dec 2026 |
| `demo-path`, `post-demo`, `core`, `sprint:0`–`4` labels | retire after `AGENTS.md` §7 and the scripts stop relying on them |
| Open issues without a milestone | assigned 25 Dec 2026 |
