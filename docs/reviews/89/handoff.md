# Review Handoff - #89 ci(platform): add codeowners, pr template and issue forms

## 1. Phase
- Ticket: #89 / T-P-013 - ci(platform): add lead-only CODEOWNERS, labels and PR template
- Module: platform (shared infra, lead path `.github/`; reviewer: lead)
- Developer: Dulmina03
- Development tool: Claude Code (Opus 5.5)
- Date: 2026-12-05

## 2. Objective
Make GitHub require the right review on every PR: module owner (or backup) on module folders, the lead on lead paths (ADR-030 rule 5), plus the PR template and issue forms.

## 3. Implemented
- `.github/CODEOWNERS`: the 10 module folders (api + web, real folder names) go to owner + backups from ADR-030 r5.1; lead paths from r5.3 and the root config files go to `@Trishan0`, listed last so they win.
- `.github/pull_request_template.md`: copied word for word from `06-AI-Dev-Kit/PR-Template.md` (between the `---8<---` lines).
- `.github/ISSUE_TEMPLATE/`: `config.yml` (blank issues off), `ticket.yml`, `bug.yml`, `decision.yml` with the fields in Repository-Scaffold-Spec b.2.
- Label `lead-review` already existed on the repository; nothing to create.
- No owners workflow (ADR-030 r5.5).

## 4. Changed files
```
A	.github/CODEOWNERS
A	.github/ISSUE_TEMPLATE/bug.yml
A	.github/ISSUE_TEMPLATE/config.yml
A	.github/ISSUE_TEMPLATE/decision.yml
A	.github/ISSUE_TEMPLATE/ticket.yml
A	.github/pull_request_template.md
A	docs/reviews/89/handoff.md
```

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-030-git-workflow-main-only.md - rule 5.1 (owner + backup table), 5.2, 5.3 (lead paths, `lead-review`), 5.5 (no owners workflow)
- docs/predev/01-Decisions/ADR/ADR-011-ci-images-compose-contract-rule.md - rule 7 (ruleset: Code Owner review), rule 9 (amended: lead review on contracts)
- docs/predev/06-AI-Dev-Kit/Repository-Scaffold-Spec.md - b.2 CODEOWNERS and ISSUE_TEMPLATE
- docs/predev/06-AI-Dev-Kit/PR-Template.md
- docs/predev/06-AI-Dev-Kit/GitHub-Setup-Checklist.md - section 8
- Not approved / open: see section 8 (scope decision by the developer)

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| A test PR touching `/packages/contracts/` requests the lead and cannot merge without the lead's approval | Not verified yet | CODEOWNERS line `/packages/contracts/ @Trishan0`. Needs a live test PR after merge (CODEOWNERS is read from the base branch) and the ruleset's "Require review from Code Owners" on. |
| A PR touching only a module feature folder merges with any one non-author approval | Changed (developer decision) | Following ADR-030 r5.1 instead: a module-folder PR needs the module owner or a listed backup. See section 8. |
| No custom owners workflow exists | Met | `ls .github/workflows` = `ci.yml` only; no `owners.yml` / `module-owners.yml`. |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `python3 -c "yaml.safe_load(...)"` on `ISSUE_TEMPLATE/*.yml` | issue forms parse | PASS | local |
| `npx prettier --check .github` | formatting | PASS | local |
| `pnpm lint` | all workspaces + root prettier | PASS | local |
| `pnpm typecheck` | all workspaces | PASS | local |
| `gh api repos/intelli-collective/ChainOps/codeowners/errors?ref=89-lead-codeowners-pr-templates` | CODEOWNERS syntax and unknown users | PASS | `{"errors":[]}`, all 6 users and every path accepted |
- Coverage: not applicable (config files only)
- Not run, and why: live test PRs for AC 1 and AC 2 (CODEOWNERS only takes effect once on `main`)

## 8. Known limitations and unfinished items
- **Scope change (developer decision, 5 Dec):** the ticket says "lead paths only" and AC 2 says a module PR merges with any one approval. ADR-030 r5.1 (amended 4 Dec) and Scaffold-Spec b.2 say module folders need the owner or a backup. The developer chose ADR-030. The lead should confirm and update the ticket text.
- ASSUMPTION: "root config files" (r5.3) = the root files listed in CODEOWNERS (`package.json`, lockfile, `tsconfig.json`, `turbo.json`, lint/format/commit configs, `.husky/`, dotfiles, `.env.example`). If the lead wants fewer, remove lines; nothing else changes.
- ASSUMPTION: `/infra/` and `/docker/` are not in r5.3, so they have no code owner (any one approval). Add them if the lead wants.
- OPEN: "shared-table schemas" (r5.3) have no fixed path yet; add a line when their files exist.
- OPEN: the PR template (copied verbatim) still says contract PRs need "approvals from every owner in the file headers" (old ADR-011 r9). ADR-030 r5.3 now says lead approval + tag the provider and consumer owners. The fix belongs in `docs/predev/06-AI-Dev-Kit/PR-Template.md` first (lead path); then re-copy.
- The `decision` label in GitHub-Setup-Checklist §4 does not exist on the repository, so `decision.yml` sets no label.
- Every member needs Write access to count as a Code Owner (Setup-Checklist §8), and the ruleset must have "Require review from Code Owners" on. Both are repository settings, not code.
- The ticket's suggested title (`add lead-only CODEOWNERS, labels and PR template`) fails commitlint `subject-case` and no longer fits the scope; the PR uses `ci(platform): add codeowners, pr template and issue forms`.

## 9. Git
- Base branch: main
- Base commit SHA: 169ec0f092208a33a1a43ce5458e0a305e5d45eb
- Implementation branch: 89-lead-codeowners-pr-templates
- Reviewed implementation commit SHA: 045af89ccda4c95200c26e7a1ba97b7caee56756
- Pushed to origin: yes
- Working tree at handoff: clean
- PR: https://github.com/intelli-collective/ChainOps/pull/319

## 10. Instructions for Claude's review
- Review range: `169ec0f...045af89`
- Focus first on: CODEOWNERS paths vs real folders and ADR-030 r5.1/r5.3 (order: later lines win); issue forms vs Scaffold-Spec b.2
- Security surfaces touched: CI / supply chain (review routing for `.github/` and security paths)
- Documentation consistency check needed: yes - ticket vs ADR-030 r5.1; PR-Template vs ADR-030 r5.3
- Commands to re-run: `gh api repos/intelli-collective/ChainOps/codeowners/errors?ref=89-lead-codeowners-pr-templates`
- Out of scope, don't review: ruleset settings, member access

## Fix round 1
- Previous reviewed SHA: 045af89ccda4c95200c26e7a1ba97b7caee56756
- New reviewed SHA: 19afbbd6a2eb111a7680aceda36192b06eab10ac
- Base unchanged: 169ec0f092208a33a1a43ce5458e0a305e5d45eb (fixups autosquashed, so both commit SHAs changed). Delta: `git range-diff 169ec0f...045af89 169ec0f...19afbbd`

| Finding | Change | Files | Evidence |
|---|---|---|---|
| R89-01 | Lead block adds `/packages/config/`, `/packages/api-client/`, `/apps/api/*`, `/apps/api/src/*`, `/apps/api/db/*`, `/apps/web/src/lib/`, `/infra/`, `/docker/` (AGENTS.md section 2). A trailing `/*` matches direct files only (GitHub CODEOWNERS docs), so `modules/` keeps its owners. Replaces the section 8 ASSUMPTION that `/infra/` and `/docker/` have no owner. | `.github/CODEOWNERS` | `codeowners/errors` = `{"errors":[]}` |
| R89-02 | `AGENTS.md` / `CLAUDE.md` unanchored, so module agent files also need the lead (AGENTS.md section 6.10) | `.github/CODEOWNERS` | same |
| R89-03 | Not fixed: the source is `docs/predev/06-AI-Dev-Kit/PR-Template.md` (lead path); lead follow-up | - | - |
| R89-04 | `contact_links` to SECURITY.md | `.github/ISSUE_TEMPLATE/config.yml` | YAML parses |
