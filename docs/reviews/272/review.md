# Claude Review - #272 Pause, resume and test a watcher

## 1. Phase and reviewed revision
- Handoff: docs/reviews/272/handoff.md
- Module / developer / tool: M3 / Achintha Jayawickarama / Claude Code (Opus 5.5 / Sonnet 5)
- Review range: c38c6e8c693073ce9eeae723dee00487712db0f2...c78f6c68eed96a7ebf0a3e58ea9d0c8a0bf5c5d3 (branch `272-pause-resume-test-watcher`, PR https://github.com/intelli-collective/ChainOps/pull/515)
- Revision check: handoff matches the code - `git merge-base origin/main c78f6c68...` equals the stated base SHA; `git diff --name-status <base>...<reviewed-sha>` matches handoff §4 exactly; `git diff --stat <reviewed-sha> HEAD` shows only `docs/reviews/272/handoff.md` (docs-only, out of range, correctly excluded from review)
- Reviewer: Claude (Sonnet 5), 2026-12-22
- Skills applied: code-review + security-deployment-review (surface B only) + documentation-consistency

## 2. Overall decision
**PASS** - every acceptance criterion in scope is Met and verified; no Critical/High/Medium/Low findings; commits are clean Conventional Commits with `Refs #272` and no AI attribution.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| - | - | - | None found | - | - | - |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| Member can Pause (Disconnect) a watcher | Met | Met | `watchers.controller.int.spec.ts:120-132` (re-run, PASS); `watchers-dom.spec.mjs` "[#272] Disconnect pauses..." (re-run, PASS) |
| Member can Resume a paused watcher; missed event read once | Met | Met | `watchers.controller.int.spec.ts:96-118` (re-run, PASS, incl. double-send idempotency); `watchers.handler.spec.ts:146-154` (re-run, PASS). "Read once" rests on the pre-existing checkpoint/dedup mechanism (`event-indexer.int.spec.ts`), unchanged by this phase - correctly not overclaimed as new coverage |
| Resume refused for "Local network reset" | Met | Met | `watchers.controller.int.spec.ts:172-189`; `watchers-dom.spec.mjs` "offers no Resume control" (both re-run, PASS) |
| Archived -> refused | Met | Met | `watchers.controller.int.spec.ts:156-170` (re-run, PASS); `permissions.matrix.ts:94` `mutatesProject: true` traced end-to-end |
| Read-only roles (Owner/Admin) cannot pause/resume | Met | Met | `watchers.controller.int.spec.ts:134-144` (re-run, PASS); `USER_ACTION_RULES["watcher.manage"] = project(NONE_ORG, PM_DEV, true)` (row 28) traced |
| Test Connection shows success/error | Not met - out of scope this phase | Not met - correctly scoped out | §8 Stop-and-ask; confirmed consistent with C-019 ("api only for M1's own Test connection") and `LATER-M3-009` (Deferred, no decided shape) - see §7 below |

Not counted as requirements (proposals or open questions): Test Connection's eventual ownership (M1 vs M3) - open question for Trishan/lead, correctly not decided in this PR.

## 7. Security observations
Surfaces touched: **B (authorization and the permission guard)** only - no auth/session, approval, signer/wallet/key, tx submission, artifact, sandbox, webhook, environment-separation or secrets-handling surface is touched.

Checked against `security-invariants.md` §B:
- B1 (one shared guard for routes and workers): the two new HTTP routes use `@Requires("watcher.manage")`; the new `m3.start-watcher` job handler calls `permissions.forJob(payload, "watcher.manage")`. Both resolve through the same `permission.service.ts` `can()`/`decideAll`, confirmed by reading `permission.service.ts` and `permissions.matrix.ts` - no bespoke check was added.
- B2 (org/project scoping): `WatcherControlService.assertManage` rejects a mismatched `ctx.projectId` before the permission check; `lockInTx`/`resumeInTx`/`findInTx` all filter by `projectId`; `forJob` builds its resource scope from the job payload's `orgId`/`projectId`.
- B3/B5 (fixed roles, Owner/Admin read-only): row 28 `project(NONE_ORG, PM_DEV, true)` - traced in `permissions.matrix.ts:94` and confirmed behaviourally (Owner -> 403 in the re-run integration test).
- B6 (archived project blocks mutation): `mutatesProject: true` on row 28 is enforced generically in `permissions.policy.ts`; both API routes (409 `M5_PROJECT_ARCHIVED`) and the `start()` job handler (`forJob` throws non-retryably, matching the Jobs-and-Events row's documented "refused while archived") were traced and the API path re-run.

Attack checklist: unauthorized actor / wrong org / wrong project / archived project (all tested, all refused correctly); replay/duplicate request (tested - singleton keys `start:<watcherId>` and `stop:<watcherId>:user` dedup the queued job on a repeated command); crash between steps (job enqueue and the business row update share one DB transaction via `sendInTx`, so a crash can't commit one without the other); secrets in the diff (`grep -nE 'PRIVATE_KEY|SECRET|TOKEN|PASSWORD|mnemonic|0x[a-fA-F0-9]{64}'` over the full diff - no matches).

One cross-module concurrency point worth noting (not a finding): the job handler's `forTarget` key for `start()` (`${orgId}:${projectId}:${watcherId}`) matches `pause()`'s key exactly, so a pause and a resume delivered close together for the same watcher are serialized on the worker side, in addition to the API-side `lockInTx` row lock. Confirmed by reading `jobs/watchers.handler.ts:67-112`; no test exercises this interleaving directly, which is consistent with how the pre-existing `pause`/`initialize` interleaving is tested (`watchers.handler.spec.ts:59-88`, serialization order only, not true concurrency).

No security surface touched beyond B; `chainops-security-deployment-review` surfaces A, C-K don't apply to this diff.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `vitest run --project unit src/modules/m3-monitoring` (apps/api) | PASS - 72 passed | PASS - 72 passed |
| `vitest run --project integration --maxWorkers=1 src/modules/m3-monitoring` (apps/api) | PASS - 99 passed, 2 skipped | PASS - 99 passed, 2 skipped |
| `pnpm test:m3` (apps/web) | PASS - 36 passed | PASS - 36 passed |
| `pnpm exec turbo run lint typecheck` (repo root) | PASS - 12/12 tasks | PASS - 12/12 tasks |

Additional evidence: `gh pr checks 515` shows all 14 CI checks passing, including `test-integration`, `test-unit`, `typecheck`, `lint`, `openapi-drift`, `commitlint`, `commit-hygiene`, and `e2e` (Playwright e2e, which the handoff correctly reported as not run locally this session).

Coverage and quality of the tests: each acceptance criterion in scope has both a positive and a negative-path test (permission denied, archived project, Local-network-reset refusal, idempotent double-send, not-found for outsider/foreign-project/missing-watcher); the web DOM tests cover visibility gating (`canManage`), both button flows, and a refused-command error-message path without mutating displayed state. No `.skip`/`.only`; no secrets in fixtures.

Missing tests: none required for this ticket's scope. A true concurrent pause/resume integration test (two simultaneous requests racing on `lockInTx`) would be a nice-to-have but is not required to meet this ticket's acceptance criteria and would match a gap already present in the neighbouring `pause`/`initialize` tests.

## 9. Unverified items
- None. All claimed commands were re-run with matching results; all acceptance criteria were traced to passing tests; the documentation-consistency check (Test Connection scope-out vs C-019/`LATER-M3-009`) was verified directly against the source docs.

## Decisions needed
- None from this review. The handoff's own open question (Test Connection: should M3 extend C-019 directly, or should M1 own a Test Connection endpoint M3's UI calls?) is correctly raised to Trishan (M1 lead) and the lead, and is out of scope for this PR - no code in this diff depends on it.
