# Review Handoff - #85 feat(contracts): add module facade interfaces and DI tokens for m1–m5

## 1. Phase
- Ticket: #85 / T-P-006 - feat(contracts): add module facade interfaces and DI tokens for m1–m5
- Module: platform (contracts package; lead path). Provider folders cover M1–M5
- Developer: Dulmina03
- Development tool: Claude Code (Opus 5.5)
- Date: 2026-12-04

## 2. Objective
Publish every cross-module facade interface from contracts.d.ts in `packages/contracts/src/m1…m5/`, one provider per folder, with a DI token per facade, so that modules can build against the facades (or their stand-ins) in parallel. Types only.

## 3. Implemented
- contracts.d.ts §5–§16: one file per contract in the provider's folder (M5: §5, §6, §7, §16; M1: §8–§11; M4: §12; M2: §13; M3: §14). §15: each `…DashboardProvider` goes in its own module's folder; the composition types (`DashboardSummaryProvider`, `DashboardSection`, `ProjectDashboard`, `ReleaseReport`) go in `m5/dashboard.ts`
- Every file starts with `// @provider` / `// @consumers` (consumers taken from the Contract-Catalogue rows)
- §18: 32 DI tokens in `mX/tokens.ts` as `Symbol.for("chainops.<mX>.<TOKEN>")`. Folder indexes re-export types with `export type *` and tokens with `export *`
- Names #82 already ported are imported, not redefined: `AuditAction`, `AuditResourceType`, `NotificationType` (common/), and `NotificationDataByType`, `RecipientHints`, `JobEnvelope`, payloads, `QueueName`, `ModulePrefix` (jobs/). `m5/notification.ts` re-exports the notification types (as #82 handoff §8 required)
- `rule0-names.spec.ts`: a one-line typing fix (`Object.entries(contracts as Record<string, unknown>)`). The namespaces now hold symbols, which broke the type predicate; the test's behaviour is unchanged

## 4. Changed files
- A `packages/contracts/src/facades.spec.ts`
- M `packages/contracts/src/rule0-names.spec.ts`
- `packages/contracts/src/m1/`: M index.ts; A artifacts, dashboard, environments, github-status, lifecycle-hooks, project-setup, queue, rpc, runs, sandbox, signer, tokens (.ts)
- `packages/contracts/src/m2/`: M index.ts; A attempt-port, dashboard, lifecycle-hooks, preflight, registry, tokens (.ts)
- `packages/contracts/src/m3/`: M index.ts; A dashboard, member-hooks, tokens, watcher-read (.ts)
- `packages/contracts/src/m4/`: M index.ts; A approvals, dashboard, gate, governance, policies, scans, stages, tokens (.ts)
- `packages/contracts/src/m5/`: M index.ts; A audit, dashboard, members-directory, notification, permission, project-commands, project-lifecycle, tokens (.ts)

## 5. Approved references
- docs/predev/04-Contracts/contracts.d.ts - §5–§16 (source of every declaration, copied as is), §18 (token names)
- docs/predev/04-Contracts/Contract-Catalogue.md - C-001…C-035 table (provider and consumers for the headers)
- docs/predev/01-Decisions/ADR/ADR-011-ci-images-compose-contract-rule.md - r8 (one provider per folder, headers), r9 (contract change approval)
- docs/predev/01-Decisions/ADR/ADR-002-backend-nestjs-modules.md - r12 (DI tokens)
- docs/reviews/82/handoff.md §8 - items deferred to this ticket
- Not approved / open: the `Symbol.for` token values (ASSUMPTION, see §8)

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Every interface in contracts.d.ts exists exactly once | Met for §5–§16; §17 is excluded (see §8) | `facades.spec.ts` "[AC-T-P-006-01] %s is declared exactly once" / "lives in its provider folder"; `pnpm typecheck` (AuditDetailsByAction keys = AuditAction) |
| `pnpm typecheck` passes; no implementation code | Met | `pnpm typecheck` PASS; `facades.spec.ts` "[AC-T-P-006-01] no implementation" (no exported function or class; only tokens as consts) |
| Lead approved; all five owners tagged and commented | Not met (pending) | PR #312 is a draft; the owners still have to be tagged |
| (scope) DI token per facade in the provider folder | Met | `facades.spec.ts` "[AC-T-P-006-02] …" (32 tokens, one owner each, `Symbol.keyFor` matches) |
| (scope) `@provider` / `@consumers` headers | Met | `headers.spec.ts` (all files) |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm lint` | repo | PASS | |
| `pnpm typecheck` | repo | PASS | also ran in the pre-commit hook |
| `pnpm --filter @chainops/contracts test` | contracts | PASS | 7 files, 607 tests |
| `pnpm --filter @chainops/contracts build` | contracts | PASS | |
| `npx prettier --check packages/contracts/src` | contracts | PASS | |
- Coverage: UNAVAILABLE - types only; coverage was not run
- Not run, and why: `test:int`, `test:e2e` - no runtime code changed
- Test limitations: local Node 22.23.5 (engine wants 24.23.0; pnpm warned)

## 8. Known limitations and unfinished items
- §17 (C-037: `ProblemDetails`, `ErrorMessageTable`, `ErrorDisplay`, `ActionAvailability`) not ported: tickets T-P-015 / T-P-024 own C-037
- `toWatcherDisplay` and `sha256OfStoredBytes` not added: they are code and this AC says "no implementation code". Only the `WatcherDisplay` type is here. They need a follow-up ticket (owner: lead / M3)
- ASSUMPTION: token values are `Symbol.for("chainops.<mX>.<TOKEN>")`, so that two copies of the package resolve to the same token. If the lead wants plain `Symbol()`, only the five `tokens.ts` files change
- ASSUMPTION: `SIGNER` is exported from contracts `m1` (the ticket says tokens come from the provider folder). contracts.d.ts says "not exported from M1's public index"; read as the apps/api M1 module, so the binding stays worker-only (R8)
- Size: ~1,950 non-test lines, almost all copied declarations (prettier expanded long lines); above the ~600 target
- Open questions for owners: lead - the `Symbol.for` values, the `SIGNER` export, and who owns the `toWatcherDisplay` follow-up

## 9. Git
- Base branch: main
- Base commit SHA: 6f9238eb52dba4cbe713607afdfba1f8c86d848c
- Implementation branch: 85-add-module-facade-interfaces
- Reviewed implementation commit SHA: 9150e44295835479dde9be6f26f93a5fb9c8d0db
- Pushed to origin: yes
- Working tree at handoff: clean
- PR: https://github.com/intelli-collective/ChainOps/pull/312

## 10. Instructions for Claude's review
- Review range: `6f9238eb52dba4cbe713607afdfba1f8c86d848c...9150e44295835479dde9be6f26f93a5fb9c8d0db`
- Focus first on: whether the declarations are faithful to contracts.d.ts (quotes were converted and prettier reformatted, nothing else); `m5/audit.ts` against common `AuditAction`; the token files; the folder placement of the §15 types; `facades.spec.ts` regexes
- Security surfaces touched (A-K): none at runtime. The signer and sandbox types (`m1/signer.ts`, `m1/sandbox.ts`) are only declarations
- Documentation consistency check needed: yes - header consumers vs the Contract-Catalogue
- Commands to re-run: `pnpm --filter @chainops/contracts typecheck && pnpm --filter @chainops/contracts test`
- Out of scope, don't review: files under `common/`, `errors/`, `jobs/` (unchanged, from #82)

## Fix round 1 - 2026-12-05
- Fixes squashed with `--autosquash` and rebased on the new main; pushed with `--force-with-lease`
- New base commit SHA: b6347beb8339d44a804d8307ad0801423eeb70c9 (main moved; rebase was clean)
- New reviewed implementation commit SHA: 1ac2470329fa033e388cc46a2638cfd5be1d8a7f (was 9150e44 on base 6f9238e)
- Re-review range: `git range-diff 6f9238e..9150e44 b6347be..1ac2470`
- R85-01: removed `SIGNER` from `m1/tokens.ts`. contracts.d.ts §18 and ADR-017 r1.2 say it is exported only from `@chainops/m1/signer-internal`, so M1 creates it there in its signer ticket. `facades.spec.ts` now checks that no provider folder exports it (31 public tokens + 1 internal)
- R85-03: `m1/queue.ts` consumers → `m1, m2, m3, m5` (C-006); `m2/tokens.ts` consumers add `m3` (C-026)
- R85-04: `facades.spec.ts` allows `common/` or `jobs/` only for the 30 names #82 ported (`PORTED_BY_82`)
- Still open for the lead: R85-02 (where token values live, `Symbol.for`), R85-05 (follow-up ticket for `toWatcherDisplay` / `sha256OfStoredBytes`), R85-06 (PR size)
- Verification: `pnpm --filter @chainops/contracts typecheck` PASS; `… test` PASS (7 files, 607 tests); `… lint` PASS; `npx prettier --check packages/contracts/src` PASS; pre-commit repo typecheck PASS
