# ADR-031 — AI tooling: plan-mode first, one review pass, no agent swarm

**Status:** DECIDED (owner, 4 Dec 2026, Gate 3; owners/pools corrected 4 Dec: M3 Achintha → Claude A, M4 Kaveesha → Codex) · **Review again:** 17–20 Dec 2026 (before the Claude plan renews on 24 Dec)

## Context
Budget for the first month: one Claude Code account shared by M2, M3 (Achintha) and M5 ("Claude A"), one Claude Code account for M1 ("Claude B"), one ChatGPT Plus / Codex account for M4 (Kaveesha), Antigravity free for all five. Claude plans end 24 Dec 2026; a second month is possible. Subagents and agent teams each start with a fresh context and re-pay the base prompt, so a multi-agent setup costs several times one session.

## Decision
1. **Workflow:** one session per ticket in plan mode (plan → human OK → tests first where `Agent-Workflow.md` §4 says → small commits → `/clear`). Same flow in every tool.
2. **Shared files, no duplication of rules:** root `AGENTS.md` is the only rule source. `CLAUDE.md` imports it. Antigravity gets `.agents/rules/chainops.md` pointing to it.
3. **Three project skills** in `.agents/skills/`: `chainops-commit-and-pr`, `chainops-review` (with security section), `chainops-stop-and-ask`. Copied to `.claude/skills/` by `scripts/sync-agent-files.mjs`; CI fails if copies drift. Copies, not symlinks (Windows).
4. **One AI pre-review per PR** (`.agents/roles/reviewer.md`) in a fresh context, preferably a different tool or account than the author's (Antigravity free is the default second reviewer; ASSUMPTION: its free quota is enough — do not make it mandatory). It never replaces the human approval (ADR-030 rule 5).
5. **Mechanical checks are scripts, not agents:** `scripts/check-contract-names.mjs` (Rule-0 names, unplanned changes to contracts/shared tables/enums/queues/audit/error codes) and `scripts/ticket.mjs` (`ready`, `show`). Both in CI or local, zero tokens.
6. **Token habits:** `AGENTS.md` §10.
7. **Pools:** each ticket has a `pool` field (`Claude A`, `Claude B`, `Codex`, `Free tool`) from its suggested assignee. Claude A is spent on M/L tickets, contracts, security and the review pass; Claude A's size-S tickets default to Antigravity free or hand-written code. Any teammate may take a ticket from another pool (ADR-030 rule 5 lets anyone author; review rules stay).
8. **Third-party skills:** none installed in the repo for now. To add one: pin the commit, read every file, reject install/setup scripts, record a hash, merge only with the lead's review (`/.agents/` is a lead path).

## Options considered
- **Orchestrator + planner + test-first + contract-guard + reviewer + security-reviewer agents** — rejected for month 1: several times the tokens; the shared Claude A quota is the bottleneck. Drafts kept in `06-AI-Dev-Kit/agent-files/optional-later/`.
- **Caveman output-compression skill** — not installed: affects reply tokens only (the smaller cost), adds hooks and a middleware; §10's brevity lines give most of the gain.
- **Paid AI review bots in CI** — rejected (budget).

## Consequences
- Claude A is the critical resource; M2/M3/M5 announce big sessions in the team chat so two people don't drain it together.
- M1 and M4 have their own accounts; they take overflow tickets from Claude A's pool when blocked.
- Revisit on 17–20 Dec: renew Claude? A second account for the M2/M3/M5 pool beats a second month of the same setup if Claude A ran dry.

## Follow-ups
T-P-016 (agent files + sync), T-P-032 (ticket and contract-check scripts).
