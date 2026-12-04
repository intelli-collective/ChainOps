# Turning off AI commit attribution (ChainOps rule: no AI co-authors)

Rule: ADR-030 rule 3 (`docs/predev/01-Decisions/ADR/`). CI job `commit-hygiene` fails a PR with an AI trailer. Tool settings change between versions, so **always verify the result in the commit itself**, whatever the settings say:

```
git log --format='%h %an <%ae>%n%B' origin/main..HEAD | grep -iE 'co-authored-by|generated with|made-with'
```

If anything matches, reword the affected local, unpushed commits with the author's consent. Never rewrite pushed shared history without the team lead.

Each member sets these in their own user settings, not in the repo (checked 4 Dec 2026):

| Tool | What it adds | How to turn it off |
|---|---|---|
| Claude Code | a `Co-Authored-By: Claude ...` trailer on commits; "Generated with Claude Code" in PR bodies | The repo's `.claude/settings.json` (from T-P-016) sets `"attribution": {"commit": "", "pr": ""}`; also set it in `~/.claude/settings.json`. The older `includeCoAuthoredBy: false` is deprecated. |
| Cursor (IDE agent) | a `Co-authored-by: Cursor <cursoragent@cursor.com>` trailer and a PR footer | Cursor Settings, Attribution: turn off Commit Attribution and PR Attribution. |
| Cursor CLI | the same | In `~/.cursor/cli-config.json`, set `attribution.attributeCommitsToAgent` and `attributePRsToAgent` to `false`. |
| Cursor Cloud Agents | commit as "Cursor Agent", with the human as co-author, **by design** | No opt-out was found. Don't use Cloud Agents to commit to ChainOps. |
| Codex | may add `Co-authored-by: Codex <noreply@openai.com>`, depending on the version | The config key has changed between versions (`commit_attribution` in some; an account-level setting in newer ones). Rely on the log check above. |
| Antigravity | not documented in the sources checked | Rely on the log check above. |

Report a trailer you can't turn off to the team lead. Don't edit hooks or repo settings without permission.
