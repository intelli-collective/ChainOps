# Claude Review - #89 ci(platform): add lead-only CODEOWNERS, labels and PR template

## 1. Phase and reviewed revision
- Handoff: docs/reviews/89/handoff.md
- Module / developer / tool: platform / Dulmina03 / Claude Code (Opus 5.5)
- Review range: 169ec0f092208a33a1a43ce5458e0a305e5d45eb...045af89ccda4c95200c26e7a1ba97b7caee56756 (branch 89-lead-codeowners-pr-templates, PR https://github.com/intelli-collective/ChainOps/pull/319)
- Revision check: handoff matches the code (merge-base = stated base; 6 changed files match; after the reviewed SHA only `docs/reviews/89/handoff.md` changed)
- Reviewer: Claude (Opus 5.5), 2026-12-05
- Skills applied: code-review + documentation-consistency (security-deployment-review limited to review routing of security paths)

## 2. Overall decision
**FAIL** - the files are correct, but AC 1 can only be verified after merge and AC 2 was deliberately not met (ADR-030 r5.1 chosen over the ticket). Both need the lead's sign-off; there is no code defect to fix.
Blocking items: AC 1 (Not verified), AC 2 (Not met as written; needs the lead to accept the change). R89-01 should be fixed or accepted before merge.

## 3. Critical findings
None.

## 4. High findings
None.

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R89-01 | Medium | .github/CODEOWNERS:21-48 | Shared files that enforce security rules have no code owner, so any one approval merges a change to them: `packages/config/eslint.boundaries.js` (module boundary rule R3 and the signer import ban R8), `packages/config/commitlint-refs.js`, `apps/api/src/app.module.ts` / `worker.module.ts` (which process gets which module; the signer is meant to be worker-only, ADR-017 r1), `apps/api/Dockerfile`, `apps/api/db/bootstrap-schema.ts`, `apps/api/drizzle.config.ts`. ADR-030 r5.3 says "root config files", but the real lint rules live in `packages/config` (root `eslint.config.js` only imports them). AGENTS.md §2 lists `packages/*` as platform owned by the lead. | Add `/packages/config/`, `/packages/api-client/`, `/apps/api/*` (top-level files) or the files named here, `/apps/api/src/*.ts`, `/apps/api/db/` and `/apps/web/src/lib/` to the lead block, or have the lead accept the gap in writing. | CONFIRMED (`git ls-files` shows these paths match no CODEOWNERS line) | Open |
| R89-02 | Low | .github/CODEOWNERS:26-27 | `/AGENTS.md` and `/CLAUDE.md` are anchored at the root, so the module `AGENTS.md`/`CLAUDE.md` files under `apps/web/src/features/m*/` go to the module owner only. AGENTS.md §6.10 says "agent files" need the lead; ADR-030 r5.3 lists only the root ones. | Ask the lead. If they want them, add `AGENTS.md` and `CLAUDE.md` (no leading slash, so they match at any depth) to the lead block. | CONFIRMED | Open |
| R89-03 | Low | .github/pull_request_template.md:24-29 | "Approvals needed from every owner in the file headers" repeats old ADR-011 r9; ADR-030 r5.3 (amended 4 Dec) says lead approval + tag the provider and consumer owners. Already OPEN in handoff §8. | Lead fixes `docs/predev/06-AI-Dev-Kit/PR-Template.md`, then re-copy (follow-up ticket). | CONFIRMED | Open (owner: lead) |
| R89-04 | Low | .github/ISSUE_TEMPLATE/config.yml:2 | Blank issues are off, but there is no `contact_links` entry pointing to SECURITY.md, so a reporter who skips the bug form's note may file a vulnerability in public. | Add `contact_links` with the private vulnerability reporting URL (once enabled, SECURITY.md OPEN item). | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| A test PR touching `/packages/contracts/` requests the lead and cannot merge without the lead's approval | Not verified yet | Not verified | `CODEOWNERS:22` routes it to @Trishan0; `gh api .../codeowners/errors?ref=89-lead-codeowners-pr-templates` = `{"errors":[]}` (syntax valid, every owner known and has write access). GitHub reads CODEOWNERS from the base branch, so a live check is only possible after merge; it also depends on the ruleset's "Require review from Code Owners". |
| A PR touching only a module feature folder merges with any one non-author approval | Changed (developer decision) | Not met (as written) | `CODEOWNERS:8-17` require the module owner or a listed backup, per ADR-030 r5.1 and Scaffold-Spec b.2. The ticket AC conflicts with the ADR (an ADR decision wins over a ticket); the lead must accept the change and update the ticket. |
| No custom owners workflow exists | Met | Met | `git show 045af89 --stat` + `.github/workflows/` = `ci.yml` only; no `owners.yml` / `module-owners.yml`. |
| ADR-030 r5.1 owner + backup table | - | Met | `CODEOWNERS:8-17` match the table exactly, real folder names, api + web. |
| ADR-030 r5.3 lead paths | - | Met (except the gaps in R89-01/R89-02) | `CODEOWNERS:21-48`; lead lines come after module lines; no path is in both blocks. |
| Scaffold-Spec b.2 issue forms | - | Met | `ticket.yml` has module, ACs, docs, depends on, size, sprint, core, DoD; `bug.yml` steps/expected/actual/module/logs with secrets removed; `decision.yml` question/options/constraints/`LATER-Mx-0xx`/needed by; `config.yml` blank issues off. |
| PR template copied from AI Dev Kit | - | Met | `diff <(awk '/^---8<---$/{f=!f;next}f' docs/predev/06-AI-Dev-Kit/PR-Template.md) .github/pull_request_template.md` = no difference. |
Not counted as requirements (proposals or open questions): label names in GitHub-Setup-Checklist §4 (PROPOSED); the missing `decision` label.

## 7. Security observations
- Surface: CI / supply chain and review routing. `/.github/` now needs the lead, which closes R80-02 (a PR could weaken its own CI scripts) once merged.
- Security code inside modules (signer, sandbox spec, webhooks) relies on the manual `lead-review` label, as ADR-030 r5.3 decides; GitHub does not enforce it. Not a finding (decided design).
- Gaps in routing for security-relevant shared files: R89-01.
- No secrets in the diff (checked all 6 files).

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| YAML parse of `ISSUE_TEMPLATE/*.yml` | PASS | not re-run (CI `lint` covers prettier on yml) |
| `pnpm lint` / `pnpm typecheck` | PASS | CI run 47485178627: PASS |
| `gh api .../codeowners/errors?ref=89-lead-codeowners-pr-templates` | PASS | PASS (`{"errors":[]}`) |
| CI (9 jobs) | - | PASS, run 47485178627 |
- Coverage and the quality of the tests: config-only change; GitHub's CODEOWNERS validator is the right check.
- Missing tests: live post-merge PRs for AC 1 and for a module-folder PR (Setup-Checklist §8 check).

## 9. Unverified items
- Issue forms render correctly in GitHub's UI (YAML parses; GitHub's form schema not validated locally). Verify: open "New issue" on the branch after merge.
- Ruleset has "Require review from Code Owners" on and no bypass (repository setting; not visible to this review).

## Review round 2 - 2026-12-05
- Previous reviewed SHA: 045af89ccda4c95200c26e7a1ba97b7caee56756; new reviewed SHA: 19afbbd6a2eb111a7680aceda36192b06eab10ac; delta reviewed: `git range-diff 169ec0f...045af89 169ec0f...19afbbd` (base unchanged)

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R89-01 | Open | Fixed and verified | Named files now match lead lines; `/apps/api/src/*` and `/apps/api/*` match direct files only, so `modules/m*` lines still apply (GitHub CODEOWNERS docs: `docs/*` does not match nested files). `codeowners/errors` = `{"errors":[]}`. |
| R89-02 | Open | Fixed and verified | `AGENTS.md` / `CLAUDE.md` without a leading slash match at any depth and come after the module lines. |
| R89-03 | Open | Not fixed (owner: lead, follow-up on the docs source) | - |
| R89-04 | Open | Fixed and verified | `config.yml` `contact_links` → SECURITY.md |

- New findings: none.
- Decision: **FAIL** - unchanged blockers are owner decisions, not code: AC 1 can only be verified after merge, and AC 2 (ticket) was replaced by ADR-030 r5.1. When @Trishan0 records acceptance of both on PR #319 (name + date), this becomes PASS WITH WARNINGS (R89-03 open, owner lead).
