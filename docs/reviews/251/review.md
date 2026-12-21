# Claude Review - #251 mark events removed by a chain reorganization

## 1. Phase and reviewed revision
- Handoff: docs/reviews/251/handoff.md
- Module / developer / tool: M3 / Achintha / Claude Code
- Review range: 9c64c1f...c24ab54 (branch 251-mark-reorged-events, PR none yet; stacked on #249)
- Revision check: the handoff matches the code. The merge-base with origin/main is caba795, as stated. The changed files (19) match §4. After c24ab54 the branch adds only `docs/reviews/251/*`.
- Reviewer: Claude (claude-opus-5-5), 2026-12-21
- Skills applied: code-review + documentation-consistency (security-deployment-review not needed: no auth, signer, webhook or sandbox surface)

## 2. Overall decision
**PASS WITH WARNINGS** - The ticket's acceptance is met and was re-verified on real PostgreSQL and Local Hardhat. Two ADR-023 r5.3 / CI gaps are recorded as warnings with owners.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R251-01 | Medium | apps/api/src/modules/m3-monitoring/application/alert-evaluation.service.ts:71 | ADR-023 r5.3 asks for a status-history note on affected alerts. No alert status-history table exists yet, so the change only sets `alert_windows.invalidated_at`. The handoff §8 records this as an ASSUMPTION for #275. | Lead (Trishan) accepts the deferral, or #275 writes the note for windows that have `invalidated_at`. Link #275 in the PR. | CONFIRMED | Open - owner: lead |
| R251-02 | Medium | apps/api/src/modules/m3-monitoring/application/event-indexer.int.spec.ts:598 | The Hardhat reorg test (the ticket's original acceptance) is `skipIf(!CHAINOPS_LOCAL_RPC_URL)`, so CI does not run it. This is the same gap as R230-02. | Keep it as a local/non-author check, or have the lead add a Hardhat service to the integration job (platform path). | CONFIRMED | Open - owner: lead |
| R251-03 | Low | apps/api/src/modules/m3-monitoring/infra/alerts.repository.ts:271 | `revalidateWindowInTx` adds the occurrence back to the window's original alert, even if that alert was resolved in the meantime. The count of a resolved alert then changes without any visible event. | Accept this: the count describes evidence. Or skip the increment when the alert is `resolved`, and say so in #275. | POSSIBLE (depends on intended semantics) | Open - owner: M3 |
| R251-04 | Low | docs/reviews/251/integration-and-acceptance.md | The ticket says "Run the reorganization script". No script is committed, because root and `infra/` are lead paths. The manual steps use Hardhat JSON-RPC directly. | Lead decides whether a `pnpm` reorg helper is wanted (OPEN in handoff §8). | CONFIRMED | Open - owner: lead |
| R251-05 | Low | apps/api/src/modules/m3-monitoring/application/event-indexer.service.ts:277 | A rewind to "no checkpoint" makes `savedTime` return epoch 0. The next poll then re-evaluates every window of the target once. This is correct but costs one full scan. | Acceptable. Optionally pass the anchor block time as the lower bound. | CONFIRMED | Open - owner: M3 |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| [#251] Simulated reorg on hardhat-node handled | Met | Met | Reviewer re-ran the M3 integration suite with `CHAINOPS_LOCAL_RPC_URL`: 94/94. The reorg Hardhat test ran. |
| Event that left the chain is marked invalid, never deleted (r5.2) | Met | Met | `rewindInTx` updates `is_invalidated`/`invalidated_at` only and never deletes (events.repository.ts). Covered by tests. |
| New event appears once | Met | Met | Re-index relies on the partial unique `contract_events_one_valid_log` + `onConflictDoNothing`. The tests poll repeatedly. |
| Alert says its evidence is invalid; never auto-resolved; notifications untouched (r5.3) | Met | Met (note part: see R251-01) | Two indexer alert tests + DOM test. `publishedOf` stays 1. |
| Readers see only valid events (r5.4) | Met for M3 counts | Met | `volumeInTx`/`windowStartsInTx` filter `is_invalidated=false`. The M3 event list deliberately shows the mark (ticket visible result). |
| Mark checked against Figma 6290:42510 | Not verified | Not verified (non-author/DoD A19 item, not a reviewer gate) | Kaveesha check per ticket note |
Not counted as requirements: the reorg helper script (OPEN, R251-04).

## 7. Security observations
- Only system indexer writes are involved. They run behind the existing `forJob('system.watcher.run')` in watcher-runtime and the project lifecycle check inside the rewind transaction. A paused or archived watcher is not rewound, and a test covers this.
- The rewind is guarded by a `FOR UPDATE` lock and a CAS on `(last_indexed_block, last_indexed_block_hash)`, so two hosts cannot rewind twice.
- No RPC call runs inside a transaction (BE-12). Invalidation, checkpoint and alert recount commit together (R11).
- The read API adds one nullable field under the existing `project.view` route. No contract, shared table or enum changed: `monitor.alerts`/`alert_windows` are M3-private.
- No secrets. The test uses the public Hardhat dev account already used in #230.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| M3 integration with Local Hardhat | PASS (18 indexer) | PASS - 94/94 full M3 integration with Hardhat |
| M3 unit | PASS 75 | not re-run (pre-commit typecheck/lint ran on each commit) |
| web test:m3 | PASS 27 | not re-run |
| drift (drizzle, OpenAPI) | PASS | not re-run (no diff in tree) |
- Quality: `findReorgAnchor` has focused unit cases. The integration tests use a forked mock chain plus a real Hardhat snapshot/revert, and they assert stored rows, the checkpoint and notifications.
- Missing tests: a reorg deeper than 64 blocks (documented ASSUMPTION), and a concurrent second host losing the CAS (covered by design only).

## 9. Unverified items
- Visual match of the invalid mark with Figma 6290:42510. Verify with the non-author run.
- The CI run of the PR. Verify with `gh pr checks` once the PR is open.

## Review round 2 - 2026-12-21
- Previous reviewed SHA: c24ab54; new reviewed SHA: 58357c31. Delta checked with
  `git range-diff 9c64c1f..c24ab54 02cc5a4..58357c31`: commits 1, 2 and 4-6 are identical.
  Commit 3 changed only the migration number (0036 → 0038) and a snapshot that now includes
  main's M4 `finding_observations` tables. The SQL is unchanged.
- Re-ran on the new head: drizzle-kit reports no schema drift; M3 integration with Local Hardhat 94/94 PASS.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R251-01 | Open | Not fixed - awaiting lead | Unchanged code |
| R251-02 | Open | Not fixed - awaiting lead | Unchanged code |
| R251-03 | Open | Not fixed - M3 accepts as evidence count | Unchanged code |
| R251-04 | Open | Not fixed - OPEN for lead | Unchanged |
| R251-05 | Open | Not fixed - accepted cost | Unchanged code |
- New findings: none
- Decision: **PASS WITH WARNINGS** - The rebase did not change behaviour. The warnings above stay with their owners.

## Review round 3 - 2026-12-22
- Previous reviewed SHA: 58357c31; new reviewed SHA: 40274043 (handoff "Fix round 3", rebase onto
  main 2488d3cb after #165 merged). Delta checked with
  `git range-diff 02cc5a4b..58357c31 d03b9715..40274043`: commits 1, 2, 4-6 are identical.
  Commit 3 (migration) changed only the migration number (0038 -> 0039, since main's #165 took
  0038) and a snapshot that now includes `platform.email_verification_tokens`. The SQL itself is
  unchanged.
- Re-ran, this time against a live Local Hardhat node (`pnpm dev:infra`, `CHAINOPS_LOCAL_RPC_URL=http://localhost:8545`),
  since both prior rounds' Hardhat tests had run under the handoff author's own session:
  - `event-indexer.int.spec.ts` alone: 18/18 PASS, including all three Hardhat-only reorg tests.
  - Full `src/modules/m3-monitoring` integration suite with the RPC URL set: 100/100 PASS (0 skipped;
    the 3 that skip without an RPC URL ran and passed).
  - M3 unit: 75/75 PASS. Web `test:m3`: 32/32 PASS. Root `turbo run lint typecheck`: 12/12 PASS.
  - `gh pr checks 512`: all 14 CI checks pass, including `test-integration` and `e2e`.
  - This resolves the §9 "CI run of the PR" unverified item: now verified.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R251-01 | Open | Not fixed - awaiting lead | Unchanged code |
| R251-02 | Open | Not fixed - awaiting lead | Unchanged code |
| R251-03 | Open | Not fixed - M3 accepts as evidence count | Unchanged code |
| R251-04 | Open | Not fixed - OPEN for lead | Unchanged |
| R251-05 | Open | Not fixed - accepted cost | Unchanged code |
- New findings: none
- Decision: **PASS WITH WARNINGS** - The rebase did not change behaviour; the reorg scenario was
  independently re-verified end-to-end on a live Local Hardhat node. The warnings above stay open
  with their owners; the Figma visual check (non-author) is still outstanding.
