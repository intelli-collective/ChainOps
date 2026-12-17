<!-- Repo path: AGENTS.md (repository root). Canonical instructions for Codex AND Claude Code (CLAUDE.md imports this file). -->
# ChainOps — instructions for AI coding agents

Read this whole file before you change anything. Paths are from the repository root.
Labels: **DECIDED** (an ADR or owner decision, cited) · **PROPOSED** · **ASSUMPTION** · **OPEN**.

## 1. What ChainOps is
- An open-source DevSecOps platform for Solidity smart contracts (Apache-2.0, ADR-013).
- Core flow: GitHub push → pipeline run (Build, Test, Slither, Policy) → one human or system approval on the run → deploy (Local Hardhat or Sepolia) → confirm → Contract Registry → watcher → alert → notification → audit.
- Under it: accounts, organizations, projects, roles and permissions.
- Stack (DECIDED, ADR-001…011): pnpm monorepo, Node 24, TypeScript strict ESM, NestJS 12 (`apps/api`, with the worker as a second entry point), Next.js 16 (`apps/web`), Drizzle 0.45, PostgreSQL 18, pg-boss 12, viem 2, Hardhat, Slither, Docker Compose.
- All decisions are in `docs/predev/` (the Pre-Development Pack). Requirements (S-REQ) are in `docs/requirements/`.

## 2. Module map (DECIDED, ADR-002; Repository-Structure §3)

| Module | Owner | Backend folder | Web folder | DB schema |
|---|---|---|---|---|
| M1 Pipeline & Execution | Trishan (lead) `@Trishan0` | `apps/api/src/modules/m1-pipeline/` | `apps/web/src/features/m1-pipeline/` | `pipeline` |
| M2 Deployment & Registry | Dulmina `@Dulmina03` | `apps/api/src/modules/m2-deployment/` | `apps/web/src/features/m2-deployment/` | `deploy` |
| M3 Monitoring & Alerts | Achintha `@achinthailusha` | `apps/api/src/modules/m3-monitoring/` | `apps/web/src/features/m3-monitoring/` | `monitor` |
| M4 Security & Governance | Kaveesha `@kaveesha-neth` | `apps/api/src/modules/m4-governance/` | `apps/web/src/features/m4-governance/` | `governance` |
| M5 Platform & Access | Fazreen `@Fazreen11` | `apps/api/src/modules/m5-platform/` | `apps/web/src/features/m5-platform/` | `platform` |
| `platform` (shared infra) | Trishan (lead) | `apps/api/src/platform/`, `packages/*`, `infra/`, `docker/`, `.github/` | `apps/web/src/lib/` | owns no tables |

- Cross-module types live in `packages/contracts/src/<provider>/` (one folder per provider module).
- **Every module folder has its own `AGENTS.md`. Before you edit a file in a module, read that module's `AGENTS.md`.** (Codex loads nested files only when started inside that folder, so read it yourself.)
- `src/platform/` is shared code. `modules/m5-platform/` is the M5 business module. Never mix them (BE-4).

## 3. Non-negotiable rules
Break one of these and the PR is rejected. Each rule: one ✅ and one ❌.

**R1. Security first. Never weaken a permission check, a validation, or a sandbox limit to make a test pass.**
✅ The test fails with `ROLE_INSUFFICIENT` → fix the test fixture's role.
❌ Remove `@Requires('run.cancel')` "because the e2e test got 403".

**R2. Every route has exactly one of `@Requires('<action>')` or `@Public()`; every job handler starts with `permissions.forJob(payload, action)`.** Action codes come only from `docs/predev/04-Contracts/Permission-Catalogue.md` (ADR-020, BE-24, JOB-10).
✅ `@Requires('deployment.request') @Post()`
❌ `if (user.role === 'pm')` inside a controller.

**R3. No access to another module's tables, repositories, services or internal folders. Use only its `public/` facade, typed in `packages/contracts`.** (ADR-001 rule 9, ADR-002 rule 5, DB-12; lint-enforced.)
✅ `@Inject(APPROVAL_GATE) private readonly gate: ApprovalGate`
❌ `import { runApprovals } from '../../m4-governance/infra/tables/run-approvals.table.js'`

**R4. Contracts and shared tables are fixed.** You do not change `packages/contracts/**`, a shared table in `docs/predev/03-Shared-Data/Shared-Tables.md`, a shared enum, a queue payload, an audit action or an error code unless the ticket says so and the owners approved (ADR-011 rules 8–9). See §7.
✅ The ticket says "add optional `note` to `ApproveRunInput` (M4 + M5 approved in #41)".
❌ Adding a field to `RunSummary` because your screen "needs it".

**R5. Exact names come from four files (ADR-029 Rule 0).** State and enum codes: `docs/predev/03-Shared-Data/Shared-Enums-and-States.md`. Types and signatures: `docs/predev/04-Contracts/contracts.d.ts`. Queue, audit and notification names: `docs/predev/04-Contracts/Jobs-and-Events.md`. Error codes: `docs/predev/04-Contracts/Error-Codes.md`. They win over any example in an ADR. If one of them contradicts an ADR **decision**, stop and ask.
✅ `status: 'pending_approval'` copied from Shared-Enums.
❌ `status: 'PendingApproval'` because it "reads better".

**R6. Label what you assume.** In code comments, PR text and docs, write `ASSUMPTION:` and what changes if it is wrong. Never invent a requirement, a library API or existing code.
✅ `// ASSUMPTION: Slither JSON has results.detectors[]; if not, the parser returns Unreadable output.`
❌ Calling `boss.sendInTx()` because "pg-boss probably has it".

**R7. No secrets anywhere in the repo, logs, tests, fixtures, prompts or PR text.** Use placeholders like `<CHAINOPS_DATA_KEY>`. Never read or print `.env` (LOG-05, TST-07, SET-02).
✅ `.env.example`: `CHAINOPS_DATA_KEY=<CHAINOPS_DATA_KEY>`
❌ A Sepolia RPC URL with an API key inside a test.

**R8. Signer:** only M2's submit handler (`apps/api/src/modules/m2-deployment/jobs/submit-deployment.handler.ts`, PROPOSED path) may import the signer; it runs only in the worker (ADR-017 rule 1, ADR-016).
✅ Worker-only `SignerModule`. ❌ Injecting the signer into an API controller.

**R9. Sandbox:** run containers are created only by the one M1 container-spec function; no user field reaches it (ADR-015 rules 3.7, 7).
✅ Add a field to the spec builder + snapshot test, reviewed by M1. ❌ `docker run` from another module.

**R10. Money and chain numbers are `bigint` in code and decimal strings in JSON** (ADR-005, DB-8, API-09).
✅ `valueWei: weiString` → `BigInt(v)`. ❌ `z.number()` for wei.

**R11. One business change + its audit event + its jobs commit in one transaction** (`…InTx(tx, ctx, …)`, JOB-06, DB-16). No network call inside a transaction (BE-12).
✅ `await audit.recordInTx(tx, ctx, e); await queue.sendInTx(tx, 'm2.submit-deployment', p)`
❌ `queue.send(...)` after the transaction committed.

## 4. Conventions (read the file before writing that kind of code)

| Topic | File (under `docs/predev/`) |
|---|---|
| Folder layout, where files go | `02-Platform/Repository-Structure.md` |
| Backend (facades, `Result`, `ctx`, controllers, jobs, naming) | `02-Platform/Backend-Conventions.md` (BE-1…36) |
| Database and migrations | `02-Platform/Database-Conventions.md` (DB-1…46) |
| HTTP API | `02-Platform/API-Conventions.md` (API-01…25) |
| Jobs, queue, outbox | `02-Platform/Jobs-Queue-and-Outbox.md` (JOB-01…20) |
| Tests | `02-Platform/Testing-Conventions.md` (TST-01…15) |
| Logs and health | `02-Platform/Logging-and-Health.md` |
| Environment variables | `02-Platform/Configuration-List.md` |
| Contracts between modules | `04-Contracts/Contract-Catalogue.md` + `contracts.d.ts` |
| Security decisions and risks | `05-Security/Security-Decisions.md`, `05-Security/Risk-List.md` |
| Deferred questions per module | `07-Development-Plan/Deferred-Decisions/M1.md` … `M5.md` |

Short version: files kebab-case with a role suffix (`*.service.ts`, `*.facade.ts`, `*.table.ts`); `Result<T>` for business outcomes, throw only `PlatformError`; `ctx: CallContext` first (after `tx` for `…InTx`); Zod 4 strict schemas from `packages/contracts`; relative imports end in `.js`.

## 5. Commands (DECIDED names, ADR-001 rule 4; Local-Setup §4)

```bash
corepack enable && pnpm install        # install (pnpm version from package.json)
pnpm chainops:init                     # first time only: creates .env with generated secrets
pnpm dev:infra                         # daily local dev: postgres + hardhat-node in Docker (pnpm dev:infra:runs adds the docker proxy)
pnpm chainops:init:local               # once, after chainops:init: .env.local-dev + .env.local-api for native api/worker/web
pnpm dev:packages && pnpm dev:migrate  # then run api, worker, web from VS Code "Full local" or pnpm dev:api|dev:worker|dev:web
pnpm dev                               # optional prod-like check: full Compose stack with hot reload
pnpm lint && pnpm typecheck            # must pass before every commit (hook runs them)
pnpm test                              # unit tests
pnpm test:int                          # integration tests (Docker, Testcontainers)
pnpm test:e2e                          # Playwright, stack must be running
pnpm db:generate --name m4_add_run_approvals   # new migration (one per PR, DB-29)
pnpm db:migrate                        # apply migrations
pnpm db:seed:demo                      # provision offline demo accounts and a project on local Compose
pnpm openapi:generate                  # regenerate openapi.json + api-client
```
Run one workspace: `pnpm --filter @chainops/api test` (package names PROPOSED in `Repository-Scaffold-Spec.md`).

## 6. Git workflow (DECIDED, ADR-030 — overrides anything else you have read)
1. `main` is the only long-lived branch. **Never push to `main`. Never force-push to `main`.** There is no `dev` branch.
2. One ticket = one branch = one PR. Branch from the latest `main`, named `<issue-no>-<short-slug>` (3–5 words, no prefixes, ADR-030 r1.3):
   ✅ `git switch main && git pull --ff-only && git switch -c 123-verify-webhook-signatures`
   ❌ `git switch -c feature/webhooks dev`
3. Every commit: `<type>(<scope>): <description>` — imperative, lower case, no full stop, ≤ 72 characters, footer `Refs #<n>`.
   Types: `feat fix refactor test docs chore ci build perf style revert`. Scopes: `m1 m2 m3 m4 m5 platform contracts web db infra docs deps`. Breaking: `!` + `BREAKING CHANGE:` footer.
4. Commit when one coherent step builds and passes lint + typecheck: table + migration; service + unit tests; controller + integration test; one UI screen. Not one giant commit, not one per file save.
   ✅
   ```
   feat(m1): verify webhook signature on raw body

   Compare HMAC-SHA256 with X-Hub-Signature-256 before parsing (ADR-018 rule 2).

   Refs #123
   ```
   ✅ `test(m4): cover self-approval refusal` + blank line + `Refs #88`
   ❌ `WIP` · `updated stuff` · `feat: webhook + runs + ui + tests`
5. Review fixes: `git commit --fixup <sha>`, then before asking for review again:
   `git fetch && GIT_SEQUENCE_EDITOR=: git rebase -i --autosquash origin/main && git push --force-with-lease`
   No `fix typo` / `address review` commits reach `main`.
6. When `main` moves, use GitHub's **Update branch** merge (ADR-030 rule 3.3) or run `git fetch && git rebase origin/main && git push --force-with-lease` (ticket branches only).
7. **No AI attribution, ever:** no `Co-Authored-By:` naming an AI tool or vendor, no "Generated with …", no session links — in commits or PRs. Commit under your own identity (a lead may add review-doc commits under theirs). CI check `commit-hygiene` fails on AI trailers and bots. It allows `web-flow` as committer only for verified GitHub **Update branch** merges from `main` with a linked human author (ADR-030 rule 3.3). Human pair co-authors are fine.
8. Never use `git commit --no-verify`. Never rewrite history that is already on `main`.
9. Open a **draft** PR to `main` after the first commit. Title = same format as commits. Body = PR template with `Closes #<n>`, or `Refs #<n>` for approved partial delivery (ADR-030 r4.1). One ticket per PR, aim < ~600 changed lines.
10. The module owner approves every PR of their module (backup if the owner is the author or away); lead paths (contracts, migrations, platform, `docs/predev`, `.github`, agent files) need the lead — all enforced by CODEOWNERS (ADR-030 r5). The author merges with **Rebase and merge** once green and approved.

## 7. How to work a ticket
Plan (DECIDED, lead, 12 Dec 2026): `docs/predev/07-Development-Plan/redesign-2026-12/ChainOps-Working-Plan.md`. Tickets in the same folder: TM0–TM9 `ChainOps-Demo-Tickets.md` (`chainops-demo-tickets.json`, label `demo-path`), TM10–TM19 `ChainOps-Post-Demo-Tickets.md` (`chainops-post-demo-tickets.json`, label `post-demo`). Demo tickets come first.
**Every ticket ends in a visible result a person can test: screen + API + data together.** Never split work into backend-only and screen-only. Enablers (no product screen) are listed in the plan §1.
1. **Read the ticket**: outcome, visible result, "How to test" steps, original acceptance, Figma frames, size, "Start after" / "Accept after".
2. **Read the listed docs** and the module `AGENTS.md`. Open only the files you need; do not load whole folders.
3. **Plan**: write a short plan (files to add/change, tests, commits). For size L, get the developer's OK first.
4. **Tests first where practical**: domain rules, services, facades, job handlers. Test names start with the AC ID: `it('[AC-M4.4.F02-02] …')` (TST-02).
5. **Screen and API together.** The screen calls the real API; build it to Figma page `6290:39578` only, frame IDs in full. Add the seed data your own test steps need (S-02 gives the base); never hard-code demo values.
6. **Small commits** as in §6.4. Push and open a draft PR after the first one.
7. **Self-review against** `docs/predev/06-AI-Dev-Kit/Definition-of-Done.md`: permission check, archived-project test, delivered-twice test for handlers, audit event, no secrets, names from Rule 0 files.
8. **Hand over**: fill the PR template, mark ready, tell the developer what is ASSUMPTION or OPEN. A ticket is done only after a non-author has run its test steps (DoD A19).
9. **Module sign-off**: a module (TM0…TM19, a user feature, not M1…M5) is signed off in order on its gate issue by someone who did not build it, on `main`, without seeded shortcuts for anything an earlier module provides (DoD §B).

## 8. Stop and ask (do not decide alone)
Stop, write the question in the PR or ticket, and wait for the developer when:

1. **A contract would change** (`packages/contracts/**`, a facade signature, a job payload, an error code).
   ✅ "Ticket needs `getRunSummaries` to return `branch`. This changes C-007 (M1 + M2, M4, M5). Ask?"
   ❌ Adding `branch` to the type and updating three modules in one PR.
2. **A shared table or enum would change** (Shared-Tables T-01…T-31, Shared-Enums).
   ✅ "I need an index on `pipeline.pipeline_runs (project_id, created_at)`; it is a shared table. OK?"
   ❌ A new status value `retrying` in `RunStatus`.
3. **A security design would change** (auth, sessions, permissions, keys, signer, sandbox, webhook checks, SSRF guard).
   ✅ "Argon2 is slow in CI; keep the ADR-019 parameters and mock only in unit tests?"
   ❌ Lowering argon2 memory in production config.
4. **A requirement is unclear or two sources disagree** (S-REQ vs Figma vs ADR).
   ✅ "Figma shows 'Open/Acknowledged/Fixed', Shared-Enums says FindingPresence — use Shared-Enums and raise a design note?"
   ❌ Picking the Figma labels for stored values.
5. **An ADR decision conflicts with one of the four Rule-0 files.**
   ✅ "ADR-022 says Sepolia needs a human approval; `contracts.d.ts` allows `source: 'system'` for Sepolia. Which wins?"
   ❌ Coding whichever is easier.
6. **You would touch another module's folder beyond what the ticket lists.**
   ✅ "Fix needs a change in `m3-monitoring/application/`; ticket is M2. Split or ask M3?"
   ❌ Editing M3 code "quickly" inside an M2 PR.
7. **You want a dependency that no ADR names.**
   ✅ "Need a CSV library; ADR-021 has `toCsvCell()` only. Add one or write a helper?"
   ❌ `pnpm add lodash` for one function.

## 9. Agent-specific files
- Claude Code: `CLAUDE.md` imports this file and adds Claude-only notes. Project settings: `.claude/settings.json` (attribution off, `.env` reads denied).
- Codex: reads this file; module files when started in the module folder. Keep files short (Codex stops reading project docs at 32 KiB combined; checked 4 Dec 2026).
- Team playbook: `docs/predev/06-AI-Dev-Kit/Agent-Workflow.md`.
- Antigravity: workspace rule `.agents/rules/chainops.md` points here (ASSUMPTION: Antigravity may not read `AGENTS.md` by itself; the rule makes sure).
- Shared skills (`.agents/skills/`, inventory in `SKILL-INVENTORY.md`): `chainops-implementation`, `chainops-testing`, `chainops-git-pr-workflow`, `chainops-code-review` (Claude's review entry point; loads `chainops-security-deployment-review` and `chainops-documentation-consistency` only when needed). Identical copies in `.claude/skills/`; CI fails on drift. One skill per task.
- Review handoff (M/L, lead-path and security tickets): `docs/reviews/<issue>/handoff.md` → Claude writes `docs/reviews/<issue>/review.md`; both committed on the ticket branch (ADR-031 d4).

## 10. Token budget (ADR-031)
- One ticket per session; plan first; `/clear` (or a new chat) before the next ticket.
- Replies: 5 lines or fewer unless asked. No recap of the diff, no restating code, no praise.
- Read files by path and section; never whole folders. Use the built-in read-only search agent for wide searches.
- No extra subagents except the one review pass before the PR.
