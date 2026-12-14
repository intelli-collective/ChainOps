# PR template

Repo path: `.github/pull_request_template.md`. Copy everything between the two `---8<---` lines into that file.
Source: ADR-030 rules 3–5 (DECIDED), ADR-011 rule 9 (contract approvals), DB-29…36 (migrations), Definition-of-Done.md.

Title rule (checked by `pr-title`): `<type>(<scope>): <description>` — same types and scopes as commits (ADR-030 rule 2.1), imperative, lower case, no full stop, ≤ 72 characters.
✅ `feat(m4): record run approval decision` ❌ `Approval stuff (#88)` · `M4 approvals`

---8<---
<!--
Title: <type>(<scope>): <description>   e.g. feat(m2): store raw signed transaction before broadcast
Types: feat fix refactor test docs chore ci build perf style revert
Scopes: m1 m2 m3 m4 m5 platform contracts web db infra docs deps
Open as DRAFT after the first commit. Mark "Ready for review" only when the Definition of Done is met.
-->

Closes #<ticket-number>
<!-- Final delivery: Closes. Approved partial delivery: use Refs instead (the issue stays open) and fill in "Partial delivery". A passing pr-body check is not acceptance or merge authorization. -->

## Summary
<!-- 2–5 short lines: what changed and why. Link the ACs. Say what is ASSUMPTION or OPEN. -->

## Partial delivery (only with `Refs #<n>`; remove for final delivery)
- Scope delivered: ……
- Remaining acceptance criteria: ……
- Outstanding dependencies: …… / none
- Lead approval of partial integration (where required): @…… · link: …… / pending
- Follow-up work: ……

## Testable module (DoD A19–A23)
- Ticket: `<S-/C-/F-/G-/P-id>` · Module: `TM<n>`
- Visible result (page and what it shows): ……
- Figma frames (page `6290:39578`, IDs in full): …… <!-- Remove if no UI. -->
- Seed data added for this ticket's test steps: …… / none
- [ ] The screen calls the real API; no mock data or hard-coded demo values
- How to test (the ticket's steps) — run by: @…… (not the author) · commit: …… · result: ……

## Module(s) touched
- [ ] m1 · [ ] m2 · [ ] m3 · [ ] m4 · [ ] m5 · [ ] platform
<!-- Lead paths changed (contracts, migrations, security code, docs/predev, .github, agent files)? Add label `lead-review`. Contract change? Tag provider + consumer owners. (ADR-030 rule 5) -->

## Contracts touched (`packages/contracts/**`)
- [ ] No
- [ ] Yes → contract IDs (C-0xx): …… · additive / breaking: ……
  - Approvals needed from every owner in the file headers (`@provider` / `@consumers`): @… @…
  - Contract-Catalogue entry updated in the same PR: [ ] yes

## Migrations
- [ ] No
- [ ] Yes → schemas touched: …… (other owners approved: @…)
  - [ ] Generated with `pnpm db:generate --name <module>_<slug>`; one generated migration (+ at most one `--custom`)
  - [ ] Regenerated on the **latest `main`** after the last rebase (DB-31)

## Tests
<!-- List the ACs covered; test names start with the AC ID (TST-02). -->
- ACs covered: `[AC-…]` ……
- [ ] Unit · [ ] Integration (Testcontainers) · [ ] E2E (if UI flow) · [ ] Contract suite (provider + stand-in)
- [ ] Every new route: permission-denied + archived-project tests (TST-09)
- [ ] Every new job handler: delivered-twice test (TST-08)

## Screenshots (UI changes)
<!-- Before / after, desktop width. Remove if no UI. No real data, keys or URLs in screenshots. -->

## Security checklist
- [ ] Every new route has `@Requires('<action>')` or `@Public()`; every handler starts with `permissions.forJob(...)`
- [ ] Audit events and notifications from Jobs-and-Events are written in the same transaction (where the catalogue lists them)
- [ ] Inputs validated with strict Zod schemas from `packages/contracts`
- [ ] No secrets, tokens, RPC URLs or keys in code, tests, fixtures, logs or this PR
- [ ] No network call inside a database transaction
- [ ] Untrusted text (repo, Slither, ABI, chain data) escaped when shown; CSV via `toCsvCell()`

## Authorship
- [ ] All commits are authored and committed by me; **no AI attribution** (no AI `Co-Authored-By`, no "Generated with …", no session links) — ADR-030 rule 3
- [ ] Every commit message follows Conventional Commits with `Refs #<n>`; fix-ups squashed before review

## Reviewer checklist (module owner; lead on lead paths)
- [ ] Change matches the ticket's ACs and nothing more (no drive-by edits in other modules)
- [ ] Names match the Rule-0 files (Shared-Enums, `contracts.d.ts`, Jobs-and-Events, Error-Codes)
- [ ] Module boundary respected: other modules only via `public/` facades
- [ ] Permission check, audit event, archived-project behaviour are correct for this module
- [ ] Tests prove the ACs and fail without the change
- [ ] Migration safe (forward-only, no destructive change to evidence tables)
- [ ] Docs / `AGENTS.md` updated if a convention changed
---8<---

Notes (not part of the template):
- `pr-body` CI check requires `Closes #<n>` (final) or `Refs #<n>` (approved partial) in the body; it is not acceptance or merge authorization.
- Contract PRs: lead approval is required (CODEOWNERS); check that the provider + consumer owners named in the file headers have commented.
