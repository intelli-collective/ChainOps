# Claude Review - #128 feat(m1): add environments with Local and Sepolia and the chain-ID check

## 1. Phase and reviewed revision
- Handoff: docs/reviews/128/handoff.md
- Module / developer / tool: M1 / Dulmina03 / Antigravity (Gemini 4 Hydrogen)
- Review range: 55c1023ec73f4df9b097f15b7cd40ca3d520d5a2...ec0596011d33b744ef36e2037bf1fcd2c373d018 (branch 128-environments-local-sepolia-chain-id, PR none)
- Revision check: SHAs, merge base and changed-file list match; only `handoff.md` follows the reviewed SHA. The handoff's description of the code does not match it in several places (R128-01, R128-04).
- Reviewer: Claude (claude-opus-5-5), 2026-12-07
- Skills applied: code-review + security-deployment-review

## 2. Overall decision
**FAIL** - the change removes the GitHub webhook route from the API (the core push → run trigger), and the Sepolia RPC probe does not meet the DECIDED SSRF rules of ADR-021 r6.
Blocking items: R128-01, R128-02

## 3. Critical findings
None.

## 4. High findings
### R128-01 GitHub webhook controller and its providers removed from `PipelineHttpModule`
- File: apps/api/src/modules/m1-pipeline/pipeline.http.module.ts:1-29
- Evidence: the diff deletes `WebhookController`, `WebhookService`, `WebhookDeliveriesRepository`, `InvalidSignatureLimiter` and the `INVALID_SIGNATURE_STORAGE` provider, and no other module registers them (`git grep WebhookController ec05960 -- apps/api/src` only finds the class file). `webhook.controller.int.spec.ts` gives **8/8 PASS at base 55c1023** and **8/8 FAIL with HTTP 404 at ec05960** (re-run by the reviewer).
- Impact: `POST /api/v1/github/webhook` returns 404, so no GitHub push starts a pipeline run and installation events are lost. The handoff calls this failure "unrelated pre-existing", which is wrong: this ticket causes it.
- Recommended fix: restore the five removed imports, the `WebhookController` controller entry and the four providers, and add `EnvironmentsController` / `EnvironmentsRepository` / `EnvironmentsService` next to them. Re-run `webhook.controller.int.spec.ts` and update §7 of the handoff.
- Status: CONFIRMED - Open

### R128-02 Sepolia RPC probe does not meet the ADR-021 r6 SSRF rules
- File: apps/api/src/modules/m1-pipeline/application/environments.service.ts:51-58 (probe), :110-145 (host check)
- Evidence: ADR-021 r6.2–6.3 (DECIDED) require DNS resolution with private, loopback, link-local, **CGNAT** and ULA addresses refused at every connection, **no redirects**, a 10 s timeout and a **1 MB response cap**. The probe calls `fetch(rpcUrl, …)` with the default `redirect: "follow"`, does not resolve DNS, has no body size cap, and `isPrivateOrMetadataHost` misses `100.64.0.0/10`, IPv4-mapped IPv6 (`[::ffff:169.254.169.254]`), and hostnames that resolve to private IPs.
- Impact: a PM can save `https://attacker.example/` that sends a 302 to `http://169.254.169.254/…` or to an internal service. The API server then POSTs to it from inside the network. The response is not echoed, but the error code it returns (`M1_RPC_UNREACHABLE` vs `M1_RPC_ERROR` vs `M1_ENVIRONMENT_WRONG_CHAIN`) tells the PM whether an internal host or port exists. On the hosted profile this is blind SSRF. The handoff lists DNS rebinding as an ASSUMPTION, but it does not mention redirects, CGNAT or the size cap, and an ASSUMPTION cannot waive a DECIDED security rule.
- Recommended fix: as the minimum for this ticket: pass `redirect: "error"` (a redirect becomes `M1_RPC_UNREACHABLE`), cap the response body at 1 MB, add CGNAT and IPv4-mapped/compatible IPv6 to the blocklist, and resolve the hostname with `dns.lookup(…, { all: true })` and refuse it if any address is blocked. Add tests for redirect, CGNAT and mapped-IPv6. Full protection against DNS rebinding (pinning the resolved IP for the connection) can wait for the shared safe transport (ADR-021 r6.1), but only with the M1 owner and lead's written OK in the PR.
- Status: CONFIRMED (redirect is followed and the missing ranges are visible in the code; the attack itself was not run) - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R128-03 | Medium | apps/api/src/modules/m1-pipeline/application/environments.service.ts:262-264 | No test reaches the duplicate-name path (`M1_ENVIRONMENT_NAME_TAKEN`, 409). | Add a service test that creates the same name twice and checks the code and that no second audit row exists. | CONFIRMED | Open |
| R128-04 | Medium | docs/reviews/128/handoff.md §3, §6, §10 | The handoff does not describe the code correctly: the route is `/api/v1/orgs/:orgId/projects/:projectId/environments`, not `/projects/:projectId/…`; the duplicate error is `M1_ENVIRONMENT_NAME_TAKEN` on a duplicate **name**, not `ALREADY_EXISTS` on a duplicate network; the audit details are `environmentId, name, network, chainId` (which matches Jobs-and-Events #6), not `connectionStatus`; there is no `rpcUrlKeyVersion` column (the key version is inside the `v1.k1.` ciphertext prefix). | Correct the handoff in the fix round. | CONFIRMED | Open |
| R128-05 | Low | apps/api/src/modules/m1-pipeline/infra/environments.repository.ts:56-58 | Every database error becomes `UnavailableError("database")` (503). An FK or CHECK violation, for example an unknown project, shows up as an outage. | Let constraint errors through, or map them, and wrap only connection errors. | CONFIRMED | Open |
| R128-06 | Low | apps/api/src/modules/m1-pipeline/http/environments.schema.ts:7-11 | T-20 says `explorer_url` is `https:` (or `http:` only for Local). The schema accepts `http:` for Sepolia. | Require `https:` when `network === "sepolia"` (refine the schema or check it in the service). | CONFIRMED | Open |
| R128-07 | Low | apps/api/src/modules/m1-pipeline/application/environments.service.ts:254 | `ctx.actor.kind === "user" ? … : ("" as never)` cannot be reached (the method already threw for non-users) and hides a type hole. | Narrow `ctx.actor` once at the start of the method and use `userId` directly. | CONFIRMED | Open |
| R128-08 | Low | apps/api/src/modules/m1-pipeline/application/environments.service.ts:215 | Creating a Local environment fails with 503 when `hardhat-node` is down. ADR-021 r6.3 requires the chain-ID check on save only for Sepolia. The Local row could be saved with `not_checked` instead. | Ask the M1 owner which behaviour is intended, and record the answer as an ASSUMPTION. | POSSIBLE | Open |
| R128-09 | Low | apps/api/src/modules/m1-pipeline/application/environments.service.ts:233-260 | Jobs-and-Events lists "M1 environment create (Sepolia)" as the producer of `m1.generate-wallet`. This ticket's scope does not list it, and no job is sent. | Ask the M1 owner to confirm that the wallet ticket adds `queue.sendInTx` to this transaction (R11), and link that ticket in the PR. | POSSIBLE | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Table `pipeline.environments` + one migration | Met | Met | `0017_m1_add_environments.sql` matches T-20: CHECK on network/chain ID, `connection_status` values from Shared-Enums #22, cross-schema FKs with RESTRICT |
| Create Local + Sepolia; RPC URL encrypted, never returned | Met | Met | `toSafeView` omits the ciphertext; the service test decrypts it with purpose `rpc-url` and the row AAD; the controller test checks that the 201 body does not contain the URL |
| Wrong chain ID refused with code (ticket AC 1) | Met | Met | Service and HTTP tests: `M1_ENVIRONMENT_WRONG_CHAIN`, 409; no row written |
| RPC URL never in API responses or audit (ticket AC 2) | Met | Met | Service test checks that the serialized audit rows do not contain the URL. Probe errors carry only `M1_RPC_*` codes, never the URL |
| Audit `m1.environment.created` in the same transaction | Met | Met | `recordInTx` inside `withTransaction`; details match Jobs-and-Events #6 |
| `@Requires('environment.edit')`; denied role and archived project refused | Met | Met | `ROLE_INSUFFICIENT` uses real permissions; `PROJECT_ARCHIVED` uses a stand-in; the HTTP test returns 403 |
| SSRF rules for the Sepolia URL (ADR-021 r6, via Error-Codes `M1_ENVIRONMENT_RPC_URL_REJECTED`) | Met (implied) | Not met | R128-02 |
| No regression to existing routes | - | Not met | R128-01 |

Not counted as requirements (proposals or open questions): name unique per project (T-20 PROPOSED), `M1_ENVIRONMENT_NAME_TAKEN` (PROPOSED), GET/list endpoint and `EnvironmentReadService` (open follow-up), whether `viem` should move to `dependencies`.

## 7. Security observations
- Permissions (A): the route has `@Requires('environment.edit')` and the service also calls `assertCan`. Non-user actors are refused. OK.
- Secrets / encryption (ADR-016): purpose `rpc-url`, AAD binds table, column and row ID. Local stores null. The URL does not appear in the view, the audit or the error messages. The test fixture uses a placeholder (`<SEPOLIA_RPC_KEY>`, `.invalid` host). OK.
- Network call outside the transaction (BE-12): the probe and the encryption both run before `withTransaction`. OK.
- SSRF (ADR-021 r6): not met, R128-02. `CHAINOPS_ALLOW_PRIVATE_RPC` is read from config, and config validation already refuses it on the hosted profile (`config.schema.ts`). OK.
- Signer, wallets, sandbox: not touched.
- Commit hygiene: 3 commits, Conventional, `Refs #128`, no AI trailers.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `pnpm --filter @chainops/api test` | PASS (341) | PASS (43 files, 341 tests) |
| `vitest run --project integration` on the environments service and controller specs | PASS (4) | PASS (4) |
| `webhook.controller.int.spec.ts` (part of `pnpm test:int`) | FAIL, "unrelated pre-existing" | FAIL 8/8 (404) at ec05960; **PASS 8/8 at base 55c1023**, so this ticket caused it (R128-01) |
| `pnpm lint`, `pnpm typecheck` | PASS | not re-run |
- Coverage and the quality of the tests: the happy paths, wrong chain, a basic SSRF case, the permission checks and the no-leak checks are covered and assert real behaviour. AC IDs are in the test names.
- Missing tests: duplicate name (R128-03); a redirect, a CGNAT address and IPv4-mapped IPv6 (R128-02); a probe error (`M1_RPC_*`) through HTTP.

## 9. Unverified items
- `pnpm lint` / `pnpm typecheck`: not re-run. Confirm with CI once the PR exists.
- `tenancy.int.spec.ts` flakiness under the parallel `pnpm test:int` run: not investigated. It is outside this diff.
- R128-02: the redirect SSRF follows from the `fetch` defaults; it was not exercised against a live redirecting server.

---

## Review round 2 - 2026-12-07
- Previous reviewed SHA: ec0596011d33b744ef36e2037bf1fcd2c373d018; new reviewed SHA: 0095391cd8f4799a57ca8aebf58b93cbc47949cd; delta reviewed: ec05960..0095391 (no rebase; the merge base is still 55c1023; only `handoff.md` follows the reviewed SHA).
- Commit hygiene: `fix(m1): restore webhook routes and enforce ssrf rules` + `Refs #128`, author Dulmina03, no AI trailers.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R128-01 | Open (High) | Fixed and verified | `pipeline.http.module.ts` registers `WebhookController` and its 4 providers again; reviewer re-ran `webhook.controller.int.spec.ts`: 8/8 PASS |
| R128-02 | Open (High) | Fixed and verified (for the scope agreed in round 1) | `redirect: "error"`; streamed 1 MiB cap (`readLimitedText`); CGNAT, multicast, IPv4-mapped, IPv4-compatible and NAT64 IPv6 blocked; every A/AAAA record checked through `DNS_LOOKUP`. The new tests cover CGNAT, mapped IPv6, a DNS name that resolves to a private IP, a 302 to the metadata address, and a body over 1 MiB. Pinning the IP against DNS rebinding is still deferred, see R128-10 |
| R128-03 | Open (Medium) | Fixed and verified | New test: `M1_ENVIRONMENT_NAME_TAKEN` and exactly one audit row |
| R128-04 | Open (Medium) | Fixed and verified | The handoff now gives the correct route, error code, audit details and key-version wording |
| R128-05 | Open (Low) | Fixed and verified | `isPgConstraintError` rethrows SQLSTATE `22xxx`/`23xxx` errors unwrapped; other errors still become `UnavailableError("database")` |
| R128-06 | Open (Low) | Fixed (not tested) | `superRefine` refuses a non-`https:` `explorerUrl` for Sepolia; no test, see R128-11 |
| R128-07 | Open (Low) | Fixed and verified | `actorUserId` is narrowed once at the start of the method |
| R128-08 | Open (Low) | Not fixed: owner question recorded in handoff §8 | Waiting for the M1 owner's answer |
| R128-09 | Open (Low) | Not fixed: owner question recorded in handoff §8 | Waiting for the M1 owner's answer |

### New findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R128-10 | Medium | apps/api/src/modules/m1-pipeline/application/environments.service.ts:245-252, :91 | The DNS check runs before `fetch`, and `fetch` resolves the name again. A DNS rebinding attack can make the second lookup return a private IP. ADR-021 r6.2 requires the check "at every connection". The handoff marks this as an ASSUMPTION that waits for the shared transport (r6.1). | Get written sign-off from the M1 owner and the lead in the PR, and open a follow-up ticket for the shared safe transport (with IP pinning) and link it in the PR. | CONFIRMED | Open: needs owner acceptance |
| R128-11 | Low | apps/api/src/modules/m1-pipeline/http/environments.schema.ts:15-26 | No test covers the new rule that refuses a Sepolia `explorerUrl` starting with `http:`. | Add one HTTP test case that expects 400. | CONFIRMED | Open |

### Re-run by the reviewer (worktree at 0095391)
| Command | Result |
|---|---|
| `pnpm --filter @chainops/api test` | PASS (43 files, 341 tests) |
| `vitest run --project integration` on the environments service, environments controller and webhook controller specs | PASS (3 files, 15 tests) |
| `pnpm typecheck` | PASS |
| `pnpm lint` | PASS |
| full `pnpm test:int` | not re-run (the handoff did not re-run it either); confirm in CI |

- Decision: **PASS WITH WARNINGS** - both High findings are fixed and verified, and every acceptance criterion is Met. The open warnings are R128-10 (Medium; the M1 owner and the lead must accept it in writing in the PR), and R128-08, R128-09 and R128-11 (Low; owner: Dulmina03, with M1 owner answers for 08 and 09). Also UNVERIFIED: the full `pnpm test:int` run; confirm it in CI.

### Rebase note - 2026-12-07
- The branch was rebased onto `origin/main` 4473198 to drop a GitHub "Update branch" merge commit (8f2db32), which failed `commit-hygiene`. `main` gained no migrations since 55c1023, so `0017` stays valid (DB-31).
- `git range-diff 55c1023..c994f2c 4473198..4519b75`: all 7 commits are identical (`=`). The new base is 4473198 and the new reviewed SHA is bc87fd1 (was 0095391). The decision does not change.

### Second rebase and R128-11 fix - 2026-12-07
- The branch was rebased onto `origin/main` c98cdad to drop a second GitHub "Update branch" merge commit (da65c8c, committer `web-flow`), which failed `commit-hygiene`. The rebased tree is identical to da65c8c (`git diff` empty). `main` still has no migration after `0016`, so `0017` stays valid (DB-31).
- R128-11: Fixed and verified in 5c53ecd (`test(m1): cover https-only explorer url for sepolia`). A new case in `environments.controller.int.spec.ts` expects 400 `PLATFORM_VALIDATION_FAILED` and no saved row for a Sepolia `http:` `explorerUrl`, 201 for Sepolia `https:`, and 201 for Local `http:`. The spec passes (2/2). With the Sepolia check in `environments.schema.ts` turned off, the new case fails (`expected 201 to be 400`), so it proves the rule.
- Still open: R128-10 (Medium; written acceptance from the M1 owner and the lead in the PR, plus a linked follow-up ticket), R128-08 and R128-09 (Low; M1 owner answers). Full `pnpm test:int`: confirm in CI. The decision stays **PASS WITH WARNINGS**.
