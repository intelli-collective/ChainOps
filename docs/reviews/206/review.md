# Claude Review - #206 feat(m3): create an event alert rule

## 1. Phase and reviewed revision
- **Handoff:** docs/reviews/206/handoff.md, plus docs/reviews/206/refresh-2026-12-18.md (latest scope and verification).
- **Module / developer / tool:** M3 / achinthailusha / Codex.
- **Review range:** 6c63af8...41ab14d (branch 206-create-alert-rules, PR https://github.com/intelli-collective/ChainOps/pull/477).
- **Revision check:** the refresh pins `8c89f49` on base `6c63af8`. `41ab14d` is that same implementation with one formatting-only fixup squashed into `feat(db)` (see R206-01). `merge-base origin/main HEAD` = 6c63af8. The changed files match the handoff §4 groups and the refresh. The C-026 extension, M2 facade and canonical docs are listed in the refresh.
- **Reviewer:** Claude (Opus 5.5), 2026-12-20.
- **Skills applied:**
  - code-review;
  - security-deployment-review, limited to surfaces B (authorization, tenancy, archive), F (ABI evidence), J (fixtures, audit) and K (idempotency);
  - documentation-consistency (C-026, Permission-Catalogue row 29, Error-Codes, Jobs-and-Events #17).

## 2. Overall decision
**PASS WITH WARNINGS** - The ticket's acceptance criteria are met and verified with real-PostgreSQL tests that I re-ran. The remaining items are approvals and acceptance steps owned by other people.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R206-01 | Low | apps/api/db/migrations/meta/{_journal,0032_snapshot,0033_snapshot}.json | CI `lint` failed on head f715d54: Prettier reported these 3 generated files, so the PR could not merge. | Run `prettier --write` on the 3 files and squash the result into `feat(db)` with `--fixup`. Done in 94498ba. `pnpm lint` 8/8 PASS. | CONFIRMED | Fixed |
| R206-02 | Low | docs/reviews/206/refresh-2026-12-18.md "Publication status"; handoff.md §9 | Both are out of date. The refresh says the push failed, but the branch is on origin (f715d54). The handoff pins SHA 3e78cec, which the later refresh replaced. | Record the current published head and reviewed SHA in a handoff fix round. Done in the same docs commit as this review. | CONFIRMED | Fixed |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| F-14: create an event rule (persisted, project-scoped, audited) | Partially met → refresh: real Registry included | Met | `alert-rules.service.ts:141-229`. The Registry and ABI reads finish before the transaction (BE-12). The project-active check, recipient check, insert and `m3.alert_rule.changed` audit all run in one transaction (R11). Test `[AC-M3.6.F01-04] persists the rule, selected members and real audit atomically`. |
| AC-M3.6.F01-01: invalid input refused | Met | Met | Strict Zod body; ABI-event check; active-target check, including evidence from other projects; `M3_RULE_INVALID` and `M3_RULE_RECIPIENT_NOT_MEMBER` (Error-Codes rows 149-150). 20 HTTP and service tests. |
| AC-M3.6.F01-04: every change audited | Met | Met | Create, enable and disable each write one audit row. A replayed disable writes no second audit. If the audit fails, no rule row remains (rollback test). |
| Recipients are current project members | Met | Met | Members are checked through C-003 `findProjectMemberByEmailInTx` inside the transaction. An org Owner outside the project is refused. A removed member blocks re-enabling the rule. |
| Permissions and tenancy (R2, API-06) | - | Met | Reads require `project.view`. Target, create and status require `alertRule.manage` (Permission-Catalogue row 29). A path project that differs from the caller's context returns 404, and cursors are bound to the project. |
| Archived project | - | Met | Archived projects reject create and status changes (`assertProjectActiveInTx`); existing rules stay readable (ADR-024). |
| Idempotency (API-18) | - | Met | A UUID `Idempotency-Key` is required. Replaying the same create returns one rule and one audit row (test). |
| AC-M3.6.F01-03, enabled-only evaluation | Not verified | Not in scope | Evaluation belongs to #249. This ticket stores the status only. |
| Non-author F-14 acceptance / DoD A19 | Not verified | Not verified | This step must be done manually by someone other than the author (see §9). |

Not counted as requirements: only the "Event volume" rule type is offered, which the developer approved on 2026-12-15 (scope.md). Transaction rules belong to #252, and edit/delete to #290.

## 7. Security observations
- **B: authorization, tenancy and archive.**
  - Every route has exactly one `@Requires` (R2).
  - The service re-asserts the permission, every query filters on `projectId`, and the path project is checked against the caller's context.
  - Status writes lock the row (`FOR UPDATE`) and compare its version.
  - A system actor cannot create a rule (`M5_FORBIDDEN`).
- **F: ABI evidence.**
  - Event signatures come only from the stored artifact ABI (`alertRuleEvents`), and anonymous events are excluded.
  - Contract evidence must belong to one of this project's active targets, so readable evidence from another project is refused (test).
- **J: fixtures and audit.**
  - No secrets are present.
  - Audit details hold IDs and field names only.
- **K: idempotency.** Handled by the global M5 interceptor, and the key is required on both writes.
- **Database.**
  - The custom migration only adds FKs to primary keys (DB-15) and `GRANT`s to `chainops_app`.
  - No other module's table is imported in code.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `vitest run --project unit src/modules/m3-monitoring` | PASS 18 (rules domain) | PASS 58/58 (whole M3 unit suite) |
| `vitest run --project integration --maxWorkers=1` rules HTTP + service + M2 registry contract + seed | PASS 46 | PASS 46/46 (Docker 29.10, real PostgreSQL) |
| `pnpm typecheck` | PASS | PASS 7/7 |
| `pnpm lint` | FAIL in CI on f715d54 | PASS 8/8 after R206-01 |
| rules + shell web specs | PASS | PASS 19/19 |

- **Test quality:** high. The tests run against real PostgreSQL and the real M5 audit, cover rollback and replay, and check membership changes over time.
- **Missing tests:** none required for this scope. A browser test of the live (non-fixture) create flow is part of the non-author acceptance step.

## 9. Unverified items and warnings (owners)
- **Contract change (R4, ADR-011 r8-9).** The PR adds the C-026 `listActiveReleases` method (`packages/contracts/src/m2/registry.ts`) and its M2 facade, and updates `contracts.d.ts` and `Contract-Catalogue.md`. The change is additive and was approved by the developer on 2026-12-18. It **still needs approval from the M2 owner (Dulmina03) and the lead (Trishan0)** on the PR; CODEOWNERS enforces this. Owner: Trishan0 and Dulmina03.
- **Migrations 0032/0033.** These clash with #249's 0032/0033. Whichever PR merges second must regenerate (DB-31). Owner: achinthailusha.
- **Non-author acceptance.** Someone other than the author must run F-14's steps on the Compose stack against a real deployed contract. Owner: the TM8 tester.
- **Shared `links.ts` additions** (`alertRules`, `createAlertRule`). Lead review is needed. Owner: Trishan0.
