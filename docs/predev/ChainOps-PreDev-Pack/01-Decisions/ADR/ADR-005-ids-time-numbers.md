# ADR-005 — IDs, time, numbers and chain identifiers; archive flag

Status: Accepted (owner, 2026-12-03, Gate 1) · **Amended by ADR-029 (3 Dec 2026)**

Terms used here:
- **UUID v7**: a 128-bit unique ID whose first bits are a timestamp, so new IDs sort roughly by creation time. Written as `0193f1c2-7a4b-7c3d-9e8f-0123456789ab`.
- **`timestamptz`**: PostgreSQL "timestamp with time zone". It stores an exact instant (internally UTC).
- **Wei**: the smallest unit of ether. 1 ETH = 10^18 wei. Values exceed JavaScript's safe integer limit (2^53 − 1).
- **`bigint`**: in PostgreSQL a 64-bit integer; in TypeScript the native arbitrary-size integer type (`123n`).
- **`numeric(78,0)`**: a PostgreSQL exact integer with up to 78 digits (enough for any 256-bit value).
- **EIP-55 checksum casing**: mixed upper/lower-case address form that detects typos.
- **Soft delete**: marking a row deleted (e.g. `deleted_at`) instead of removing it.
- **Tombstone**: a row kept only as a marker that something was deleted, with its history.

## Context
- Networks: Local Hardhat (chain 31337) and Sepolia (11155111); warning below 0.02 ETH (DECIDED, master prompt §1.3); balance-low fires once below 0.02 ETH [Gate1 OQ-39].
- Archive project: PM/Owner/Admin archive and restore; restore resumes from checkpoints (DECIDED 2 Dec, BR-023). Project delete = tombstone of an archived project; org delete = auto-archive, then tombstone [Gate1 OQ-25; details ADR-024].
- Artifact fingerprint: SHA-256 of exact stored bytes, lowercase hex [Gate1 OQ-30]. Registry versions v1, v2… per family [Gate1 OQ-26].
- PostgreSQL 18 everywhere (ADR-006), which has native `uuidv7()`.
- Requirements served: FR-M1-047, FR-M2-035, FR-M3-012, FR-M3-044, FR-M5-033, FR-M5-090, FR-M5-091, BR-008, BR-009, BR-013, BR-023, SYS-001, NFR-012, DEC-M2-006, DEC-M2-007, DEC-M3-002, DEC-M5-003, DEC-M5-013; S-REQ `05-Data/Relational-Integrity-Review.md` ("Primary keys", "Data types").

## Decision
### IDs
1. Every table's primary key is `id uuid` with default `uuidv7()` (PostgreSQL 18). Application code may generate a v7 UUID itself when it needs the ID before the insert (same format; library chosen at scaffold, pinned exactly).
2. Pure join tables may use a composite primary key instead (e.g. membership `(organization_id, user_id)`), when no other table references the row.
3. Human-facing numbers are **extra columns**, never primary keys: `run_number` per project, `version` per pipeline config / policy, Registry `version` per family (v1, v2…). Each has a unique constraint with its scope, e.g. `unique (project_id, run_number)`.
4. APIs and URLs expose the UUID, or the human number inside its scope (runs: `runNumber`). No prefixed string IDs (`run_…`), no `bigint` serial IDs, no UUID v4.

### Time
5. Every timestamp column is `timestamptz`, stored in UTC. Record times (`created_at`, `decided_at` …) are set by the database (`default now()` or `now()` in the statement), not by the Node clock, so api and worker agree.
6. JSON carries timestamps as ISO 8601 UTC with milliseconds and `Z`: `"2027-01-15T09:30:12.345Z"`. Zod helper `isoUtc` in `packages/contracts`.
7. Chain time is separate from record time: `block_time` (from the block) vs `indexed_at` / `created_at` (when we stored it).
8. Durations are integer milliseconds in columns named `<thing>_ms` (`duration_ms`). Dates without time are not used in MVP.
9. UI: show UTC where S-REQ says UTC (e.g. "last seen", FR-M3-044); otherwise the browser's local time with UTC in a tooltip.
10. Immutable evidence tables have no `updated_at`.

### Numbers
11. Database types:
    - Wei amounts, fees, balances, `value`: `numeric(78,0)`.
    - Gas, block numbers, nonces, log index, transaction index: `bigint`.
    - Chain ID: `bigint`.
12. TypeScript: native `bigint` for all of the above (Drizzle `numeric({ mode: 'bigint' })`, `bigint({ mode: 'bigint' })`). Never JavaScript `number` for wei, gas, fees, block numbers or nonces.
13. JSON (API, job payloads, audit details): **decimal strings** for wei, gas, fees, block numbers and nonces: `{ "balanceWei": "15000000000000000", "blockNumber": "7234567" }`. Zod helpers `weiString` and `uint64String` in `packages/contracts`. Field names for wei end in `Wei`.
14. ETH formatting (e.g. "0.015 ETH") happens only in the UI. Thresholds are stored and compared in wei: 0.02 ETH = `20000000000000000` wei.
15. Chain ID is the one exception in JSON: a JSON **number** (31337, 11155111 — far below 2^53).

### Chain identifiers
16. Addresses: stored lowercase `0x` + 40 hex as `text` with `CHECK (address ~ '^0x[0-9a-f]{40}$')`. Returned to clients in EIP-55 checksum casing (viem's helper, ADR-014). Compare addresses only after lowercasing.
17. Transaction and block hashes: lowercase `0x` + 64 hex as `text` with a matching `CHECK`.
18. SHA-256 fingerprints (artifacts): lowercase hex **without** `0x`, 64 characters [OQ-30].
19. Bytecode and ABIs stay in artifact files (ADR-012 `ArtifactStore`), not in database columns.
20. Network identity is the pair `(network, chain_id)` with `network` in `local_hardhat | sepolia`. Because the Local chain can be reset (DEC-M2-006), `(chain_id, tx_hash)` is **not** globally unique. Unique keys on chain data must also include the environment ID or the deployment-attempt ID.

### Archive, not soft delete
21. No generic soft-delete column (`deleted_at`, `is_deleted`) on any table. **Only exception:** the tombstone column `deleted_at` on `projects` and `organizations` (ADR-024); lint rules allow-list exactly those two.
22. Projects carry an archive state (`archived_at`, `archived_by_user_id`; both null when active; cleared on restore). Watchers, runs and other records do **not** copy the archive state; they record their own consequence (e.g. watcher Paused with reason "Project archived").
23. Project and organization deletion use a **tombstone** on that one row only (fields and rules in ADR-024 and Phase 3 Shared-Tables). Evidence rows are never deleted.
24. Other modules learn "is this project archived?" only through M5's permission/context service (ADR-002 rule 10), never by joining `platform.projects`.
25. Removing a membership deletes the membership row and writes an audit event; history stays in audit and in actor columns.

Accepts: IMP-X-022, IMP-X-023, IMP-X-024, IMP-X-025, IMP-X-026

## Options considered
- `bigint` identity keys (X-022 B): compact, but leak counts and need a separate public ID. Prefixed public IDs (C): debugging aid, extra mapping layer. UUID v4 (D): random order fragments indexes.
- `timestamp` without time zone (X-023 B) or epoch numbers (C): time-zone bugs across laptops and agents.
- `deleted_at` on every table (X-024 B): every query must remember a filter (leak risk) and conflicts with "runs are never deleted". Archive flags on many tables (C): duplicates BR-023's project-level state.
- JS numbers for wei (X-025 B): silent precision loss. Hex strings in JSON (C): what RPC returns, but harder to read and compare in tests.
- Checksum-cased storage (X-026 B): equality checks become case-sensitive traps. `bytea` (C): compact but awkward in SQL debugging and JSON.

## Consequences
- Positive: IDs are safe in URLs across tenants and sort by time (good for cursor pagination, ADR-007).
- Positive: no precision loss anywhere for chain values; one JSON rule for all of them.
- Negative: PostgreSQL 18 is required everywhere (Compose image `postgres:18-alpine`; Neon projects must be created on 18).
- Negative: `bigint` values need explicit string conversion at the JSON boundary; the Zod helpers do this.
- Follow-ups: exact tombstone fields (ADR-024, Phase 3); UUID v7 generator library choice (scaffold PR).

## Security notes
- UUIDs don't reveal counts or allow guessing neighbouring records. Authorization still applies to every ID (ADR-020).
- Strict `CHECK` patterns on addresses and hashes reject malformed untrusted input at the database as a second line after Zod (ADR-021).
- No soft-delete filter that could be forgotten and leak "deleted" data.

## Verification
- Migration test: inserting a checksum-cased address or a 41-character address fails the `CHECK`.
- Round-trip test: `2^256 − 1` wei survives DB → TypeScript → JSON → TypeScript unchanged.
- Test: a timestamp written by the worker and read by the API serializes as `…Z` with milliseconds.
- Integration test (Phase 3 tables): Local chain reset; two transactions with the same hash in different environments both store.

## Sources
- PostgreSQL 18: "Add `UUID` version 7 generation function `uuidv7()`" — https://www.postgresql.org/docs/release/18.0/ (checked 2026-12-02)
- Neon: "Postgres 18 is the default version for new projects" — https://neon.com/docs/postgresql/postgres-version-policy (checked 2026-12-02)
- drizzle-orm 0.45.4 `numeric` config `mode: 'string' | 'number' | 'bigint'`, `bigint` config `mode: 'number' | 'bigint'`, `timestamp` `withTimezone` — package `pg-core/columns/*.d.ts` (checked 2026-12-03)
- Discovery: `P1-Platform-and-Data.md` IMP-X-022…026.
- ASSUMPTION: every Neon project used by the team is created on PostgreSQL 18. If one is older, `uuidv7()` defaults fail and the project must be recreated or upgraded.
