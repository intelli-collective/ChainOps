# #290 non-author acceptance

Use Local Hardhat only. Run against the final reviewed commit; record tester, SHA, date and results.

1. Sign in as a PM or Developer of a project that has a confirmed Local release, an active
   watcher and an enabled event-volume rule (earlier modules). Raise one alert with it (#249 steps).
2. Alerts > Rules: open the rule by its name. The page shows the rule, its version, recipients,
   and Edit / Create similar (a Viewer sees no Edit or Create similar).
3. Edit: change the threshold and save. The rule shows version 2. Open the earlier alert: it
   still shows the old rule name, version 1 and its counted windows unchanged.
4. Edit again without changing anything and save: the version stays 2 and no new audit entry
   appears in the project audit log.
5. Create similar: the form opens filled from the rule, named "Copy of …" and disabled. Save it:
   a new rule exists, the original is unchanged.
6. Archive the project: Edit is refused with the archived-project message.
7. Delete: not available yet. The lead decision is pending (handoff §8). Disable the rule instead
   and check that a new matching event raises no alert.
