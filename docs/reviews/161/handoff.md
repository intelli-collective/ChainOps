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

## Fix round 1

- Previous reviewed revision `643828de4eb76dc3da92f9a0cc3a29df9b5a4294` on `29d1bfd1138ba4a1e424895f78fba075f4f9a1a6`.
- New revision for review `37a9f6e28c27ab88990e3d0a047ef7d9960180be` on `7aa3ec0c41a35518006a1adb0396e045e90e61eb`. Corrected implementation code is in `9b7a4abf4af55f5a8ba0064e2f3391347d3c3150`.
- Original independent review `2c284fbdcd816735da0e25281cc774caa7e6db7b` replayed as `f42d7afee63d1b0ded691be2ebcb757684a7ff8f`. The review file, authorship, committer provenance and dates were verified against the original.
- Owner approval for the schema, larger PR and all correction dispositions is [recorded on PR #385](https://github.com/intelli-collective/ChainOps/pull/385#issuecomment-7492376665).

| Finding | Correction | Evidence |
| --- | --- | --- |
| R161-01 | Rebased onto main's inbox-index migration and regenerated M4 as 0019 and 0020. Reapplied the custom SQL byte for byte. | Journal, Drizzle and fresh and upgrade migration checks passed. |
| R161-02 | Added Unicode-aware nonblank checks while retaining null tool versions and exact stored text. | New scan and finding PostgreSQL tests cover empty, ASCII and Unicode whitespace plus accepted values. |
| R161-03 | Documented the fingerprint as authoritative while preserving the existing guard and mutable reconciled metadata. | Lifecycle test updates detector, contract and source location while retaining stable identity. See scoped LATER-M4-015. |
| R161-04 | Moved the additional M4 fixture runs to 9001–9003. | Confirmed the range is separate from existing main fixtures. Focused and full integration passed. |

Full commands, results, CI links, original timeout evidence and remaining approvals are in [validation.md](./validation.md). Both ticket acceptance criteria passed against the regenerated migrations.

Review the delta with `git range-diff 29d1bfd1138ba4a1e424895f78fba075f4f9a1a6..2c284fbdcd816735da0e25281cc774caa7e6db7b 7aa3ec0c41a35518006a1adb0396e045e90e61eb..37a9f6e28c27ab88990e3d0a047ef7d9960180be`. Re-run the two focused PostgreSQL files, the migration checks against current main, and the fresh and upgrade apply. The original verdict applies to the first revision. Claude delta review and the required human approvals remain pending.

## Fix round 2

- Previous reviewed revision `37a9f6e28c27ab88990e3d0a047ef7d9960180be` on `7aa3ec0c41a35518006a1adb0396e045e90e61eb`. Original Round 2 review commit `19848652ee683e3900f48a1873be5d14f8ae91bd`.
- Regenerated implementation `bf29b72d664b3376518585edf5fa1a9c42adc981` on current main `cb883de9fa15b9ef5e05732dfe17c44c18b78444`. Both independent review rounds are preserved verbatim in rebased commits `baee4945726abd87a8ca20fd1de48c0ca54e9a5e` and `9aa122d980fca4834d16aa678a81bd8df278d894`, with their original author and committer metadata.
- **R161-05.** Main gained `0019_m1_add_deployer_wallets.sql` and `0020_m2_add_deployments_registry.sql`. Restored upstream snapshots and journal, then regenerated `0021_m4_add_security_scans_findings.sql` and `0022_m4_security_scan_finding_integrity.sql` under DB-31. Both SQL files match the reviewed pair byte for byte. Snapshot ancestry, upstream table definitions and the full journal prefix were verified. The PR diff outside migrations was identical before this handoff.
- **Validation.** Frozen install, lint, typecheck, build, OpenAPI drift, the 64 CI-script tests and commitlint passed. The Rule-0 check reported the same 11 advisories. Journal and Drizzle checks passed, and generation left the migration files unchanged. PostgreSQL 18.7 applied 23/23 migrations on both the fresh and current-main upgrade paths. The 12 focused M4 integration tests passed. The full suites passed with 1,122 unit tests and 472 integration tests at default parallelism, with one optional Hardhat skip.
- **Review scope.** Review only the regenerated SQL, snapshots and journal for R161-05. Compare with `git range-diff 7aa3ec0..1984865 cb883de..9aa122d` and repeat journal, drift, fresh and upgrade checks and focused M4 integration. The [PR checks](https://github.com/intelli-collective/ChainOps/pull/385/checks) report CI for the published head. Migration-only delta review and the existing human approvals remain pending.
