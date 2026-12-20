# #230 / F-13 scope

- Base: main `6c63af8f70c01e5ea51477ef0bd40d9d2f8f2599`; branch `230-index-contract-events`.
- Owner approved resuming #230 while #206 review/acceptance remains pending (18 Dec 2026).
- Owner approved LATER-M3-010: at most 500 blocks per RPC request, one batch per poll;
  event writes and checkpoint commit atomically; empty progress stays in memory and flushes
  within CHAINOPS_WATCHER_CHECKPOINT_MAX_MINUTES. Restart replays unflushed empty ranges.
- Plan: defensive decoder; M3 event repository/indexer; watcher-loop integration;
  scoped read API; Figma event list/detail; negative and Hardhat integration tests; review handoff.
- Figma page 6290:39578, frames 6290:42510 and 6290:42567, inspected via MCP with screenshots.
- Reuse existing event/watchers tables and shared confirmation helper; no new schema or shared contract planned.
- #251 owns reorg invalidation production. This ticket displays stored invalidation and fails closed
  on a checkpoint hash mismatch, rather than advancing over a replaced chain.
- #277 owns advanced search/CSV export; no nonfunctional export action will be exposed.
- No Sepolia execution, funding, secrets, user database reset or live-stack changes.
