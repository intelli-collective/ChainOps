# #251 non-author acceptance

Use Local Hardhat only. Run against the final reviewed commit; record tester, SHA, date and results.
`<LOCAL_HARDHAT_URL>` is the Local node from `pnpm dev:infra`.

Hardhat JSON-RPC helper (any shell with curl):

```bash
rpc() { curl -s -H 'content-type: application/json' \
  -d "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"$1\",\"params\":${2:-[]}}" <LOCAL_HARDHAT_URL>; }
```

1. Sign in as a project member. Use a confirmed registered Local release with an active watcher
   and an enabled subscription for a callable event (earlier demo modules). Create an enabled
   event-volume rule: threshold 0, window 1 minute.
2. Take a snapshot: `rpc evm_snapshot` and note the returned id.
3. Emit one matching event with the project's contract tooling. Mine past the next UTC minute
   and the confirmations: `rpc evm_increaseTime '[60]'`, then `rpc evm_mine` a few times.
   Wait for a watcher poll.
4. Events shows the event. Alerts shows one Open alert, 1 occurrence, one notification.
5. Reorganize: `rpc evm_revert '["<snapshot id>"]'`, `rpc evm_mine` once, emit the event again,
   then repeat the mining in step 3 until the chain is higher than before.
6. After two watcher polls:
   - Events shows the old event marked **Invalidated** and the new event once, not invalidated.
   - The alert detail shows the old window marked **Invalidated** with the reorganization note.
     The alert is still Open. No new notification arrived.
   - If the new event fell in a new minute window, the same alert counts it (1 occurrence again),
     still without a new notification.
7. Restart the worker and wait for a poll: nothing changes, nothing is duplicated.
