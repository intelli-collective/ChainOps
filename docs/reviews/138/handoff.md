# Review Handoff - #138 GitHub webhook ingress

## 1. Phase
- Ticket: #138 / T-M1-005
- Module: M1 Pipeline & Execution
- Developer: Trishan Fernando
- Development tool: Codex
- Date: 2026-12-06

## 2. Objective
Add GitHub webhook ingress with raw-body signature verification, delivery deduplication and event routing.

## 3. Implemented
- Public GitHub webhook route with a scoped raw parser, constant-time verification before parsing, and per-IP throttling.
- Replay key claimed with the existing unique constraint; original duplicate counter updated separately.
- Capped, metadata-only invalid-signature records. Lead confirmed ADR-018 controls and the Error Codes catalogue now reflects it.
- Linked installation events enqueue transactionally. The webhook signature is redacted from logs.

## 4. Changed files
- M `apps/api/src/main.ts`
- M `apps/api/src/modules/m1-pipeline/application/github-setup.service.ts`
- A `apps/api/src/modules/m1-pipeline/application/webhook-signature.spec.ts`
- A `apps/api/src/modules/m1-pipeline/application/webhook-signature.ts`
- A `apps/api/src/modules/m1-pipeline/application/webhook.service.ts`
- A `apps/api/src/modules/m1-pipeline/http/webhook-body-parser.spec.ts`
- A `apps/api/src/modules/m1-pipeline/http/webhook-body-parser.ts`
- A `apps/api/src/modules/m1-pipeline/http/webhook.controller.int.spec.ts`
- A `apps/api/src/modules/m1-pipeline/http/webhook.controller.ts`
- A `apps/api/src/modules/m1-pipeline/infra/webhook-deliveries.repository.ts`
- M `apps/api/src/modules/m1-pipeline/pipeline.http.module.ts`
- M `apps/api/src/platform/logging/logger.options.ts`
- M `docs/predev/04-Contracts/Error-Codes.md`

## 5. Approved references
- `docs/predev/01-Decisions/ADR/ADR-018-github-integration-security.md` rules 2 and 3.
- `docs/predev/01-Decisions/ADR/ADR-007-api-conventions.md` rule 13 (throttling convention).
- `docs/predev/07-Development-Plan/Spike-Results/SP-03.md`, scoped parser results.
- `docs/predev/04-Contracts/Jobs-and-Events.md`, `m1.process-github-event` queue row.
- FR-M1-023, FR-M1-024 and AC-M1.3.F02.
- PROPOSED: ADR-007 rule 13 starting rate of 300 requests/minute per anonymous IP.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| One byte changed returns 401 | Met | HTTP test verifies 401, metadata only, and subsequent valid delivery using the same ID. |
| Same delivery twice yields one row | Met | Concurrent HTTP requests return 200; one row has duplicate count one. |
| Large payload accepted only on webhook route | Met | Signed 150 KiB HTTP request returns 200, adjacent route returns 413. |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm typecheck` | Workspace | PASS | Also run by the implementation commit hook. |
| `pnpm lint` | Workspace | PASS | Root formatting and all packages. |
| `pnpm test --filter=@chainops/api` | API unit | PASS | 336 tests. Initial concurrent run had timeouts; serial rerun passed. |
| `pnpm test:int webhook.controller.int.spec.ts github-ingress.int.spec.ts --maxWorkers=1 --testTimeout=30000` | HTTP ingress and delivery tables | PASS | 12 tests on PostgreSQL 18. |
- Coverage: UNAVAILABLE - runner did not report coverage.
- Not run: browser E2E (no UI changes), live GitHub delivery (local signed fixtures only), full integration suite (focused run).
- Test limitations: front proxy IP forwarding and live GitHub latency were not tested.

## 8. Known limitations and unfinished items
- #154 owns atomic push run admission and archived-project behavior. Until that path exists, eligible pushes receive 503 and leave the replay key clear for redelivery.
- T-M1-038 owns the consumer for the queued installation events. The documented queue carries only the delivery ID and standard envelope, so the consumer will need to reconcile current status without the raw webhook body.
- ASSUMPTION: ADR-007's proposed 300/min limit is the starting IP limit. Behind an untrusted proxy it uses the directly observed address. Review proxy trust when adding a front proxy.
- ASSUMPTION: GitHub installation and repository IDs are accepted only when losslessly representable as JavaScript integers. If that range changes, use a lossless JSON decoder.
- Open questions for owners: none for the listed #138 acceptance criteria.

## 9. Git
- Base branch: main
- Base commit SHA: `9ca13bde82373e3b12c73bd4260604d7b0248c82`
- Implementation branch: `138-verify-github-webhook-deliveries`
- Reviewed implementation commit SHA: `d7a44c8869db488904cbac44ea7f4ff2534f9b6e`
- Pushed to origin: yes
- Working tree at handoff: handoff file pending its own commit.
- PR: https://github.com/intelli-collective/ChainOps/pull/361 (draft)

## 10. Instructions for Claude's review
- Review range: `9ca13bde82373e3b12c73bd4260604d7b0248c82...d7a44c8869db488904cbac44ea7f4ff2534f9b6e`
- Focus first on: signature verification and parser scope, metadata cap, replay claim and transactional enqueue.
- Security surfaces: H (webhooks), J (logging), K (duplicates and retries).
- Documentation consistency check needed: yes, ADR-018 invalid-signature rule and Error Codes alignment.
- Commands to rerun: the unit and focused integration commands in §7.
- Out of scope: #154 run admission, T-M1-038 worker delivery, full retention lifecycle.

## Fix round 1
- Previous reviewed SHA: `d7a44c8869db488904cbac44ea7f4ff2534f9b6e`
- New reviewed SHA: `77a8754ff6d00f9989f5835f4a26375191280775` (after `--autosquash`; the pre-squash fixup was `28148b6`; then `InvalidSignatureRateLimitedError` changed to extend `PlatformError` (BE-15))
- Base unchanged: `9ca13bde82373e3b12c73bd4260604d7b0248c82` (autosquash only, no new base)
- Delta to review: `git diff d7a44c8869db488904cbac44ea7f4ff2534f9b6e 77a8754 -- apps` (same base, so a plain diff of the two implementation commits)

| Finding | What changed | Files | Test evidence |
|---|---|---|---|
| R138-01 | Removed the route `ThrottlerGuard` and M1's `ThrottlerModule.forRoot`. Only failed signature verifications are counted per IP, in an M1-local `ThrottlerStorageService`. Over the limit: 429 `PLATFORM_RATE_LIMITED` + `Retry-After`, no metadata row, the log counts the drop. Verified deliveries are never counted or refused. | `application/invalid-signature-limiter.ts` (new), `application/webhook.service.ts`, `http/webhook.controller.ts`, `pipeline.http.module.ts` | `invalid-signature-limiter.spec.ts` (2 tests); `webhook.controller.int.spec.ts` "[ADR-018 r2.4, ADR-007 r13] limits failed signatures per IP but never valid deliveries" |

| Command | Result |
|---|---|
| `pnpm lint` | PASS |
| `pnpm typecheck` | PASS (also run by the commit hook) |
| `pnpm --filter @chainops/api test` | PASS, 338 tests |
| `pnpm test:int webhook.controller.int.spec.ts github-ingress.int.spec.ts sign-in.int.spec.ts sign-up.int.spec.ts --maxWorkers=1 --testTimeout=30000` | PASS, 34 tests |

- ASSUMPTION: limit is 300 failures per minute per IP (ADR-007 r13 PROPOSED anonymous value; ADR-018 r2.4 names no number). One constant in `invalid-signature-limiter.ts`; owner to confirm.
- Not fixed in this round: R138-02, R138-03, R138-04 (Low, non-blocking). Left open for the owner to schedule or accept.
