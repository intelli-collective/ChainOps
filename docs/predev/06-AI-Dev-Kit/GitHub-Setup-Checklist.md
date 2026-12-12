# GitHub Setup Checklist (owner, ticket T-P-000)

**Purpose:** step-by-step list for the repository owner to prepare `intelli-collective/ChainOps` before the first scaffold PR on Sat 5 Dec 2026.
**Read with:** ADR-030 (Git workflow), ADR-011 (CI, ruleset), ADR-001 rule 12 (CODEOWNERS), `Repository-Scaffold-Spec.md`.
Labels: **DECIDED** (cited) · **PROPOSED** · **ASSUMPTION** (GitHub UI names may differ slightly; the setting meant is clear from the rule).

Tick each box. Do steps 1–6 before T-P-001; step 7 after T-P-003.

## 1. Delete old branches (DECIDED, ADR-030 rule 1.2)
- [ ] Optional: archive any branch worth keeping as a tag `archive/<branch>` (command in Repository-Scaffold-Spec a.1).
- [ ] Delete every remote branch except `main` (Branches page → delete, or `git push origin --delete <branch>`).
- [ ] Check: only `main` is left. `main` is the default branch.

## 2. Repository settings (DECIDED, ADR-030 rule 6.1)
- [ ] Settings → General → Pull Requests: **Allow rebase merging = on**; **Allow merge commits = off**; **Allow squash merging = off**.
- [ ] **Automatically delete head branches = on**.
- [ ] "Always suggest updating pull request branches" = on (PROPOSED; helps "require up to date").
- [ ] Features: Issues on; Projects on; Wiki off (PROPOSED: docs live in `docs/`).
- [ ] Security: Dependabot security updates on (ADR-001 rule 3); secret scanning + push protection on (free for public repos, R-28); private vulnerability reporting on (PROPOSED, for `SECURITY.md`).
- [ ] Actions → General: workflow permissions = **read** by default (ADR-011 rule 6); "Allow GitHub Actions to create and approve pull requests" = off.

## 3. Ruleset on `main` (DECIDED, ADR-030 rule 6.2, ADR-011 rule 7)
Settings → Rules → Rulesets → New branch ruleset, target `main`, enforcement **Active**, **bypass list empty** (admins included).
- [ ] Restrict deletions.
- [ ] Block force pushes.
- [ ] Require linear history.
- [ ] Require a pull request before merging: 1 approval; **dismiss stale approvals when new commits are pushed**; **require review from Code Owners**; **require conversation resolution**; allowed merge method: **Rebase** only (ASSUMPTION: rulesets offer this option; the repository setting in step 2 enforces it anyway).
- [ ] Require status checks to pass + **require branches to be up to date** — checks are added in step 7.
- [ ] Verify: `git push origin main` from a clone is rejected (ADR-030 Verification).

## 4. Labels (PROPOSED names; module labels DECIDED by ADR-030 rule 5.1)
Delete GitHub's default labels you will not use, then create:
- [ ] Module (exactly one per ticket): `m1`, `m2`, `m3`, `m4`, `m5`, `platform`.
- [ ] Type (matches commit types): `type:feat`, `type:fix`, `type:refactor`, `type:test`, `type:docs`, `type:chore`, `type:ci`.
- [ ] Flow: `core` (on the v0.1.0 core flow), `blocked`, `spike`, `decision` (needs a deferred decision first).
- [ ] Size: `size:S` (≤ 2 h), `size:M` (≤ ½ day), `size:L` (≤ 1 day; split if bigger) — same as `07-Development-Plan` (one agent session + review).
- [ ] Sprint: `sprint:0`, `sprint:1`, `sprint:2`, `sprint:3`, `sprint:4`.

> **Do not run** `docs/predev/07-Development-Plan/scripts/create-github-issues.mjs` any more. It created the 4 Dec issues; the issues were rewritten for the demo plan on 12 Dec, and the script still works from the old `tickets.json` (old labels, sprints and any missing ticket).

## 5. Milestones (all dates PROPOSED; owner timeline of 4 Dec)
| Milestone | Dates | Goal |
|---|---|---|
| [ ] Sprint 0 | Sat 5 – Sun 6 Dec | Repo cleanup, scaffold, contracts package, CI, first spikes |
| [ ] Sprint 1 | Mon 7 – Thu 10 Dec | Scaffold + CI done; Sprint-1 spikes done; auth/org/project, webhook → run, stand-ins for all facades |
| [ ] Sprint 2 → `v0.1.0` | Fri 11 – Thu 17 Dec | Core flow end to end on localhost (replaced 12 Dec: `v0.1.0` is the 21 Dec demo, milestone "v0.1.0 — Demo (21 Dec)", Definition-of-Done §C) |
| [ ] Sprint 3 | Fri 18 – Thu 24 Dec | Secondary screens, VPS hosting, e2e required |
| [ ] Sprint 4 | Fri 25 – Thu 31 Dec | Polish, hardening, coverage |
Set each milestone's due date to its last day.

## 6. GitHub Projects board
New project (Board layout) "ChainOps MVP", linked to the repository.
- [ ] Field **Status** (single select): `Todo`, `In Progress`, `Blocked`, `In Review`, `Done`.
- [ ] Field **Module**: `M1`, `M2`, `M3`, `M4`, `M5`, `platform`.
- [ ] Field **Sprint**: `S0`…`S4` (single select or iteration).
- [ ] Field **Size**: `S`, `M`, `L`.
- [ ] Field **Wave** (single select `W1`…`W5`, PROPOSED: order of work inside a sprint from the backlog).
- [ ] Field **Core**: `Yes` / `No`.
- [ ] Built-in workflows (ASSUMPTION on names): auto-add issues from this repository → `Todo`; item closed → `Done`; pull request merged → `Done`.
- [ ] Views: board by Status (filter current sprint); table grouped by Module; "Core flow" view filtered `Core = Yes`.

## 7. After T-P-003 (CI) has run once on a PR
Add these **required checks** to the ruleset (DECIDED names, ADR-030 rule 7.5):
- [ ] `install`, `lint`, `typecheck`, `test-unit`, `test-integration`, `migrations-check`, `openapi-drift`, `commitlint`, `commit-hygiene`, `pr-title`, `pr-body`, `build`.
- [ ] `e2e` (the smoke test in `e2e.yml`; required with S-04, #297).
- [ ] Keep `install` in the list: GitHub says a job skipped because a needed job failed may not block merging.
- [ ] Do not add `contract-names`: it is advisory.
- [ ] Verify (ADR-030): a PR with a `Co-Authored-By: Claude …` trailer fails `commit-hygiene`; a PR touching `/packages/contracts/` waits for the lead's approval; a commit `updated stuff` fails `commitlint`.

## 8. CODEOWNERS and owners (ADR-030 rule 5)
| Module | Owner (required reviewer) | Backup |
|---|---|---|
| M1 | @Trishan0 (lead) | @kaveesha-neth, @Dulmina03, @achinthailusha |
| M2 | @Dulmina03 | @Trishan0 |
| M3 | @achinthailusha | @Trishan0 |
| M4 | @kaveesha-neth | @Trishan0 |
| M5 | @Fazreen11 | @Trishan0 |

- [ ] Every member has **Write** access (needed to count as Code Owner).
- [ ] Label `lead-review` exists.
- [ ] Check: a PR touching `apps/api/src/modules/m3-*` requests @achinthailusha (+ @Trishan0) and cannot merge without one of them; a PR touching `/packages/contracts/` requests @Trishan0.

## 9. Secrets for CI
- [ ] None to add. Workflows use the built-in `GITHUB_TOKEN` only (`contents: read` by default; `packages: write` only in `images.yml`).
- [ ] Never add RPC URLs, deployer keys or GitHub App keys as repository secrets: CI tests use `hardhat-node` only (TST-12).

## 10. Each member: git identity and agent attribution off (DECIDED, ADR-030 rule 3)
- [ ] GitHub → Settings → Emails: note your `<id>+<username>@users.noreply.github.com` address (or use a verified email).
- [ ] In your clone: `git config user.name "<Your Name>"` and `git config user.email "<id>+<username>@users.noreply.github.com"`.
- [ ] `corepack enable && pnpm install` (installs husky hooks). Never commit with `--no-verify`.
- [ ] **Claude Code:** start it at the repository root and run `/status` → `Setting sources` lists project settings (the committed `.claude/settings.json` sets `attribution.commit = ""`, `attribution.pr = ""`, `attribution.sessionUrl = false`; checked 4 Dec 2026, code.claude.com settings docs). Optional belt-and-braces: put the same `attribution` block in `~/.claude/settings.json`.
- [ ] **Codex:** ASSUMPTION — Codex CLI/IDE commits with your local git identity and adds no co-author trailer by default (not verified against an official source on 4 Dec). Check after the first agent commit: `git log -1 --format='%an <%ae>%n%cn <%ce>%n%b'` shows only you and no trailer. If not, amend before pushing.
- [ ] Cloud agents (Codex cloud, Claude Code on the web): use only if the commits show you as author and committer; otherwise re-commit locally (ADR-030 rule 3.3).
