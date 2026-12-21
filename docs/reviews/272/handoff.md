# Review Handoff - #272 Pause, resume and test a watcher

## 1. Phase
- Ticket: #272 / P-30 - feat(m3): pause, resume and test a watcher
- Module: M3 Monitoring & Alerts
- Developer: Achintha Jayawickarama
- Development tool: Claude Code (Opus 5.5 / Sonnet 5)
- Date: 2026-12-22

## 2. Objective
Let a project member Disconnect (Pause) and Resume Monitoring a watcher from the watcher detail
screen, so a paused watcher catches up from its saved checkpoint and a missed event is read once.
"Test connection" is out of scope for this phase (see §8, Stop-and-ask).

## 3. Implemented
- `watchers.repository.ts`: `lockInTx` (row lock for serialized commands) and `resumeInTx` (CAS
  Paused → Starting, refusing "Local network reset").
- `watcher-control.service.ts`: `pause`/`resume`, each inside one transaction with the
  project-active check, the CAS/lock, and the matching `m3.stop-watcher` / `m3.start-watcher` job
  in the same transaction (JOB-06).
- `watchers.controller.ts`: `POST /projects/:projectId/watchers/:watcherId/pause` and `/resume`,
  both `@Requires("watcher.manage")`.
- `watchers-query.service.ts` / `watcher-view.ts` / `watchers.schema.ts`: watcher reads now report
  `canManage`, so the UI can hide the controls.
- `jobs/watchers.handler.ts`: registers `m3.start-watcher`, re-checks `watcher.manage`, and
  reconciles the tenant so the worker loop restarts from the saved checkpoint.
- Web: `watchers-screen.tsx` adds Disconnect/Resume buttons to the watcher detail screen (Figma
  6290:42680, 6290:42641), hidden without `canManage`, hiding Resume for "Local network reset",
  and showing a field-level message on a refused command without changing the row.
- `openapi.json` and the typed `api-client` schema regenerated for the two new routes.

## 4. Changed files
```
M  apps/api/openapi.json
A  apps/api/src/modules/m3-monitoring/application/watcher-control.service.ts
M  apps/api/src/modules/m3-monitoring/application/watcher-view.ts
M  apps/api/src/modules/m3-monitoring/application/watchers-query.service.ts
A  apps/api/src/modules/m3-monitoring/http/watchers.controller.int.spec.ts
M  apps/api/src/modules/m3-monitoring/http/watchers.controller.ts
M  apps/api/src/modules/m3-monitoring/http/watchers.schema.ts
M  apps/api/src/modules/m3-monitoring/infra/watchers.repository.ts
M  apps/api/src/modules/m3-monitoring/jobs/watchers.handler.spec.ts
M  apps/api/src/modules/m3-monitoring/jobs/watchers.handler.ts
M  apps/api/src/modules/m3-monitoring/monitoring.http.module.ts
M  apps/api/test/support/m3/rules-http.module.ts
A  apps/web/public/figma/m3-watchers/disconnect.svg
M  apps/web/src/features/m3-monitoring/watchers/test-stubs.mjs
M  apps/web/src/features/m3-monitoring/watchers/watchers-dom.spec.mjs
M  apps/web/src/features/m3-monitoring/watchers/watchers-screen.tsx
M  apps/web/src/features/m3-monitoring/watchers/watchers.module.css
M  apps/web/src/features/m3-monitoring/watchers/watchers.ts
M  packages/api-client/src/schema.ts
```

## 5. Approved references
- `docs/predev/01-Decisions/ADR/ADR-023-monitoring-runtime.md` rules 2.2-2.3 (precedence, Paused
  states), 3.4 (Local network reset resume refusal), 1.7 (checkpoint re-scan after a crash).
- `docs/predev/04-Contracts/Jobs-and-Events.md` rows `m3.start-watcher`, `m3.stop-watcher`.
- `docs/predev/04-Contracts/Permission-Catalogue.md` row 28 `watcher.manage`.
- `docs/predev/04-Contracts/Error-Codes.md`: `M3_WATCHER_RESUME_NOT_ALLOWED`, `M5_PROJECT_ARCHIVED`.
- `apps/api/src/modules/m3-monitoring` (module `AGENTS.md` at
  `docs/predev/06-AI-Dev-Kit/modules/M3/AGENTS.md`); M3 rule 7 (pause/resume not audited in MVP,
  ADR-028 r4.3).
- Requirements: FR-M3-007, FR-M3-008; serves M3.1.F03.
- Not approved / open: "Test connection" (LATER-M3-009, deferred) - see §8.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Member can Pause (Disconnect) a watcher | Met | `watchers.controller.int.spec.ts` "pause shows Paused at once..."; `watchers-dom.spec.mjs` "[#272] Disconnect pauses..." |
| Member can Resume a paused watcher; the missed event is read once | Met | `watchers.controller.int.spec.ts` "resume moves Paused to Starting..." (API side, including the double-send case); `watchers.handler.spec.ts` "[#272] a resume job delivered twice only reconciles..." (worker side). The "read once" guarantee itself is the pre-existing, unchanged checkpoint/dedup mechanism, already covered by `event-indexer.int.spec.ts` ("a crash after insertion rolls back events and checkpoint, then safely replays") - this phase restarts the loop from `lastIndexedBlock` but adds no new end-to-end RPC-replay test. |
| Resume is refused for "Local network reset" | Met | `watchers.controller.int.spec.ts` "a watcher paused for Local network reset cannot be resumed"; `watchers-dom.spec.mjs` "offers no Resume control" |
| Archived → refused (ticket's own acceptance line) | Met | `watchers.controller.int.spec.ts` "an archived project refuses pause and resume and changes nothing" |
| Read-only roles (Owner/Admin) cannot pause/resume | Met | `watchers.controller.int.spec.ts` "read-only roles see no manage right and are refused" |
| Test Connection shows success/error | Not met - out of scope this phase | See §8 Stop-and-ask; tracked as a follow-up, not invented here |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `vitest run --project unit src/modules/m3-monitoring` (from `apps/api`) | M3 unit | PASS - 72 passed | includes 9 new/changed in `watchers.handler.spec.ts` |
| `vitest run --project integration --maxWorkers=1 src/modules/m3-monitoring` (from `apps/api`) | M3 integration | PASS - 99 passed, 2 skipped | skipped = Hardhat-only tests, as before this change |
| `pnpm test:m3` (from `apps/web`) | M3 web unit/DOM | PASS - 36 passed | includes 6 new in `watchers-dom.spec.mjs` |
| `pnpm exec turbo run lint typecheck` (repo root) | all packages | PASS - 12/12 tasks | |
- Coverage: not configured to print a number; pass/fail counts above are exact.
- Not run: `test:e2e` (Playwright) - not started for this session; `pnpm test` full repo suite was
  not run, only the M3-scoped commands above (JOB/db code elsewhere is unchanged).
- Test limitations: integration tests use Testcontainers Postgres; no live Sepolia or Hardhat RPC
  is exercised by the new tests (the worker's own RPC poll path is unchanged and already covered).

## 8. Known limitations and unfinished items
- **Test Connection is not implemented in this phase.** Contract C-019 (RPC client factory) says
  "api only for M1's own Test connection"; ADR-016 keeps the RPC URL in M1's closure; and
  `LATER-M3-009` (Test Connection timeout/result) is Deferred with no decided shape. Implementing
  it would need either a new C-019 consumer grant (R4 contract change, M1 + security approval) or
  a new queue name (R4), neither of which the ticket's own docs decide. **ASSUMPTION:** split this
  into Pause/Resume now (this PR) and raise Test Connection as a follow-up question to the M1 owner
  (Trishan) and the lead, rather than deciding the RPC-ownership question unilaterally.
- Pause/Resume are not audited (M3 AGENTS rule 7, ADR-028 r4.3) - intentional, not a gap.
- Open questions for owners: should M3 call M1's `RpcClientFactory` directly for Test Connection
  (extending C-019), or should M1 own a Test Connection endpoint that M3's UI calls? Needs Trishan
  (M1 lead) + security review before any code is written.

## 9. Git
- Base branch: main
- Base commit SHA: c38c6e8c693073ce9eeae723dee00487712db0f2
- Implementation branch: 272-pause-resume-test-watcher
- Reviewed implementation commit SHA: c78f6c68eed96a7ebf0a3e58ea9d0c8a0bf5c5d3
- Pushed to origin: yes
- Working tree at handoff: clean
- PR: https://github.com/intelli-collective/ChainOps/pull/515

## 10. Instructions for Claude's review
- Review range: `c38c6e8c693073ce9eeae723dee00487712db0f2...c78f6c68eed96a7ebf0a3e58ea9d0c8a0bf5c5d3`
- Focus first on: `watcher-control.service.ts` (transaction scope, CAS, lock order), the
  `resumeInTx`/`lockInTx` additions in `watchers.repository.ts`, and `watchers.controller.int.spec.ts`
  (archived-project and Local-network-reset cases).
- Security surfaces touched: permission checks (`watcher.manage`) and the project-active guard -
  within normal M3 boundaries, no new auth primitive.
- Documentation consistency check needed: yes - confirm the Test Connection scope-out in §8 against
  C-019 and LATER-M3-009 wording.
- Commands to re-run: the four in §7.
- Out of scope, don't review: Test Connection (not implemented, see §8).
