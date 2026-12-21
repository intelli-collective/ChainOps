# #275 non-author acceptance

Use Local Hardhat only. Run against the final reviewed commit; record tester, SHA, date and results.

1. Sign in as a PM or Developer of a project that has a confirmed Local release, an active
   watcher and an enabled event-volume rule (earlier modules). Raise one alert with it (#249 steps).
2. Alerts > Inbox: open the alert. It is Open and shows "Incident requires attention" with
   Acknowledge alert and Resolve now. Status history says "No status changes yet."
3. Type a note and click Acknowledge alert. The state becomes Acknowledged, only Resolve alert
   is left, the note box is empty, and the history shows "Open → Acknowledged" with your name,
   the UTC time and the note.
4. Click Resolve alert with a note. The state becomes Resolved, only Reopen alert is left, the
   history shows the new row on top, and "Alert resolved" shows your name and time.
5. Click Reopen alert. The state is Open again and the history has three rows, newest first.
   The rule's recipients get an alert notification for the reopen; acknowledge and resolve sent none.
6. Project audit log: `m3.alert.acknowledged`, `m3.alert.resolved` and `m3.alert.reopened` appear
   with your name.
7. Two people at once: open the same Open alert in two browsers (two members). Click
   Acknowledge alert in the first, then Resolve now in the second without reloading. The second
   shows "This alert was just updated. Reload to see the latest." and Reload alert shows the
   new state.
8. A Viewer (no `alert.handle`) opens the alert: no buttons and no note box; the history is visible.
9. Archive the project: the alert page shows no buttons; a direct POST is refused with the
   archived-project message (409 `M5_PROJECT_ARCHIVED`).
10. Kaveesha: compare the alert page with Figma 6290:43323 (Open), 6290:43357 (Acknowledged) and
    6290:43391 (Resolved).
