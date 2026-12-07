# Claude Review - #148 feat(m5): add e-mail sender and send-email job

## 1. Phase and reviewed revision
- Handoff: docs/reviews/148/handoff.md
- Module / developer / tool: M5 / Fazreen Fathima / Claude Code (claude-sonnet-5-5)
- Review range: 447319804e709c33edb449e7891c53c189c0b230...05e1371ff6f7fa2224f7d5dec99d1c7a2daff249 (branch 148-email-sender-send-email-job, PR none)
- Revision check: handoff matches the code. Merge-base equals the stated base; `git diff --name-status` lists the same 16 files; after the reviewed SHA only `docs/reviews/148/handoff.md` changed. Three commits, Conventional with `Refs #148`, no AI trailers.
- Reviewer: Claude (claude-sonnet-5-5), 2026-12-07. Same session that wrote the code, so not an independent reviewer; the module owner's review still applies.
- Skills applied: code-review + security-deployment-review (A, B, J, K) + documentation-consistency

## 2. Overall decision
**PASS WITH WARNINGS** - both acceptance criteria are met and re-verified; two Medium design risks for the token-table tickets and two Low items remain.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R148-01 | Medium | apps/api/src/modules/m5-platform/domain/email-templates.ts:31-41 | The raw token travels in the `?token=` query string. Query strings are commonly written to reverse-proxy and web access logs and can leak through `Referer`, which conflicts with ADR-019 r6.4 "Tokens are never logged" once the pages exist. No Caddyfile or page code exists yet to confirm. | Decide with the lead before T-M5-021/022 build the pages: either put the token in the URL fragment (`#token=`, never sent to a server), or keep the query and require `Referrer-Policy: no-referrer` on those pages plus proxy/web log redaction of `token`. The change stays inside `emailLink`. | POSSIBLE (confirm when the proxy log format and the pages exist) | Open - owner: M5 owner + lead |
| R148-02 | Medium | apps/api/src/modules/m5-platform/application/email-token-store.ts:22-27 | The `issueInTx` contract says "voids earlier tokens, then stores the new hash" but does not require serialization. Two concurrent deliveries for the same subject (duplicate producer enqueues are possible; `requestId` is not a consumer-side dedupe) can each void, then insert, under READ COMMITTED and leave two live tokens. That would weaken AC "retry ... voids the previous one" in the concurrent case. | State in the port that `issueInTx` must serialize per subject (for example `SELECT ... FOR UPDATE` on the user or invitation row, or a partial unique index on live e-mail tokens per subject), and have T-M5-021/022 add a concurrent-delivery integration test. | POSSIBLE (no real store yet) | Open - owner: M5 (T-M5-021, T-M5-022, #167) |
| R148-03 | Low | apps/api/src/modules/m5-platform/infra/email-smtp.transport.ts:30-50 | nodemailer defaults (dist/esm/smtp-connection/index.js:13-15): connection 2 min, greeting 30 s, socket 10 min. A stalled SMTP server holds a worker slot for up to ~10 min. That is under the queue's 900 s expiry (queue-registry.ts:16), so it is bounded, but slow (K4 "sensible timeouts"). | Set `connectionTimeout`, `greetingTimeout` (~10 s) and `socketTimeout` (~60 s) in `smtpTransportOptions`, with a unit assertion. | CONFIRMED | Open - owner: developer |
| R148-04 | Low | apps/api/src/modules/m5-platform/application/send-email.service.spec.ts ("the payload carries IDs only") | The test asserts the keys of its own fixture object, so it cannot fail because of product code. | Replace it with a check that the contract schema `QUEUE_PAYLOAD_SCHEMAS["m5.send-email"]` (strict, `packages/contracts/src/jobs/payloads.ts:241`) rejects an extra `token` field, or delete it. | CONFIRMED | Open - owner: developer |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Retry makes a fresh token and voids the previous one | Met (in-memory store) | Met (with R148-02 for the concurrent case) | `send-email.service.ts`: a new `randomBytes(32)` on every call, `issueInTx` on every delivery; `[T-M5-020-AC1]` unit tests and the `assertDeliveredTwice` integration test re-run and pass. Voiding is the store's job by contract; real stores are later tickets. |
| No token in logs | Met (except the local console transport) | Met | Service log lines carry kind, subjectId and requestId only. SMTP errors are reduced to `code` and rethrown with no `cause` (`email-smtp.transport.ts`). nodemailer `logger`/`debug` off. Console logs the link only when the profile is `local` (ADR-019 r7.1). `[T-M5-020-AC2]` tests re-run and pass. |
| ADR-019 r7.2 job creates the token, stores only the hash, payload IDs only | - | Met | `hashEmailToken` (SHA-256 hex); the payload type is unchanged from `packages/contracts`. |
| ADR-019 r7.3 plain text + escaped HTML | - | Met | `email-templates.ts`; escaping and header-injection tests. |
| BE-12 no network call in a transaction | - | Met | Send after `withTransaction` resolves; `[BE-12]` test asserts commit before send. |
Not counted as requirements (proposals or open questions): ADR-019 r7.2 "retry invalidates" is PROPOSED in the ADR; OQ-18 provider; console-on-hosted behaviour (ASSUMPTION); link paths (ASSUMPTION); nodemailer choice (not in an ADR); `orgId` for org-less e-mails (open question in the handoff §8).

## 7. Security observations
- A (authentication/tokens): token is 32 random bytes in base64url, hash is SHA-256 hex like sessions (ADR-019 r1.1/1.2); the raw token is never passed to the database, so a DB error cannot echo it. Link host comes from `CHAINOPS_PUBLIC_URL`, never a request header. R148-01 covers the query-string exposure.
- B (authorization): `forJob(payload, "system.email.send")` runs before any read or write; the deny path for another component (`m5.notification-delivery`) is tested against the real `PermissionService` → `NonRetryableJobError` `M5_FORBIDDEN`.
- J (secrets and logging): fixtures use `<SMTP_USER>`/`<SMTP_PASSWORD>` placeholders and a fake token; the SMTP password is never logged and is a `SECRET_NAMES` entry already masked by the platform logger; STARTTLS is `requireTLS` (no clear-text credentials); TLS verification is left at nodemailer's default (on); file and URL access are disabled.
- K (retries and duplicates): K3 met (permission re-check per delivery). K2 not applicable (no producer in this ticket). The default queue policy (3 retries, backoff) applies; a missing store dead-letters at once. R148-02 and R148-03 cover the duplicate race and timeouts.
- Boundaries: no other module touched; `m5.PERMISSION_SERVICE` is M5's own facade; `EMAIL_TOKEN_STORES` is exported only for M5's jobs module (same pattern as `NotificationService`).

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `npx vitest run --project unit` (apps/api) | PASS, 373 | PASS, 48 files / 373 tests |
| `npx vitest run --project integration src/modules/m5-platform/application/send-email.service.int.spec.ts` | PASS, 2 | PASS, 2 tests |
| Full integration suite | FAIL (2 files, unrelated) | not re-run |
| Temporary `WorkerModule` boot spec | PASS | not re-run (file deleted) |
- Coverage and the quality of the tests: good negative coverage (permission refusal, missing store, skipped subject, SMTP failure that quotes the message, real nodemailer refused connection, HTML escaping, header injection). Voiding is tested against an in-memory fake, so the real voiding SQL is untested until the store tickets.
- Missing tests: concurrent delivery for one subject (R148-02, belongs to the store tickets); SMTP timeouts (R148-03).

## 9. Unverified items
- `database.int.spec.ts` (`WorkerModule` boot through pg-boss) did not run on this Windows machine (`spawn pnpm ENOENT`). Verify it in CI on the PR.
- The M1 webhook rate-limit flake was reported to pass when re-run alone; it was not re-run in this review. CI on the PR verifies it.
- The DI wiring was checked only by the developer's deleted temporary spec. The CI run of `database.int.spec.ts` covers it.

## Review round 2 - 2026-12-07
- Previous reviewed SHA: 05e1371ff6f7fa2224f7d5dec99d1c7a2daff249; new reviewed SHA: 0a468e4fe4a47afdd04c60cf18ba3e996ab963fe; delta reviewed: `git range-diff 4473198..05e1371 8039180..0a468e4` (rebased onto main 8039180; the range-diff shows only the two fix changes).

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R148-01 | Open (Medium) | Not fixed - waits for the M5 owner + lead decision before T-M5-021/022 | handoff Fix round 1 |
| R148-02 | Open (Medium) | Not fixed - moves to T-M5-021, T-M5-022, #167 | handoff Fix round 1 |
| R148-03 | Open (Low) | Fixed and verified | `email-smtp.transport.ts` timeouts 10 s / 10 s / 60 s; `[K4]` test re-run, PASS |
| R148-04 | Open (Low) | Fixed and verified | test now parses with the strict contract schema and fails on an extra `token`; re-run, PASS |
- Re-run by reviewer: unit suite PASS (374 tests); `send-email.service.int.spec.ts` PASS (2 tests).
- New findings: none
- Decision: **PASS WITH WARNINGS** - R148-01 and R148-02 stay open as tracked warnings (owners above); `database.int.spec.ts` remains UNVERIFIED until CI.
