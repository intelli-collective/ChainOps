# ADR-018 — GitHub integration security: manifest flow, webhooks, installation tokens

Status: Accepted (owner, 2026-12-03, Gate 1). Amended by Gate 2 G2-01 = B (owner, 2026-12-04): rules 2.4, 3.1, 3.3, 3.7. Amended by the lead, 2026-12-12 (#108): for team development only, members share one test App (SET-04 in `02-Platform/Local-Setup-and-CI-Outline.md`); every other install still has its own App. Rule 1.1 amended by the lead, 2026-12-12 (#153): connect starts at GitHub's authorize page, because GitHub does not return to ChainOps when the App is already installed. No OPEN parts. Body-size limit (rule 2.3) is confirmed by the raw-body webhook spike.

Terms used here:
- **GitHub App**: the integration each ChainOps install creates for itself through the **manifest flow** (GitHub creates the App from a JSON description and returns its credentials).
- **Installation**: the App installed on a GitHub account or organization; identified by `installation_id`.
- **Installation token**: a short-lived (1 hour) token the App mints to act on that installation's repositories.
- **Webhook**: an HTTP POST GitHub sends on events such as `push`. **HMAC** is a keyed hash that proves the sender knew the webhook secret.
- **Raw body**: the exact bytes received, before JSON parsing.
- **Replay**: an attacker re-sending a captured valid delivery.

## Context

- Requirements: FR-M1-001, FR-M1-003, FR-M1-004, FR-M1-005, FR-M1-008, FR-M1-010, FR-M1-023, FR-M1-024, FR-M1-026…028, FR-M1-034, FR-M1-077; NFR-001, NFR-008, NFR-009; DEC-M1-016; BR-023 / FR-M5-090 (push to archived project).
- Fixed constraints (§1.3): each install creates its own GitHub App through the manifest flow; locally, webhooks arrive through smee or ngrok; exact-commit checkout with a short-lived App token.
- Security-Architecture: "Webhook ingress — verify secret signature; reject invalid, ignore duplicate delivery IDs"; "Callback or webhook is forged/replayed — verify raw bytes with constant-time comparison; validate callback association and organization authorization".
- Gate 1: NestJS 12 + Express adapter (OQ-01); App secrets encrypted in the DB + setup token (OQ-16, in ADR-016); release branch always `main` (OQ-27) [Gate1, 2026-12-03].
- Split: setup page, setup token and App-secret storage → **ADR-016**. Per-run checkout token (scope, tarball, revoke) → **ADR-015**. This ADR covers the installation callback, webhooks and token caching.

## Decision

### 1. Installation callback (IMP-S-025)
1.1 "Connect GitHub" opens GitHub's **authorize** page. On the callback, ChainOps exchanges the code for a **user access token** and reads, through GitHub's API, which installations of the App that GitHub user can access. One → it is linked. None → the browser goes to the App's install page, which also requests user authorization (OAuth on install) and returns to the same callback. Several → the user chooses one and authorizes again. An `installation_id` that comes from the browser is linked only if GitHub's list contains it.
1.2 The link is made to the ChainOps organization of the **signed-in** Org Owner/Admin (`can(actor, 'org.github.manage', org)`, ADR-020), with a ChainOps `state` value bound to that session, single-use, short expiry (10 min, PROPOSED).
1.3 Refuse to link an installation already linked to another ChainOps organization.
1.4 The user access token is used for this check only and is not stored.
1.5 Audit "GitHub connected" (FR-M1-077) with installation ID and account login (no tokens).

### 2. Webhook signature on the raw body (IMP-S-026)
2.1 Create the Nest app with `NestFactory.create(AppModule, { rawBody: true })`. The webhook controller reads `req.rawBody` (a Buffer, `RawBodyRequest`).
2.2 Compute `HMAC-SHA256(webhookSecret, rawBody)`, format as `sha256=<hex>`, and compare with `X-Hub-Signature-256` using `crypto.timingSafeEqual` after checking equal length. This runs **before** any parsed JSON is used.
2.3 The webhook route has its own body limit: **10 MB** (PROPOSED; the Express default of 100 KB is too small for large pushes). Other routes keep the default.
2.4 Missing or wrong signature → **401**, **no payload stored**, rate-limited per IP. Metadata only is stored (G2-01 = B, rule 3.7): one `webhook_deliveries` row with result `invalid_signature`, the *claimed* delivery ID in `claimed_delivery_id` (never in the unique `delivery_id`), the event header, and the time. Source IP goes to the log only, never the table.
2.5 The webhook route is exempt from the CSRF check (ADR-019) and from the session guard; it is marked `@Public('github-webhook')` and protected by the HMAC instead (ADR-020 default-deny still requires the explicit marker).
2.6 Respond fast: GitHub expects a 2XX **within 10 seconds**. The handler only verifies, deduplicates, writes and enqueues (rule 3); all work happens in jobs.

### 3. Delivery dedup and replay window (IMP-S-027)
3.1 Table `webhook_deliveries` (M1-owned) with a **unique** `delivery_id` (`X-GitHub-Delivery`, verified rows only), event, repository, received time, result, `duplicate_count`, `last_duplicate_at`. **No payload column** (G2-01 = B).
3.2 After the signature check, in **one DB transaction**: insert the delivery row; if it is a trigger event on `main` for an active project, create the run and enqueue its job (in-transaction enqueue, ADR-008).
3.3 A unique conflict = duplicate → answer **200**; in a separate short statement increment `duplicate_count` and set `last_duplicate_at` on the **original** row. Nothing else happens (no run, no job). The delivery list shows "Duplicate ignored ×N" from this counter; `duplicate_ignored` is a display result, never stored in `result`.
3.4 GitHub signs no timestamp, so this store **is** the replay window. Retention: **30 days** (GitHub's manual redelivery covers the past 3 days; redelivery keeps the same delivery ID).
3.5 A valid push to an archived project is stored and shown as ignored with reason "Project archived" (BR-023, FR-M5-090). M1's ingress asks M5's project lifecycle read (ADR-020 rule 5).
3.6 Non-`main` pushes are stored as ignored (OQ-27).
3.7 Invalid-signature rows (G2-01 = B, FR-M1-027):
   - Stored values are untrusted, so they are validated and cut: `claimed_delivery_id` must match `^[0-9a-f-]{1,64}$` (else null), `event` must match `^[a-z_]{1,50}$` (else `unknown`). No repository, branch, commit or installation is read from the body.
   - **Cap:** at most **100 invalid-signature rows per hour per ChainOps install** (one GitHub App per install, so one webhook URL). Above the cap, nothing is written; the log counts the drops.
   - `claimed_delivery_id` is **not unique**, so a forged request can never take a real delivery's ID and make it look like a duplicate.
   - Shown in the delivery list as "Invalid signature" to Org Owner/Admin only; same 30-day deletion as other rows.

### 4. Installation token caching (IMP-S-028)
4.1 Checkout tokens: minted per run, scoped to one repo and `contents: read`, revoked after use, **never cached** (ADR-015 rule 8).
4.2 API-use tokens (repository picker, status checks): cached **in process memory only** (api or worker), per installation, refreshed 5 minutes before expiry. Never in PostgreSQL.
4.3 The App JWT used to mint tokens is signed with the PEM decrypted in memory (ADR-016).
4.4 Tokens never go into logs, audit details, job payloads or error messages.

## Accepts
IMP-S-025, IMP-S-026, IMP-S-027, IMP-S-028

## Options considered
- Trust the callback's `installation_id` with only a ChainOps `state`: GitHub warns this can be spoofed; one org could link another org's repositories.
- Re-serialize parsed JSON for the HMAC: byte differences break it; unsafe.
- In-memory dedup set: forgets on restart; cannot feed "Recent webhook events" (FR-M1-027).
- Tokens cached in PostgreSQL: plaintext tokens at rest or extra encryption for no gain.

## Consequences
- Positive: forged, replayed or duplicate deliveries never create a second run; cross-org installation hijack is blocked; no token at rest.
- Negative: the install flow needs one extra OAuth step; one token mint per process start.
- Follow-ups: smee/ngrok local set-up notes (Phase 4 local setup outline).

## Security notes
- Residual: replay of a delivery older than 30 days (GitHub only redelivers within 3 days, and the run would be a duplicate of an old commit at worst). A leaked webhook secret allows forged pushes (it is encrypted at rest, ADR-016). The 10 MB route limit is a small memory-pressure surface, bounded by the IP rate limit.
- Invalid-signature deliveries store no payload and only validated, length-capped header values (rule 3.7), so they cannot inject data or block a real delivery.

## Verification
- **Week-1 spike: raw-body webhook verification in NestJS** — NestJS 12 + Express with `rawBody: true`: a real GitHub (or smee-relayed) push verifies; a one-byte change fails with 401; a large push (> 100 KB) passes with the route limit; the global JSON parser limits other routes; timing under 10 s with a cold Neon dev database.
- Tests: wrong signature → 401, no row; same delivery twice → one run; crash between insert and enqueue → nothing committed (transaction); push to archived project → stored as ignored; spoofed `installation_id` not visible to the user → refused; installation already linked elsewhere → refused.

## Sources
- Webhook signature (`X-Hub-Signature-256`, constant-time compare): https://docs.github.com/en/webhooks/using-webhooks/validating-webhook-deliveries (checked 2026-12-02).
- 2XX within 10 seconds; `X-GitHub-Delivery` replay guard, same value on redelivery: https://docs.github.com/en/webhooks/using-webhooks/best-practices-for-using-webhooks (github.com docs, checked 2026-12-03; corrects the 30 s figure from the GHES 3.18 page cited in P1-Security).
- Manual redelivery within 3 days: https://docs.github.com/en/webhooks/testing-and-troubleshooting-webhooks/redelivering-webhooks (checked 2026-12-02).
- Spoofed `installation_id` warning: https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/about-the-setup-url (checked 2026-12-02).
- Installation tokens (1 hour, scoping): https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app (checked 2026-12-02).
- Nest raw body (`rawBody: true`, `RawBodyRequest`, `useBodyParser`, 100 KB default): https://docs.nestjs.com/faq/raw-body (@nestjs/core 12.6.3 on npm, checked 2026-12-02).
