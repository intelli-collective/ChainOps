# #206 / F-14 - create an event alert rule

Initial planning base: `8255946c` (`origin/main` at planning), branch `206-create-alert-rules`, worktree `work-206`.
The approved #205 branch and its running database remain untouched.

## Plan
1. M3-private rule/recipient tables, one generated migration and optional custom FK migration.
2. Strict create/list schemas, scoped repository, Registry/ABI validation, project-member recipients and atomic audit.
3. Rules list and create form, real API client, Figma frames `6290:43079` / `6290:43233` on page `6290:39578`.
4. API validation/permission/archive/rollback tests, frontend submission/errors and route-helper tests.
5. Generate OpenAPI/client, run lint/typecheck and relevant tests; record exact results and remaining acceptance.

## Approved scope decisions
- User approved Event volume first on 2026-12-15: count a chosen ABI event in separate UTC-aligned windows, compare strictly greater than the saved threshold. Evaluation/delivery belongs to #249, not this rule-creation ticket.
- Store named recipient user IDs, resolve the supplied emails against CURRENT project members through C-003. Empty selection means the established PM/Developer default at notification delivery; never snapshot all current members as named recipients.
- User explicitly approved adding only `alertRules` and `createAlertRule` to shared `links.ts`. Existing facade signatures, queues, enums and error codes remain unchanged. Lead review is still required for shared paths/migrations.
- In-app delivery only (requirements/ADR); Figma email and Infrastructure/Policy options do not grant permission to implement those deferred features. Transaction rules belong to #252.
- ASSUMPTION: API-only field bounds follow existing project forms: trimmed name 1-100, description <=500, <=100 recipient emails. Counts use nonnegative decimal strings bounded by PostgreSQL bigint; windows are positive whole minutes bounded by PostgreSQL integer, not a floating-point count.
- List is cursor-paginated and project scoped. Creation requires an active Registry entry with the selected event in the artifact ABI; anonymous events are excluded because named topic matching is required by event indexing.
- #193 is CLOSED, so development can start independently of #205/#244. Final acceptance remains dependent on #230. Registry reads currently use the existing M2 public provider; seeded/stand-in checks do not prove the real-chain flow.

## Open integration findings
- C-026 `listLatestReleases` returns one newest active release per environment, not every active Registry entry. The current selector therefore cannot expose older active contract families. This restriction is NOT an approved final scope cut; full selection needs an owner-approved public read extension before final acceptance.
- Production Registry reads remain fail-closed on this base until #244. The product does not inject the evidence stand-ins used by HTTP/service tests.
- Status enable/disable is included to fulfill the rule-list switch and audit-on-every-change acceptance. Disable does not depend on an available Registry provider; enable revalidates target, ABI event and named recipients.
- Independent pre-review found the selector gap above and no additional confirmed finding. Mandatory Claude review and non-author acceptance remain pending; the code is committed; independent review is still pending.

## Verification targets
- Invalid/unknown fields, unsupported types, missing ABI event, wrong target, non-member recipient.
- Denied/other-project access and archived writes; archived reads stay available.
- Rule and audit commit together; audit failure rolls back the rule and recipients.
- Idempotent HTTP replay uses the existing global Idempotency-Key interceptor.
- Rules UI loading/empty/error/retry, create success, server field errors, disabled submission and keyboard/mobile layout.

## Latest-main update
- User authorized commit/push, draft PR publication and rebasing the ticket branch with conflict resolution.
- Current implementation: `3e78cec00dbbbd92fd8371209d0f91f7f8da48a3` on `97cbe7acfd4d440a5d6fa2a7558a0f6e589bc4fc`; PR #477.
- Preserved main's public-page and approval-review tests/aliases alongside the rules tests/alias. No provider interface was expanded.
- Integration dependencies and the all-active selector finding above remain unresolved; draft status does not claim final acceptance.
