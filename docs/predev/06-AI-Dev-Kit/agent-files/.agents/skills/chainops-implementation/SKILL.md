---
name: chainops-implementation
description: Implement a ChainOps ticket or development phase (feature, improvement or bug fix) inside one module M1-M5, with tests, then write the mandatory phase Review Handoff for Claude. Use when asked to build, change or fix ChainOps application code. Not for reviews, test-only runs, security audits, doc reconciliation or Git/PR steps.
---

# ChainOps implementation

## 1. Pin the scope before reading code
- Get the ticket: the GitHub issue number (it names the phase: `docs/reviews/<issue>/`) and its entry in `docs/predev/07-Development-Plan/redesign-2026-12/chainops-demo-tickets.json` (TM0–TM9) or `chainops-post-demo-tickets.json` (TM10–TM19) (the old `tickets.json` is superseded): its outcome, visible result, "How to test" steps, original acceptance lines, Figma frames and the IDs it serves. If there is no ticket or no test steps, ask. Don't infer the scope.
- **Testable module (Definition of Done A19–A22):** build the screen, the API and the data together so the ticket ends in its visible result; the screen calls the real API, built to Figma page `6290:39578` only. Add the seed data your own test steps need; no hard-coded demo values. The ticket is done only after a non-author has run its test steps, so list them in the PR for that person.
- **When a handoff is required (ADR-031):** a phase = one ticket = one PR, named by its GitHub issue number. Handoff + Claude review are **required** for size M/L tickets and for any ticket touching lead paths or security surfaces (A–K). For size S tickets outside those, a short PR body (template) is enough and the Claude review is optional.
- Name the owning module: M1 Pipeline & Execution, M2 Deployment & Registry, M3 Monitoring & Alerts, M4 Security & Governance, M5 Platform & Access.
- If the change touches a second module's code, a shared table, a shared enum or `packages/contracts`, stop and get the owners' OK first.
- Write a plan of 10 lines or fewer: files, tests, risks. Wait for approval when the tool is in plan mode or the change crosses modules.

## 2. Read only what the ticket needs
1. Read the root `AGENTS.md` (until T-P-016 merges: `docs/predev/06-AI-Dev-Kit/AGENTS.md`), then the module's `AGENTS.md`, then only the files in the ticket's `reads` list.
2. Open only the ADRs that the ticket or the module file cites, not the whole ADR folder. To find one, run `git ls-files | grep -i 'ADR-0NN'`. Note each document path you rely on; the handoff lists them.
3. Take exact names from the Rule-0 files (ADR-029): `docs/predev/03-Shared-Data/Shared-Enums-and-States.md`, `docs/predev/04-Contracts/contracts.d.ts`, the queue/audit/notification catalogue and `Permission-Catalogue.md` in `docs/predev/04-Contracts/`. Never invent a name.
4. Read neighbouring code in the same module. Copy its structure, naming, error handling and test style.

Conventions: `docs/predev/02-Platform/` (Backend, API, Database, Jobs, Testing, Logging). Read the one for the kind of code you write.

## 3. Module boundaries
Short form of `AGENTS.md` rules R1–R11; `AGENTS.md` wins if they differ.
- A module calls another module only through its `public/` facade, typed in `packages/contracts`. Never import another module's repositories or query its tables. Cross-module foreign keys point only at primary keys.
- Every write goes through the NestJS API. Next.js server actions make no business writes.
- Every route has exactly one of `@Requires('<action>')` or `@Public()`; every job handler starts with `permissions.forJob(payload, action)` (R2). Never weaken a check to make a test pass (R1).
- Permission checks use the one shared guard, which denies by default, in both API routes and workers. Jobs re-check permission and project state. An archived project blocks runs, approval decisions and deployments.
- Only M4 stores approvals, and M2 never builds its own approval. Only M2's submit job may call M1's signer.
- Jobs go into pg-boss inside the same transaction as the business write. Queue names follow `<module>.<verb-noun>`.
- Wei and block numbers are `numeric`/`bigint` in the database and strings in JSON. Timestamps are `timestamptz` in UTC.

## 4. Build
- Make the smallest change that meets the acceptance criteria. No drive-by refactors, renames, formatting sweeps or dependency upgrades. Note anything you would improve in the handoff instead.
- Add a dependency only if the ticket needs it, and say which one and why. Package manager: pnpm. Pinned: Drizzle 0.45.x, viem 2, Hardhat (ADR-001; check `package.json`).
- Tests first for domain rules, services, facades, job handlers and permission rows (`Agent-Workflow.md` §4); name them `[AC-…]`. Add or extend tests for every acceptance criterion you touch, including the failure paths: permission denied, archived project, invalid input, a duplicate or replayed request. Use the existing test runner; don't add a new framework.

## 5. Hard limits
- Never invent a business, governance, security or architecture decision. If the docs are silent or disagree, don't implement that part. Write down the question and ask the module owner.
- Never print, commit or hard-code keys, RPC URLs, tokens or `.env` values. Use placeholders such as `<RPC_URL>`. Don't open `.env` or `.env.local`.
- Never sign, broadcast or deploy to Sepolia, and never use real keys or funds. Never target mainnet.
- Don't push, merge, rebase shared branches, tag, release or deploy unless the user says so explicitly in this session. Make local commits only when asked, following `chainops-git-pr-workflow`.

## 5a. Stop and ask
Stop coding and write one short note for the ticket: **what** is blocked, **why** (quote the rule with its path), 2–3 **options** with your pick marked `ASSUMPTION:`, and **who decides** (lead: ADRs, Rule-0 names, contracts, security; module owner: module internals). Then list what you can still do. Never make the change "temporarily".

## 6. Phase completion (mandatory for M/L, lead-path and security tickets)
Generated code is not a finished phase. A phase is ready for review only when every step below is done:
1. **Check the scope.** Compare the implementation with the assigned scope and each acceptance criterion. Mark every criterion Met, Partially met, Not met or Not verified. Never call a criterion Met without evidence: a test name, a command result, or a file path.
2. **Test.** Follow `chainops-testing` sections 2-4 for the changed files. Keep its results table as it is.
3. **Collect the real results.** Copy only what was actually run: exact commands, PASS/FAIL/NOT RUN, coverage if the runner printed it, and the reason for every test not run.
4. **Collect the Git information** with `chainops-git-pr-workflow` section "Git facts for the handoff": base branch and SHA, branch, latest implementation commit SHA, changed files, working-tree status, PR URL.
5. **Write the handoff** at `docs/reviews/<issue>/handoff.md` (`<issue>` = the GitHub issue number). Use `references/review-handoff-template.md` exactly. Reference documents by path. Never paste source files, full diffs, requirement text or long code explanations.
6. **Check the handoff.** Every template field must be filled, or written as `UNAVAILABLE - <reason>`. The SHAs must match `git rev-parse`. Every listed path must exist. Any test reported PASS must have been run in this session or come with its CI link.
7. **Stop.** Tell the user the handoff path and the reviewed commit SHA, and say the phase is waiting for Claude's review (`chainops-code-review`). Don't start the next phase until the review outcome is PASS, or PASS WITH WARNINGS with the warnings recorded.

For fixes after a review, follow `references/review-handoff-template.md` section "Fix round". Never edit or delete `docs/reviews/` files; they belong to the reviewer.
