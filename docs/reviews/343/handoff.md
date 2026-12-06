# Review Handoff - #343 ci(platform): allow other team members in commit-hygiene

## 1. Phase
- Ticket: #343 - narrow the `commit-hygiene` CI check
- Module: platform (`.github`, ADR-030); lead path
- Developer: trishan-dev (lead)
- Development tool: Claude Code (Opus 5.5)
- Date: 2026-12-06

## 2. Objective
Let a lead or reviewer add commits (for example review documents) to another developer's ticket branch without failing `commit-hygiene`, while keeping the ADR-030 r3.2 AI-attribution guard.

## 3. Implemented
- Removed the "author/committer must be the PR author" rule and the now-unused `PR_AUTHOR` input.
- Kept the bot, unlinked-email, AI `Co-Authored-By` and `Claude-Session:` rules. The `web-flow` committer rule is now explicit, because the old PR-author rule was what caught it.
- Added a dated amendment to ADR-030 r3.1/r3.3, and updated the description of the check in `AGENTS.md` (both copies), Local-Setup and Scaffold-Spec.

## 4. Changed files
```text
M	.github/scripts/commit-hygiene.mjs
M	.github/scripts/test/commit-hygiene.test.mjs
M	.github/workflows/ci.yml
M	AGENTS.md
M	docs/predev/01-Decisions/ADR/ADR-030-git-workflow-main-only.md
M	docs/predev/02-Platform/Local-Setup-and-CI-Outline.md
M	docs/predev/06-AI-Dev-Kit/AGENTS.md
M	docs/predev/06-AI-Dev-Kit/Repository-Scaffold-Spec.md
```

## 5. Approved references
- `docs/predev/01-Decisions/ADR/ADR-030-git-workflow-main-only.md` r3; `ADR-031` d4.
- Owner instruction: the lead decided on 2026-12-06 to narrow the check rather than remove it.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| A commit by another linked human account passes | Met | `[#343]` test |
| Bot, `web-flow`, unlinked email, AI co-author and `Claude-Session` commits still fail | Met | existing tests, updated |
| `node --test .github/scripts/test/*.test.mjs` passes | Met | 34/34 locally; CI `test-unit` |

## 7. Verification
| Command | Result |
|---|---|
| `node --test .github/scripts/test/*.test.mjs` | PASS 34/34 |
| `pnpm lint` | PASS |
| `pnpm exec commitlint --from origin/main --to HEAD` | PASS |
| CI on `85870d8` (PR #344) | PASS 9/9, including `commit-hygiene` |

## 8. Known limitations
- ASSUMPTION: any linked human account that can push is a team member. If outside collaborators get write access, add an allow-list.
- Developer-facing guidance ("you are the only author") in the PR template, CONTRIBUTING and the git-pr-workflow skill is left as is.

## 9. Git
- Base branch: main
- Base commit SHA: e2e4226fa75f1774a15c2d12c55f9809e760df80
- Implementation branch: 343-narrow-commit-hygiene-check
- Reviewed implementation commit SHA: 85870d844e8eae62c808e6c286e49cd4c5c2ea62
- Pushed to origin: yes
- PR: https://github.com/intelli-collective/ChainOps/pull/344 (draft)

## 10. Instructions for Claude's review
- Review range: `e2e4226...85870d8`.
- Focus: the narrowed identity rule still blocks AI, bot and `web-flow` commits; the ADR amendment is consistent with the code.
- Security surfaces touched: CI policy (ADR-030 enforcement).
