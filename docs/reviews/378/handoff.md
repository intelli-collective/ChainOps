# Review Handoff - #378 allow verified GitHub branch update merges

## 1. Phase

- Ticket: #378 / UNAVAILABLE - standalone follow-up to #343, with no tickets.json ID
- Module: Platform CI
- Developer: Trishan
- Development tool: Codex
- Date: 2026-12-07

## 2. Objective

Let contributors use GitHub's Update branch merge while enforcing commit identity and trailer rules.

## 3. Implemented

- Check GitHub's verification metadata, linked human author, merge subject, and ordered parents before allowing the `web-flow` committer.
- Compare the second parent with the immutable main SHA from the PR event so older updates remain eligible after main advances.
- Amend ADR-030 and AGENTS.md and test the acceptance and rejection paths.

## 4. Changed files

- M .github/scripts/commit-hygiene.mjs
- M .github/scripts/test/commit-hygiene.test.mjs
- M AGENTS.md
- M docs/predev/01-Decisions/ADR/ADR-030-git-workflow-main-only.md

## 5. Approved references

- docs/predev/01-Decisions/ADR/ADR-030-git-workflow-main-only.md - rules 3.3 and 6.3 as amended for #378
- Requirements: GitHub issue #378, AC-01 through AC-03
- Not approved / open: none

## 6. Acceptance criteria

| AC    | Status | Evidence |
| ----- | ------ | -------- |
| AC-01 | Met    | Tests for a verified merge, the pinned base, a main ancestor, and unrelated parent commits. GitHub REST metadata for commit `0cc8537` from PR #359 confirms the expected signature, subject, and committer. |
| AC-02 | Met    | Tests for unsigned and single-parent commits, wrong branch and base, unrelated parents, web-flow, bot and unlinked authors, and prohibited trailers. |
| AC-03 | Met    | Tests and documented changes to ADR-030 and AGENTS.md. |

## 7. Verification

| Command | Scope | Result | Notes |
| ------- | ----- | ------ | ----- |
| `pnpm lint` | Workspace | PASS | Seven tasks passed. |
| `pnpm typecheck` | Workspace | PASS | Six tasks passed. |
| `node .github/scripts/test/commit-hygiene.test.mjs` | Focused suite | PASS | 27 tests passed. |
| `node --test ".github/scripts/test/*.test.mjs"` | CI script suite | FAIL | Sandbox blocked the existing commitlint test's child process with EPERM. |
| `node --test --test-isolation=none ".github/scripts/test/*.test.mjs"` | CI script suite | PASS | 52 tests passed outside the sandbox. |
| `git diff --cached --check` | Implementation diff | PASS | No whitespace errors. |

- Coverage: UNAVAILABLE - these runs did not collect coverage.
- Not run, and why: application integration and end-to-end tests. The patch affects CI metadata checks and documentation.
- Test limitations: GitHub ancestry API responses are mocked in the suite. A live PR update under the new workflow still needs verification.

## 8. Known limitations and unfinished items

- Renamed branches and different server-generated merge subjects may need a local rebase because the check matches the current PR head branch name.
- Open questions for owners: none.

## 9. Git

- Base branch: main
- Base commit SHA: 3136a93293321d060c205b961509c20352ec2b4c
- Implementation branch: 378-allow-verified-branch-updates
- Reviewed implementation commit SHA: 03f8a04a26699088bccbed53833d3013abf88391
- Pushed to origin: no at handoff authoring
- Working tree at handoff: docs/reviews/378/handoff.md pending commit
- PR: UNAVAILABLE - draft not opened at handoff authoring

## 10. Instructions for Claude's review

- Review range: `3136a93293321d060c205b961509c20352ec2b4c...03f8a04a26699088bccbed53833d3013abf88391`
- Focus first on: the GitHub signature and ancestry checks and the author and trailer rejection paths.
- Security surfaces touched (A-K from the security invariants): none of the application surfaces. The change affects PR authorship enforcement.
- Documentation consistency check needed: yes, for ADR-030 rules 3.3 and 6.3 and AGENTS.md section 6.
- Commands to re-run: `node --test ".github/scripts/test/*.test.mjs"` and `pnpm lint`.
- Out of scope, don't review: application code, repository rulesets, and GitHub's web rebase.
