# ADR-031 — AI tooling: plan-mode first, one review pass, no agent swarm

**Status:** DECIDED (owner, 4 Dec 2026, Gate 3; owners/pools corrected 4 Dec: M3 Achintha → Claude A, M4 Kaveesha → Codex) · **Review again:** 17–20 Dec 2026 (before the Claude plan renews on 24 Dec)

## Context
Budget for the first month: one Claude Code account shared by M2, M3 (Achintha) and M5 ("Claude A"), one Claude Code account for M1 ("Claude B"), one ChatGPT Plus / Codex account for M4 (Kaveesha), Antigravity free for all five. Claude plans end 24 Dec 2026; a second month is possible. Subagents and agent teams each start with a fresh context and re-pay the base prompt, so a multi-agent setup costs several times one session.

## Decision
1. **Workflow:** one session per ticket in plan mode (plan → human OK → tests first where `Agent-Workflow.md` §4 says → small commits → `/clear`). Same flow in every tool.
2. **Shared files, no duplication of rules:** root `AGENTS.md` is the only rule source. `CLAUDE.md` imports it. Antigravity gets `.agents/rules/chainops.md` pointing to it.
3. **Six project skills** in `.agents/skills/` (finalized 4 Dec; owner's phase-review set merged with this kit): `chainops-implementation` (incl. stop-and-ask, writes the review handoff), `chainops-testing`, `chainops-git-pr-workflow`, `chainops-code-review` (Claude's entry point), `chainops-security-deployment-review` and `chainops-documentation-consistency` (both loaded by the review only for touched surfaces/topics). Identical copies in `.claude/skills/`; CI fails if they drift. Copies, not symlinks (Windows). Skills point to `AGENTS.md` and `docs/predev/` instead of copying rules. Inventory: `.agents/skills/SKILL-INVENTORY.md`.
4. **Implement cheap, review with Claude (owner, 4 Dec).** (amended 2026-12-12, #413: Claude's review does not replace the non-author run of a ticket's test steps or a module sign-off, ADR-030 rule 5.6.) Routine implementation runs mainly in Antigravity (all), Codex (M4) and Claude B (M1). **Claude Code reviews**: the developer writes `docs/reviews/<issue>/handoff.md`; Claude writes `docs/reviews/<issue>/review.md` (PASS / PASS WITH WARNINGS / FAIL; findings `R<issue>-NN`); the developer commits both on the ticket branch. Required for size M/L tickets and any ticket touching lead paths or security surfaces; optional for other size-S tickets (PR template only). Re-reviews cover only the delta. Claude's PASS never replaces the human approval (ADR-030 rule 5).
5. **Mechanical checks are scripts, not agents:** `scripts/check-contract-names.mjs` (Rule-0 names, unplanned changes to contracts/shared tables/enums/queues/audit/error codes) and `scripts/ticket.mjs` (`ready`, `show`). Both in CI or local, zero tokens.
6. **Token habits:** `AGENTS.md` §10.
7. **Pools:** (amended 2026-12-12, #413: the demo-path issues no longer carry `pool:*` labels; each ticket names its owner in the decided plan, and the owner picks the tool from the list below. The rest of this rule stays.) each ticket has a `pool` field (`Claude A`, `Claude B`, `Codex`, `Free tool`) from its suggested assignee. Claude A is spent on reviews and the hard parts of M/L, contract and security tickets; routine code goes to Antigravity free or is hand-written. Any teammate may take a ticket from another pool (ADR-030 rule 5 lets anyone author; review rules stay).
8. **Third-party skills:** none installed in the repo for now. To add one: pin the commit, read every file, reject install/setup scripts, record a hash, merge only with the lead's review (`/.agents/` is a lead path).

## Options considered
- **Orchestrator + planner + test-first + contract-guard + reviewer + security-reviewer agents** — rejected for month 1: several times the tokens; the shared Claude A quota is the bottleneck. Drafts kept in `06-AI-Dev-Kit/agent-files/optional-later/`.
- **Separate security-review skill** — merged into `chainops-code-review` so a PR gets one AI review, not two.
- **Caveman output-compression skill** — not installed: affects reply tokens only (the smaller cost), adds hooks and a middleware; §10's brevity lines give most of the gain.
- **Paid AI review bots in CI** — rejected (budget).

## Consequences
- Claude A is the critical resource; M2/M3/M5 announce big sessions in the team chat so two people don't drain it together.
- M1 and M4 have their own accounts; they take overflow tickets from Claude A's pool when blocked.
- Revisit on 17–20 Dec: renew Claude? A second account for the M2/M3/M5 pool beats a second month of the same setup if Claude A ran dry.

## Follow-ups
T-P-016 (agent files + sync), T-P-032 (ticket and contract-check scripts).
