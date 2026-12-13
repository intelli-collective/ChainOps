# Independent agent pre-review - #205 watcher starts and shows health

## 1. Phase and reviewed revision
- Handoff: `docs/reviews/205/handoff.md`.
- Module / developer: M3 / Achintha.
- Review range: `33c81a2c48d13d9c401868033e02450b75b5775b...d335955a3641ed707ed8711b0d202dc59191afa0`, branch `205-watcher-health`.
- Revision check: both revisions exist; merge-base with origin/main equals the stated base; changed paths match the handoff groups. Implementation commits use Conventional Commits and `Refs #205`, without AI trailers. Subsequent documentation is outside the implementation review range.
- Reviewer: independent Codex agent, 2026-12-14. This is **not Claude review** and does not satisfy the specifically required Claude review.
- Skills applied: chainops-code-review, chainops-security-deployment-review (limited surfaces), chainops-documentation-consistency.
- Reviewed by module because the diff exceeds 800 lines: init/repository/migration, runtime/jobs, reads/API, UI and tests. Generated schema/snapshot bodies checked only for their relation to the changed API/table, not exhaustively.

## 2. Overall decision
**FAIL for phase approval** - one confirmed init lifecycle defect and required acceptance still incomplete/unverified. Draft publication can expose these limitations; this report does not approve readiness or merge.
Blocking items: R205-01; live Local handoff/outage/lag acceptance, two-enabled-host acceptance/lead clarification, non-author manual acceptance and mandatory Claude review remain pending.

## 3. Critical findings
None confirmed.

## 4. High findings
### R205-01 Delayed handoff starts watchers for already invalidated Registry entries
- File: `apps/api/src/modules/m3-monitoring/application/init-watcher.service.ts:89` (also line 90).
- Evidence: C-026 release evidence includes `lifecycle`, but initialize ignores it and sets `state: active.ok ? "starting" : "paused"`, using only project lifecycle. A valid queued handoff delivered after its Registry entry becomes `superseded` or `local_network_reset` therefore creates a runnable watcher when the project is active. The runtime never consults Registry lifecycle and can mark it Active. With an archived project the saved reason is `project_archived`, losing the stronger invalidation reason.
- Impact: stale contracts can be reported as monitored; a Local-reset contract may no longer exist, and subsequent archive restore could resume an invalidated target. This contradicts ADR-023 section 3.3-3.4 lifecycle pauses. Security surfaces F/K: preserve Registry lifecycle during asynchronous replay.
- Recommended fix: map already non-active release evidence to Paused with its corresponding Registry pause reason during init; preserve that reason when the project is archived. Add init integration cases for both stale lifecycle values with active and archived projects. Later lifecycle changes/C-024 races need separate integration verification.
- Status: **CONFIRMED - Open** at the reviewed revision; traced directly through C-026, initialize, recoverableInTx and runtime.

## 5. Medium and Low findings
None confirmed. Style preferences omitted.

## 6. Requirements compliance
| AC | Handoff status | Review result | Evidence |
| --- | --- | --- | --- |
| Registry handoff creates watcher | Partially met | Not verified end to end | Provider stand-ins; #244 remains OPEN; R205-01 affects delayed handoffs. |
| Outage and recovery | Partially met | Not verified end to end | Runtime unit cases cover three failures and recovery; real Local outage/reset test pending. |
| Duplicate delivery / M2 status unchanged | Met for fixture | Not verified independently against DB | PostgreSQL tests inspected; integration result reported only. |
| Two workers, one loop | Not met for two enabled hosts | Not met | In-memory loop map; designated-host flag is deployment configuration, not a multi-host lease. Lead acceptance clarification remains OPEN. |
| Interrupted loop recovered | Met at unit level | Met at inspected unit level | Runtime recovery and duplicate reconcile cases; process-kill acceptance pending. |
| State precedence and lag | Partially met | Not verified for chain integration | Pure precedence/runtime tests; real-chain lag integration pending. |
| Figma list/detail and six states | Partially met | Not verified visually | Code includes real API polling, exact states, list/detail and current-page filters; Figma/live visual acceptance not independently repeated. |
| C-025 | Met for implemented reads | Not verified independently against DB | Project-scoped real provider and shared stand-in cases inspected; unknown lag stays null. |
Not counted as settled decisions: one-enabled-host clarification versus the explicit two-worker acceptance. Only the lead can reconcile that gap.

## 7. Security observations
Checked B (authorization/tenant scoping), F (Registry/artifact references), I (RPC facade separation), J (error logging), K (permissions/replay/recovery). Routes declare project.view; read service checks project permission and repository scopes by project. Job handlers begin with forJob; runtime repeats lifecycle/run permission checks. Init writes watcher/context/subscriptions and audit through one transaction; provider reads occur outside it. CAS preserves PostgreSQL timestamp precision. RPC URLs stay behind M1 and errors are logged as codes. No confirmed cross-tenant exposure, signing bypass or secret exposure found in the reviewed paths. R205-01 is the confirmed lifecycle/replay defect; this is not a whole-platform security audit.

## 8. Testing assessment
| Command/scope | Handoff result | Reviewer result |
| --- | --- | --- |
| Scoped M3 API unit tests | PASS, 37 | Running; final result will be appended below. |
| Watcher and shell web tests | PASS, 16 | Running sequentially after API unit checks. |
| Scoped M3 PostgreSQL integration | PASS, 27 | Not re-run; reported/unverified, constrained Docker memory and parent coordination. |
| Full lint/typecheck, build, seed compilation, generated API, token and fixture-browser checks | PASS | Not re-run; reported/unverified. Parent reports final full lint/typecheck passed. |
- Tests inspected cover permission denial, project mismatch, archive, duplicate init, audit rollback, timestamp CAS, state transitions and recovery. There is no stale release-lifecycle init coverage at this revision, no two-enabled-host integration and no real-provider/live-chain acceptance.
- Coverage: UNAVAILABLE - no instrumenter run. No whole-repository test rerun.

## 9. Unverified items
- #244 OPEN and real C-017/C-026 handoff integration: update from main after provider completion, then run actual Local deployment/handoff.
- Real Local node outage/recovery and lag; distinguish a chain reset from a temporary connectivity outage. F-13 owns indexing/checkpoints; later Registry lifecycle/C-024 races remain pending.
- Migration latest-main regeneration and lead approval; migration itself adds only the M3-private context table with restrictive watcher FK and no destructive operation.
- Figma/live responsive UI, full browser-to-API integration and non-author test steps require recorded acceptance evidence; intercepted fixtures and author reports do not establish these.
- Mandatory Claude review is unavailable and pending; this independent agent review does not substitute for it.

### Decisions needed
- Lead / M3 owner: reconcile two-enabled-host acceptance with the authorized designated-host implementation; no lease exists.
- M3/M2 owners: verify Registry lifecycle integration around delayed handoffs and later lifecycle changes, including Local reset.
- Lead: review migration and worker composition wiring before readiness.

### Completed scoped checks - 2026-12-14
- The pending checks in section 8 completed successfully against the unchanged reviewed implementation (documentation-only HEAD `d335955a` descendant): API unit **PASS, 37/37 across 3 files**; watcher/shell web **PASS, 16/16**, no skips or failures; combined helper exit code 0.
- Commands: `node_modules/.bin/vitest run --project unit src/modules/m3-monitoring` in apps/api, then `node --import ./src/components/register-test-modules.mjs --test src/features/m3-monitoring/watchers/*.spec.mjs src/shell/*.spec.mjs` in apps/web, using the existing local Docker helper sequentially. Initial sandbox Docker access was denied; the authorized escalated execution succeeded. No tests were edited.
- Overall decision remains **FAIL for phase approval**. These scoped passes do not verify R205-01 or the outstanding end-to-end acceptance.
