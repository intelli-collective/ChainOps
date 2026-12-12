# Agent Workflow — AI-assisted development with Claude Code and Codex

**Purpose:** a practical playbook for five developers who each use Claude Code and/or OpenAI Codex from their own clone.
**Read with:** root `AGENTS.md`, `Definition-of-Done.md`, ADR-030 (Git workflow).
Labels: **DECIDED** (cited) · **PROPOSED** (team habit; confirm at the 5 Dec sync) · **ASSUMPTION**.

Terms: **Session** = one agent conversation. **Worktree** = a second working folder of the same clone on another branch (`git worktree`). **Stand-in** = a fake implementation of another module's facade used until the real one exists (TST-10).

## 1. One ticket per session (PROPOSED)
- Start a fresh session for each ticket. Old context from another ticket causes wrong edits.
- Start the agent at the **repository root** (Claude Code then loads root `CLAUDE.md` → `AGENTS.md`, and `.claude/settings.json`). For Codex, also tell it to read the module `AGENTS.md` (Codex loads nested files only on the path from the root to the folder it was started in; checked 4 Dec 2026).
- If a session drifts (wrong files, repeated mistakes), stop, write down what is done, and start a new session with the prompt below.

## 2. Ticket prompt template (paste-ready)

```text
Ticket #<n> — <title>   (module: <mX>, size: <S|M|L>)
Branch: <n>-<slug> (already created from latest main)

Goal: <one sentence from the ticket>.
Acceptance criteria: <AC IDs, e.g. AC-M4.4.F02-01, -02>.

Read first (only these):
- AGENTS.md and apps/api/src/modules/<mX>/AGENTS.md
- docs/predev/<file 1>, docs/predev/<file 2>   (from the ticket's "docs to read")
- docs/requirements/02-Modules/<Module folder>/<feature file>

Rules: names only from the Rule-0 files; other modules only via public/ facades;
no contract or shared-table change (stop and ask if needed).

Step 1: give me a plan (files, tests, commit list). Wait for my OK.
Step 2: write failing tests first for domain/service/handler code, then code.
Step 3: commit per coherent step, Conventional Commits with "Refs #<n>", no AI attribution.
Step 4: self-check against docs/predev/06-AI-Dev-Kit/Definition-of-Done.md and list anything ASSUMPTION/OPEN.
```

## 3. Plan before code (DECIDED for L tickets in `CLAUDE.md`; PROPOSED for all)
- Claude Code: use plan mode for size L, migrations, contracts and security paths.
- Codex: ask for the plan first in the prompt ("Step 1 … wait for my OK").
- A good plan lists: files to create or change (with paths), tests (with AC IDs), commits in order, and open questions. If the plan touches another module's folder or `packages/contracts`, it is a **stop-and-ask** (AGENTS.md §8).

## 4. Tests first where it pays (PROPOSED; rules from Testing-Conventions)
- **Always tests first:** `domain/` rules, application services, facades (contract suite, TST-11), job handlers (delivered-twice test, TST-08), permission rows.
- **Test alongside:** controllers (integration test with Testcontainers), UI screens (component test; e2e for the core flow).
- Test names start with the AC ID: `it('[AC-M2.2.F01-03] …')` (TST-02).
- Ask the agent to show the failing test run before it writes the implementation.

## 5. Commit cadence (DECIDED, ADR-030 rule 2)
- One commit per coherent, building step: table + migration → service + unit tests → controller + integration test → UI screen.
- Every commit passes the pre-commit hook (lint + typecheck). Never `--no-verify`.
- Push after the first commit and open a **draft** PR so CI runs early (ADR-030 rule 4.3).
- Review fixes: `git commit --fixup <sha>`, then `GIT_SEQUENCE_EDITOR=: git rebase -i --autosquash origin/main` before re-requesting review.
- Check authorship after any agent commit: `git log -1 --format='%an <%ae>%n%b'` — you, and no AI trailer.

## 6. Keep context small (PROPOSED)
- Point at files by path; never paste whole files or whole docs into the chat.
- Read big docs by section (e.g. "Permission-Catalogue rows 24–26 only").
- Claude Code: let a subagent do wide searches ("find all callers of `checkRunForTarget`") and return only the answer.
- Do not ask the agent to "read the whole pack". The ticket lists the docs.

## 7. Two tickets in parallel with `git worktree` (PROPOSED)
Use this when one ticket waits for review and you start the next.
```bash
git fetch origin
git worktree add ../chainops-124 -b 124-alert-rule-form origin/main
cd ../chainops-124 && pnpm install       # each worktree needs its own node_modules
```
- Run one agent session per worktree.
- Only **one** `pnpm dev` stack at a time per laptop (ports 3000/3001/5432 are fixed). Unit and integration tests can run in both.
- Remove when merged: `git worktree remove ../chainops-124`.

## 8. Cross-agent review before human review (PROPOSED)
Before you mark the PR ready, let the *other* agent review it.
- Wrote with Claude Code → review with Codex, or the reverse.
- Review prompt (in Claude Code): "Use chainops-code-review on #<issue>." It reads `docs/reviews/<issue>/handoff.md` first (written by the implementing tool with `chainops-implementation`), re-runs selected tests and writes `docs/reviews/<issue>/review.md`. Required for M/L, lead-path and security tickets (ADR-031 d4).
- Fix real findings with fix-up commits. A human teammate's approval (and the lead's on lead paths) is still required (ADR-030 rule 5) — the agent review never replaces it.

## 9. Stand-ins for contracts not built yet (DECIDED, TST-10/11)
- Consume another module only through its stand-in in `apps/api/test/support/stand-ins/<provider>/` until the real provider merges.
- The provider owns its stand-in and runs the same contract suite against it and the real service, so stand-ins stay truthful.
- Stand-ins and seed data let owners build later tickets early, but a module is signed off only on the real providers of earlier modules (Definition of Done §B; demo plan, 11 Dec 2026).
- If a stand-in is missing, ask the provider for it (a small ticket); do not write a private fake inside your module.

## 10. Handling "stop and ask"
1. The agent stops and writes the question (what, why, options, which doc says what).
2. You post it on the ticket (or the PR) and tag the owner(s) — lead for ADR/Rule-0 conflicts, provider + consumers for contracts.
3. Label the ticket `blocked` and move it to **Blocked** if you cannot continue; pick another ticket meanwhile.
4. The answer goes into the right place: an ADR edit (lead), a contract PR, or a `Deferred-Decisions/Mx.md` entry marked DECIDED with date.

## 11. Daily rhythm (PROPOSED)
| When | What |
|---|---|
| Start of day | `git switch main && git pull --ff-only`; rebase your open branches on `origin/main` |
| 15-min sync (fixed time) | Yesterday / today / blocked; contract or migration PRs announced so only one migration PR merges at a time (DB-31) |
| Review windows (late morning, late afternoon) | Review PRs of your module within 4 working hours (ADR-030 rule 5.4) |
| Merge window (after each review window) | Authors rebase, wait for green, **Rebase and merge** |
| End of day | Push work in progress to your branch (draft PR); never leave unpushed work overnight |
| When a ticket is ready | Ask a non-author to run its test steps; when a module's tickets are done, a non-builder runs its gate issue (TM0…TM19, in order) |

## 12. Never delegate to an agent
- Security design decisions (auth, permissions, keys, signer, sandbox, webhook checks).
- Contract changes and shared-table/enum changes — agents may draft, owners decide.
- Approving or merging PRs, changing repository settings or the ruleset.
- Handling real secrets (`.env`, GitHub App keys, Sepolia keys) — the agent never reads them.
- Resolving a conflict between an ADR and a Rule-0 file.

## 13. Common agent mistakes to watch for
- Invented names ("probably `RUN_FAILED`") → check against the Rule-0 files.
- Importing another module's `infra/` or table file → lint fails; use the facade.
- `await` missing on `sendInTx` / `recordInTx` → `no-floating-promises` fails.
- Fetch or RPC call inside `db.transaction(...)` → move it out (BE-12).
- Giant commits or `Co-Authored-By` trailers → `commitlint` / `commit-hygiene` fail.

## 14. Budget and pools (DECIDED, ADR-031)
| Pool | Who | Use it for |
|---|---|---|
| Claude A (shared) | M2, M3, M5 | Reviews (`chainops-code-review`) and the hard parts of M/L, contract and security tickets. Announce big sessions in chat. |
| Claude B | M1 | Own tickets + overflow from Claude A |
| Codex (ChatGPT Plus) | M4 | Own tickets + overflow; cross-review of Claude PRs when quota allows |
| Antigravity free | all | Main implementation tool for routine code (owner, 4 Dec); never the only path for a critical ticket |
- §8 still applies: one AI pre-review in a fresh context, then a human approval.
- Watch the shared quota: if Claude A runs out, move the next M/L ticket to M1 or M4 rather than waiting.

### Mechanical helpers (T-P-032 / #107)

- `node scripts/ticket.mjs ready [--module m2]` lists OPEN exact-title issue matches whose dependencies are all CLOSED, excluding an open PR with a `<issue>-` branch prefix. `--module` filters the ticket's owning module, not `suggested_assignee`. Use `node scripts/ticket.mjs show T-P-032` for the local ticket definition without network access.
- Readiness uses only two read-only `gh ... list` calls (10-second timeout each). Install/authenticate `gh` and put it on PATH. Missing/renamed/duplicate issue titles are reported and excluded; unresolved dependencies fail closed. The helper does not decide local Docker availability, approvals or ticket ownership. Check those before starting.
- `node scripts/check-contract-names.mjs [--base origin/main] [--head HEAD]` checks committed changes, not unstaged/untracked work. CI supplies immutable PR base/head SHAs. Rule-0 catalogues come from the base revision, so a PR cannot silently approve its own new names.
- The checker scans added-line string literals with the existing TypeScript parser. It warns about noncanonical enum/state spellings and unknown states in common contexts, queues/audit actions, prefixed error codes, permission actions, and edits to contracts, table definitions or shared catalogues. Annotations name the file, line and authoritative catalogue without printing source values. Environment files are never opened.
- ASSUMPTION: property names such as `status`/`state` denote shared states; this is a conservative heuristic, not whole-program type inference. Dynamic/computed values, arbitrary untyped domain strings and SQL/migration semantics need human review. Every table-definition edit is conservatively flagged for ownership review, including private tables. Files above 1 MB are explicitly flagged for manual review; the CLI has a 27-second execution budget.
- `contract-names` in `ci.yml` is warning-only (`continue-on-error: true`); it does not waive contract approvals or change existing required checks. An incomplete scan reports an error; never interpret it as a clean review. Promotion to a blocking check remains outside this ticket (S3).
- Run `node --test .github/scripts/test/ticket-contract-checks.test.mjs` for offline unit/negative checks. `test-unit` includes these with the other CI-script tests; the lint job checks the helper scripts too. No dependency was added.
