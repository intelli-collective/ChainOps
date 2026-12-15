# Review handoff — #167 (P-04: invite people to an organization)

## Metadata

- **Issue:** #167 (absorbs #188 in part, see Open questions)
- **Branch:** `167-invite-people-organization` · **PR:** #488 (ready for review)
- **Base SHA:** `756a84b` (`origin/main` at the rebase, 15 Dec 2026)
- **Reviewed SHA:** `b1382df` (the last code commit; later commits only touch `docs/reviews/167/`)
- **Size / paths:** L. Lead paths touched: a migration, a security path (`org.manage`, invitation tokens), `openapi.json`.
- **Scope (approved by the developer):** organization invitations only. Project invitations are not built.
- **Commits:**
  - `b9835e0` `feat(m5): add invitations and invitation tokens tables`
  - `efabbf4` `feat(m5): add invitation create, resend and revoke service`
  - `a2af542` `feat(m5): expose organization invitation routes`
  - `0bf51d9` `build(m5): regenerate openapi and api-client for invitations`
  - `de78175` `fix(m5): declare the slug path parameter on invitation routes`
  - `95e0078` `feat(m5): add people page with invite, resend and revoke`
  - `4e3fd32` `docs(m5): add review handoff for #167`
  - `b1382df` `fix(m5): close the invitation link panel when it is revoked`
- **Rebase (15 Dec 2026):** rebased onto `origin/main` (`756a84b`). One conflict, in `apps/web/package.json` (main's `#m2/wizard` alias and m2 wizard specs against this branch's `#m5/people` alias and people specs); both kept. `pnpm openapi:generate` produced no diff, `pnpm typecheck` passes, the people specs and the rest of the web test script pass (the one `[#91]` Windows path failure is unchanged and unrelated).

## Summary of changes

- **Data (migration `0030_m5_add_invitations`):** `platform.invitations` (T-06) and the M5-private `platform.invitation_tokens` (link and e-mail token hashes, ADR-019 r9.4). Partial unique indexes give one `pending` row per (organization, e-mail) (ADR-027 r2.5). The role CHECK also allows project scope, so the later project-invite ticket needs no second migration. `expired` is never stored.
- **API (all `@Requires('org.manage')`, so Owner and Admin only):** `POST` and `GET /orgs/{slug}/invitations`, `POST .../{id}/resend`, `DELETE .../{id}`.
  - Create replaces the pending invitation for the same normalized e-mail (old one becomes `revoked`, by the system, audit cause `replaced`) and retries once if two re-invites race.
  - Resend gives a new link and a new 7 days and voids every old token. Revoke voids both tokens; revoking twice is a no-op.
  - Each change, its audit event (`m5.invitation.sent/resent/revoked`) and the `m5.send-email` job commit in one transaction (R11).
  - The raw link token is returned once by create and resend. It is stored only as a SHA-256 hash and is not in the list, the job payload, the audit details or logs.
  - `InvitationEmailTokenStore` is bound into `EMAIL_TOKEN_STORES`; a job retry voids only the earlier e-mail token and leaves the copyable link valid.
- **Web:** People page (`features/m5-platform/people/`, route stays thin): invite form (e-mail, fixed "Organization only", role Member or Admin) and the pending list with Resend and Revoke. The copyable link is shown once after create or resend. A Member sees no form and no list (ADR-027 r5.1).
- **Not changed:** `packages/contracts/**`, shared enums, error codes, audit actions, queue payloads (all of them already existed).

## Acceptance criteria and tests

- **[#167] Re-invite replaces the pending one:** `http/invitations.int.spec.ts` ("re-invite" block, including two concurrent re-invites); `application/invitations.service.spec.ts` (retry); `infra/tables/invitations.table.int.spec.ts` (partial unique index).
- **[#167] Permission tests per role:** `http/invitations.int.spec.ts` for create, list, resend and revoke: Owner and Admin allowed; Member and Developer get 403 `M5_FORBIDDEN` with nothing written; a user from another organization and an unknown slug get the same 404; unauthenticated gets 401; another organization's owner cannot revoke or resend (404).
- **Ticket "How to test" steps:** (1) invite shows as pending and the e-mail job is queued: int spec, first test; the link appears in the worker log through the console transport (not run against a live worker, see Not done). (2) same e-mail again replaces: int spec. (3) revoke voids the link tokens: int spec. (4) developer gets 403 and the form is hidden: int spec and `people-screens.spec.mjs`.
- **R11 rollback:** a failing queue send leaves no invitation and no audit row.
- **Secrets:** the test asserts the raw token is nowhere in the token table or the job payload, and the list never carries a link.
- **Job delivered twice:** no new handler. The existing `m5.send-email` handler is reused; the store's retry behaviour is tested ("e-mail token store" block).
- **Web:** `people.spec.mjs` (10 pure tests) and `people-screens.spec.mjs` (8 render tests).

## Verification

- `pnpm typecheck`: PASS (7 of 7).
- `pnpm lint`: all packages PASS; the root `prettier --check` reports only `apps/web/next-env.d.ts`, a git-ignored file generated by Next (not part of this change).
- API unit tests (`vitest --project unit`): 725 passed, 1 failed: `run-log-store.fs.spec.ts` (`EPERM` creating a symlink on Windows; M1, unrelated).
- API integration, `src/modules/m5-platform`: 352 passed, 1 failed: `for-job.int.spec.ts` timed out at 5 s under load; it passes alone (4 of 4).
- Own new specs: `invitations.table.spec.ts` 7, `invitations.table.int.spec.ts` 8, `invitation.rules.spec.ts` 17, `invitations.service.spec.ts` 6, `invitations.int.spec.ts` 37, all PASS.
- Web: the two new specs PASS; `pnpm --filter @chainops/web test` has one failure, `[#91] drift check` in the token spec (a `C:\C:\` path bug on Windows; not related).

## Assumptions and open questions

- **ASSUMPTION:** inviting someone who is already a member is refused as `PLATFORM_VALIDATION_FAILED` on `email`; no new error code (Error-Codes is fixed). If the owners want a dedicated code, one line in `InvitationsService.createOnce` changes.
- **ASSUMPTION:** the e-mail is always queued; the console transport logs the link locally, SMTP sends it on hosted. ADR-027 r2.3 says "when e-mail is configured".
- **ASSUMPTION:** a loose e-mail shape check (`isPlausibleEmail`); no 100-row paging yet (list capped at 200 pending).
- **ASSUMPTION:** response shapes stay inside M5 (not in `packages/contracts`), like `orgs.controller.ts`.
- **OPEN (needs the owner):** Figma `6290:39997` also shows role summary cards with member counts, an "Organization members (n)" table (Name, Email, Org role, Projects, Joined, Status) with search and filters, and an "Invite to" project option. None of that is built: there is no org members list endpoint, and project invitations are out of the approved scope. #188 ("match Figma people/team frames") is therefore only partly met. Next step is a separate ticket for the members list plus counts, and the project-invite ticket for the "Invite to" option.
- **OPEN:** Figma `6290:40122` is the project wizard's invite step (project invitations); it is not part of this ticket.
- **OPEN:** the ticket text says "owner, admin or PM". The Permission-Catalogue gives `org.manage` to Owner and Admin only; PMs invite to their own project with `project.member.manage`, which is project scope and not built here.
- The generated client had no typed `slug` for these routes, so the controller declares `@Param("slug")`; the call context still reads the slug from the request.

## Live stack check (Compose dev stack, headless Chrome, 15 Dec 2026)

A throwaway account signed up, created an organization (so it is Owner) and used the real People page:

- Invite shows one pending row and a copyable link; the worker logged the e-mail link for the recipient (3 `email.job_done` for invite, re-invite and resend).
- Re-inviting the same address keeps one pending row (role changed to Admin) with a different link; Resend gives yet another link; Revoke empties the list and shows the notice.
- A malformed address is refused in the form; the Owner's own address is refused with "This person is already a member of the organization." (400 on `email`).
- Database after the run: all tokens of the revoked invitations have `voided_at` set; audit rows `sent` ×2, `resent` ×1, `revoked` ×2 (one `replaced`, one `user`).
- **Found and fixed:** after Revoke the "Invitation link for …" panel stayed on screen for a dead invitation. `linkAfterRevoke` (with a unit test) now closes it. The integration and render tests did not catch this.
- **Environment notes (not part of the change):** (1) the running `api` and `worker` containers did not restart on the new build (file watch does not cross the Windows bind mount), so they served 404 until restarted; (2) after the branch update the worker refused to start because the local `.env` has `CHAINOPS_STAGE_TIMEOUT_BUILD/TEST/SLITHER_MINUTES` outside the schema's 1–9 range; it was recreated with a shell override of 9, `.env` was not read or edited; (3) the web container needed a restart to resolve the new `#m5/people` import alias, and its first cold compile of the org route took about 3 minutes.
- Throwaway rows (`people-qa-*` users and organizations) remain in the local dev database: audit rows are append-only.

## Not done

- Not compared pixel by pixel with the Figma frame (only the invite card and the pending table are built). No screenshots are committed.
- Not run live as a Member or Developer: the demo accounts' password is set interactively, so the hidden-form state is covered by `people-screens.spec.mjs` and the 403 integration tests only.
- `pnpm test:e2e`, `pnpm --filter @chainops/web build`, and full `pnpm test:int` across other modules were not run.
- A non-author has not yet run the ticket's test steps (DoD A19). Accepting an invitation is P-05 (`/invitations/accept` is still a placeholder), so "the link stops working" is verified through the token table, not through the accept screen.
