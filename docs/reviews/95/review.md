# Claude Review - #95 Encrypted GitHub App credentials and first-run setup

## 1. Phase and reviewed revision
- Handoff: docs/reviews/95/handoff.md
- Module / developer / tool: M1 / Trishan (local git author Dulmina03) / Antigravity
- Review range: d2308548296d1799104dbe296ba5385f2f96ecc9...7d5efb4437a322b2c1fe8d06864231a5a5931873 (branch 95-github-app-credentials-setup, PR none)
- Revision check: handoff matches the code (merge-base = stated base; 13 changed files match; only `docs/reviews/95/handoff.md` after the reviewed SHA)
- Reviewer: Claude (claude-opus-5-5), 2026-12-06
- Skills applied: code-review + security-deployment-review (secrets, public setup routes)

## 2. Overall decision
**FAIL** - the "secrets absent from logs" AC is backed by a test that never captures the service's log output, so the AC is Not verified.
Blocking items: R95-01

## 3. Critical findings
None

## 4. High findings
### R95-01 Log-redaction test does not observe the service's logs
- File: apps/api/src/modules/m1-pipeline/application/github-setup.int.spec.ts:116-165
- Evidence: the service logs through Nest `Logger` (`github-setup.service.ts:104,231`), which the test never wires to its pino `sink`. The only line the sink receives is one the test writes itself (`logger.info({ appId }, …)`, spec:155). The re-run printed the service's log line to the Nest console, not the sink. The test also passes the plaintext secrets as the `maskSecrets` list (spec:126-132). In production, that list holds only env values (`SECRET_NAMES`), not the PEM or secrets stored in the DB.
- Impact: the test would still pass if `completeSetup` logged the PEM, client secret or setup token. AC 3 (and ADR-016 r6.4 / r3.4) is not verified.
- Recommended fix: build the service with a logger that writes to the sink (for example a Nest app or `PinoLogger` from `nestjs-pino` with `loggerOptions("api", …, [])` and an **empty** or env-only secrets list, so masking cannot hide a leak). Also cover the error paths (wrong token, invalid state, a throwing `exchangeCode`). Assert that the sink contains `987654` and none of the secrets.
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R95-02 | Medium | apps/api/src/modules/m1-pipeline/application/github-setup.service.ts:136-148, 176-195; infra/github-app-credentials.repository.ts:75 | The setup can lock itself out for good. `/setup/start` inserts the only session row (`singleton_key='default'`, `ON CONFLICT DO NOTHING`), and `completeSetup` consumes the state **before** `exchangeCode`. If the GitHub exchange throws (network error, double-submitted code), or the admin abandons the flow and the 1-hour state expires, no App exists and every later `/setup/start` returns `M1_SETUP_TOKEN_INVALID`. Recovery needs a manual `DELETE` in the DB. ADR-016 r6.2 ties state to a setup session that expires, which implies a new session can be started. | Let `/setup/start` replace the session row when no App exists and the row is expired or consumed (upsert), or delete or reset the session when `exchangeCode` fails. The token stays usable only until an App exists, which r6.1 allows. Add a test for "exchange fails → restart succeeds". The handoff already raises the owner question; the M1 owner decides. | CONFIRMED | Open |
| R95-03 | Medium | apps/api/src/modules/m1-pipeline/http/github-setup.controller.ts | No HTTP-level test. Nothing checks that the routes are mounted under the global prefix, that `@Public` lets them through the session guard, that the strict Zod bodies are applied, or that the errors map to 401 `M1_SETUP_TOKEN_INVALID` and 409 `M1_SETUP_ALREADY_COMPLETED` (Error-Codes:98-99). | Add a controller integration test (supertest) for 200, 201, 401, 409 and 400 on unknown body fields. | CONFIRMED | Open |
| R95-04 | Low | apps/api/src/modules/m1-pipeline/application/github-setup.service.ts:69-71, 195 | A failed `exchangeCode` throws a plain `Error`. The API returns an unmapped 500, not a Problem response with a code. | Catch the error and throw `UnavailableError("github")` (or return a `Result` failure) so the API answers with a mapped 503. | CONFIRMED | Open |
| R95-05 | Low | apps/api/src/modules/m1-pipeline/application/github-setup.service.ts:231 | `this.logger.log({ appId }, "…")` on Nest `Logger` treats the string as the context. The re-run printed two separate entries (the object, then the message). Under nestjs-pino it is mapped correctly, but the code depends on which logger is installed. | Use `this.logger.log({ appId, msg: "GitHub App setup completed" })` or inject `PinoLogger`. | CONFIRMED | Open |
| R95-06 | Low | apps/api/src/modules/m1-pipeline/infra/crypto/envelope-encryption.ts | ADR-016 r2.4 says "one shared crypto helper in a platform package", but the helper lives in M1 `infra/crypto/`. The ticket's "Expected files" names this path, and every ADR-016 data-key purpose is decrypted only by M1, so the M1 path works in practice. | Keep it, but record the ticket's choice: an `ASSUMPTION:` comment in the file, or a note for the lead to align ADR-016 r2.4. Do not let other modules import it. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| Encrypt/decrypt round-trip unit test; wrong key fails | Met | Met | `envelope-encryption.spec.ts:22,45`. Also covers changed AAD, tag flip, unknown kid, previous-key rotation and a fresh IV per encryption (the ADR-016 Verification list). Re-run PASS. |
| Setup token single use | Met | Met | `github-setup.int.spec.ts:52-114`: wrong token → 401 code; second start → refused; start after completion → 409; state replay → refused. Re-run PASS. See R95-02 for the lock-out side effect. |
| Secrets absent from logs (test) | Met | **Not verified** | R95-01 |
| ADR-016 r6.1 setup turns off once an App exists | - | Met | `hasAppInTx` checks in start/complete; insert uses `ON CONFLICT (singleton_key)` |
| ADR-016 r6.2 state random, single-use, 1 h | - | Met | 32 random bytes, only the SHA-256 hash is stored, conditional `UPDATE … consumed_at IS NULL AND expires_at > now` |
| ADR-016 r6.3 encrypted storage + `.env` overrides | - | Met | `github-app` purpose, AAD `table|column|rowId|purpose`; override variables are in the api config schema (config.schema.ts:56-57, 82-85) |
| ADR-016 r6.4 only App ID logged | - | Met by reading the code; test does not prove it | service:231 |
Not counted as requirements (proposals or open questions): `kid` naming `k1`/`k0` (ASSUMPTION), install-ID salt encoded as UTF-8 (ASSUMPTION), consuming the token on start vs on complete (owner question, linked to R95-02).

## 7. Security observations
- Secrets / envelope encryption (ADR-016 r1-3): HKDF-SHA256 with salt = install ID and info `chainops/v1/<purpose>`. AES-256-GCM with a 96-bit random IV, a 128-bit tag, `setAAD` before `update`, and a tag-length check before decrypt. Subkeys are zeroed after use. The envelope is `v1.<kid>.<iv>.<ct>.<tag>` in base64url. `DataEncryptionService` excludes `deployer-key` and never reads `CHAINOPS_WALLET_KEY`. No issues.
- Public setup routes: `@Public(reason)` is allowed by Permission-Catalogue:96. The token comparison is constant-time (a length mismatch returns early, which reveals only the length of a token of at least 32 bytes; acceptable). The state is stored only as a hash. Responses carry no secrets: start returns state, expiry and proxy URL; complete returns App ID and slug.
- BE-12: the GitHub network call runs outside any transaction. R11: no audit action is defined for setup in Jobs-and-Events, so not having one is correct.
- Logs: see R95-01. The code itself logs only `appId`.
- No signer, sandbox, wallet or webhook-verification code changed. No secrets in fixtures (only placeholders and a random key generated at runtime).

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `pnpm --filter @chainops/api test` | PASS (279) | PASS (31 files, 279 tests) |
| `pnpm --filter @chainops/api test:int` | PASS (202) | PASS (26 files, 202 tests) |
| `pnpm lint`, `pnpm typecheck` | PASS | not re-run |
- Coverage and the quality of the tests: the crypto unit tests are thorough. The service integration test covers the main path and replay. The log test is vacuous (R95-01).
- Missing tests: log capture of the real service logs (R95-01); exchange failure and restart (R95-02); controller and HTTP mapping (R95-03); `.env` override paths in `getCredentials` and `hasEnvOverrideApp` blocking start.

## 9. Unverified items
- `pnpm lint` / `pnpm typecheck` PASS: not re-run. CI on the draft PR will verify them.
- Migration `0012` applies on top of `0011` against PG 18: covered indirectly, because the integration suite runs the migrations in Testcontainers and passed. It touches a lead path (migration), so the lead must approve (ADR-030 r5).
- GitHub's manifest conversion response shape (`id, slug, client_id, client_secret, webhook_secret, pem`): not checked against GitHub docs. The client is mocked in tests.

---

## Review round 2 - 2026-12-06
- Previous reviewed SHA: 7d5efb4437a322b2c1fe8d06864231a5a5931873; new reviewed SHA: 1976424ee48bf16f83629406560a5ae5e80f7ebc; delta reviewed: 7d5efb4..1976424 (fixups 5e6f28a, 12d519c, 1976424). Only handoff docs come after 1976424 (5447749).
- Revision check: the fix round matches the code. Fixup 12d519c changes only a table comment; the migration is unchanged.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R95-01 | Open (High) | Fixed and verified | The service now takes an optional `GITHUB_SETUP_LOGGER` (`github-setup.service.ts`, constructor). Production falls back to Nest `Logger`. The test injects an adapter over pino with an **empty** secrets list (`github-setup.int.spec.ts`, second test) and drives wrong token, invalid state, a throwing exchange and success through the real service. It asserts that `987654` is present and that no secret appears. Re-run PASS. |
| R95-02 | Open (Medium) | Fixed and verified | `createSetupSessionInTx` now does `onConflictDoUpdate` (new `stateHash`, `expiresAt`, `consumedAt = null`). The test covers: a restart invalidates the old state, a failed exchange can be retried, and the flow locks after completion. The ASSUMPTION (token usable until an App exists, per r6.1) is marked in code and handoff. **M1 owner to confirm** (warning W1). |
| R95-03 | Open (Medium) | Fixed and verified | `github-setup.controller.int.spec.ts` uses the real Nest pipeline and checks 200 status, 400 strict body, 401 `M1_SETUP_TOKEN_INVALID`, 200 start, 201 complete and 409 `M1_SETUP_ALREADY_COMPLETED`. Setting `process.env` follows the existing m5 http specs. Re-run PASS. |
| R95-04 | Open (Low) | Fixed and verified | `fetch` errors and non-OK responses → `UnavailableError("github")`; `completeSetup` wraps unknown errors the same way. No code or body goes into a message. The int spec asserts `rejects.toThrow(UnavailableError)`. |
| R95-05 | Open (Low) | Fixed and verified | `this.logger.log({ appId, msg: "GitHub App setup completed" })`, a single object. |
| R95-06 | Open (Low) | Fixed and verified | An `ASSUMPTION:` header comment in `envelope-encryption.ts`. |

- New findings: none. The delta adds no new security surface. `@Public` routes, constant-time token check, hashed state, the encryption format and "network call outside the transaction" are unchanged.
- Re-run by reviewer: `pnpm --filter @chainops/api test` PASS (31 files / 279); `pnpm --filter @chainops/api test:int` PASS (27 files / 205). `pnpm lint` / `pnpm typecheck` not re-run; CI will verify them on the draft PR.
- Warnings (tracked until accepted or fixed):
  - W1 - ASSUMPTION for R95-02: `CHAINOPS_SETUP_TOKEN` can restart setup until an App exists. Owner: Trishan (M1). Confirm in the PR.
  - W2 - lint/typecheck and the GitHub manifest-conversion response shape were not verified by the reviewer. Owner: developer (CI on the draft PR).
- Decision: **PASS WITH WARNINGS** - every finding is fixed and verified and all three ACs are Met; W1 needs the M1 owner's confirmation, and W2 needs green CI.
