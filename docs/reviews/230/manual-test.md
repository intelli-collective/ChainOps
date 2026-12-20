# #230 / F-13 non-author acceptance

Run these steps as a teammate who did not implement this change. Record the branch commit,
name, date, results and screenshots in the PR. Do not paste passwords or RPC credentials.

1. Check out `230-index-contract-events`. Start its API, worker and web using the local setup
   guide. Enable watchers on one designated worker host only. Use Local Hardhat, chain 31337.
2. Sign in as a member of a project with a confirmed, registered Local Hardhat release.
   Deploy through the existing deployment flow if necessary. The release must have a validated
   ABI containing an event and a callable method that emits it. Create/resume its watcher and
   enable the corresponding event subscription in Monitoring > Watchers.
3. Call that method on Local Hardhat using the project's existing contract tooling. Record the
   transaction hash. Wait for the watcher's required confirmations and polling interval.
4. Open Monitoring > Events. Confirm the transaction appears once with the expected event,
   contract, UTC timestamp and block. Open View. Check decoded parameters, raw log and ABI.
   Copy the full transaction hash and contract address; verify both against the transaction.
5. Stop and restart only the designated worker. Emit another event. Confirm both transactions
   appear once, with no missing event or duplicate. Refresh the browser and verify again.
6. Check search, contract/event filters, UTC dates, pagination, page size and Live on/off.
   Filters apply to the current page. Live off pauses browser polling, not the worker.
7. At 390px width check the list and detail remain usable without page horizontal overflow.
   Compare with Figma page 6290:39578, frames 6290:42510 and 6290:42567.
   Intentional differences: current-page filters; cursor Previous/Next without invented totals;
   no CSV action (#277); actual run/commit context without invented contract version labels.
8. With a project outsider account, try the copied event detail URL. Expect Not found/no access
   and no event metadata. Check an empty project and a failed request/retry state as well.

Invalidated evidence is retained and visibly marked when already invalidated. Production reorg
rewind/invalidation is #251; do not claim that producer was exercised by these steps.

The integration test emits real Local Hardhat events into a disposable/rolled-back database;
its data intentionally does not populate the development website. No new demo seed is included.

Result: PENDING — manual, non-author. Formal review and CI also remain required.
