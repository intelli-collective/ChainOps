# Claude Review - #244 part 2 Register confirmed contracts

## 1. Phase and reviewed revision
- Handoff: docs/reviews/244-part-2/handoff.md
- Module / developer / tool: M2 / Dulmina / Antigravity
- Review range: 21a9178376f456ac290cb15e9fe597f8c9332807...540288f7250c426ee062431e59db2caef4cb81b0 (branch 244-register-confirmed-contracts, PR none)
- Revision check: handoff matches the code. Only the handoff was added after the reviewed SHA.
- Reviewer: Claude (Sonnet 5.5), 2026-12-16
- Skills applied: code-review + security-deployment-review (surfaces B, E/F, K)

## 2. Overall decision
**FAIL** - the `[#259]` Hardhat test fails when run, so that criterion is not verified. No defect was found in the handler itself.
Blocking items: R244-08.

## 3. Critical findings
None

## 4. High findings
### R244-08 The `[#259]` Hardhat test can never pass
- File: apps/api/src/modules/m2-deployment/jobs/sync-registry.hardhat.int.spec.ts:115
- Evidence: run against a throwaway hardhat node: `AssertionError: expected undefined to be truthy` (twice). The entry itself is registered (version 1, active). The test deploys the run #128 fixture bytecode `0x6080604052348015600f57600080fd5b50` (apps/api/test/support/m1/artifacts.ts:36), which returns no runtime code: `eth_call` with it gives `0x`.
- Impact: "Contract code exists at the Registry address" is unproven, and the test fails for anyone who sets `CHAINOPS_LOCAL_RPC_URL`.
- Recommended fix: in this test only, store an artifact whose creation code returns runtime code (`0x6001600c60003960016000f300` returns one byte) and point the Escrow artifact row, with its sha256, at it. Do not change the shared fixture: its hashes are used elsewhere. Run the test against a hardhat node and record the output.
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R244-09 | Low | apps/api/src/modules/m2-deployment/infra/registry-sync.repository.ts:96 | `sync_failed` leaves `registrySyncError` null, although the deployment read returns that field | Store a short fixed message with no raw error text; assert it in the dead-letter test | CONFIRMED | Open |
| R244-10 | Low | apps/api/src/modules/m2-deployment/jobs/sync-registry.handler.ts:94 | Versions follow registration order (ADR-025 r7.2), so an older attempt whose sync is retried late would supersede a newer one | Owner question; no change in this ticket | POSSIBLE | Open |
| R244-11 | Medium | apps/api/src/modules/m2-deployment/jobs/sync-registry.handler.int.spec.ts:152 | The queue is mocked and no test parses the sent M3 payloads with the strict schemas. `m3.init-watcher` passed live validation only in the Hardhat run (skipped without an RPC URL); `m3.stop-watcher` has no check | Parse every sent payload with `QUEUE_PAYLOAD_SCHEMAS[queue]` | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| [#244] replay / double delivery makes one entry | Met | Met | handler.int.spec.ts, re-run |
| [#244] version unique per family; v1 superseded, v2 active; reset entries untouched | Met | Met | repository.int.spec.ts, handler.int.spec.ts (including concurrent), re-run |
| [#244] handoff job only when the setting is on | Met | Met | handler specs, re-run |
| Archived project registers | Met | Met | handler.int.spec.ts |
| Dead letter gives Sync Failed, no redeploy | Met | Met | handler specs |
| [#259] code exists at the Registry address | Not verified | Not met | R244-08 |
| [#259] gate denial: Blocked before signing, wallet free | not listed | Met | submit-deployment.handler.int.spec.ts `expectRefused` (existing) |

Not counted as requirements: manual `deployment.retrySync` (in Jobs-and-Events, not in the ticket's build list).

## 7. Security observations
The job starts with `permissions.forJob(..., "system.registry.sync")`; reads and state changes filter by project. The status change, registry rows and both M3 jobs commit in one transaction. The advisory lock and the partial unique index serialize a family. No signer, key, route, contract or migration change. No secrets found in the diff.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| M2 + worker wiring integration | PASS, 5 skipped | PASS (74 passed, 5 skipped) |
| M2 unit tests | PASS | PASS (10 files, 54 tests) |
| `pnpm typecheck` | PASS | PASS (turbo cache) |
| api lint; prettier on changed files | PASS | PASS |
| Hardhat specs, `--no-file-parallelism`, throwaway node | NOT RUN | FAIL (4 passed, 1 failed: R244-08) |
- Coverage and quality: the database tests are meaningful, including real concurrent transactions.
- Missing tests: payload schema check (R244-11); the R244-09 assertion.

## 9. Unverified items
- OPEN, outside this ticket: `pnpm db:seed:demo` stores the same placeholder bytecode (`demoArtifactFilesStep`), so a manual deploy of the seeded run #128 should give a contract with no code. Not run by hand.
- Full `pnpm test` and `pnpm lint` not re-run (the handoff reports lint:root failing only on an untracked local file).
- M3 has no handler for `m3.init-watcher` or `m3.stop-watcher`, so the handoff to M3 is unproven end to end.
- "Deploy again supersedes" on screen needs PR #494 (part 1) merged.

---

## Review round 2 - 2026-12-16
- Previous reviewed SHA: 540288f7250c426ee062431e59db2caef4cb81b0; new reviewed SHA: 26636ead7be4a298562f18d109261e6b987d0ca7; delta reviewed: 540288f7..26636ead (later commit 28644ca3 is the handoff only)
| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R244-08 | Open | Fixed and verified | Hardhat specs on a throwaway node: 4 files, 5 tests passed |
| R244-09 | Open | Fixed and verified | fixed message stored; asserted in the dead-letter test |
| R244-10 | Open | Open (Low, owner question) | follows ADR-025 r7.2; no change asked |
| R244-11 | Open | Fixed and verified | every captured payload is parsed with its schema; the v2 test covers `m3.stop-watcher` |
- Re-run: M2 + worker wiring integration (74 passed, 5 Hardhat skipped there), M2 unit (54), typecheck, api lint, prettier on changed files: all PASS. Base still equals `origin/main` (21a91783).
- `[#259]` code at the Registry address: now Met. All other criteria unchanged (Met).
- New findings: none
- Decision: **PASS** - all criteria met and verified; only one Low owner question is open. The fixup commit must be squashed before review on GitHub (ADR-030 r2). Section 9 items still stand.

Note: after the fixup was squashed, the SHAs above and in the handoff no longer exist on the branch. The reviewed code tree is unchanged: 2401fabd, f1459a3a, 690121f2 (was 540288f7 plus the fixup), then the handoff commits 92d7d551 and bc381280.

## Rebase check (17 Dec 2026)
Branch rebased onto `main` `069dc46f`. Old to new SHAs: 2401fabd→2e6bf530, f1459a3a→07ed399d, 690121f2→223b21bd (reviewed code), 92d7d551→eb29428f, bc381280→dae442e4, e7d5af3f→07aa92ec. The only conflict was the provider list in `deployment.module.ts` (both repositories kept). The decision above (PASS) was given on the earlier SHAs; integration and Hardhat tests were not re-run after the rebase. See the rebase record in the handoff.
