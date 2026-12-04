# ChainOps Pre-Development Pack — README

**Stage:** Gate 3 **APPROVED** by the owner, 4 Dec 2026. Phases 0–5 done. Coding starts Sat 5 Dec; target `v0.1.0` = core flow end to end on 17 Dec.

## Start here
1. `08-Review/Readiness-Checklist.md` — what is met, what is open, owner contract-review ticks.
2. `07-Development-Plan/Development-Plan.md` → `Task-Order.md` (waves, critical path, day-by-day lanes) → `Work-Packages-Sprint-1-2.md` (per member).
3. `07-Development-Plan/tickets.json` — **all 228 tickets** (single source of truth); `Tickets.md` is its human view; `scripts/create-github-issues.mjs` turns it into GitHub issues.
4. `06-AI-Dev-Kit/` — `AGENTS.md` (root, Codex + Claude Code), `CLAUDE.md`, `claude-settings.json` (→ `.claude/settings.json`), `modules/M1…M5/`, PR template, Definition of Done, scaffold spec, GitHub setup checklist, agent workflow playbook.
5. `01-Decisions/ADR/ADR-030-git-workflow-main-only.md` — the Git workflow (main only, ticket branches, Conventional Commits, rebase-and-merge, any-teammate review + lead on lead paths, no AI co-authors); `ADR-031-ai-tooling-plan-mode-first.md` — how the team uses Claude Code, Codex and Antigravity on the current budget.

## Reference
- `01-Decisions/` — ADR-001…030 (ADR-029 Rule 0: which file wins for exact names), Gate reviews, owner questions, RCRs, decision list, Phase 1 discovery.
- `02-Platform/` — conventions with ✅/❌ examples, configuration list, local setup + CI, hosting.
- `03-Shared-Data/`, `04-Contracts/` (incl. `contracts.d.ts`), `05-Security/`.
- `07-Development-Plan/Spikes.md`, `Build-Order.md`, `Deferred-Decisions/M1…M5.md`.
- `08-Review/` — Consistency-Report, Coverage (404 IDs), Readiness-Checklist; `scripts/` re-runs the checks: `python3 -I 08-Review/scripts/consistency.py .`, `coverage.py .`, `validate_tickets.py 07-Development-Plan/tickets.json`.

## Where it lives in the repo
The whole pack goes to `docs/predev/`. The files in `06-AI-Dev-Kit/` are copied to their repo paths by T-P-001/T-P-013/T-P-016 (each file says its path on line 1).

## Status legend
DECIDED (cite source) · PROPOSED (recommendation awaiting approval) · ASSUMPTION (unverified; says what changes if wrong) · OPEN (linked question).
