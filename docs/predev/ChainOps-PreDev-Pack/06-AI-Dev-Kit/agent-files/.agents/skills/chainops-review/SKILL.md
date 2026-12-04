---
name: chainops-review
description: Review a ChainOps branch or PR against its ticket, Definition of Done and rules R1–R11. Read-only; reports concrete problems with file:line. Use for self-review, cross-tool review and when asked to review a PR.
---
# Review a ChainOps change

Inputs: ticket id, `git diff origin/main...HEAD`, `docs/predev/06-AI-Dev-Kit/Definition-of-Done.md`, the reviewer checklist in `PR-Template.md`.

Check in this order:
1. **Scope:** only what the ticket's `scope` lists; nothing from `out_of_scope`.
2. **Acceptance:** each AC has a test named `[AC-…]` that would fail without the change.
3. **Rules R1–R11** (`AGENTS.md` §3): permissions, module boundaries, contracts untouched, Rule-0 names, no secrets, signer/sandbox, bigint, one transaction.
4. **Tests:** idempotent handlers (delivered twice), no network in tests, stand-ins not private fakes.
5. **Commits/PR:** Conventional, `Refs #n`, no AI trailer, no `--no-verify` traces.

6. **Security (only if the diff touches auth, permissions, webhooks, signer, sandbox, secrets/config, queue payloads, RPC):**

| Area | Must hold | Rule |
|---|---|---|
| Routes | exactly one of `@Requires('<action>')` or `@Public()`; action in `Permission-Catalogue.md` | R2 |
| Jobs | handler starts with `permissions.forJob(payload, action)` | R2 |
| Tests | never weaken a check to make a test pass | R1 |
| Secrets | none in repo, logs, fixtures, prompts, PR text; never read `.env` | R7 |
| Signer | imported only by M2's submit handler, worker only | R8 |
| Sandbox | containers only via M1's container-spec function; no user field reaches it | R9 |
| Money | wei/chain numbers are `bigint`; JSON decimal strings | R10 |
| Transactions | change + audit + jobs in one tx; no network call inside | R11 |
| Webhooks | verify signature on the raw body, constant-time compare, reject replays (delivery id/timestamp) | ADR-011/ADR-030 follow-ups |
| Input | no untrusted value into shell, SQL text, file paths or log format strings | — |


Security *decisions* are the lead's: mark `NEEDS-LEAD`.

Output: `blocker | major | nit` — `file:line — problem — fix`. Max 15 items; if none, write `No findings` and what you checked. Never edit files, never approve — a human teammate approves; the lead on lead paths (ADR-030 r5).
