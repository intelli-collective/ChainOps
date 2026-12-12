# Review Handoff - #297 Required checks and smoke e2e

## 1. Phase
- Ticket: #297 / S-04
- Module: TM0; lead paths (`.github/`, `docs/predev/`)
- Developer: Dulmina (M2)
- Development tool: Claude Code
- Date: 2026-12-12

## 2. Objective
A PR with a failing check cannot be merged into `main`.

## 3. Implemented
- `e2e.yml` header and `GitHub-Setup-Checklist.md` §7 now say what ADR-030 r7.3/r7.5 (amended by #413) say.
- No new test: the smoke e2e (`apps/web/e2e/smoke.e2e.ts`, job `e2e`) already runs on every PR.
- Not in this diff: the ruleset itself. It is a repository setting and needs an admin (lead).

## 4. Ruleset change (lead)
Done by @Trishan0 on 2026-12-12. Before the change, "Protect Main" required: `lint`, `typecheck`, `test-unit`, `commitlint`, `pr-title`, `pr-body`, `build`.

Added: `install`, `test-integration`, `migrations-check`, `openapi-drift`, `commit-hygiene`, `e2e`.

In the browser: Settings → Rules → Rulesets → Protect Main → Require status checks → Add checks (source GitHub Actions) → Save.

Or with an admin token. This keeps every other rule as it is:

```bash
R=repos/intelli-collective/ChainOps/rulesets/22663373
gh api "$R" | jq '{name, target, enforcement, conditions,
  rules: [.rules[] | if .type == "required_status_checks" then
    .parameters.required_status_checks |= (. + [("install", "test-integration",
      "migrations-check", "openapi-drift", "commit-hygiene", "e2e")
      | {context: ., integration_id: 15368}] | unique_by(.context))
    else . end]}' | gh api -X PUT "$R" --input -
```

## 5. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| A PR with a failing integration test cannot be merged | Met | #446: `test-integration` required and failing, merge `BLOCKED`; closed unmerged. Run by @Trishan0, 2026-12-12 |
| Rules list integration, migrations, OpenAPI drift, commit hygiene, smoke e2e | Met | "Protect Main" lists all five; checked by @Trishan0, 2026-12-12 |
| A PR lowering domain coverage below 70 % fails | Not in this ticket | S-04 marks #297 partial; TM19 release ticket finishes coverage |

## 6. Verification
- `prettier --check` on both changed files: passed. `pnpm typecheck` (pre-commit hook): passed.
- The `jq` filter run on the live ruleset (no write): 5 rule types kept, 13 required checks.
- All 13 checks reported "pass" on PR #441.

## 7. Assumptions and open points
- ASSUMPTION: the existing home-page test is the "smoke e2e" of S-04.
- `contract-names` stays advisory.
- §4 is applied, so merging may close #297.
