---
trigger: always_on
description: ChainOps working rules for Antigravity
---

# ChainOps (Antigravity workspace rule)

Always read `AGENTS.md` at the repository root first; it is the single source of project rules (R1–R11, Git workflow, stop-and-ask, token budget).
Skills live in `.agents/skills/` (see `SKILL-INVENTORY.md`). Use one skill per task.
Before you edit a module's web folder, read `apps/web/src/features/<mX>/AGENTS.md`; Antigravity does not load it by itself.
Report only commands you ran, with their real output; take SHAs from `git rev-parse`. No placeholder tests.
When the handoff is written, stop. Never push or merge unless the developer says so.
Never add AI attribution to commits or PRs. Never read `.env`.
