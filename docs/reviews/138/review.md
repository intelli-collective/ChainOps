# Claude Review - #138 GitHub webhook ingress

## 1. Phase and reviewed revision
- Handoff: docs/reviews/138/handoff.md (read from branch head `8f115b7`)
- Module / developer / tool: M1 / Trishan Fernando / Codex
- Review range: `9ca13bde82373e3b12c73bd4260604d7b0248c82...d7a44c8869db488904cbac44ea7f4ff2534f9b6e` (branch `138-verify-github-webhook-deliveries`, PR https://github.com/intelli-collective/ChainOps/pull/361, draft)
- Revision check: handoff matches the code. Merge base = stated base; `git diff --name-status` = the 13 listed files; only `docs/reviews/138/handoff.md` follows the reviewed SHA; one commit, Conventional, `Refs #138`, no co-author trailers.
- Reviewer: Claude (claude-opus-5-5), 2026-12-06
- Skills applied: code-review + security-deployment-review (surfaces H, J, K) + documentation-consistency

## 2. Overall decision
**FAIL** - signature, dedup and enqueue rollback are correct and tested, but the webhook route is throttled for all requests, which contradicts ADR-007 rule 13 and goes beyond ADR-018 rule 2.4.
Blocking items: R138-01

## 3. Critical findings
None.

## 4. High findings
### R138-01 Webhook route throttles valid deliveries, against ADR-007 r13
- File: `apps/api/src/modules/m1-pipeline/http/webhook.controller.ts:26`, `apps/api/src/modules/m1-pipeline/pipeline.http.module.ts:16`
- Evidence: `@UseGuards(ThrottlerGuard)` with `ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }])` runs before signature verification, so every request counts. ADR-007 r13: "The GitHub webhook route has no user limit but a body-size limit (ADR-018)." ADR-018 r2.4 asks for a per-IP limit only on missing/wrong signatures. The handoff cites ADR-007 r13 (300/min) as the basis, but that rule exempts this route.
- Impact: a valid GitHub delivery that gets 429 is not redelivered automatically (manual redelivery only), so pushes can be lost silently. Behind the reverse proxy, until `trust proxy` is set (T-P-029, see `m5-platform/http/auth-throttler.guard.ts:26-29`), every caller shares one bucket. Then 300 forged requests a minute from anyone block all real deliveries, a cheap DoS on ingress.
- Recommended fix: rate-limit only failed verifications per IP. For example, count 401 outcomes per `req.ip` and answer 429 once over the limit, without counting verified deliveries. Add a test showing that valid deliveries above the limit still get 200. If the owner prefers a blanket limit, record that as an ADR-007 r13 / ADR-018 r2.4 amendment first (AGENTS §8.5).
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R138-02 | Low | `apps/api/src/modules/m1-pipeline/application/webhook.service.ts:128,138` | A branch-delete push (or all-zero `after`) on `main` of a connected repo is stored as `not_trigger_branch` with `commitSha` `000…0`. The delivery list will say "not trigger branch" for `main`. | Store an explicit result agreed with the owner, or keep it and add an `ASSUMPTION:` comment. Set `commitSha` to null for deletions. | CONFIRMED | Open |
| R138-03 | Low | `apps/api/src/modules/m1-pipeline/application/webhook.service.ts:171` | `recordDuplicate` runs after commit without a guard. If that update fails, an already-handled duplicate returns 500 and GitHub shows a failed delivery. | Catch, log `github.duplicate_counter_failed`, and still return 200 (the counter is display-only, ADR-018 r3.3). | CONFIRMED | Open |
| R138-04 | Low | `apps/api/src/modules/m1-pipeline/http/webhook.controller.int.spec.ts:159-185` | The rollback test makes `sendInTx` reject before `boss.send` runs. It proves the delivery row rolls back, but not that a job row written in the tx rolls back, and it never checks that a job row exists after success. The code is correct (`queue.service.ts:187-189` passes `fromDrizzle(tx)`), so this is a test gap only. | Assert the `pgboss.job` count for `m1.process-github-event` after success (1) and after a failure injected after `boss.send`, for example by throwing in a later statement of the same tx (0). | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| One byte changed returns 401 (AC-M1.3.F02, FR-M1-023) | Met | Met | int spec L94-111 re-run PASS; HMAC over raw bytes with `timingSafeEqual` after a length check (`webhook-signature.ts:11-18`); JSON parsed only after verification (`webhook.service.ts:67-99`). |
| Same delivery twice yields one row (FR-M1-024) | Met | Met | int spec L113-126 re-run PASS. Concurrency: `ON CONFLICT (delivery_id) DO NOTHING` blocks the second tx until the first commits, then returns null, which is treated as a duplicate. The counter is updated in a separate statement on the original row (ADR-018 r3.3). |
| Large payload accepted only on webhook route | Met | Met | int spec L128-137 re-run PASS; parser `type` matches exact path + POST + JSON (`webhook-body-parser.ts:9-13`), 10 MB (ADR-018 r2.3). |
| ADR-018 r3.2 enqueue in the same tx | (focus item) | Met | `sendInTx(tx, …)` inside `withTransaction`; failure rolls back the delivery row, and redelivery with the same ID succeeds (int spec L159-185 re-run PASS). Payload matches the Jobs-and-Events row (`webhookDeliveryId`, `system: m1.github-webhook`, singletonKey = delivery row id). |
| ADR-018 r3.7 invalid-signature metadata | (focus item) | Met | Values validated by regex, nothing read from the body, `claimed_delivery_id` not unique, cap of 100/h serialized by an advisory lock (repository L30-55; int spec L144-157 PASS); DB checks back this up (`webhook-deliveries.table.ts`). |
| ADR-018 r2.4 per-IP limit on invalid signatures | - | Met, but too broad | See R138-01. |
| ADR-018 r3.5 archived project, r3.2 run creation | Out of scope (#154) | Not assessed | Eligible `main` pushes return 503 with no row (int spec L187-191). |

Not counted as requirements: PROPOSED 300/min starting rate (ADR-007 r13), ASSUMPTION on safe-integer GitHub IDs.

## 7. Security observations
- H (webhooks): constant-time compare on raw bytes; signature format checked by regex before HMAC; non-JSON content type or a non-matching path leaves `rawBody` undefined, which fails closed to 401; `@Public('github-webhook')` + `@CsrfExempt` per ADR-018 r2.5; secret from env pin or decrypted DB row (`github-setup.service.ts:297-307`, env var listed in Configuration-List). Throttling issue: R138-01.
- J (logging): `x-hub-signature-256` added to redact paths; seen as `[REDACTED]` in the re-run log output. Source IP appears only in logs, never in the table. No payload or secret is logged.
- K (duplicates/retries): verified replay key unique; forged IDs are kept in `claimed_delivery_id`, so they cannot squat a real ID; a failed enqueue leaves no claim, so redelivery works. Post-commit counter failure: R138-03.
- Documentation consistency: the Error-Codes change for `M1_WEBHOOK_SIGNATURE_INVALID` now matches ADR-018 r2.4/r3.7 (G2-01 = B). Meaning text only; code, HTTP status and category are unchanged. It is a lead path, and the handoff records lead confirmation. ADR-007 r13 conflicts with the implementation (R138-01).

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `pnpm typecheck` | PASS | PASS |
| `pnpm lint` | PASS | PASS (exit 0) |
| `pnpm --filter @chainops/api test` | PASS (336) | PASS (336/336, 41 files) |
| `pnpm test:int webhook.controller.int.spec.ts github-ingress.int.spec.ts --maxWorkers=1 --testTimeout=30000` | PASS (12) | PASS (12/12) |
| Extra: M5 `sign-in.int.spec.ts`, `sign-up.int.spec.ts` (second global `ThrottlerModule.forRoot`) | - | PASS (21/21): auth limits are not disturbed |
- Re-runs were done in a detached worktree at `d7a44c8`. Tests are AC-named and cover the negative paths (changed byte, malformed JSON before/after verification, cap, queue failure).
- Missing tests: valid deliveries above the throttle limit (R138-01); job-row assertions (R138-04); a duplicate of an `installation` event racing concurrently (only push is tested concurrently).

## 9. Unverified items
- Behaviour behind Caddy / real client IP: not testable until T-P-029. Verify with a proxied integration test once `trust proxy` is set.
- Live GitHub delivery (smee/ngrok): not run. Verify with one real push and redelivery after #154.
- Coverage: not reported by the runner.

## Review round 2 - 2026-12-06
- Previous reviewed SHA: `d7a44c8869db488904cbac44ea7f4ff2534f9b6e`; new reviewed SHA: `77a8754ff6d00f9989f5835f4a26375191280775`. Base `9ca13bd` unchanged (autosquash only). Delta reviewed: `git diff d7a44c8 77a8754 -- apps`; no files outside `m1-pipeline` changed.
- Independence note: Claude wrote the fix in this delta in the same session as this review. A human M1 reviewer should read the delta (5 files, ~140 lines) before approving.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R138-01 | High, Open | Fixed and verified | Route `ThrottlerGuard` and M1 `ThrottlerModule.forRoot` removed (`webhook.controller.ts`, `pipeline.http.module.ts`). `InvalidSignatureLimiter` counts only failed verifications per IP in an M1-local `ThrottlerStorageService` (`invalid-signature-limiter.ts`). Over the limit, the service throws `PLATFORM_RATE_LIMITED` (a `PlatformError`, BE-15) before any metadata write, and the controller sets `Retry-After`. Int test "[ADR-018 r2.4, ADR-007 r13] limits failed signatures per IP but never valid deliveries": the IP gets 429 + `Retry-After`, then 5 valid deliveries from the same IP return 200. |
| R138-02 | Low, Open | Not fixed | Deferred to the M1 owner (Trishan); non-blocking. |
| R138-03 | Low, Open | Not fixed | Deferred to the M1 owner (Trishan); non-blocking. |
| R138-04 | Low, Open | Not fixed | Deferred to the M1 owner (Trishan); non-blocking. |

- Re-run on `77a8754`: `pnpm lint` PASS; `pnpm typecheck` PASS (commit hook); `pnpm --filter @chainops/api test` PASS (338); `pnpm test:int webhook.controller.int.spec.ts github-ingress.int.spec.ts sign-in.int.spec.ts sign-up.int.spec.ts --maxWorkers=1 --testTimeout=30000` PASS (34).
- New findings: none. Note: requests from a blocked IP are still HMAC-checked, so valid ones pass; the 10 MB body limit bounds that cost.
- Open assumption for the owner: 300 failures/min/IP (ADR-007 r13 PROPOSED value; ADR-018 r2.4 names no number).
- Decision: **PASS WITH WARNINGS** - no Critical or High finding is open, and all listed acceptance criteria are Met and re-verified. Warnings R138-02, R138-03, R138-04 and the rate-limit assumption stay with the M1 owner (Trishan) until fixed or accepted.
