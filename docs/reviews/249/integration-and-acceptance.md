# #249 integration and non-author acceptance

## Developer integration: done (21 Dec 2026)

- Migrations regenerated as 0036/0037 after #206's 0032/0033 and M4's 0034/0035; rule FKs added.
- `AlertRuleSource` implemented over the real #206 rule repository with a row lock.
- Evaluator registered in the watcher module; evaluation runs with confirmed chain time as the
  watermark, inside the event/checkpoint transaction or its own transaction on empty polls.
- Covered by real PostgreSQL and Local Hardhat tests (see handoff §7).
- Remaining: notification link fallback (handoff §8) and non-author acceptance below.

## Non-author manual steps, after integration

Use Local Hardhat only. Run against the final reviewed commit; record tester, SHA, date and results.

1. Sign in as a project member. Use a real confirmed registered Local release and active watcher
   from the previous demo modules. Enable a subscription for a callable contract event.
2. Create an enabled event-volume rule: threshold 1, window 1 minute, named current project member.
3. Emit two matching events, then advance/mine Local Hardhat through the UTC minute boundary and
   required confirmations using the project's contract tooling. Wait for the watcher poll.
4. Alerts > Inbox must show one Open alert. Open it: event, contract, exact counts and UTC window
   evidence must match. The named recipient's bell/inbox must contain one alert notification.
5. Replay/restart the designated worker. Expect the same alert and notification, without duplicates.
   Add late evidence to a processed window in the integration fixture: count/timing update without
   another occurrence or notification.
6. Emit another matching closed window. Expect the same Open alert, one more matching window,
   and no extra notification. Automated tests also cover Acknowledged/Resolved states; status-change
   buttons are #275 and are not added here.
7. Disable the rule. Subsequent matching events must not raise an alert. Test default recipients
   (no named selection) and verify current PM/Developer delivery; removed members must not receive it.
8. Verify status filtering, current-page search/severity, cursor navigation, retry and empty states.
   At 390px, inbox/detail must stay usable without horizontal page overflow.
9. Project outsider: copied list/detail links must disclose no alert data. Archived project: existing
   evidence stays readable; new evaluation stops.
10. Compare Figma page 6290:39578, frames 6290:43049 and 6290:43323. Report data-backed layout/wording
    differences. No invented counts, failure-rate charts, assigned owners or unsupported action buttons.

Result: PENDING — non-author acceptance.
The test fixtures do not seed the development database or exercise the complete demo path.
