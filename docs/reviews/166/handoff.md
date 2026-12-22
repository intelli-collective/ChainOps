# Review Handoff - #166 reset a forgotten password

## 1. Phase
- Ticket: #166 / P-02 - feat(m5): reset a forgotten password (absorbs #186, #406)
- Module: M5 Platform & Access
- Developer: Fazreen Fathima
- Development tool: Claude Code (Claude Sonnet 5.5)
- Date: 2026-12-22

## 2. Objective
A person who forgot the password asks for a link on `/forgot-password` and sets a new password on `/reset-password`. The link works once, for 30 minutes. The reset signs the account out everywhere.

## 3. Implemented
- Table `platform.password_reset_tokens` (T-03) with migration 0040, its repository and the `m5.send-email` token store (30 minute expiry); the store is registered in `EMAIL_TOKEN_STORES`
- `PasswordResetService`: `request` (same answer for any address, one e-mail per account per minute) and `confirm` (policy check first, then one transaction: consume token, store hash, clear lockout, delete all sessions)
- `POST /auth/forgot-password` and `POST /auth/reset-password`: `@Public`, CSRF guard, per-IP throttle (10/min)
- `m5.cleanup-sessions` also deletes used, replaced and expired reset tokens (#406)
- Web: forgot page (form and "Check your inbox"), reset page (form, done, invalid)
- Regenerated `openapi.json` and `api-client`

## 4. Changed files
`apps/api/src/modules/m5-platform/`
- A application/password-reset.service.{ts,spec.ts}, http/password-reset.{controller,schema,int.spec}.ts, infra/password-reset-token.store.ts, infra/password-reset-tokens.repository.ts, infra/tables/password-reset-tokens.table.ts
- M application/cleanup.service{,.spec,.int.spec}.ts, http/auth-throttler.guard.ts, infra/users.repository.ts, platform-access.module.ts, platform-access.http.module.ts

Other API: A apps/api/db/migrations/0040_m5_add_password_reset_tokens.sql, meta/0040_snapshot.json; M meta/_journal.json, apps/api/openapi.json

`apps/web/`
- A features/m5-platform/auth/{password-reset.ts,password-reset-view.tsx,password-reset-screens.tsx,password-reset.spec.mjs,password-reset-screens.spec.mjs}
- M package.json, app/(auth)/{forgot-password,reset-password}/page.tsx, features/m5-platform/auth/{auth.ts,auth-api.ts,index.ts}

Generated: M packages/api-client/src/schema.ts

## 5. Approved references
- ADR-019 rules 5.5, 6.1-6.4, 7.2, 9.1 (reset revokes all sessions)
- Shared-Tables T-03, SC-7; Error-Codes `M5_RESET_TOKEN_INVALID`, `M5_PASSWORD_POLICY_FAILED`
- Jobs-and-Events: `m5.send-email`, `m5.cleanup-sessions`; reset is not audited (security log only)
- Figma page 6290:39578: 6290:43858 (request form), 6290:43872 (check your inbox)
- Requirements: M5.2.F03, FR-M5-027...029

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Known and unknown e-mail get the same message | Met (tests only) | `[AC-M5.2.F03-01]`, `-22`; `[AC-M5.2.F03-17]` |
| New password signs in, old one fails | Met (tests only) | `[AC-M5.2.F03-02]` |
| Browser signed in before is signed out | Met (tests only) | `[AC-M5.2.F03-03]` |
| Used or expired link refused | Met (tests only) | `[AC-M5.2.F03-04]`, `-05`, `-06`, `-08` |
| [#166] single use, expiring, sessions revoked | Met (tests only) | as above |
| [#186] Match Figma; invalid, expired, used states | Partly | request and inbox frames matched; the new-password page has no frame |
| [#406] dead tokens deleted, live kept, both kinds | Met (tests only) | `[AC-T-M5-042-01]` (int), `[AC-406-01]` |
| [#406] delivered twice / refused actor | Met (tests only) | `[AC-T-M5-042-02]`, `-03` (int) |

"Tests only": the integration tests could not run here (see section 7); no browser check was done.

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm typecheck` | all workspaces | PASS | 7/7 |
| `pnpm lint` | all workspaces + root | FAIL | root Prettier flags only `apps/web/next-env.d.ts`, not in this diff |
| `vitest run --project unit m5-platform` | API unit | PASS | 30 files, 347 tests |
| `node --test` web auth specs (both kinds) | web | PASS | 61 tests |
| `vitest run --project integration password-reset cleanup.service` | API integration | NOT RUN | Docker was not running, so Testcontainers could not start |
- Coverage: UNAVAILABLE
- Not run: all integration tests (new `password-reset.int.spec.ts` has never executed), the whole web test script, `test:m3`, e2e, a browser check
- The new integration spec is therefore unproven: a reviewer or CI must run it

## 8. Known limitations and unfinished items
- No Figma frame for the new-password page, the done state or the invalid-link state; built with the existing controls
- Figma frames are a centered card under the public header; the page uses the final split sign-in layout (`AuthShell`) like sign-in, sign-up and verify-email. ASSUMPTION: the split layout wins; if not, only the shell changes
- ASSUMPTION: no audit event (Jobs-and-Events lists none for reset)
- ASSUMPTION: the all-zero `NO_ORGANIZATION` in the job envelope, as in #165 (R165-02 still open)
- ASSUMPTION: per-account limit is one e-mail per minute (ADR-019 r6.3 gives no number); per-IP limit is the sign-in value
- ASSUMPTION: a reset also clears the sign-in lockout and does not mark the e-mail verified (ADR-019 r9.3 untouched)
- The per-account window is a read before the job runs, so two requests in the same instant can queue two jobs; the job keeps only the newest link alive
- The unknown-address path skips the queue write, so its response time may be a little shorter
- Open questions for owners: Trishan - R165-02 all-zero org id; per-email limit number

## 9. Git
- Base branch: main
- Base commit SHA: 8c71b38329ed0ad8678042215bc1588c09d2a526
- Implementation branch: 166-reset-forgotten-password
- Reviewed implementation commit SHA: 98716113c092d84359a2c71089fdf1b920a60766
- Pushed to origin: no
- Working tree at handoff: clean apart from this file
- PR: not opened

## 10. Instructions for Claude's review
- Review range: `8c71b38329ed0ad8678042215bc1588c09d2a526...98716113c092d84359a2c71089fdf1b920a60766`
- Focus first on: `password-reset.service.ts` (confirm transaction, lock order, policy before token), `password-reset-tokens.repository.ts` (`consumeInTx` single statement), `password-reset-token.store.ts`, `password-reset.controller.ts` (public, throttled), `cleanup.service.ts`
- Security surfaces touched (A-K from the security invariants): sessions and password storage; public routes; token handling (hash only, never logged); user enumeration
- Documentation consistency check needed: yes - ADR-019 rule 6 against the code; Figma vs screens
- Commands to re-run: `vitest run --project integration password-reset cleanup.service` (needs Docker)
- Out of scope, don't review: `apps/api/openapi.json`, `packages/api-client/src/schema.ts` (generated)

## Fix round 1

- New reviewed commit SHA: c08eeb8790ce90634306b32309c38169f39c9be0
- Previous reviewed SHA: 98716113c092d84359a2c71089fdf1b920a60766
- Rebased (autosquash): yes; `main` had not moved, so the base is still 8c71b38329ed0ad8678042215bc1588c09d2a526
- `git range-diff 8c71b38329ed0ad8678042215bc1588c09d2a526..98716113c092d84359a2c71089fdf1b920a60766 8c71b38329ed0ad8678042215bc1588c09d2a526..c08eeb8790ce90634306b32309c38169f39c9be0`
- One autosquash conflict: the service spec change belonged to the later test commit; moved there by hand
- Pushed to origin with `--force-with-lease`; PR 519 (draft)

| ID | What changed | Files | Test evidence |
|---|---|---|---|
| R166-02 | `confirm` first reads whether the token is live (`isLiveInTx`) and refuses before hashing or writing when it is not; `consumeInTx` still decides | application/password-reset.service.ts, infra/password-reset-tokens.repository.ts | `[AC-M5.2.F03-27]` (unit) |
| R166-03 | Throttle test for `reset-password`; unit tests for the token store (deleted account, 30 minute link, older tokens voided first) | http/password-reset.int.spec.ts, infra/password-reset-token.store.spec.ts | `[AC-M5.2.F03-28]` (int), `-29`, `-30`, `-31` |

Not fixed: R166-01 (needs a lead decision on schema or queue option) and R166-04 (owner decision on the layout).

| Command | Result | Notes |
|---|---|---|
| `tsc --noEmit`, `eslint src/modules/m5-platform` (API) | PASS | |
| `vitest run --project unit password-reset` | PASS | 2 files, 10 tests |
| `vitest run --project integration password-reset` | PASS | 12 tests |
| CI on PR 519, whole API suite, browser check | NOT RUN | |

## Fix round 2

- New reviewed commit SHA: 93654baf391f59d23cddfda4b9875e10c1e5f1f2
- Previous reviewed SHA: c08eeb8790ce90634306b32309c38169f39c9be0 (first reviewed: 98716113c092d84359a2c71089fdf1b920a60766)
- Rebased: yes. New base 201d242a840036b573ea719d859319433a63d6ed ( moved by 9 commits, #251); old pair 8c71b38329ed0ad8678042215bc1588c09d2a526 / c08eeb8790ce90634306b32309c38169f39c9be0
- 1:  520c50db ! 1:  016bcef7 feat(m5): store password reset tokens and queue their e-mail
    @@ Commit message
     
         Refs #166
     
    - ## apps/api/db/migrations/0039_m5_add_password_reset_tokens.sql (new) ##
    + ## apps/api/db/migrations/0040_m5_add_password_reset_tokens.sql (new) ##
     @@
     +CREATE TABLE "platform"."password_reset_tokens" (
     +	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
    @@ apps/api/db/migrations/0039_m5_add_password_reset_tokens.sql (new)
     +CREATE INDEX "password_reset_tokens_user_id_idx" ON "platform"."password_reset_tokens" USING btree ("user_id");
      \ No newline at end of file
     
    - ## apps/api/db/migrations/meta/0039_snapshot.json (new) ##
    + ## apps/api/db/migrations/meta/0040_snapshot.json (new) ##
     @@
     +{
    -+  "id": "f634b66b-0c48-4987-8f49-e790399b41b5",
    -+  "prevId": "c7bfc3fc-67f2-4bd7-8c95-f83cf9bb087b",
    ++  "id": "da84870e-2406-4d50-9790-03659839a30b",
    ++  "prevId": "18b54bd9-f959-4d48-85a6-559eeeeee47c",
     +  "version": "7",
     +  "dialect": "postgresql",
     +  "tables": {
    @@ apps/api/db/migrations/meta/0039_snapshot.json (new)
     +          "primaryKey": false,
     +          "notNull": true
     +        },
    ++        "invalidated_at": {
    ++          "name": "invalidated_at",
    ++          "type": "timestamp with time zone",
    ++          "primaryKey": false,
    ++          "notNull": false
    ++        },
     +        "created_at": {
     +          "name": "created_at",
     +          "type": "timestamp with time zone",
    @@ apps/api/db/migrations/meta/0039_snapshot.json (new)
     +        },
     +        "alerts_occurrences_check": {
     +          "name": "alerts_occurrences_check",
    -+          "value": ""monitor"."alerts"."occurrences" > 0"
    ++          "value": ""monitor"."alerts"."occurrences" >= 0"
     +        },
     +        "alerts_rule_version_check": {
     +          "name": "alerts_rule_version_check",
    @@ apps/api/db/migrations/meta/0039_snapshot.json (new)
     
      ## apps/api/db/migrations/meta/_journal.json ##
     @@
    -       "when": 1797872356010,
    -       "tag": "0038_m5_add_email_verification_tokens",
    +       "when": 1797883429100,
    +       "tag": "0039_m3_alert_window_invalidation",
            "breakpoints": true
     +    },
     +    {
    -+      "idx": 39,
    ++      "idx": 40,
     +      "version": "7",
    -+      "when": 1797922146317,
    -+      "tag": "0039_m5_add_password_reset_tokens",
    ++      "when": 1797925238382,
    ++      "tag": "0040_m5_add_password_reset_tokens",
     +      "breakpoints": true
          }
        ]
2:  8612157d = 2:  5eef816a feat(m5): request and confirm a password reset
3:  5e491c93 ! 3:  296c13b3 feat(m5): delete dead reset tokens in the cleanup job
    @@ apps/api/src/modules/m5-platform/application/cleanup.service.ts: export class Cl
          });
          return deleted;
        }
    +
    + ## apps/api/src/modules/m5-platform/platform-access.jobs.module.ts ##
    +@@ apps/api/src/modules/m5-platform/platform-access.jobs.module.ts: import { CleanupService } from "./application/cleanup.service.js";
    + import { SendEmailService } from "./application/send-email.service.js";
    + import { createEmailSender } from "./infra/email-sender.factory.js";
    + import { EmailVerificationTokensRepository } from "./infra/email-verification-tokens.repository.js";
    ++import { PasswordResetTokensRepository } from "./infra/password-reset-tokens.repository.js";
    + import { IdempotencyKeysRepository } from "./infra/idempotency-keys.repository.js";
    + import { OrganizationsRepository } from "./infra/organizations.repository.js";
    + import { SessionsRepository } from "./infra/sessions.repository.js";
    +@@ apps/api/src/modules/m5-platform/platform-access.jobs.module.ts: import { PlatformAccessModule } from "./platform-access.module.js";
    +     IdempotencyKeysRepository,
    +     OrganizationsRepository,
    +     EmailVerificationTokensRepository,
    ++    PasswordResetTokensRepository,
    +     CleanupService,
    +     CleanupSessionsHandler,
    +     CleanupIdempotencyKeysHandler,
4:  490bc3e0 = 4:  8b051964 chore(m5): regenerate openapi for the password reset routes
5:  762efe00 = 5:  35390027 test(m5): cover the password reset service
6:  c08eeb87 = 6:  93654baf feat(web): forgot and reset password pages
- Conflict: #251 took migration 0039. This ticket's migration was regenerated as  on the new  (DB-31); the old 0039 files are gone. The regenerated  and  were formatted with Prettier.
- Pushed to origin with ; PR 519 is ready for review

| ID | What changed | Files | Test evidence |
|---|---|---|---|
| CI: worker boot | The worker's  builds , which now needs ; it was not provided there, so the worker did not start. Added the provider (squashed into the cleanup commit) | platform-access.jobs.module.ts | ,  PASS; CI ,  PASS |
| CI: lint | Prettier flagged the regenerated migration metadata | db/migrations/meta/{_journal,0040_snapshot}.json | CI  PASS |

Not fixed: R166-01 (needs a lead decision: a request-time column or a pg-boss singleton key) and R166-04 (owner decision on the layout against Figma).

| Command | Result | Notes |
|---|---|---|
| CI on head e45dd60a8d353e3a1646b42d51e4cad19406e879 | PASS | all 14 checks: build, commit-hygiene, commitlint, contract-names, e2e, install, lint, migrations-check, openapi-drift, pr-body, pr-title, test-integration, test-unit, typecheck |
| local  unit and integration for password-reset, cleanup, worker | PASS | 23 unit, 20 integration (before the final autosquash; the code is unchanged by it) |
| non-author run of the ticket's test steps, browser check | NOT RUN | |
