# Optional, not used in the first month (ADR-031)
Role prompts for a fuller agent setup (orchestrator, planner, test-first, contract-guard, security-reviewer).
Not installed: each subagent starts with a fresh context and re-pays the base prompt, so they cost
several times the tokens of one plan-mode session. Revisit after 17 Dec if Claude budget grows.
