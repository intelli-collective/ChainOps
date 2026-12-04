# Second-pass high-risk technical review

Review scope: architecture, relational design and shared capabilities, using the authoritative 24-page PDF text and existing package. This review did not inspect application code or change Figma. Existing logical architecture is retained. New contract/schema mechanisms are explicitly PROPOSED.

| Operation | Verified source behavior | Remaining material decision | Recommended decision owner / dependency | Second-pass completion |
| --- | --- | --- | --- | --- |
| Deploy now | M2 rechecks current permission, eligibility, fingerprint, target and balance; calls M1 signer; waits receipt+confirmations | Durable sign/broadcast identity, nonce conflicts, replacement, Pending/Unknown boundary | M2+M1 with M4/M5 gate providers; DEC-M2-001/003/004/007/008 | Concrete request/gate/result proposal and crash-boundary acceptance matrix |
| Approve/Reject | Run-level PM decision; self flag/default; distinct count; reason required; unauthorized attempt recorded | Policy/settings binding; concurrent mixed decisions; non-main branch eligibility; Not needed projection | M4+M5+M2; DEC-M4-004/005/006/008 | Serialized decision proposal without silently choosing rejection/count race winner |
| Replace key | M1 encrypted/hidden key, Local exception, only M2 worker signs; key-replaced audit | Pending attempt handling, generation/custody/retirement and Local replacement behavior | M1+M2; DEC-M1-006/011/018 | Rotation boundary review; no fake assurance that new key can recover old attempt |
| Unknown transaction | Reconcile chain before another attempt; no duplicates; failed history retained | Signed journal/hash/nonce recovery, replacement identity, retry bounds | M2+M1; DEC-M2-003/004 | Specific crash checkpoints and acceptance evidence |
| Watcher reorg | Confirmed-range indexing, successful cursor, blockchain identities; correct statistics/alerts | Initial/confirmed boundary, atomic batch, canonicality/deep reorg, correction publication | M3+M1+M5; DEC-M3-003/004/010 | Batch/validity proposal and tenant-aware duplicate observation hazard |
| Alert lifecycle | Open/Acknowledged/Resolved; reopen to Open; repeated evaluation dedup; watcher incident separate | Typed windows/rate denominator/group/reopen guards and notification corrections | M3+M5; DEC-M3-006/007/008/012 | Proposed evaluation/handling envelope and explicit incomplete-data outcome |
| Project deletion | Confirmation exists; runs and deployment/Registry history retained | Delete/archive/tombstone semantics, access/jobs/watchers/secrets/file retention | M5+all owners; DEC-M5-003 | Block retained; no invented cascade or approved soft-delete |

## Confirmed documentation improvements

1. Existing capability-only descriptions now have transport-neutral **PROPOSED** request/result/retry/concurrency examples that can be reviewed before implementation. Existing capability IDs remain unchanged; no new endpoint is falsely advertised.
2. Every preliminary database entity has a concrete physical-design review row covering keys, references, requiredness, uniqueness, indexing, status/history and blockers. Existing dictionary remains authoritative for source labels; no migration/DDL exists.
3. Strengthened idempotency distinction: unique queue job is not an atomic chain-effect guarantee; deliberate repeated deployment is not a retry; transaction history is separate from runtime activity transactions used by M3.
4. Identified multi-tenant event dedup hazard: global chain identity may need associations rather than a global unique observation constraint. Artifact name collisions and Local reset transaction identity also need explicit schema review.
5. Clarified Local RPC: loopback can be valid for a configured host-side client, while backend containers use the specified internal service hostname. UI text alone does not prove a forbidden endpoint.

## Decision status

No product/architecture decision was approved in this review. Required behaviors can be implemented in bounded slices, but full features that depend on the listed decisions remain partial or blocked. See the root [final open decisions](../FINAL-OPEN-DECISIONS.md) and [final readiness assessment](../FINAL-IMPLEMENTATION-READINESS.md). Exact endpoint/DTO/schema/key/reorg/atomicity designs remain unapproved until owners settle them.

## Validation performed

Source-level comparison against §§3–11 pp3–22; owner/service consistency review; existing architecture/data/interface file inspection; new matrix covers exactly all 35 preliminary entity names. No code, network integration, database migrations, transaction broadcast, live prototype, security penetration or performance tests were executed.

Detailed additions: [API proposals](../06-Interfaces/Proposed-Command-and-Result-Contracts.md), [atomicity/recovery](../04-Architecture/Atomicity-and-Recovery-Review.md), [relational review](../05-Data/Relational-Integrity-Review.md), [physical review CSV](../05-Data/Relational-Integrity-Review.csv).
