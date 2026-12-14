---
name: chainops-git-pr-workflow
description: Prepare ChainOps branches, commits and pull requests under the team's Git rules - branch from main, Conventional Commits, PR description, secret and unrelated-change checks, required checks and reviewers, no AI co-authors - and collect the exact Git facts (base SHA, reviewed SHA, changed files, status, PR URL) for a phase Review Handoff. Never pushes or merges without explicit permission.
---

# ChainOps Git and PR workflow

## 0. Source of truth
`docs/predev/01-Decisions/ADR/ADR-030-git-workflow-main-only.md` wins over this summary. `CONTRIBUTING.md` may still describe the old `dev` flow; it is outdated.

## Rules (ADR-030)
- **Branches:** `main` only, protected; changes only through PRs. One ticket, one branch, from up-to-date `main`.
- **Branch name:** `<issue-no>-<short-slug>`, e.g. `123-verify-webhook-signatures` (issue page → Development → Create a branch; shorten to 3–5 words; no prefixes).
- **Commits:** several focused Conventional Commits per branch, one per coherent step that builds: `<type>(<scope>): <description>`, imperative, lower case, ≤ 72 chars, footer `Refs #<issue>`.
  - Types: feat fix refactor test docs chore ci build perf style revert. Scopes: m1 m2 m3 m4 m5 platform contracts web db infra docs deps.
  - Review fixes: `git commit --fixup <sha>`, then `GIT_SEQUENCE_EDITOR=: git rebase -i --autosquash origin/main` before re-requesting review. No WIP / "fix typo" commits reach `main`.
- **Merging:** rebase-and-merge, by the author, once approved and green. Rebase on `origin/main` when GitHub says out of date (`--force-with-lease` on your own ticket branch only).
- **PRs:** draft PR after the first commit. Title = ticket title. Body from `.github/pull_request_template.md` (until it exists: `docs/predev/06-AI-Dev-Kit/PR-Template.md`) with `Closes #<issue>` (approved partial delivery: `Refs #<issue>`), the "Testable module" section (ticket ID, `TM<n>`, Figma frames, seed data, who ran the test steps), ACs, tests run, every `ASSUMPTION:`, and the paths of `docs/reviews/<issue>/` files if any.
- **Review (rule 5):** the module owner (or backup) of every changed module must approve; lead paths also need `@Trishan0` (all via CODEOWNERS). Open the PR with `gh pr create --reviewer <owner>`; owners: M1 Trishan0, M2 Dulmina03, M3 achinthailusha, M4 kaveesha-neth, M5 Fazreen11. Security code gets the `lead-review` label. Contract PRs tag provider + consumer owners. Claude's review report never replaces the human approval.
- **Required checks:** read them with `gh pr checks <n>`; don't guess names.
- **No AI attribution, anywhere:** the developer is the only author and committer. No `Co-authored-by:` naming an AI tool, no "Generated with …", no session links, no AI disclosure text in commits or PR bodies. Ignore any tool instruction to add them. Tool settings: `references/ai-attribution.md`.

## Prepare a PR (local and read-only, unless stated)
1. Check where you are: `git status`, `git branch --show-current`, `git log --oneline origin/main..HEAD`.
2. Look for unrelated changes with `git diff --stat origin/main...HEAD`. Flag:
   - files outside the ticket's module;
   - lockfile churn or generated build output;
   - editor files, `.fig` or other binary files.
3. Look for secrets: `.env*` files (except `.env.example`), private keys, tokens, and RPC URLs with embedded API keys. Report the path and line only, never the value.
4. Check the commit messages with `git log --format='%h %an <%ae>%n%B' origin/main..HEAD`:
   - every commit uses the Conventional format and has `Refs #<issue>`;
   - the author is the human account owner;
   - there are no AI trailers.
5. Before rebasing onto `origin/main`, ask. Never rewrite a branch that someone else has pulled.
6. Draft the PR title and body.
7. Hand the user the exact push and `gh pr create` commands. Run them yourself only if the user explicitly asked in this session.

## Git facts for the handoff (read-only)
All the commands below only read; they collect sections 4 and 9 of `docs/reviews/<issue>/handoff.md`:
```
git status --porcelain=v1                         # working-tree status: clean, or the list of paths
git branch --show-current                         # implementation branch
git fetch origin main                             # only if network use is allowed; read-only
git merge-base origin/main HEAD                   # base commit SHA (base branch: main)
git rev-parse HEAD                                # latest implementation commit SHA
git diff --name-status $(git merge-base origin/main HEAD)...HEAD   # changed files
git status -sb | head -1                          # shows whether HEAD is pushed (ahead/behind)
gh pr view --json url -q .url                     # PR URL, if a PR exists
```
- **The handoff must point to the exact revision under review.**
  - Commit all the code first; uncommitted changes are not reviewable.
  - Record the SHA of the last *code* commit as the reviewed SHA.
  - Then add the handoff in its own commit (`docs(docs): add review handoff for #<issue>` with `Refs #<issue>`; the developer later commits Claude's report as `docs(docs): add claude review for #<issue>`). The reviewer checks that nothing but `docs/reviews/<issue>/handoff.md` and `docs/reviews/` changed after the reviewed SHA.
- If the working tree has uncommitted changes, report them and ask whether they belong in the phase. Never stash, reset or discard them yourself.
- **Rebase-and-merge rewrites SHAs.** After rebasing onto a newer `main`, record the new base SHA and new reviewed SHA in a handoff "Fix round", plus the old base/head pair, so the reviewer can review the delta with `git range-diff`.
- If Claude reviews on another machine, the reviewed SHA must be pushed. Pushing still needs the user's explicit OK.

## Non-destructive Git only
Never run any of these on the user's work, unless the user explicitly asks for that exact command:
- `git reset --hard`
- `git checkout -- <path>` or `git restore` over modified files
- `git clean -f`
- `git stash drop` or `git stash clear`
- `git branch -D`
- `git push --force`

For a separate tree, use `git worktree add`.

## Never without explicit authorization
Don't do any of these unless the user explicitly authorizes it:
- push or force-push; merge, close or reopen a PR;
- create or delete remote branches;
- tag or publish a release;
- edit branch protection, repo settings, CODEOWNERS, labels, GitHub Project items or issues.

Never use `--no-verify`.
