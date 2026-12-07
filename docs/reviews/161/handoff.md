# Review Handoff - #161 Security scans and findings tables

## 1. Phase

- Ticket: #161 / T-M4-002 — add security scans and findings tables
- Module: M4 Security & Governance
- Developer: Kaveesha Nethmal
- Development tool: Codex
- Date: 2026-12-07

## 2. Objective

Persist normalized security findings and exact scan evidence in the M4-owned schema. Verify the two ticket acceptance criteria against PostgreSQL 18 and the actual migration workflow.

## 3. Implemented

- T-22 stores one scan per run and distinguishes running, failure and successful zero counts. Its five JSONB counts must be nonnegative JavaScript-safe integers. A same-schema guard freezes terminal rows and protects run bindings.
- T-23 stores project-scoped finding identity. The same-schema guard protects the ID, project, fingerprint, first-seen run and creation time while allowing approved lifecycle-shaped changes. Presence and acknowledgement are independent.
- The custom migration adds seven restrictive FKs to M1 and M5 primary keys and revokes app-role deletion and truncation on both evidence tables.
- The scoped LATER-M4-015 decision covers T-22 and T-23. T-24 through T-27 are open.

## 4. Changed files

- A `apps/api/db/migrations/0018_m4_add_security_scans_findings.sql`
- A `apps/api/db/migrations/0019_m4_security_scan_finding_integrity.sql`
- A `apps/api/db/migrations/meta/0018_snapshot.json`
- A `apps/api/db/migrations/meta/0019_snapshot.json`
- M `apps/api/db/migrations/meta/_journal.json`
- A `apps/api/src/modules/m4-governance/infra/tables/code-list.ts`
- A `apps/api/src/modules/m4-governance/infra/tables/findings.int.spec.ts`
- A `apps/api/src/modules/m4-governance/infra/tables/findings.table.ts`
- A `apps/api/src/modules/m4-governance/infra/tables/security-scans.int.spec.ts`
- A `apps/api/src/modules/m4-governance/infra/tables/security-scans.table.ts`
- A `apps/api/test/support/db/evidence-constraints.ts`
- A `apps/api/test/support/m1/governance-runs.ts`
- M `docs/predev/07-Development-Plan/Deferred-Decisions/M4.md`

## 5. Approved references

- Kaveesha Nethmal, M4 owner, approved Checkpoint 1 on 2026-12-07 and amended the count bound, scan and finding update guards, nullable acknowledgement note, privilege tests and the deferred-decision record. The owner separately approved a single PR with the full PostgreSQL test matrix. The implementation and tests contain 821 handwritten lines before the review documents, plus 5,850 generated migration and metadata lines.
- `docs/predev/03-Shared-Data/Shared-Tables.md` — SC-2, SC-8, T-22 and T-23. `Shared-Enums-and-States.md` in the same directory — codes 33–38 and SM-5/6.
- `docs/predev/02-Platform/Database-Conventions.md` — DB-12, DB-14/15, DB-19, DB-27, DB-29–38. ADR-004 and ADR-005 specify schema, migration, ID and time conventions.
- `docs/predev/01-Decisions/ADR/ADR-022-governance-run-approval.md` §6, ADR-026 §§8 and 13, ADR-027 §1, ADR-021 §§4 and 5, and ADR-029 Rule 0.
- `packages/contracts/src/m4/stages.ts` and `scans.ts` — C-009 and C-016. Requirements FR-M4-001–015, AC-M4.1.F02-01–03, BR-003 and BR-005.
- Open: LATER-M4-001, LATER-M4-002, LATER-M4-004, the fingerprint algorithm and encoding, and T-24–T-27 under LATER-M4-015.

## 6. Acceptance criteria

| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
| --- | --- | --- |
| #161 migrations-check | Met | Journal and snapshots clean, unchanged generation and 20/20 fresh and upgrade. GitHub implementation check passed. |
| #161 pipeline run foreign keys | Met | AC-M4.1.F02-02 and T-23 integration tests exercise real run references, rejected references and parent restriction. DB-14 test verifies all seven FK definitions. |
| AC-M4.1.F02-01–03 | Met at schema level | Findings and scan integration specs certify stored fields, exact run and revision, and failed versus successful zero-count rows. |

## 7. Verification

| Command | Scope | Result (PASS / FAIL / NOT RUN) | Notes |
| --- | --- | --- | --- |
| `pnpm install --frozen-lockfile --store-dir /workspace/work/chainops-161-tools/store` | Workspace | PASS | Node 24.23.0 and pnpm 12.25.1 |
| `pnpm lint`, `pnpm typecheck` | Workspace | PASS | Prettier formatting and typed test assertions verified. Commit hooks passed. |
| `pnpm test` | Workspace | PASS | 1,091 passed |
| `pnpm --filter @chainops/api test:int src/modules/m4-governance/infra/tables` | M4 and migrated PostgreSQL | PASS | 10 passed on implementation commit |
| `pnpm test:int` | Full PostgreSQL suite, initial local run | FAIL | 431 passed, one skipped, two DB-37 startup tests reached their existing five-second timeout. |
| `pnpm test:int --maxWorkers=1` | Full PostgreSQL suite, isolated local rerun | PASS | 59 files, 433 passed, one optional Hardhat skip. Test code and timeouts unchanged. |
| `pnpm build`, `pnpm openapi:generate` | Workspace and client/spec | PASS | Production build passed. OpenAPI spec and typed client were unchanged. |
| `node --test ".github/scripts/test/*.test.mjs"` | CI scripts | PASS | 52 passed |
| `node .github/scripts/migration-journal.mjs`, `pnpm --filter @chainops/api exec drizzle-kit check`, and the same filtered command with `generate` | Migration journal, snapshots and drift | PASS | Base SHA set to verified main. SQL and metadata checksums unchanged. |
| `bash .github/scripts/migrations-apply.sh` | Private PostgreSQL 18.7 | PASS | Fresh 20/20 and main-to-branch upgrade 20/20 |
| GitHub Actions | Published implementation commit | PASS | [CI: 12 jobs](https://github.com/intelli-collective/ChainOps/actions/runs/47855365394) and [E2E](https://github.com/intelli-collective/ChainOps/actions/runs/47855365388) passed on the implementation code commit. |

- Coverage: UNAVAILABLE - these commands did not print coverage.
- Not run locally: Playwright E2E, which exercises UI and runtime flows outside this persistence change.
- Test limitations: one existing optional Hardhat RPC test skips when `CHAINOPS_LOCAL_RPC_URL` is unset. Table tests use the actual app role with rollback transactions and real provider fixtures. No application-layer tenant, authorization, or scanner behavior is asserted.
- Initial local attempts caught a fixture brand typing issue, an incorrect expected PostgreSQL code for a restricted parent delete, formatting of generated JSON, and unsafe matcher typings. The branch fixes these and the corrected focused suite passes.

## 8. Known limitations and unfinished items

- Future services must validate exact project, branch and commit against trusted run evidence, authorize the actor, and finalize scans with compare-and-set from `running`. SQL FKs verify existence of provider IDs.
- Future normalization must neither fabricate a source position nor discard unnormalizable findings to report a successful clean scan. LATER-M4-001 owns classification and missing-location handling.
- Future finding reconciliation and observation history own comparison of successful complete main-branch scans. Acknowledgement commands and audit events remain downstream.
- Main migration position is 0017 at the recorded base. #380 and #382 both occupied 0018 at generation. Regenerate #161 under DB-31 if main gains a migration. No regeneration was needed at this handoff.

## 9. Git

- Base branch: main
- Base commit SHA: 29d1bfd1138ba4a1e424895f78fba075f4f9a1a6
- Implementation branch: `161-add-security-scan-tables`
- Reviewed implementation revision: 643828de4eb76dc3da92f9a0cc3a29df9b5a4294 (review tip including the approved decision record)
- Implementation code commit SHA: 31a1027c7791e11d8b86eb7fc2f911e585abdb22
- Pushed to origin: yes for the implementation commit
- Working tree at handoff: clean before adding this file
- PR: https://github.com/intelli-collective/ChainOps/pull/385 (draft, Trishan0 and Fazreen11 requested)

## 10. Instructions for Claude's review

- Review range: `29d1bfd1138ba4a1e424895f78fba075f4f9a1a6...643828de4eb76dc3da92f9a0cc3a29df9b5a4294`
- Focus first on the generated and custom migrations, PostgreSQL NULL and JSONB edge cases, stable identity and terminal scan updates, app-role privileges, tenant boundaries, and recorded checkpoint decisions.
- Security surfaces touched: B, C, F and K.
- Documentation consistency check needed: yes, scoped LATER-M4-015, future application responsibilities and unchanged contracts.
- Commands to re-run: focused governance integration, journal/check/generate, and fresh plus upgrade migration apply.
- Out of scope: #94, Slither execution, normalization and policy services, lifecycle reconciliation, acknowledgement authorization, UI and per-scan observation history. The human migration and code-owner approvals remain required.
