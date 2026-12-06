# Claude Review - #343 ci(platform): allow other team members in commit-hygiene

## 1. Phase and reviewed revision
- Handoff: docs/reviews/343/handoff.md
- Module / developer / tool: platform (lead path) / trishan-dev / Claude Code (Opus 5.5)
- Review range: e2e4226fa75f1774a15c2d12c55f9809e760df80...85870d844e8eae62c808e6c286e49cd4c5c2ea62 (branch 343-narrow-commit-hygiene-check, PR https://github.com/intelli-collective/ChainOps/pull/344)
- Revision check: the handoff matches the code. The merge-base equals the stated base, the 8 changed files match §4, and the remote head equals the reviewed SHA. Both commits are by trishan-dev, are Conventional and carry `Refs #343`. There are no AI trailers.
- Reviewer: Claude (Opus 5.5), 2026-12-06
- Skills applied: code-review + documentation-consistency (CI policy surface)
- **Independence limitation:** the same Claude Code session implemented and reviewed this change at the lead's request. This is not an independent second pair of eyes; the lead's own approval on PR #344 carries the review weight.

## 2. Overall decision
**PASS WITH WARNINGS** - the code does exactly what #343 asks, and the AI-attribution guard is unchanged. The warnings cover a small identity-spoofing gap the old rule happened to close, and stale wording in developer guidance.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R343-01 | Low | .github/scripts/commit-hygiene.mjs:35 | GitHub links a commit to an account by its email, which is not verified. Before, a developer who set `user.email` to a teammate's address would fail ("not the PR author"). Now that commit passes and appears under the teammate's name. Commits are not signed, so this was never strong protection, but the narrowing removes it. | Accept for a student team, or later allow only the PR author plus the CODEOWNERS lead, or require signed commits / vigilant mode in the ruleset. | CONFIRMED by reading | Open (owner: lead) |
| R343-02 | Low | .github/pull_request_template.md:48; docs/predev/06-AI-Dev-Kit/PR-Template.md:57; CONTRIBUTING.md:22; `chainops-git-pr-workflow/SKILL.md:21` (3 copies) | Still say "authored and committed by me" or "the developer is the only author and committer". That is still correct as guidance for the PR author's own commits, but it no longer describes what CI enforces. | Optional: add "(a lead or reviewer may add review-doc commits)" in a later docs pass; keep the three skill copies identical. | CONFIRMED | Open (optional) |
| R343-03 | Low (pre-existing) | docs/predev/01-Decisions/ADR/ADR-030-git-workflow-main-only.md:54 | ADR-030 calls `commit-hygiene` a "Required CI check", but the "Protect Main" ruleset does not list it: the required checks are lint, commitlint, test-unit, pr-title, pr-body, typecheck and build. A red `commit-hygiene` does not block a merge. | Lead: add `commit-hygiene` to the ruleset's required checks (repository setting), or drop "Required" from the ADR. | CONFIRMED (`gh api …/rulesets`) | Open (owner: lead) |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| A commit by another linked human account passes | Met | Met | `[#343]` test; `identityProblem()` no longer compares logins (commit-hygiene.mjs:35-41) |
| Bot, `web-flow`, unlinked email, AI co-author and `Claude-Session` still fail | Met | Met | Tests for each case pass. `web-flow` is checked case-insensitively (line 39). The AI regex and `SESSION` regex are unchanged (lines 9-11). |
| CI script tests pass | Met | Met | Re-run 34/34; CI `test-unit` and `commit-hygiene` pass on `85870d8` |
Not counted as requirements: none.

## 7. Security observations
- AI-attribution enforcement (ADR-030 r3.2) is byte-for-byte unchanged.
- The bot rule still covers `type: "Bot"` and the `[bot]` suffix. `web-flow` is still rejected, so GitHub-web and cloud-agent commits are still caught, as before.
- The script still reads PR metadata only and runs no PR code. The workflow lost one env var and gained no permissions.
- Identity spoofing between team members is now possible (R343-01).

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `node --test .github/scripts/test/*.test.mjs` | PASS 34 | PASS 34 |
| `pnpm lint` | PASS | not re-run (CI `lint` PASS) |
| commitlint | PASS | not re-run (CI `commitlint` PASS) |
- Coverage and the quality of the tests: one positive case for the new behaviour, and every rejection path still has a test. The removed test asserted the dropped rule.
- Missing tests: none needed for this scope.

## 9. Unverified items
- Behaviour on PR #338 after merge: re-run its `commit-hygiene` job once #344 is on `main` and confirm `cd12638` passes.
