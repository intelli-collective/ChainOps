# Claude Review - #230 feat(m3): index and show contract events

## 1. Phase and reviewed revision
- **Handoff:** docs/reviews/230/handoff.md (with scope.md and manual-test.md).
- **Module / developer / tool:** M3 / achinthailusha / Codex.
- **Review range:** 6c63af8...fc4efb8 (branch 230-index-contract-events, PR https://github.com/intelli-collective/ChainOps/pull/505).
- **Revision check:**
  - `merge-base origin/main HEAD` = 6c63af8.
  - The branch head is 238b050. After fc4efb8 it adds only docs commits, under `docs/reviews/230/`.
  - The changed files match handoff §4.
- **Reviewer:** Claude (Opus 5.5), 2026-12-20.
- **Skills applied:**
  - code-review;
  - security-deployment-review, limited to surfaces B (tenancy and archive), F (untrusted ABI and log data) and K (polling/ETag reads);
  - documentation-consistency (ADR-023 checkpoints, LATER-M3-010 batch decision, #251 / #277 boundary).

## 2. Overall decision
**PASS WITH WARNINGS** - The indexing, checkpoint and read behaviour meet F-13. I re-ran the tests, including the real Local Hardhat restart test. The warnings are a test gap and an acceptance step owned by other people.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R230-01 | Low | apps/api/src/modules/m3-monitoring/http/events.controller.ts | No HTTP-level test exercises the guard, the 404 for a path/context mismatch, or the `@Polled` ETag on the two routes. Tenancy is tested only at service level (`event reads enforce tenant access…`). Each route does have exactly one `@Requires("project.view")` (R2), and the service re-checks the permission. | Add an events HTTP int spec in the pattern of `alert-rules.controller.int.spec.ts` (#206) when that support module is on `main`. | CONFIRMED | Open - accepted for demo, not blocking |
| R230-02 | Low | apps/api/src/modules/m3-monitoring/application/event-indexer.int.spec.ts:123 | The real Hardhat test is `skipIf(!CHAINOPS_LOCAL_RPC_URL)`, so CI never runs it. CI therefore covers only the scripted-RPC tests. | Run it locally before acceptance (done in this review). Optionally add a Hardhat service to CI as a platform ticket. | CONFIRMED | Open - reviewer ran it |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Local Hardhat events appear once, decoded | Met | Met | The reviewer re-ran the restart test against a real Hardhat node (chain 31337): PASS. Inserts use `onConflictDoNothing`, so replays add nothing. |
| A crash between fetch and write causes no gap or duplicate | Met | Met | `commitInTx` locks the watcher (`FOR UPDATE`) and compare-and-sets `last_indexed_block`. Events and checkpoint are written in one transaction (R11). RPC calls run outside the transaction (BE-12). The rollback/replay test passes. |
| Confirmations and 500-block cap (LATER-M3-010) | Met | Met | `to = min(confirmed, from + 499)`. Unconfirmed ranges are refused (test). Empty progress is flushed by `CHAINOPS_WATCHER_CHECKPOINT_MAX_MINUTES` (test). |
| Pause and archive stop writes | Met | Met | A paused or error watcher, or an archived project (`assertProjectActiveInTx`), commits nothing, and the in-memory cursor is reset (tests). |
| Reorg safety | Met (display) | Met within scope | A checkpoint hash mismatch fails closed instead of advancing. Producing rewinds and invalidations belongs to #251. Stored invalidation is shown, not deleted. |
| Scoped event list and detail | - | Met | `project.view`. A context/path mismatch returns 404. Every query joins `watchers.project_id`. Cursors are bound to the project and validated by Zod (a cursor from another project is refused). |
| Match Figma events frames | Partially met | Partially met | DOM tests pass (12/12). A non-author must still compare frames 6290:42510 and 6290:42567. |
| Call a contract and the event appears in the website; restart worker without gap | Not verified | Not verified | Non-author steps are in manual-test.md (DoD A19). |

## 7. Security observations
- **F: untrusted ABI and log data.**
  - Decoding uses viem `strict: true` and falls back to `null` while keeping the raw log, so no log is dropped silently.
  - Anonymous events are not matched.
  - Integers are serialised as decimal strings (R10).
  - Logs from the wrong address or range, or with changed block evidence, abort the poll.
  - The web screen renders ABI and raw log as React text; there is no `dangerouslySetInnerHTML` or raw `fetch(` in `features/m3-monitoring/events`.
- **B: tenancy.**
  - Both reads require `project.view` and filter by project.
  - Errors return the generic not-found message, so they do not reveal whether the event exists.
- **Contracts.** No contract, shared table or migration was changed. The existing `monitor` tables are reused.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `vitest run --project unit src/modules/m3-monitoring` | PASS 12 (decoder + runtime) | PASS 43/43 (whole M3 unit suite) |
| `CHAINOPS_LOCAL_RPC_URL=<LOCAL_HARDHAT_URL> vitest run --project integration --maxWorkers=1 src/modules/m3-monitoring` | PASS 9 (indexer) | PASS 42/42 (Docker PostgreSQL + throwaway Hardhat node, Hardhat test not skipped) |
| `pnpm --filter @chainops/web test:m3` | PASS 12 | PASS 12/12 |
| `pnpm typecheck` / `pnpm lint` | PASS | PASS 7/7 / 8/8 |
| PR #505 CI | - | 14/14 checks green |

- **Test quality:** good. The tests cover crash and replay, the batch cap, the flush deadline, pause during an in-flight RPC, archive, tenancy and fail-closed checkpoints.
- **Missing tests:** see R230-01.

## 9. Unverified items and warnings (owners)
- **Non-author acceptance (DoD A19).** Someone other than the author must run manual-test.md steps 1-5 and compare the Figma frames on the Compose stack. Owner: the TM8 tester.
- **Order with #206 and #249.** #230 has no migrations, so it does not collide with #206. #249 must rebase onto both. Owner: achinthailusha.
- **Lead review.** `apps/api/openapi.json`, `packages/api-client` and `apps/web/src/shell/*` are lead paths. Owner: Trishan0.
