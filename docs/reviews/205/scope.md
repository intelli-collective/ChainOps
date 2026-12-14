# #205 / F-12 implementation scope and open decision

Date: 2026-12-14. Owner: Achintha; architecture/acceptance decision: lead Trishan.
Branch: `205-watcher-health`. Original base: `33c81a2c48d13d9c401868033e02450b75b5775b`.
Current base after the authorized rebase: `d613587aa54f36f7c8cd767a6f082f60250839cb`.

## Plan

1. M3 domain: watcher health transitions, precedence and hysteresis.
2. M3 jobs/application/infra: idempotent registered-deployment handoff, worker loops,
   recovery and checkpoint observations, using existing M1/M5 facade contracts.
3. M3 HTTP/public: project-scoped watcher reads and the real C-025 implementation.
4. M3 web: watcher list and detail matching Figma frames `6290:42641` and `6290:42680`,
   with real API data, polling and all six state badges.
5. M3 seed/test support: seeded Registry handoff, duplicate delivery, node outage/recovery,
   lag and permissions checks; collect results in the phase handoff after implementation.

Do not include the separate tickets for manual add/remove (#288), pause/resume/test
(#272), subscription editing (#273), or advanced settings. Figma includes these controls;
they must not be represented as working features in this ticket without their providers.
Final end-to-end acceptance still depends on #244, as the current issue states.

## Decision required before worker hosting implementation

The current #205 original acceptance includes: “Two workers → still one loop per watcher”.
ADR-023 §1.6 instead describes one enabled watcher host and says two hosts are unsupported
until a lease design is added. The M3 guide also says to stop before adding a second host.
Root `AGENTS.md` §8.4 requires asking when requirements disagree; this scope note does not
override either source.

- Option A — ASSUMPTION / recommended: retain the documented single enabled host;
  lead confirms how the two-worker acceptance is interpreted or amended. Multiple
  ordinary workers must not imply multiple watcher hosts. Do not claim the existing
  two-host criterion has passed.
- Option B: lead approves a lease/fencing design and required persistence first;
  then implement and verify concurrent hosts and recovery. No lease schema or locking
  protocol has been invented or added here.

The user authorized the recommended single-host implementation on 2026-12-14.
Lead acceptance confirmation remains outstanding; no two-host claim is made.
No external comment has been posted.

## Implementation status

- Retrieved the current GitHub issue, fetched `main`, and created the separate worktree.
- Inspected the two Figma frames, screenshots and their prototype interactions.
- Added watcher health/runtime, guarded API reads, list/detail screens and offline history seed.
- Added a private recovery-context table and generated HTTP client definitions.
- Verification results and remaining acceptance work are recorded in `handoff.md`.
- Existing shared contracts/tables, permission rules and other module sources are unchanged.
- Non-author live acceptance and lead architecture confirmation remain pending.
- Implementation committed at `9187044f1e71d0dbb243472443252e91a4983cd8`; owner-run UI
  checks are recorded separately. This scope note does not establish final acceptance.
