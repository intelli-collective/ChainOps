# Claude Review - #80 ci(platform): add PR checks for lint, types, unit tests and commits

## 1. Phase and reviewed revision
- Handoff: docs/reviews/80/handoff.md
- Module / developer / tool: platform (lead path `.github/`) / Dulmina03 / Claude Code (Opus 5.5)
- Review range: 1c2f4a9a3885b2886cb61298dfa687831a14d50a...54d380846538dfd3fe07e174711398d8bd393f0b (branch 80-add-pr-checks-ci, PR https://github.com/intelli-collective/ChainOps/pull/318)
- Revision check: handoff matches the code. `git merge-base origin/main 54d3808` = 1c2f4a9; `git diff --name-status` = the 6 added files listed; `git diff --stat 54d3808 HEAD` = only `docs/reviews/80/handoff.md`.
- Reviewer: Claude (Opus 5.5), 2026-12-05
- Skills applied: code-review + security-deployment-review (CI / supply chain surface only) + documentation-consistency

## 2. Overall decision
**PASS WITH WARNINGS** - all four acceptance criteria are met and the workflow is least-privilege and injection-safe, but `build` skips the image build that ADR-011 requires even though an image already exists in the repository.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R80-01 | Medium | .github/workflows/ci.yml:89-91 | `build` runs `pnpm build` only. The comment says "Image builds ... join this job once the Dockerfiles exist; there are none in the repository yet", but `apps/api/Dockerfile` is already in the base (commit 14ec8dd, ancestor of 1c2f4a9). ADR-011 rule 1 and Local-Setup-and-CI-Outline §6 define `build` as "apps + images, amd64, no push". A PR that breaks the image (e.g. the `turbo --filter` or `pnpm deploy` step) passes every required check and only fails after merge. | Add an amd64, no-push build of `apps/api/Dockerfile` to `build` (e.g. `docker build --platform linux/amd64 -f apps/api/Dockerfile .`, or a SHA-pinned `docker/build-push-action` with `push: false`) and remove the false ASSUMPTION; or ask the lead to accept the deferral to T-P-026 and correct the comment. Owner: Dulmina03 / lead. | CONFIRMED | Open |
| R80-02 | Low | .github/workflows/ci.yml:108,122,138,150 | The checks run the PR's own copy of `.github/scripts/*.mjs` and `commitlint.config.js`, so a PR can weaken them. The handoff names CODEOWNERS for `/.github/` (T-P-013) as the guard, but no `CODEOWNERS` file exists at 54d3808, so until T-P-013 lands any single approver can merge such a PR. | Land T-P-013 (CODEOWNERS covering `/.github/` and `/commitlint.config.js`) before or together with adding these checks to the `main` ruleset, or have the lead record acceptance. Owner: lead. | CONFIRMED | Open |
| R80-03 | Low | .github/scripts/commit-hygiene.mjs:8-9,61 | The ADR-030 r3.3 regex is applied unanchored to every line, so a human pair co-author whose name or email contains `bot`, `cursor`, `gemini`, etc. (e.g. `Co-authored-by: Jane Abbott <...>`) fails, and so does a body line that merely quotes `co-authored-by: claude`. r3.2 allows human pair co-authors. Mirrors the ADR text faithfully, so not a defect of this PR. | Ask the lead whether to anchor to trailer lines (`/^\s*co-authored-by:.*(...)/i`), which still matches "a trailer matching ..." in r3.3, and whether to match the vendor words on word boundaries. Owner: lead. | CONFIRMED (regex trace) | Open |
| R80-04 | Low | docs/predev/07-Development-Plan/tickets.json:159 (and 75 other titles) | Documentation consistency: 76 of 228 ticket titles have upper-case words in the description (T-P-003: "add PR checks ..."). `commitlint.config.js` `subject-case: lower-case` and `pr-title` reject them, so copying the ticket title as the PR title fails CI (reproduced: `PR_TITLE='ci(platform): add PR checks for lint'` -> "description must be lower case", exit 1). Same open question as handoff §8. Not changed by this diff. | Lead decides: lower-case the ticket titles, or relax `subject-case` (e.g. forbid only sentence/start/pascal/upper case, as config-conventional does). Owner: lead. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| A test PR with a `Co-Authored-By: Claude …` trailer fails `commit-hygiene` | Partially met | Met | Unit tests (7 trailers) pass; reviewer ran the real `commit-hygiene.mjs` end to end against a local stub of the PR-commits API: Claude trailer -> `::error ... naming an AI tool or vendor`, exit 1; clean commit -> exit 0. Live run 47482353575 shows the job fetching and passing PR #318 commits. A literal throwaway PR was not opened (see §9). |
| A commit `updated stuff` fails `commitlint` | Partially met | Met | `commitlint.test.mjs` runs the real `pnpm exec commitlint` with the repository config: `updated stuff` exits non-zero, a conventional commit with `Refs #80` passes. The CI job uses the same binary/config over `base.sha..head.sha` (passed in run 47482353575). |
| A PR without `Closes #n` fails `pr-body` | Met | Met | Run 47482197738 (headSha 54d3808): only `pr-body` failed with "body must contain 'Closes #<issue>'"; unit tests cover empty body, placeholder, HTML-comment-only, `Encloses #80`. |
| A clean PR passes all jobs in < 10 min | Met | Met | Run 47482353575, event `pull_request`, headSha 54d3808, 05:09:24Z-05:10:47Z, all 9 jobs success; every job has `timeout-minutes: 10`. |
| Scope: no `pull_request_target`; least-privilege permissions (ADR-011 r6) | - | Met | ci.yml:7-15 `pull_request` only; `contents: read, pull-requests: read`. |
| ADR-030 r7.1 job list (in-scope part) | - | Met, except image build (R80-01) | install, lint, typecheck, test-unit, build, commitlint, commit-hygiene, pr-title, pr-body present; test-integration / migrations-check / openapi-drift are T-P-014 / T-P-015. |

Not counted as requirements (proposals or open questions): ticket-title casing (R80-04); treating `web-flow` commits as failures (handoff §8, consistent with r3.1/r3.3).

## 7. Security observations
Surface checked: CI / supply chain (`.github/`) only.
- Trigger and token: `pull_request` only, no `pull_request_target`; workflow-level `contents: read, pull-requests: read`; `persist-credentials: false` on every checkout. `GITHUB_TOKEN` is passed only to the `commit-hygiene` step, which runs no dependency install.
- Expression injection: every attacker-controlled value (title, body, SHAs, login) reaches the shell through `env:` and quoted variables (ci.yml:105-108, 118-121, 136-137, 148-149); no `${{ }}` inside a `run:` script. `concurrency.group` uses the PR number only.
- Workflow-command injection: annotations print only SHAs, GitHub logins, and `type`/`scope` strings constrained to `[a-z]+` / `[a-z0-9-]+`; no PR title, body or commit message text is echoed.
- Pinning: the three actions are pinned by SHA; reviewer confirmed via the GitHub API that `actions/checkout v7.0.1`, `pnpm/action-setup v6.1.1` and `actions/setup-node v7.2.0` resolve to exactly the pinned SHAs.
- `pnpm install --frozen-lockfile` runs dependency lifecycle scripts, but only with the read-only token and no persisted credentials - acceptable under ADR-011 r6.
- Self-modification of the checks by a PR: R80-02.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `node --test ".github/scripts/test/*.test.mjs"` | PASS 34/34 | PASS 34/34 (main working tree at 54d3808 + handoff doc) |
| `pnpm lint` / `pnpm typecheck` / `pnpm test` / `pnpm build` | PASS (local) | not re-run locally; PASS in CI run 47482353575 |
| CI run 47482197738 | FAIL (expected, pr-body) | confirmed via `gh run view`: only `pr-body` failed, headSha 54d3808 |
| CI run 47482353575 | PASS | confirmed via `gh run view`: 9/9 success, headSha 54d3808 |
| Stubbed-API run of `commit-hygiene.mjs` (reviewer only) | - | PASS: exit 1 on Claude trailer, exit 0 on clean commit |
- Coverage and quality: the pure functions (`checkCommits`, `checkTitle`, `checkBody`) are well covered, including negative cases (bot, web-flow, unlinked email, other author, HTML-comment-only `Closes`, glued keyword, upper-case word). The commitlint test runs the real config. No `.skip`/`.only`; no secrets in fixtures (token in the reviewer stub was a placeholder).
- Missing tests: `fetchCommits` pagination and the 250-commit limit message, and the `main()` exit codes of both scripts, are not unit-tested (handoff states this). Low value given the reviewer's stub run; optional.

## 9. Unverified items
- Live negative PRs for AC1 and AC2 (a real PR with a `Co-Authored-By: Claude` trailer and with an `updated stuff` commit) were not opened. Evidence above is equivalent but not literal; a throwaway draft PR before the lead adds the checks to the ruleset would verify it.
- actionlint / zizmor were not run (not installed); the reviewer checked permissions, triggers and expression use by reading the workflow.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` were not re-run locally; CI run 47482353575 is the evidence.
- Commit hygiene of this PR: both commits authored and committed by Dulmina03; no `Co-Authored-By`, "Generated with" or `Claude-Session` lines; both are Conventional with `Refs #80`.
