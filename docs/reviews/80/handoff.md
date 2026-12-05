# Review Handoff - #80 ci(platform): add PR checks for lint, types, unit tests and commits

## 1. Phase
- Ticket: #80 / T-P-003 - ci(platform): add PR checks for lint, types, unit tests and commits
- Module: platform (shared infra, lead path `.github/`; reviewer: lead)
- Developer: Dulmina03
- Development tool: Claude Code (Opus 5.5)
- Date: 2026-12-05

## 2. Objective
Run the required PR checks on every PR to `main` (install, lint, typecheck, test-unit, build,
commitlint, commit-hygiene, pr-title, pr-body), with a read-only token and no `pull_request_target`.

## 3. Implemented
- `ci.yml` on `pull_request` to `main` (opened, synchronize, reopened, edited, ready_for_review); `permissions: contents: read, pull-requests: read`; concurrency cancels older runs of the same PR; 10-minute limit per job; actions pinned by commit SHA; checkout with `persist-credentials: false`.
- `install` (pnpm from `packageManager`, Node from `engines.node`, frozen lockfile, pnpm store cache), then `lint`, `typecheck`, `test-unit`, `build`, `commitlint`, `pr-title` in parallel. `commit-hygiene` and `pr-body` do not need `install`.
- `commitlint`: real repository config over `base.sha..head.sha`.
- `commit-hygiene.mjs`: reads PR commits from the REST API; fails on a missing, bot or non-author GitHub identity for author or committer, the ADR-030 r3.3 AI co-author regex, or a `Claude-Session:` line; fails a PR with 250+ commits (the API's limit).
- `pr-checks.mjs title|body`: title rules mirror `commitlint.config.js` (type and scope lists imported from it); body needs `Closes #<n>` outside HTML comments. PR text comes in through env vars, not the shell.
- `node:test` tests for both scripts and for the commitlint config, run inside `test-unit`.

## 4. Changed files
```
A	.github/scripts/commit-hygiene.mjs
A	.github/scripts/pr-checks.mjs
A	.github/scripts/test/commit-hygiene.test.mjs
A	.github/scripts/test/commitlint.test.mjs
A	.github/scripts/test/pr-checks.test.mjs
A	.github/workflows/ci.yml
```
(6 files, 482 insertions)

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-030-git-workflow-main-only.md - rule 2.1 (types, scopes), 3.3 (commit-hygiene rules and regex), 4.1 (title, `Closes #<n>`), 7.1 (job list)
- docs/predev/01-Decisions/ADR/ADR-011-ci-images-compose-contract-rule.md - rule 1 (`ci.yml` shape), 5 (required checks), 6 (no `pull_request_target`, read permissions), "actions pinned by commit SHA"
- docs/predev/01-Decisions/ADR/ADR-001-repository-tooling.md - rule 11 (pr-title, pr-body)
- docs/predev/06-AI-Dev-Kit/Repository-Scaffold-Spec.md - b.2 Workflows
- docs/predev/02-Platform/Local-Setup-and-CI-Outline.md - CI job tree
- Not approved / open: none

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| A test PR with a `Co-Authored-By: Claude …` trailer fails `commit-hygiene` | Partially met | `.github/scripts/test/commit-hygiene.test.mjs` "[T-P-003 commit-hygiene] fails on 'Co-Authored-By: Claude <noreply@anthropic.com>'" (+ 6 other trailers). No live test PR opened. |
| A commit `updated stuff` fails `commitlint` | Partially met | `.github/scripts/test/commitlint.test.mjs` "[T-P-003 commitlint] fails 'updated stuff'" (runs the real config). No live test PR opened. |
| A PR without `Closes #n` fails `pr-body` | Met | Live: run 47482197738 on PR #318 (body without `Closes`) -> `pr-body` failure; tests in `pr-checks.test.mjs`. |
| A clean PR passes all jobs in < 10 min | Met | Live: run 47482353575 on PR #318 at 54d3808 -> all 9 jobs success, 05:09:24Z-05:10:47Z (1m23s). |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `node --test ".github/scripts/test/*.test.mjs"` | CI scripts + commitlint config | PASS | 34/34, local |
| `pnpm lint` | all workspaces + root prettier | PASS | local |
| `pnpm typecheck` | all workspaces | PASS | local |
| `pnpm test` | unit tests | PASS | local |
| `pnpm build` | all apps and packages | PASS | local |
| CI run 47482197738 | PR #318, empty-of-`Closes` body | FAIL (expected) | only `pr-body` failed; 8 jobs passed |
| CI run 47482353575 | PR #318, final body | PASS | https://github.com/intelli-collective/ChainOps/actions/runs/47482353575 |
- Coverage: UNAVAILABLE - `node --test` run without coverage
- Not run, and why: actionlint / zizmor (not installed; workflow parsed with PyYAML only); live test PRs for the trailer and `updated stuff` cases (would need throwaway PRs)
- Test limitations: the GitHub API call in `commit-hygiene.mjs` is covered only by the live run, not by unit tests

## 8. Known limitations and unfinished items
- `build` builds the apps only (ASSUMPTION): image builds (amd64, no push) join when Dockerfiles exist (T-P-026 / images).
- `test-integration`, `migrations-check`, `openapi-drift`: T-P-014 / T-P-015 (out of scope).
- Commits made in GitHub's web UI (committer `web-flow`, e.g. "Update branch") fail `commit-hygiene` (ASSUMPTION: strict reading of ADR-030 r3.3; developers rebase locally, ADR-030 r6).
- The jobs run the PR's own copy of the scripts and config, so a PR could weaken them; CODEOWNERS for `/.github/` (T-P-013) is the guard.
- `edited` re-runs every job, not only pr-title/pr-body (skipping would let a required check show "skipped" for an unchanged head).
- After merge the lead adds these checks to the `main` ruleset.
- Open questions for owners: the ticket's suggested title `ci(platform): add PR checks …` fails the repository's commitlint `subject-case`; PR #318 uses `add pr checks`. Should ticket titles in `tickets.json` be lower-cased?

## 9. Git
- Base branch: main
- Base commit SHA: 1c2f4a9a3885b2886cb61298dfa687831a14d50a
- Implementation branch: 80-add-pr-checks-ci
- Reviewed implementation commit SHA: 54d380846538dfd3fe07e174711398d8bd393f0b
- Pushed to origin: yes
- Working tree at handoff: clean
- PR: https://github.com/intelli-collective/ChainOps/pull/318

## 10. Instructions for Claude's review
- Review range: `1c2f4a9a3885b2886cb61298dfa687831a14d50a...54d380846538dfd3fe07e174711398d8bd393f0b`
- Focus first on: `ci.yml` permissions, triggers and expression use (injection); `commit-hygiene.mjs` identity and trailer rules vs ADR-030 r3.3; `pr-checks.mjs` title rules vs `commitlint.config.js`
- Security surfaces touched (A-K from the security invariants): CI / supply chain (`.github/`, pinned actions, token scope)
- Documentation consistency check needed: yes - ticket title vs commitlint `subject-case`
- Commands to re-run: `node --test ".github/scripts/test/*.test.mjs"`; `gh run view 47482353575`
- Out of scope, don't review: jobs owned by T-P-013 / T-P-014 / T-P-015

## Fix round 1
- Previous reviewed SHA: 54d380846538dfd3fe07e174711398d8bd393f0b
- New reviewed SHA: b6cf0796aa36d028365655384c41ee301926d704
- Base unchanged: 1c2f4a9a3885b2886cb61298dfa687831a14d50a (the fixup was autosquashed, so SHAs after e9c98e6 changed). Delta: `git range-diff 1c2f4a9...54d3808 1c2f4a9...b6cf079`

| Finding | Change | Files | Evidence |
|---|---|---|---|
| R80-01 | `build` also runs `docker build -f apps/api/Dockerfile -t chainops-app:ci .` (amd64 runner, no push); removed the wrong "no Dockerfiles" ASSUMPTION | `.github/workflows/ci.yml` | CI run 47483371509 at d5bda8b: step "Build the app image (amd64, no push)" success |
| R80-02 | Not fixed: CODEOWNERS is T-P-013 (out of scope); until it merges the lead reviews `.github/` changes by habit | - | - |
| R80-03 | Not fixed: the regex is ADR-030 r3.3 verbatim; trailer-only matching is the lead's call | - | - |
| R80-04 | Not fixed: ticket titles in `tickets.json` are the lead's call (open question in section 8) | - | - |

- Commands re-run: CI run 47483371509 (https://github.com/intelli-collective/ChainOps/actions/runs/47483371509) - PASS, all 9 jobs, 05:21:03Z-05:22:37Z (1m34s).
