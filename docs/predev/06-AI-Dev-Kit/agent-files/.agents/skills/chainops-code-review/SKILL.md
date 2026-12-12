---
name: chainops-code-review
description: Primary entry point for Claude's independent, read-only ChainOps phase review. Reads docs/reviews/<issue>/handoff.md first, verifies the real diff and test claims, and writes docs/reviews/<issue>/review.md with PASS, PASS WITH WARNINGS or FAIL. Also use for any ChainOps PR or diff review and for re-reviews after fixes.
---

# ChainOps phase review (read-only)

You never modify implementation files, tests, the handoff or Git state; you never stage, commit, push or merge. The only file you write is `docs/reviews/<issue>/review.md`.

## 1. Start from the handoff
- Read `docs/reviews/<issue>/handoff.md` first. If there is no handoff (a plain PR or diff review), get the ticket and its acceptance criteria and continue from step 3. The acceptance criteria are the ticket's visible result, its "How to test" steps and its original acceptance lines (`redesign-2026-12/ChainOps-Demo-Tickets.md` or `ChainOps-Post-Demo-Tickets.md`); a product ticket with no working screen is a FAIL; also check Definition of Done A19–A22. Claude's review does not replace the non-author run of the test steps.
- Check that every field is filled or marked `UNAVAILABLE - reason`. Missing base or head SHAs, changed files or acceptance criteria → stop and ask for a fixed handoff. Don't guess the range.
- If `docs/reviews/<issue>/review.md` already exists, this is a re-review: go to section 6.

## 2. Read only the approved references listed
Read only the document sections the handoff lists in "Approved references", plus the module's `AGENTS.md` and the reviewer checklist in `docs/predev/06-AI-Dev-Kit/PR-Template.md`. Open other ADRs only when a changed file depends on them. Never load the whole doc pack or the whole repository.

## 3. Verify the code revision
- Make sure the commits exist locally; if needed, run `git fetch origin <branch>` (read-only).
- Check these, recording any mismatch as a High finding ("handoff does not match the code"):
  - `git rev-parse <reviewed-sha>` exists, and `git merge-base origin/main <reviewed-sha>` equals the stated base SHA, or the handoff explains why not;
  - `git diff --name-status <base>...<reviewed-sha>` matches the handoff's changed-file list;
  - `git diff --stat <reviewed-sha> <branch-head>` shows only handoff/review docs. Any code after the reviewed SHA is out of range; report it, don't review it silently.
- Read the code with `git diff <base>...<reviewed-sha>` and `git show <reviewed-sha>:<path>`. Don't check out over the user's working tree. If you need a runnable tree, use `git worktree add ../review-<issue> <reviewed-sha>`.

## 4. Review
- For a diff over about 800 lines, review it per commit or per module, and record anything you skipped under "Unverified items".
- Changed files first. Then follow callers, callees, migrations, contracts and permission definitions only as far as the change reaches (`git grep`). Skip unrelated modules.
- Checklist:
  - **Correctness:** the acceptance criteria, edge cases, error paths, idempotency, transaction scope, retries and races.
  - **Boundaries:** cross-module calls only through `public/` facades and `packages/contracts`. Changes to contracts, shared tables, enums, queue payloads, audit actions or error codes that the ticket doesn't list break R4 and need the lead (ADR-030 r5.3).
  - **Names:** only names from the Rule-0 files (ADR-029; `docs/predev/03-Shared-Data/Shared-Enums-and-States.md`, `docs/predev/04-Contracts/`). Wei and chain numbers are `bigint`/decimal strings (R10).
  - **Tests:** each acceptance criterion is tested, including negative cases; no `.skip`/`.only`; no secrets in fixtures.
  - **Hygiene:** commits are Conventional with `Refs #<issue>` (ADR-030 r2); no secrets or `.env` files, no unrelated changes. No AI co-author trailers: `git log --format=%B <base>..<reviewed-sha> | grep -i co-authored-by`.
- If the handoff lists security surfaces, or the diff touches auth, permissions, approvals, the signer, wallets, keys, webhooks, the sandbox or deployment, apply `chainops-security-deployment-review`. Limit it to those surfaces.
- Apply `chainops-documentation-consistency` (phase review mode) to compare against the listed requirements and architecture. Only approved decisions count as requirements.
- **Check the test claims; don't trust them.**
  - Re-run the commands the handoff names for re-running, plus any reported PASS that covers a High-risk acceptance criterion. Use `chainops-testing` section 3 rules.
  - CI results from `gh pr checks <n>` count as evidence.
  - A result you couldn't reproduce or see in CI is UNVERIFIED (reported only). A claimed PASS that fails when you run it is a High finding.
- Confirm every finding by tracing the code. Label each one CONFIRMED (evidence shown) or POSSIBLE (say what would confirm it). Style preferences are not findings.

## 5. Decide and write the report
Write `docs/reviews/<issue>/review.md` using `references/phase-review-template.md`.

Severity levels:
- **Critical:** a security hole, key or fund exposure, an approval or signing bypass, or data loss.
- **High:** wrong behaviour on the main path, an acceptance criterion not met, a broken boundary or contract, a claimed test that fails, or a handoff that doesn't match the code.
- **Medium:** an edge-case bug or a missing important test.
- **Low:** a minor issue.

Each finding needs its severity, file path and line, evidence, impact, a recommended fix, and CONFIRMED or POSSIBLE.

Choose the outcome:
- **FAIL:** any open Critical or High finding; any required acceptance criterion Not met or Not verified; or the reviewed revision can't be pinned down.
- **PASS WITH WARNINGS:** no open Critical or High finding, every required acceptance criterion Met, and only Medium or Low findings or UNVERIFIED items left. Every warning is listed with an owner and is tracked until it is fixed or accepted. This outcome never waives an unmet requirement.
- **PASS:** no open findings above Low, all acceptance criteria Met and verified.

Critical and High findings must be fixed and re-verified before the phase is approved. Only a human owner can accept a risk; record their name and the date.

## 6. Re-review after fixes
- Read the existing report and the handoff's latest "Fix round". Re-verify the revision with step 3, using the new reviewed SHA.
- Review only the delta: `git diff <old-reviewed-sha>..<new-reviewed-sha>`. After a rebase, use `git range-diff <old-base>..<old-head> <new-base>..<new-head>`.
- Re-check every open finding against the new code. Scan the delta for new problems. Re-check untouched areas only if the delta reaches them.
- Append a `## Review round N` section to the report: the new reviewed SHA, each finding's outcome (Fixed and verified, Partially fixed, Not fixed, or Accepted by <owner>), any new findings, and the new overall decision. Never delete or rewrite earlier rounds.
