# ChainOps skill library (ADR-031) — for humans; no tool loads this file

Finalized 4 Dec 2026. Six skills in the Agent Skills format (`SKILL.md` + optional `references/`). No scripts, no agents. Rules live in `AGENTS.md` and `docs/predev/`; the skills point to them instead of copying them.

| Skill | Use it for | Loads extra file (only when needed) |
|---|---|---|
| `chainops-implementation` | Building a ticket with tests; stop-and-ask; writing the review handoff | `references/review-handoff-template.md` |
| `chainops-testing` | Choosing and running tests; real results for the handoff; reviewer re-runs | — |
| `chainops-git-pr-workflow` | Branches, commits, PRs (ADR-030); Git facts for the handoff; no AI attribution | `references/ai-attribution.md` |
| `chainops-code-review` | **Claude's entry point** for ticket reviews and re-reviews | `references/phase-review-template.md` |
| `chainops-security-deployment-review` | Security part of a review — only when security surfaces A–K are touched | `references/security-invariants.md` (only touched sections) |
| `chainops-documentation-consistency` | Requirements check inside a review; standalone doc checks (lead) | — |

**Who does what (owner, 4 Dec):** implementation mainly in Antigravity (all), Codex (M4) and Claude B (M1); **Claude Code reviews**. The shared Claude account (M2/M3/M5) is spent on reviews and hard plans, not routine code.

**Phase = ticket.** One phase = one ticket = one branch = one PR, named by the GitHub issue number. Files: `docs/reviews/<issue>/handoff.md` (developer) and `docs/reviews/<issue>/review.md` (Claude; the developer commits it). Finding IDs: `R<issue>-NN`. Both files are committed on the ticket branch and merge with the PR (audit trail).

**Testable modules (DECIDED, lead, 11 Dec 2026; W-01 #413):** tickets come from `docs/predev/07-Development-Plan/redesign-2026-12/`; a non-author runs each ticket's test steps, and modules TM0–TM19 are signed off in order on their gate issues (Definition of Done §B). The skills say this where it matters; the rules stay in `AGENTS.md`.

**When it is required:** handoff + Claude review for size M/L tickets and any ticket touching lead paths or security surfaces. Size S tickets outside those: PR template only; Claude review optional. The human approval (ADR-030 rule 5) is always required; Claude's PASS never replaces it.

## The phase-review workflow

```
Developer tool (Antigravity / Codex / Claude B)        Claude Code
---------------------------------------------        -----------
chainops-implementation
  build -> chainops-testing -> chainops-git-pr-workflow (Git facts)
  -> docs/reviews/<issue>/handoff.md
  -> STOP ------------------------------------------> chainops-code-review
                                                        reads the handoff first
                                                        verifies the base...reviewed range
                                                        + security review (touched surfaces only)
                                                        + documentation consistency (listed docs only)
                                                        re-runs the selected tests
                                                      -> docs/reviews/<issue>/review.md
                                                         PASS | PASS WITH WARNINGS | FAIL
  fixes -> handoff "Fix round N" -------------------> re-review of the delta only
                                                      -> appends "Review round N"
```

**1. The handoff.** At the end of each ticket (= phase = PR, named by its issue number), the implementation tool writes `docs/reviews/<issue>/handoff.md` from the template. It is an index, not a copy of the work: phase and developer, tool, objective, what was implemented, changed file paths, approved document paths, acceptance-criteria status, the real test commands and results, limitations, the base branch and SHA, the branch and the reviewed SHA, the PR URL, and instructions for the reviewer. Missing values are written as `UNAVAILABLE - reason`. No source code, diffs or copied requirements. The code is committed first; the handoff goes in its own docs-only commit after the reviewed SHA.

**2. How Claude uses it.** `chainops-code-review` reads the handoff first. It checks that the stated SHAs and file list match `git`, then reads only the changed files, their direct dependencies and the listed documents. It brings in the security and consistency skills only for the surfaces and topics that were touched. It re-runs the commands the handoff selects, plus any high-risk PASS claims. It writes the report with stable finding IDs (`R<issue>-NN`). Critical and High findings block approval. PASS WITH WARNINGS never waives an unmet acceptance criterion.

**3. Fixes.** The developer appends a "Fix round N" to the handoff with the new reviewed SHA. Claude reviews only the delta (`git diff old..new`, or `git range-diff` after a rebase), re-checks each open finding and appends "Review round N". Earlier rounds are never rewritten.

**4. Committing.** Claude never commits. The developer commits the handoff and the review report on the phase branch and lists them in the PR.

## How tokens are saved
- Each tool reads only skill names and descriptions at startup. A full `SKILL.md` loads only when that skill is used, and templates and references only at the step that needs them.
- The handoff tells the reviewer exactly what to read: changed files, listed documents, selected commands. There is no repo-wide scan and no full ADR pack.
- Re-reviews cover only the delta since the last reviewed SHA.
- Security and consistency checks are limited to the touched surfaces and topics.
- None of this is allowed to cost completeness: if the handoff is incomplete or the revision doesn't match the code, the reviewer stops or fails the phase rather than guessing.

## Usage: keep it to one skill per task
- Implementing: `chainops-implementation`. It calls `chainops-testing` and the Git-facts section of `chainops-git-pr-workflow` at the end of the phase.
- Reviewing: start Claude Code with "Use chainops-code-review on <issue>". It brings in the other skills itself where they apply.
- Don't load several skills "just in case". Don't run parallel agents.

## Locations and synchronization
- `.agents/skills/<name>/` is the primary copy. Codex and Antigravity read it.
- `.claude/skills/<name>/` is the Claude Code copy. **It must be identical.**
- Edit the `.agents` copy first, then copy it across and confirm there are no differences:
  ```
  cp -r .agents/skills/chainops-* .claude/skills/
  diff -r -x SKILL-INVENTORY.md .agents/skills .claude/skills
  ```
  `diff` must print nothing. CI runs the same check (T-P-016).
- This inventory lives only in `.agents/skills/`. It is for humans; no tool loads it as a skill.

## Testing discovery (once per tool, from the repo root)
- **Claude Code** reads `.claude/skills/`: type `/chainops`, six appear; "Review #123" loads `chainops-code-review`.
- **Codex** reads `.agents/skills/`: `/skills` or `$chainops`. Restart Codex if a change doesn't show up.
- **Antigravity** reads `<workspace-root>/.agents/skills/`: open the repo root as workspace and ask "Which skills do you have?".
- **Trigger checks:** "Fix the failing webhook test in M1" → `chainops-implementation`; "Ticket #123 is done" → the tool writes the handoff and stops.

## Maintenance
- Keep each `SKILL.md` under about 110 lines and each description under about 450 characters. Detail belongs in `references/`.
- Changing a skill follows the normal PR flow; `.agents/` and `.claude/` are lead paths.
