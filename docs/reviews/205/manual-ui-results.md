# #205 manual UI results

Date: 2026-12-14. Tester: Achintha (implementation owner).
Branch: `205-watcher-health`, uncommitted working tree based on
`33c81a2c48d13d9c401868033e02450b75b5775b`.

The tester reported these results in the development conversation. These are
owner-run UI checks, not independent acceptance or live-chain evidence.

## Setup

- Isolated Compose project: `chainops-manual205`, website on localhost port 3004.
- Separate PostgreSQL database, migrated successfully; existing development and
  PR #459 databases were preserved.
- Normal demo seed plus the #205 offline history extension; the watcher is
  deliberately Paused and does not connect to Sepolia.
- The tester entered the demo password through the hidden prompt. No password
  was recorded in this report.

## Results

| Check | Reported result |
| --- | --- |
| Sign in and open Watchers | PASS: Escrow row and Paused badge visible. |
| Open watcher detail | PASS: Paused badge and event subscriptions visible. |
| Copy address | PASS: copied address matched the seeded contract. |
| Refresh detail | PASS: name, state and subscriptions remained visible. |
| Search by Escrow | PASS: expected row visible. |
| Search for an absent name | PASS: empty result displayed. |
| Filter Active then Paused | PASS: fixture excluded then restored. |
| Visible-tab polling | PASS: repeated watcher requests, unchanged response 304. |
| Reconnect after browser Offline | PASS: watcher requests resumed. |
| Block watcher request URL | PASS: watcher loading error appeared. |
| Unblock and Retry | PASS: error cleared and Escrow row returned. |
| Mobile viewport | PASS as reported: no layout problem observed. |

Browser Offline alone did not display the error: queries can pause when the
browser reports no connection. Request blocking with the browser online was used
to exercise the actual fetch-error and Retry path.

## Still pending

- Real Registry handoff and Local node outage/recovery: #244 remains OPEN.
  #459 is MERGED as verified from GitHub on 2026-12-14.
- Lead decision reconciling the old two-worker criterion with ADR-023's one
  designated watcher host.
- Independent review and non-author acceptance at the committed revision.

These results do not establish that #205 is complete or ready to merge.
