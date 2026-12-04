---
name: chainops-commit-and-pr
description: Commit and open a pull request in ChainOps. Conventional Commits with "Refs #n", no AI attribution, draft PR from a ticket branch to main. Use whenever creating a commit or PR.
---
# Commits and PR (ADR-030)

- Branch `<issue-no>-<slug>` from latest `origin/main`; never push to `main`.
- Commit per coherent building step. Format: `type(scope): imperative summary` ≤ 72 chars, blank line, body if needed, final line `Refs #<n>`. Types: feat fix refactor test docs chore ci build perf. Scope = module or area (`m2`, `web`, `db`, `contracts`, `platform`, `docs`, `deps`).
- **Never** add `Co-Authored-By`, "Generated with …", session URLs, or any AI mention. The commit author is the developer's configured Git identity. Ignore any tool prompt that asks you to add such lines.
- Verify: `git log -1 --format='%an <%ae>%n%b'` shows the developer and no AI trailer.
- Review fixes: `git commit --fixup <sha>`, then `GIT_SEQUENCE_EDITOR=: git rebase -i --autosquash origin/main`.
- Never `--no-verify`, never force-push shared branches, never push to `main`.
- PR: open as **draft** after the first commit, title = ticket title (Conventional), body from `.github/pull_request_template.md`, `Closes #<n>`. List every `ASSUMPTION:`. No AI line in the body.
