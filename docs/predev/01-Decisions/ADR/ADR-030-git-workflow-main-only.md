# ADR-030 — Git workflow v2: main only, a ticket per branch, conventional commits, review by anyone, lead on risky paths

Status: **Accepted (owner, 2026-12-04).** Supersedes the Git workflow in master prompt §1.3 (team decision 2 Dec) and amends ADR-001 rules 10–12, ADR-004 rule 5, ADR-011 (Context, rules 1, 3, 4, 5, 7, 9, 12), Database-Conventions DB-31 and Local-Setup-and-CI-Outline. Those texts were edited in place, so agents never read the old flow.

Terms used here:
- **Ticket**: one GitHub issue on the GitHub Projects board. One ticket = one branch = one PR.
- **Conventional Commits**: the commit-message format `<type>(<scope>): <description>` (spec v1.0.0).
- **Rebase and merge**: GitHub's merge method that replays every commit of the PR on top of `main`, with no merge commit, so `main` stays a straight line.
- **Module owner**: the member who owns M1…M5 (master prompt §1.3); `platform` work is owned by the team lead (M1 owner).

## Context
- Owner instruction, 4 Dec 2026: no `dev` branch; branch from `main` for every ticket; PR to `main`; `main` is never pushed to directly (already set in GitHub); the module owner reviews every ticket of their module even when someone else did it; proper commits in Conventional Commits format, several per branch when useful; AI tools are **never** commit co-authors, the GitHub account owner is the only author.
- Owner answer, 4 Dec 2026: merge method = **Rebase and merge** (keeps every conventional commit on `main`).
- Repository check, 4 Dec 2026: `main` is the default branch of `intelli-collective/ChainOps`; ~30 old remote branches (old version) exist, including `dev` and `dev-interim`.
- Claude Code docs (code.claude.com/docs/en/settings-reference, checked 4 Dec 2026): `attribution.commit` defaults to a `Co-Authored-By: <model> <noreply@anthropic.com>` trailer and is hidden with `""`; `attribution.pr` defaults to a "Generated with Claude Code" line, hidden with `""`; `attribution.sessionUrl` (default `true`) adds a `Claude-Session` trailer in cloud sessions, hidden with `false`. `includeCoAuthoredBy` is deprecated.
- npm registry (checked 4 Dec 2026): `@commitlint/cli` 21.3.0, `@commitlint/config-conventional` 21.3.0, husky 9.1.7.

## Decision

### 1. Branches
1.1 `main` is the only long-lived branch and the default branch. There is **no `dev` branch**.
1.2 Before the scaffold commit, the owner deletes every remote branch except `main` (they belong to the old version). Optional: push a tag `archive/<branch>` for any branch worth keeping.
1.3 One short-lived branch per ticket, created from the **latest `main`**, from the issue page (Development → Create a branch). Format **`<issue-no>-<short-slug>`**: issue number first, then 3–5 lowercase words joined by hyphens, e.g. `123-verify-webhook-signatures` (shorten GitHub's suggestion if it is long). No prefixes (finalized 4 Dec 2026).
✅ `git switch main && git pull --ff-only && git switch -c 123-verify-webhook-signatures`
❌ `git switch -c feature/webhooks dev`

### 2. Commits
2.1 Every commit follows Conventional Commits: `<type>(<scope>): <description>`, imperative, lower case, no full stop, ≤ 72 characters.
   - Types: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `ci`, `build`, `perf`, `style`, `revert`.
   - Scopes: `m1`…`m5`, `platform`, `contracts`, `web`, `db`, `infra`, `docs`, `deps`.
   - Breaking change: `!` after the scope and a `BREAKING CHANGE:` footer. A breaking change to `packages/contracts` also needs the lead's approval and the provider + consumer owners' agreement in the PR (rule 5).
   - Footer `Refs #<n>` on every commit (the ticket number).
2.2 Commit when a coherent step is done and the code builds: e.g. table + migration, service + unit tests, controller + integration test, UI screen. Not one commit per branch, not one commit per file save.
2.3 Each commit must pass `pnpm lint` and `pnpm typecheck` (pre-commit hook runs them on staged files).
2.4 Fix-ups during review: `git commit --fixup <sha>`, then before re-requesting review `GIT_SEQUENCE_EDITOR=: git rebase -i --autosquash origin/main` (non-interactive, safe for agents). No `wip`, `fix typo`, `address review` commits reach `main`.
✅
```
feat(m1): verify webhook signature on raw body

Compare HMAC-SHA256 with X-Hub-Signature-256 using timingSafeEqual
before any JSON is parsed (ADR-018 rule 2).

Refs #123
```
❌ `updated stuff` · `WIP` · `feat: webhook + runs + ui + tests` (one giant commit)

### 3. Authorship (no AI co-authors)
3.1 Every commit is authored **and** committed by the developer's own identity (the GitHub account that opens the PR). (amended 2026-12-06, #343: a lead or reviewer may add commits, such as review documents, to a ticket branch under their own identity; never an AI tool or bot. Rule 3.3 has one `web-flow` committer exception.) `git config user.email` = that account's verified email or its `…@users.noreply.github.com` address.
3.2 No AI attribution anywhere: no `Co-Authored-By:` trailer naming an AI tool or an AI vendor address, no "Generated with …" lines, no session links, in commits or PR descriptions. Human pair-programming co-authors are allowed.
3.3 Enforcement:
   - `.claude/settings.json` (committed) contains `"attribution": { "commit": "", "pr": "", "sessionUrl": false }`.
   - Root `AGENTS.md` (read by Codex) and `CLAUDE.md` state rule 3.2.
   - Agents commit from the developer's own clone (Claude Code CLI / IDE, Codex CLI / IDE). A cloud agent may be used only if its commits show the developer as author; otherwise the developer re-commits locally.
   - Required CI check `commit-hygiene` fails if any PR commit has an author or committer that is a bot, GitHub's `web-flow` or an email not linked to a GitHub account (amended 2026-12-06, #343: it no longer requires the PR author), or a trailer matching `(?i)co-authored-by:.*(claude|anthropic|codex|openai|chatgpt|copilot|cursor|gemini|bot)`, or a `Claude-Session:` trailer.
   - **Branch update exception (#378).** GitHub's **Update branch** merge may use `web-flow` as the committer if GitHub verifies the signature and the author is a linked human account. The subject must match GitHub's merge of `main` into the PR's head branch, the first parent must be a PR commit, and the second parent must be the PR base commit or an ancestor of it on `main`. This exception applies only to two-parent merges. The trailer checks still apply.

### 4. Pull requests
4.1 Every PR targets `main`. Title = `<type>(<scope>): <description>` (same format as commits). Body uses the PR template and contains `Closes #<n>` for final delivery (auto-closes the ticket on merge because `main` is the default branch) or `Refs #<n>` for an approved partial delivery (the ticket stays open). (amended 2026-12-14, #469: owner-reported verbal authorization from the lead, recorded at https://github.com/intelli-collective/ChainOps/pull/465#issuecomment-7703637766; aligns with `07-Development-Plan/redesign-2026-12/ChainOps-Working-Plan.md` §4 and Definition of Done A22–A23.) A partial-delivery body states the scope delivered, the remaining acceptance criteria, outstanding dependencies, the lead approval where required and the follow-up work. A passing `pr-body` check is traceability only: it is not acceptance or authorization to integrate; every approval, check, test run and sign-off still applies.
4.2 One ticket per PR. A PR larger than ~600 changed lines (excluding generated files, lockfile and snapshots) should have been split; the reviewer may ask for that.
4.3 Open a **draft** PR after the first commit, so CI runs early; mark it ready when the Definition of Done is met.

### 5. Review: the module owner reviews every PR of their module; the lead reviews lead paths (amended again 4 Dec 2026, owner)
5.1 Anyone may write any ticket. The **module owner** is responsible for their module and must approve every PR that changes it (enforced by CODEOWNERS + "require review from Code Owners").
| Module | Owner (required reviewer) | Backup |
|---|---|---|
| M1 | @Trishan0 (lead) | @kaveesha-neth, @Dulmina03, @achinthailusha |
| M2 | @Dulmina03 | @Trishan0 |
| M3 | @achinthailusha | @Trishan0 |
| M4 | @kaveesha-neth | @Trishan0 |
| M5 | @Fazreen11 | @Trishan0 |

5.2 If the author is the owner, or the owner is away, a **backup** approves (CODEOWNERS accepts any one listed owner). A PR touching two modules needs an approval for each.
5.3 **Lead paths** (owner `@Trishan0`): `/docs/predev/`, `/packages/contracts/`, `/apps/api/db/migrations/` and shared-table schemas, `/apps/api/src/platform/` (auth, permissions, config/secrets), `/.github/`, `/AGENTS.md`, `/CLAUDE.md`, `/.agents/`, `/.claude/`, root config files. Security code inside a module (signer, sandbox spec, webhooks) needs the module owner **and** the `lead-review` label (the lead reviews it too). Contract PRs tag the provider and consumer owners.
5.4 Review turnaround target: 4 working hours; checklist in `06-AI-Dev-Kit/PR-Template.md`. When opening a PR: `gh pr create --reviewer <owner>`.
5.5 No custom owners workflow (`module-owner-approved`, `owners.yml`, `module-owners.yml` stay removed): GitHub's Code Owner rule does the enforcement.
5.6 (added 2026-12-12, #413, W-01: lead decision of 11 Dec, `07-Development-Plan/redesign-2026-12/ChainOps-Working-Plan.md` §1) **Test run and module sign-off.** Besides the approvals of 5.1–5.3, which do not change: a ticket is done only after someone who is not the author has run its test steps and recorded the result (Definition of Done A19). Modules TM0…TM19 are signed off in order on their gate issues by someone who did not build them, on `main` (Definition of Done §B). A ticket that absorbs several issues may take more than one PR. Every ticket ends in a visible result a person can test (screen, API and data together); enablers are listed in the working plan §1 (added 2026-12-12).

### 6. Merging
6.1 Repository settings: **Rebase and merge only** (squash merge and merge commits disabled); "Automatically delete head branches" on.
6.2 Ruleset on `main` (no bypass, admins included): require a PR; 1 approval; Code Owner review; dismiss stale approvals on new commits; require conversation resolution; required checks (rule 7); require branches to be up to date; **require linear history**; block force pushes and deletion.
6.3 Who merges: the PR author, once approved and green. When the ticket branch falls behind, the author can rebase locally (`git fetch && git rebase origin/main && git push --force-with-lease`) or use GitHub's **Update branch** merge under rule 3.3. Force-push is allowed on ticket branches only. The PR still lands on `main` using **Rebase and merge**.
6.4 Migrations: "one migration PR merged at a time" (ADR-004 rule 5) now rebases on `main`.

### 7. CI on `main`
7.1 `ci.yml` on every PR to `main`: `install`, then `lint`, `typecheck`, `test-unit`, `test-integration`, `migrations-check`, `openapi-drift`, `commitlint` (every commit in the PR, `@commitlint/config-conventional` + the scope list of rule 2.1), `commit-hygiene` (rule 3.3), `pr-title`, `pr-body`, `build`.
7.2 (Removed 2026-12-04: no owners workflow; review is enforced by the ruleset + CODEOWNERS, rule 5.)
7.3 `e2e.yml`: Playwright on the Compose stack, on every PR to `main` and nightly on `main`. (amended 2026-12-12, #413) Its smoke e2e becomes a **required** check when S-04 (#297) changes the ruleset, no longer from Sprint 3.
7.4 `images.yml` on push to `main` and on tags `v*`: multi-arch images, tags `main-<shortsha>`, `main`, `vX.Y.Z`.
7.5 Required checks on `main`: all jobs of 7.1, plus smoke `e2e` once S-04 (#297) lands (amended 2026-12-12, #413).
7.6 Milestone tags: `v0.1.0` = core flow end to end, the demo on 21 Dec 2026 (amended 2026-12-12, #413; was 17 Dec). Release DoD: Definition of Done §C.

## Options considered
- Keep `dev` + `main` (master prompt §1.3): rejected by the owner (4 Dec).
- Squash merge: one clean commit per PR, but it discards the conventional commits the owner wants on `main`. Merge commits: keep commits but add a merge commit per PR and a non-linear history. Rebase and merge chosen (owner, 4 Dec).
- CODEOWNERS only for "module owner must review": GitHub accepts **any one** listed code owner, and an author can't approve their own PR, so CODEOWNERS alone can't express rule 5.2; hence the extra required check (same pattern as ADR-011 rule 9).

## Consequences
- Positive: `main` history reads as a list of small, typed, revertable commits; module owners see every change to their module; no attribution noise.
- Negative: ticket branches must sync when `main` moves ("require up to date"). With 5 parallel lanes this is frequent; keep tickets small. If it becomes painful, enable GitHub merge queue (rebase method) later.
- Negative: without a `dev` buffer, `main` must stay green. Mitigation: required checks, small tickets, feature flags for unfinished screens (hide routes until their ticket set is done).
- Follow-ups (ticket IDs from `07-Development-Plan/tickets.json`): **T-P-000** (branch cleanup + ruleset), **T-P-001** (workspace, hooks, commitlint, root files), **T-P-003** (CI incl. `commitlint`, `commit-hygiene`), **T-P-013** (`module-owner-approved`, CODEOWNERS, templates).

## Security notes
- No workflow checks out PR code under `pull_request_target` (ADR-011 rule 6). `commit-hygiene` read PR metadata only.
- Branch protection has no bypass, so a leaked maintainer token can't push to `main` silently.

## Verification
- T-P-000: a direct `git push origin main` is rejected; squash and merge-commit buttons are absent.
- T-P-003 / T-P-013: a test PR with a `Co-Authored-By: Claude …` trailer fails `commit-hygiene`; a PR touching `/packages/contracts/` cannot merge without the lead's approval; a message `updated stuff` fails `commitlint`.

## Sources
- Owner instructions and answers, chat of 4 Dec 2026.
- Claude Code settings reference, `attribution` entries — https://code.claude.com/docs/en/settings-reference (checked 2026-12-04).
- Conventional Commits 1.0.0 — https://www.conventionalcommits.org/en/v1.0.0/ (stable spec).
- npm registry: `@commitlint/cli` 21.3.0, `@commitlint/config-conventional` 21.3.0, `husky` 9.1.7 (checked 2026-12-04).
- GitHub fact on code-owner approvals: quoted in ADR-011 Context.
