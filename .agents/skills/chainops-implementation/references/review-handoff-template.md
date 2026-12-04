# Review Handoff template

**File:** `docs/reviews/<issue>/handoff.md` (`<issue>` = the GitHub issue number, e.g. `docs/reviews/123/handoff.md`). One phase = one ticket = one PR.

**Purpose:** this file is an index and a review guide. It tells the reviewer where to look; it does not replace the code, the diff or the tests.

**Size:** aim for under about 120 lines.

**Never include:** whole source files, full or partial diffs, copied requirement text, or long code explanations. Refer to documents and code by path, and to requirements by ID.

If a field has no value, write `UNAVAILABLE - <reason>`. Never leave a field blank, and never guess.

---

```markdown
# Review Handoff - #<issue> <ticket title>

## 1. Phase
- Ticket: #<issue> / <tickets.json ID> - <title>
- Module: M<n> <module name>
- Developer: <team member name>
- Development tool: <Antigravity | Codex | Claude Code | other> (+ model, if known)
- Date: <YYYY-MM-DD>

## 2. Objective
<1-3 sentences: what this phase had to deliver.>

## 3. Implemented
- <feature or change, one line each>

## 4. Changed files
<From `git diff --name-status <base-sha>...<head-sha>`. One line per file: status and path. Group by folder when there are more than about 30.>

## 5. Approved references
<The paths of the documents the implementation followed, each with the section or ID used. Only approved sources (accepted ADRs, business rules, reconciled requirements). List proposals or open questions separately, under "Not approved".>
- docs/.../ADR-0NN-....md - <decision used>
- Requirements: FR-..., BR-...
- Not approved / open: <OQ-..., or "none">

## 6. Acceptance criteria
| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
|---|---|---|

## 7. Verification
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Notes |
|---|---|---|---|
- Coverage: <runner output summary, or UNAVAILABLE - reason>
- Not run, and why: <list, or "none">
- Test limitations: <for example: no Docker, mocked RPC, Local Hardhat only>

## 8. Known limitations and unfinished items
- <item, with the reason and the ticket it moves to, if any>
- Open questions for owners: <list, or "none">

## 9. Git
- Base branch: main
- Base commit SHA: <git merge-base origin/main HEAD>
- Implementation branch: <name>
- Reviewed implementation commit SHA: <latest code commit, not the commit that adds this handoff>
- Pushed to origin: <yes | no>
- Working tree at handoff: <clean | list of uncommitted paths>
- PR: <URL | UNAVAILABLE - not opened yet>

## 10. Instructions for Claude's review
- Review range: `<base-sha>...<reviewed-sha>`
- Focus first on: <the riskiest files or behaviours>
- Security surfaces touched (A-K from the security invariants): <letters, or "none">
- Documentation consistency check needed: <yes/no, and on which topic>
- Commands to re-run: <the subset worth re-running>
- Out of scope, don't review: <paths or areas>
```

---

## Fix round (after a review)
- Fix only the findings in `docs/reviews/<issue>/review.md`. Don't mix in new features.
- In the handoff, append a section `## Fix round N` (don't rewrite sections 1-10). It holds:
  - the new reviewed commit SHA, and the previous reviewed SHA;
  - a table: finding ID, what changed, file paths, test evidence;
  - the commands re-run, with results;
  - any finding not fixed, with the reason or the owner who accepted it.
- If the branch was rebased onto a newer `main`, also give the new base SHA and the old base/head pair, so the reviewer can run `git range-diff`.
