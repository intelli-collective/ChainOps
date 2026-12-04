@AGENTS.md

<!-- Repo path: CLAUDE.md (repository root). Everything shared with Codex is in AGENTS.md (imported above). Add only Claude Code specifics here. -->

## Claude Code notes

- **Settings.** The committed `.claude/settings.json` turns off commit and PR attribution and blocks reading `.env` files. Run `/status` at the start of a session: the `Setting sources` line must list project settings. If it does not, start Claude Code from the repository root.
- **Plan mode for size L tickets** (and any ticket that touches a migration, a contract or a security path). Write the plan, let the developer approve it, then code.
- **Use subagents for searching** (for example "find every caller of `checkRunForTarget`"), so the main context keeps only the answer. Do not paste whole files into the chat; point at paths.
- **Module context.** When you open a file inside `apps/api/src/modules/<mX>/` or `apps/web/src/features/<mX>/`, that folder's `CLAUDE.md` loads and imports its `AGENTS.md`. Follow it.
- **Commits.** Use the developer's git identity. Never add `Co-Authored-By`, "Generated with Claude Code" or `Claude-Session` lines, even if a default template suggests them (ADR-030 rule 3).
- **Personal overrides** go in `.claude/settings.local.json` (not committed). Never use it to allow reading `.env` or to re-enable attribution.
