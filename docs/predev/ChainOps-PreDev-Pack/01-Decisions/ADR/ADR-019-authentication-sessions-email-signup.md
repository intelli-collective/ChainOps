# ADR-019 — Authentication, sessions, email transport, sign-up mode

Status: Accepted with OPEN parts (owner, 2026-12-03, Gate 1). OPEN: hosted email provider (OQ-18 "decide later"; safe default approved — rule 7); F-6 hosted domain (`<HOSTED_DOMAIN>`), needed for SPF/DKIM and `CHAINOPS_PUBLIC_URL`.

Terms used here:
- **Session**: a server-side record that says "this browser is signed in as user U". The browser holds only a random **session token** in a cookie.
- **`__Host-` cookie**: a cookie name prefix that browsers accept only with `Secure`, `Path=/` and no `Domain`, so a subdomain cannot overwrite it.
- **CSRF** (cross-site request forgery): another website making the user's browser send a request to ChainOps with the user's cookie.
- **Fetch Metadata**: browser request headers such as `Sec-Fetch-Site` that say where a request came from.
- **argon2id**: a password-hashing function designed to be slow and memory-hard.
- **Throttling**: limiting how many requests one client can make per time window.

## Context

- Requirements: FR-M5-002, FR-M5-004, FR-M5-013, FR-M5-023…030 (sign-up, sign-in, password rules, reset), FR-M5-057, FR-M5-075, FR-M5-093, BR-024; NFR-001, NFR-002, NFR-004; DEC-M5-004, DEC-M5-005, DEC-M5-006; Deployment-Models ("anyone signing up").
- Spec rules kept: password ≥ 8 characters with a number and a symbol, stored hashed; reset tokens time-limited and single-use; "wrong email or password" error.
- Gate 1: OQ-17 (server-side PostgreSQL sessions; opaque 32-byte cookie, `__Host-`, HttpOnly, Secure, SameSite=Lax; idle 7 d / absolute 30 d; argon2id OWASP parameters with `@node-rs/argon2`; login counters in PostgreSQL); OQ-18 (provider OPEN; `EmailSender` with `console` + `smtp`, sent as a pg-boss job); OQ-10 / RCR-04 / RCR-05 (`CHAINOPS_SIGNUP_MODE=open|invite|closed`, hosted = invite; quotas: 1 concurrent run per host, 20 runs/org/day, kill switch; email verification on hosted); OQ-02 (browser → same-origin `/api`); OQ-36 (invitations: 7-day expiry, signed-in user with matching email) [Gate1, 2026-12-03].

## Decision

### 1. Sessions (IMP-S-029)
1.1 Table `sessions` (M5-owned): SHA-256 hash of the token (never the token), user ID, created at, last seen at, idle expiry (**7 days**), absolute expiry (**30 days**), user agent summary, IP at creation.
1.2 The token is 32 random bytes (`crypto.randomBytes`), base64url.
1.3 Each request looks the hash up; expired → signed out. `last_seen` is written at most every 10 minutes (saves DB writes; matters on Neon dev).
1.4 **Roles are never stored in the session.** The permission service reads memberships live on every request (ADR-020).
1.5 A new session is created at sign-in (no session fixation); sign-out deletes the row.

### 2. Cookie and topology (IMP-S-030)
2.1 The browser calls `/api/*` on the **same origin** as the web app (reverse proxy routes it, ADR-003/ADR-012). CORS is off.
2.2 Cookie: `__Host-chainops_session=<token>; HttpOnly; Secure; SameSite=Lax; Path=/` with no `Domain`.
2.3 Local dev over `http://localhost`: setting `CHAINOPS_COOKIE_SECURE=auto` drops `Secure` and the `__Host-` prefix on non-HTTPS origins (cookie name `chainops_session`). Hosted must be HTTPS; config validation refuses `CHAINOPS_COOKIE_SECURE=false` on the hosted profile.

### 3. CSRF (IMP-S-031)
3.1 One global guard on every state-changing request (non-GET/HEAD/OPTIONS): allow if `Sec-Fetch-Site: same-origin`; if the header is absent, allow only if `Origin` equals `CHAINOPS_PUBLIC_URL`; reject if both are missing or `Origin: null`.
3.2 No state change on GET. SameSite=Lax is defense in depth.
3.3 Exempt: the GitHub webhook route (HMAC, ADR-018). Synchronizer tokens are LATER (trigger: a non-browser client or a cross-origin need).

### 4. Passwords (IMP-S-032)
4.1 argon2id, **m = 19,456 KiB (19 MiB), t = 2, p = 1**, via `@node-rs/argon2` 2.2.x (prebuilt linux-x64 and linux-arm64). Move to `node:crypto` argon2 once it is stable (new ADR not needed; same parameters).
4.2 Length 8–128 characters, at least one number and one symbol (spec rule; the maximum prevents hashing-cost abuse).
4.3 Re-hash on sign-in when the stored parameters differ from the current ones. No pepper now (LATER, optional).

### 5. Rate limiting and lockout (IMP-S-033)
5.1 Per-IP throttling with `@nestjs/throttler` (in-memory storage; valid while there is **one api instance** — ASSUMPTION; Redis-backed storage is LATER, trigger: a second api instance). Sign-in: 10 attempts per minute per IP.
5.2 Per-account failure counters in PostgreSQL (`failed_count`, `locked_until`): after 5 failures, wait 1 minute, doubling up to 15 minutes. **No permanent lock.** Written only on failure.
5.3 The error is always "Wrong email or password".
5.4 Express `trust proxy` is set to the reverse proxy hop only, so the throttler sees the real client IP.
5.5 The same pattern applies to sign-up, reset requests, verification resend and invitation acceptance.

### 6. Password reset (IMP-S-034)
6.1 Token: 32 random bytes in the link; DB stores SHA-256, user, expiry (**30 minutes**, PROPOSED — spec says only "time-limited"), `used_at`. Single use. A new request invalidates older tokens.
6.2 Success revokes **all** the user's sessions.
6.3 Same response whether or not the email exists; per-email and per-IP limits.
6.4 Links use the configured `CHAINOPS_PUBLIC_URL` (e.g. `https://<HOSTED_DOMAIN>`), never the request `Host` header. Tokens are never logged.

### 7. Email transport (IMP-S-035) — provider OPEN
7.1 One `EmailSender` interface with two transports: `console` (local; the worker's email job writes the link to the worker log) and `smtp` (any SMTP provider through `CHAINOPS_SMTP_HOST`, `CHAINOPS_SMTP_PORT`, `CHAINOPS_SMTP_USER`, `CHAINOPS_SMTP_PASSWORD=<CHAINOPS_SMTP_PASSWORD>`, `CHAINOPS_EMAIL_FROM`).
7.2 Every email is sent by a **pg-boss job** with retries (ADR-008). Payloads carry IDs only, never a raw token (pg-boss keeps job rows after completion). For reset, verification and invitation emails, the **job itself** creates the token: it generates the random token, stores only its hash, and puts the raw token in the email it sends. A retry makes a fresh token and invalidates the previous one (PROPOSED).
7.3 Templates: plain text plus escaped HTML.
7.4 Hosted provider: OPEN (OQ-18). Candidates checked: Resend free (100/day, 3,000/month), Brevo free (300/day). Either needs SPF/DKIM on `<HOSTED_DOMAIN>` (ASSUMPTION). The daily cap bounds how many sign-ups, resets and invitations hosted can serve.
7.5 Until a provider is chosen, config validation refuses `CHAINOPS_EMAIL_VERIFICATION=required` with `CHAINOPS_EMAIL_TRANSPORT=console` on the hosted profile. Invitations still work through the copyable link (OQ-36).

### 8. Sign-up mode and abuse limits (IMP-S-015)
8.1 `CHAINOPS_SIGNUP_MODE=open|invite|closed`. **Hosted = invite** (only a person holding a valid invitation can create an account); self-hosted default = open. `closed` = no new accounts.
8.2 Quotas in every mode: **1 concurrent run per host** (hosted; local 2 per OQ-13), **20 runs per organization per day**, kill switch `CHAINOPS_RUNS_ENABLED=false` (new runs are refused; webhooks are still stored as ignored with reason "Runs disabled"). PROPOSED extras: 5 queued runs per project; operator can suspend an org; sign-up rate limit per IP.
8.3 Quota checks run at run admission (M1) and are refused with a typed reason (`QUOTA_EXCEEDED`, `RUNS_DISABLED`).

### 9. Revocation, verification, invitations (IMP-S-036)
9.1 Password change revokes the user's other sessions; reset revokes all (6.2).
9.2 Removal from an org takes effect at once (roles read live); sessions stay valid for the user's other orgs. Org deletion removes memberships (ADR-024).
9.3 Email verification: **required on hosted**, optional on self-hosted (`CHAINOPS_EMAIL_VERIFICATION=required|optional|off`). An unverified account can sign in but can do nothing except resend verification and sign out. Verification token: hashed, single-use, 24 h (PROPOSED).
9.4 Invitation acceptance needs the token from the link **and** a signed-in account whose email matches the invitation (OQ-36). Invitation tokens: hashed, single-use, 7-day expiry. An invitation may have two tokens: one for the copyable link (OQ-36, shown once to the inviter) and one made by the email job (rule 7.2). Both are hashed and expire with the invitation; accepting with either accepts the invitation and voids both. Revoking voids both.

## Accepts
IMP-S-015, IMP-S-029, IMP-S-030, IMP-S-031, IMP-S-032, IMP-S-033, IMP-S-034, IMP-S-035, IMP-S-036

## Options considered
- JWT access + refresh tokens: cannot be revoked before expiry without a denylist (a session table again) [Gate1 OQ-17 chose sessions].
- Separate API subdomain with CORS + credentials: easy to misconfigure; cookies become cross-site.
- CSRF by SameSite only: OWASP calls it defense in depth, not a replacement. Synchronizer tokens now: extra plumbing for a same-origin JSON API.
- argon2id m=47 MiB/t=1: equal strength, more RAM per login on a small VPS. bcrypt: 72-byte limit.
- Permanent lockout: lets anyone lock out a known email. CAPTCHA: third-party service.
- Stateless signed reset tokens: cannot be single-use.
- Provider SDK hard-wired: blocks self-hosters using other SMTP.
- Open hosted sign-up: strangers run arbitrary code on the owner's VPS [Gate1 OQ-10].

## Consequences
- Positive: instant revocation; no Redis; no CORS; same code for self-hosted and hosted, differences only in config.
- Negative: one DB lookup per request; hosted email verification and public sign-up wait for the provider choice; in-memory throttling is per process.
- Follow-ups: MFA (LATER); pepper (LATER); Redis throttler storage (LATER, trigger above); hosted provider (OQ-18).

## Security notes
- Residual: no MFA; sign-up reveals that an email exists (spec AC); local http dev runs without `Secure`; email caps can be exhausted by abuse (rate limits reduce it).
- Session, reset, verification and invitation tokens are stored only as hashes and are never logged (ADR-021).

## Verification
- Tests: cookie attributes on hosted profile; cross-site POST (`Sec-Fetch-Site: cross-site`, foreign `Origin`, `Origin: null`) rejected; removed member's next request is denied; reset token reuse fails; reset revokes all sessions; lockout back-off timing; throttler sees client IP behind the reverse proxy; invite acceptance with a different signed-in email fails; unverified hosted account cannot create an org.
- Browser check (Chrome, Firefox, Safari): local `CHAINOPS_COOKIE_SECURE=auto` sign-in over `http://localhost` works (ASSUMPTION about Safari and `Secure` on localhost).
- Load check on the VPS: argon2id at these parameters stays under ~0.5 s per sign-in at 1 CPU (re-check after F-2).

## Sources
(checked 2026-12-02; reused from P1-Security)
- OWASP CSRF Prevention Cheat Sheet (Fetch Metadata + Origin fallback; SameSite as defense in depth): https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html
- OWASP Password Storage Cheat Sheet (argon2id 19 MiB, t=2, p=1): https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- `@node-rs/argon2` 2.2.2 (npm, linux-arm64/x64 prebuilds); `argon2` 0.45.2; Node `crypto.argon2` added v24.7.0, stability 1.2 (Node v24.8.0 crypto docs).
- `@nestjs/throttler` 6.8.0, in-memory storage, proxy note: https://docs.nestjs.com/security/rate-limiting
- Resend free tier: https://resend.com/pricing.md ; Brevo free SMTP: https://www.brevo.com/free-smtp-server
