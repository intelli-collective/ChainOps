# Claude Review - #88 feat(platform): add config validation, masked logging and health checks

## 1. Phase and reviewed revision
- Handoff: docs/reviews/88/handoff.md
- Module / developer / tool: platform (lead path) / Dulmina03 / Claude Code (Opus 5.5)
- Review range: 513d429...4f56226 (branch 88-config-logging-health, PR https://github.com/intelli-collective/ChainOps/pull/325)
- Revision check: handoff matches the code (merge-base 513d429; 31 changed files identical to section 4; only `docs/reviews/88/handoff.md` after 4f56226; no co-author trailers; all commits Conventional with `Refs #88`)
- Reviewer: Claude (Opus 5.5), 2026-12-05
- Skills applied: code-review + security-deployment-review (secrets, environment separation, public routes) + documentation-consistency

## 2. Overall decision
**PASS WITH WARNINGS** - all three acceptance criteria are met and verified; one Medium (a documented config refusal is missing) and one Low remain.
Blocking items: none (R88-01 should be fixed before approval)

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R88-01 | Medium | apps/api/src/platform/config/config.schema.ts:66-89 | ADR-019 rule 7.5 (and Configuration-List §3 note) says config validation refuses `CHAINOPS_EMAIL_VERIFICATION=required` with `CHAINOPS_EMAIL_TRANSPORT=console` on hosted. The api schema has the other hosted refusals but not this one: `CHAINOPS_INSTALL_PROFILE=hosted` + `CHAINOPS_EMAIL_TRANSPORT=console` (verification defaults to `required`) loads without error, so users must verify an email that is never sent. | Add a `superRefine` on the api schema for that pair on hosted, plus a test | CONFIRMED | Open |
| R88-02 | Low | apps/api/src/platform/health/readiness.service.ts:38-62 | After the 5 s timeout, the timed-out `select 1` keeps retrying (ADR-006 r11: 5 retries, 10 s connect timeout, about 75 s worst case), but the next probe after the cache age starts a new one. During an outage the api can hold several pending connection attempts for health checks alone (about 7 at a 10 s cache). | Keep the pending ping and do not start a new one while it is unsettled; return the cached `false` | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Missing required env var → process exits with one clear message | Met | Met | `load-config.ts` collects one entry per name, sorted, values never shown; `startApi`/worker/migrate validate before Nest starts; `load-config.spec.ts` [AC-T-P-009-01] re-run PASS |
| A unit test proves a key/token value is masked | Met | Met | `logger.options.spec.ts` [AC-T-P-009-02]: data key, setup token, PEM (escaped form) and DB password absent from the output line; `streamWrite` hook covers every field and the message |
| Readiness fails while the database is unreachable | Met | Met | `readiness.service.spec.ts` (refused and hanging DB), `main.spec.ts` 503 problem+json with `PLATFORM_UNAVAILABLE`; live stop/start evidence in handoff |
Not counted as requirements: `pino-pretty` (no ADR, developer OK); `CHAINOPS_SETUP_TOKEN` optional (ASSUMPTION).

## 7. Security observations
- Environment separation: api schema rejects `CHAINOPS_WALLET_KEY(_PREVIOUS)` ("not allowed"), worker requires it; matches Configuration-List §3 and CFG-04.
- Names-only errors: Zod's own messages are replaced by "invalid"; only fixed custom texts are shown (CFG-03). `describeError` adds no value.
- Logging: ADR-009 r10 redact paths exactly; value masking includes JSON-escaped forms and DB URL passwords; minimum length 8 avoids masking short words. No bodies logged (pino-http default serializers).
- Health routes: all `@Public` with a reason (R2); responses carry only status, code and correlation id (HLT-04). Worker route is on the internal port only; api answers 404 for `/internal/health/live` (handoff evidence).
- `ConfigService` built from validated values with `skipProcessEnv`, so raw `process.env` strings cannot leak through `get()`.
- Missing: R88-01 (hosted email refusal).

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `pnpm --filter @chainops/api test` | PASS | PASS (49) |
| `pnpm --filter @chainops/api exec eslint .` | PASS | PASS |
| `pnpm test:int` | PASS | not re-run (CI has no integration job yet) |
| CI on PR #325 | - | install, test-unit, commitlint, commit-hygiene, pr-title, pr-body PASS; lint, typecheck, build pending at review time |
- Coverage and the quality of the tests: every AC has a named test, including negative cases (hanging DB, stopped queue, hosted refusals, empty values); tests use all-zero keys and placeholders only.
- Missing tests: R88-01 refusal; worker `/internal/health/live` has no automated test (verified on the stack only).

## 9. Unverified items
- Integration results (23 PASS) and the live stack checks come from the handoff; not re-run by the reviewer.
- Pretty output on macOS/Windows terminals.

---

## Review round 2 - 2026-12-05
- Previous reviewed SHA: 4f56226; new reviewed SHA: c2379e4; delta reviewed: `git range-diff 513d429..4f56226 513d429..c2379e4` (commits 1 and 3 changed; 2, 4, 5 identical)

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R88-01 | Open | Fixed and verified | `config.schema.ts` api `superRefine` adds the hosted refusal; test covers refused pair, allowed `optional` verification and local default |
| R88-02 | Open | Fixed and verified | `readiness.service.ts` keeps `pendingPing` until it settles; fake-timer test shows one query across two probes |

- Missing test from round 1: worker liveness now has `worker-health.controller.spec.ts`.
- Re-run by reviewer: `pnpm --filter @chainops/api test` PASS (52).
- New findings: none
- Decision: **PASS** - all acceptance criteria met and verified; no open findings.

## Review round 3 - 2026-12-05
- Previous reviewed SHA: c2379e4 (base 513d429); new reviewed SHA: e259c8e (base db536e9); delta reviewed: `git range-diff 513d429..c2379e4 db536e9..e259c8e`, all five commits identical (`=`)
- Revision check: no commits from other authors, no merge commits, no co-author trailers in `db536e9..HEAD`
- Findings: R88-01 and R88-02 stay Fixed and verified (code unchanged)
- New findings: none in this PR. Pre-existing on `main` (not caused by #88): two `#87` integration tests fail after #97's migration; owner M5 / lead to fix in a separate ticket
- Decision: **PASS**

## Review round 4 - 2026-12-05
- Previous reviewed SHA: e259c8e; new reviewed SHA: 31db60e (base 2069a59); delta: `git range-diff db536e9..e259c8e 2069a59..31db60e`, all commits identical
- Revision check: only Dulmina03 commits, no merge commits, no co-author trailers
- New findings: none
- Decision: **PASS**
