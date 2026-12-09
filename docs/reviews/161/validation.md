# #161 correction-round validation

## Revisions and approvals

| Item | Revision |
| --- | --- |
| Original base | `29d1bfd1138ba4a1e424895f78fba075f4f9a1a6` |
| Original reviewed revision | `643828de4eb76dc3da92f9a0cc3a29df9b5a4294` |
| Original independent review commit | `2c284fbdcd816735da0e25281cc774caa7e6db7b` |
| Replayed independent review commit | `f42d7afee63d1b0ded691be2ebcb757684a7ff8f` |
| Current base | `7aa3ec0c41a35518006a1adb0396e045e90e61eb` |
| Corrected code commit | `9b7a4abf4af55f5a8ba0064e2f3391347d3c3150` |
| Revision for delta review | `37a9f6e28c27ab88990e3d0a047ef7d9960180be` |

The independent verdict was **PASS WITH WARNINGS** for the original reviewed revision. The rebased commit preserves the original review file byte for byte, the commit message, and its author and committer identities and dates. See the [original review commit](https://github.com/intelli-collective/ChainOps/commit/2c284fbdcd816735da0e25281cc774caa7e6db7b).

Kaveesha Nethmal confirmed the Checkpoint 1 schema approval, the decision to keep the full PostgreSQL matrix in one PR, and the four correction dispositions from the linked GitHub account. Claude delta review, Trishan0's M4 backup and migration approval, and Fazreen11's M5 reference review are pending. [Owner authorization](https://github.com/intelli-collective/ChainOps/pull/385#issuecomment-7492376665)

## Finding dispositions

| Finding | Disposition | Verification |
| --- | --- | --- |
| R161-01 | Rebased the ticket branch on main with the M5 inbox index at 0018. Restored main's journal and snapshot prefix and regenerated the two M4 entries in order. | Journal prefix, Drizzle check, unchanged generation and database application. |
| R161-02 | Added nonblank checks for scan branch and known tool version and for finding detector, title, file and contract. Strengthened the existing fingerprint check. | PostgreSQL rejects empty, ASCII whitespace and Unicode whitespace on all seven fields. It retains nonblank text as supplied and permits a null tool version. |
| R161-03 | Retained the existing five-column finding guard. Recorded the fingerprint as the authoritative stable identity in scoped LATER-M4-015. | Lifecycle test updates detector, contract, file and line while retaining the fingerprint and first-seen binding. |
| R161-04 | Moved the ChainVault follow-up run fixtures to 9001–9003. | Searched current main for the selected range and used the existing rollback transaction support. |

The structural checks use the Unicode White_Space character set in `btrim`. LATER-M4-001 and future normalization own semantic validation of repository-relative paths, detector metadata and source locations. Future acknowledgement services own authorization and timestamp semantics. The database enforces the stored identity and its immutability. Future reconciliation verifies compatibility with that identity before updating metadata. Fingerprint design and any further immutable fields remain open. T-24 through T-27 remain open.

## Migration verification

- Main's `0018_m5_notifications_inbox_index.sql` and its snapshot are identical to the baseline. The journal check verifies the complete upstream prefix and increasing timestamps.
- Generated `0019_m4_add_security_scans_findings.sql` using `pnpm db:generate --name m4_add_security_scans_findings`. Then ran `pnpm db:generate --custom --name m4_security_scan_finding_integrity` and reapplied the original SQL byte for byte as `0020_m4_security_scan_finding_integrity.sql`.
- The two M4 migrations are the only new SQL files in the PR. The focused suite confirms all seven foreign keys, the scan and finding guards, the JSONB bounds, and effective privileges using `chainops_app`.
- PR #382 still has a conflicting 0018 and needs its own DB-31 regeneration. #161 is based on the merged #380 migration.

## Local validation

Node 24.23.0, pnpm 12.25.1 and PostgreSQL 18.7. The migration apply script used a private container and the current main SHA as its base.

| Command | Exit | Evidence |
| --- | --- | --- |
| `pnpm install --frozen-lockfile --store-dir /workspace/work/chainops-161-tools/store` | 0 | Pinned toolchain accepted the lockfile. |
| `pnpm lint`, `pnpm typecheck`, `pnpm exec eslint scripts .github/scripts/test/ticket-contract-checks.test.mjs` | 0 each | Workspace and standalone tooling lint passed. |
| `pnpm test` | 0 | 1,107 passed. |
| `pnpm --filter @chainops/api test:int src/modules/m4-governance/infra/tables` | 0 | 12 passed across two files, including privileged actions denied for `chainops_app` and legitimate writes. |
| `pnpm test:int` | 0 | Default parallelism. 61 files, 456 passed and one optional Hardhat RPC skip. |
| `pnpm build`, `pnpm openapi:generate` | 0 each | Build passed and committed OpenAPI and client files matched. |
| `node scripts/check-contract-names.mjs` | 0 | 11 advisory notices: two approved table additions, seven expected FK tuple literals and two valid `succeeded` test values. The shared contracts and approved catalogues are unchanged. |
| `node --test ".github/scripts/test/*.test.mjs"` | 0 | 64 passed. |
| `node .github/scripts/migration-journal.mjs` | 0 | `BASE_SHA` set to current main. |
| `pnpm --filter @chainops/api exec drizzle-kit check` and the same command with `generate` | 0 each | No schema changes. SQL and metadata checksums stayed identical. |
| `bash .github/scripts/migrations-apply.sh` | 0 | Fresh 21/21 and upgrade from current main 21/21. |
| `pnpm exec commitlint --from origin/main --to HEAD` | 0 | Conventions and ticket references verified. |

The first-round full local integration run reported two DB-37 five-second startup timeouts. The original handoff and review keep that evidence. The correction round uses default parallelism and the existing timeouts. The default-parallel correction run passed on its first attempt.

The optional Hardhat RPC test is skipped locally without `CHAINOPS_LOCAL_RPC_URL`. E2E and the API image build run in GitHub Actions.

## GitHub Actions

All 13 [CI jobs](https://github.com/intelli-collective/ChainOps/actions/runs/47894421250) and [E2E](https://github.com/intelli-collective/ChainOps/actions/runs/47894421133) passed for the reviewed revision. This includes `migrations-check`, the full `test-integration` job, the API image build and commit hygiene. The earlier CI run for the same SHA was superseded by the PR description update.

The [PR checks](https://github.com/intelli-collective/ChainOps/pull/385/checks) show results for the current published head.
