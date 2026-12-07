# Review Handoff - #148 feat(m5): add e-mail sender and send-email job

## 1. Phase
- Ticket: #148 / T-M5-020 - feat(m5): add e-mail sender and send-email job
- Module: M5 Platform & Access
- Developer: Fazreen Fathima
- Development tool: Claude Code (claude-sonnet-5-5)
- Date: 2026-12-07

## 2. Objective
One `EmailSender` with a `console` transport (local) and an `smtp` transport (hosted), and the `m5.send-email` job that creates the token itself, stores only its hash, and on every retry makes a fresh token that voids the previous one.

## 3. Implemented
- `EmailSender` port; `ConsoleEmailTransport` (local profile: link in the worker log; hosted: e-mail dropped with a warning and no link); `SmtpEmailTransport` over nodemailer (STARTTLS required or TLS, nodemailer logging off, errors reduced to their code and rethrown as `UnavailableError("email")` with no `cause`).
- `createEmailSender` picks the transport from `CHAINOPS_EMAIL_TRANSPORT`; bound as `EMAIL_SENDER` in the worker-only `PlatformAccessJobsModule`.
- Templates: plain text plus escaped HTML for `password_reset`, `email_verification`, `invitation`; links from `CHAINOPS_PUBLIC_URL`; subject stripped of line breaks.
- `EmailTokenStore` port (one per `emailKind`: `prepareInTx`, `issueInTx`) and `EMAIL_TOKEN_STORES` (empty array for now) in `PlatformAccessModule`.
- `SendEmailService.send`: `forJob(payload, "system.email.send")` → store lookup (none → `NonRetryableJobError`) → 32-byte token, SHA-256 hex hash stored in one transaction (earlier e-mail token voided) → e-mail sent after commit (BE-12). Subject gone → `skipped`.
- `SendEmailHandler` registers `m5.send-email`.
- New dependency: `nodemailer` 10.6.3 and `@types/nodemailer` 8.0.2 (dev), pinned exactly. 10.6.4 was one day old, so 10.6.3 was taken.

## 4. Changed files
Run `git diff --name-status 4473198...05e1371`. 16 files: `apps/api/package.json`, `pnpm-lock.yaml`, and 14 under `apps/api/src/modules/m5-platform/` (`application/` email-sender, email-token-store, send-email.service + unit/int specs; `domain/` email-templates + spec; `infra/` console and smtp transports, sender factory, transports spec; `jobs/send-email.handler.ts`; the two module files). No `packages/contracts`, migration, shared table or enum change.

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-019-authentication-sessions-email-signup.md - rules 1.1 (token format, SHA-256), 6.4 (links from public URL, tokens never logged), 7.1-7.3 (sender, transports, job creates token, templates), 9.4 (invitation's two tokens)
- docs/predev/04-Contracts/Jobs-and-Events.md §2 - `m5.send-email` row (payload, actor `m5.email`, action `system.email.send`)
- docs/predev/02-Platform/Configuration-List.md §7 - `CHAINOPS_EMAIL_TRANSPORT`, `CHAINOPS_EMAIL_FROM`, `CHAINOPS_SMTP_*`
- docs/predev/02-Platform/Logging-and-Health.md LOG-05; Backend-Conventions BE-12; Jobs JOB-10; Testing TST-08
- docs/predev/03-Shared-Data/Shared-Tables.md T-03 and §10 (token tables are later, M5-private)
- Not approved / open: OQ-18 (hosted provider); ADR-019 r7.2 "retry voids the previous token" is PROPOSED in the ADR; nodemailer is not named by any ADR (developer approved for this ticket; lead to confirm).

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Retry makes a fresh token and voids the previous one | Met (against an in-memory store) | `send-email.service.spec.ts` `[T-M5-020-AC1]` x2 (duplicate delivery; retry after failed send); `send-email.service.int.spec.ts` `[T-M5-020-AC1] delivered twice` via `assertDeliveredTwice` with the real permission service. The real token tables come in T-M5-021/022 and the invitations ticket. |
| No token in logs | Met (outside the local console transport, by design of ADR-019 r7.1) | `[T-M5-020-AC2]` tests: `send-email.service.spec.ts` (job log lines), `email-transports.spec.ts` (console on hosted, smtp success, smtp failure with a reply quoting the message, real nodemailer refused connection: no token in log, error or `cause`) |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `npx vitest run --project unit` (apps/api) | all api unit | PASS | 48 files, 373 tests |
| `npx vitest run --project integration src/modules/m5-platform/application/send-email.service.int.spec.ts` (apps/api) | new int spec | PASS | 2 tests, Testcontainers PostgreSQL |
| `npx vitest run --project integration` (apps/api) | all api integration | FAIL (2 files, unrelated) | 385 passed, 18 skipped. `platform/db/database.int.spec.ts`: `spawn pnpm ENOENT` (execFile of `pnpm` on Windows, environment). `m1-pipeline/http/webhook.controller.int.spec.ts` rate-limit test: passed 8/8 when re-run alone (timing flake). |
| Temporary spec booting `WorkerModule` (deleted after the run) | DI wiring | PASS | `SendEmailHandler`, `SendEmailService`, `EMAIL_SENDER` (console) resolve. Replaces the boot check in `database.int.spec.ts` that cannot run here. |
| `tsc --noEmit`, `eslint src/modules/m5-platform` (apps/api); commit hook `pnpm lint && pnpm typecheck` | repo | PASS | |
- Coverage: UNAVAILABLE - not run.
- Not run, and why: `pnpm test:e2e` (no UI or route); `database.int.spec.ts` on Linux/CI (Windows `spawn pnpm` issue, CI should run it).
- Test limitations: token stores are in-memory fakes; smtp success is tested with a fake transporter (no SMTP server dependency); real nodemailer is exercised only on a refused connection.

## 8. Known limitations and unfinished items
- ASSUMPTION: token-table tickets (T-M5-021 verification, T-M5-022 reset, invitations #167) add their store to `EMAIL_TOKEN_STORES`; until then a job of any kind dead-letters with `PLATFORM_INTERNAL_ERROR`. No producer enqueues `m5.send-email` yet.
- ASSUMPTION: links are `/reset-password`, `/verify-email`, `/invitations/accept` with `?token=` (existing stub pages). If the pages read another parameter or the fragment, only `LINK_PATHS`/`emailLink` change.
- ASSUMPTION: `console` on the hosted profile drops the e-mail and logs no link (hosted logs are shared, LOG-05). Alternative: fail the job.
- ASSUMPTION: `issueInTx` voids only e-mail tokens; an invitation's copyable-link token stays valid (ADR-019 r9.4).
- Open questions for owners: (1) Lead: confirm nodemailer as the SMTP client. (2) M5/lead: `JobEnvelope.orgId` is required, but a password reset or sign-up verification has no organization. Which `orgId` should those producers send (T-M5-021/022)? `system.email.send` has lifecycle `none`, so `forJob` does not read the org.

## 9. Git
- Base branch: main
- Base commit SHA: 447319804e709c33edb449e7891c53c189c0b230
- Implementation branch: 148-email-sender-send-email-job
- Reviewed implementation commit SHA: 05e1371ff6f7fa2224f7d5dec99d1c7a2daff249
- Pushed to origin: no at handoff; yes after the review
- Working tree at handoff: clean (before this file)
- PR: https://github.com/intelli-collective/ChainOps/pull/371 (draft; opened after the review)

## 10. Instructions for Claude's review
- Review range: `4473198...05e1371`
- Focus first on: `application/send-email.service.ts` (permission first, hash only, send after commit, retry semantics); `infra/email-smtp.transport.ts` (TLS options, error sanitizing, no `cause`); `infra/email-console.transport.ts` (link only on local).
- Security surfaces touched: A (token handling), B (`forJob` for a system action), J (secrets and logging), K (retries and duplicates).
- Documentation consistency check needed: yes, `JobEnvelope.orgId` for org-less e-mails (section 8) and the console-on-hosted behaviour vs ADR-019 r7.5.
- Commands to re-run: unit suite; `send-email.service.int.spec.ts`.
- Out of scope, don't review: token tables and producers (later tickets), `packages/contracts`, M1 webhook test flake.

## Fix round 1
- Previous reviewed SHA: 05e1371ff6f7fa2224f7d5dec99d1c7a2daff249 (base 447319804e709c33edb449e7891c53c189c0b230). New reviewed SHA: 0a468e4fe4a47afdd04c60cf18ba3e996ab963fe.
- Rebased: fixups autosquashed onto the newer `main`; new base 803918031ec82dd07ffc50036c001f5de096235e. Delta: `git range-diff 4473198..05e1371 8039180..0a468e4`.

| Finding | What changed | Files | Evidence |
|---|---|---|---|
| R148-01 | NOT FIXED - needs the M5 owner and lead decision (token in query vs fragment) before T-M5-021/022 build the pages. | none | - |
| R148-02 | NOT FIXED - belongs to the token-store tickets (T-M5-021, T-M5-022, #167). | none | - |
| R148-03 | `smtpTransportOptions` sets `connectionTimeout` 10 s, `greetingTimeout` 10 s, `socketTimeout` 60 s. | `infra/email-smtp.transport.ts`, `infra/email-transports.spec.ts` | `[K4] a stalled SMTP server fails within a minute ...` passes |
| R148-04 | Fixture-key test replaced: `QUEUE_PAYLOAD_SCHEMAS["m5.send-email"]` accepts the payload and refuses an extra `token` or `link`. | `application/send-email.service.spec.ts` | `[ADR-019 r7.2] the job payload schema accepts IDs only and refuses a token` passes |

| Command (apps/api, after the rebase) | Result |
|---|---|
| `npx tsc -p tsconfig.json --noEmit`, `npx eslint src/modules/m5-platform` | PASS |
| `npx vitest run --project unit` | PASS, 48 files / 374 tests |
| `npx vitest run --project integration src/modules/m5-platform/application/send-email.service.int.spec.ts` | PASS, 2 tests |
