# #249 / F-15 implementation plan

- Branch: 249-raise-alerts-and-notify, from main 6c63af8f70c01e5ea51477ef0bd40d9d2f8f2599.
- Owner: Achintha / M3; size L; developer approved this plan on 20 Dec 2026.
- Deliver event-volume evaluation, alert creation/grouping and notifications atomically.
- Add project-scoped alert reads and Figma list/detail (6290:43049, 6290:43323).
- Preserve rule-version/window deduplication, no duplicate notification on grouped occurrences.
- Test disabled rules, replay, archive/access denial, transaction rollback and UI errors.
- Reuse approved #206 UTC windows/recipients and M5 NotificationService facade.
- #206 PR #477 and #230 PR #505 are open; keep their code out of this branch until integrated.
- Prepare evaluation against typed fixtures first; real integration/acceptance awaits dependencies.
- No shared contracts, enums, permissions or other module changes without separate approval.
- Read ADR-023 r7, ADR-028, Jobs-and-Events, M3 deferred decisions and module guidance first.
- Developer approved LATER-M3-015 on 20 Dec: evaluate closed UTC windows; re-count late
  confirmed events without duplicate notifications for an already processed window.
