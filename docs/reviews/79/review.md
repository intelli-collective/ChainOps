# Claude Review - #79 feat(platform): add NestJS api, worker and migrate entry points

## 1. Phase and reviewed revision
- Handoff: docs/reviews/79/handoff.md
- Module / developer / tool: platform / trishan-dev / Claude Code (Claude Sonnet 5.5)
- Review range: 237c0312693ca6027a07d52790e55868510d6be5...56d199e0ee5e1b158be2bba6c8b217cf86ec5117 (branch 79-api-worker-migrate-entry-points, PR https://github.com/intelli-collective/ChainOps/pull/309, draft)
- Revision check: handoff matches the code. Merge base equals the stated base; the changed files match; only the handoff follows the reviewed SHA (074be7d).
- Reviewer: Claude (Claude Sonnet 5.5), 2026-12-04
- Skills applied: code-review + security-deployment-review (signer placeholder, image secrets) + documentation-consistency (Scaffold Spec b.3 against ticket scope)

## 2. Overall decision
**PASS** - all four acceptance criteria are met and were reproduced; only two Low findings are open.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R79-01 | Low | apps/api/src/worker.spec.ts:7 | No test covers that the worker process stays alive until SIGTERM. With `keepAlive.unref()` added to worker.ts:9, which lets a real worker exit at once, all 4 tests still pass. The container run shows the current code is correct. | Add a test that starts the built worker as a child process, checks it is still running, sends SIGTERM and expects exit 0. At the latest when T-P-010 replaces the timer. Owner: lead. | CONFIRMED | Open |
| R79-02 | Low | apps/api/src/worker.ts:7-16 | The SIGTERM handler is registered only after `createApplicationContext` resolves. A SIGTERM during startup is not handled; as PID 1 in the container it would be ignored until Docker sends SIGKILL (inferred from the code, not reproduced). Startup is very short today. | When T-P-010 adds slow startup work, register the handler first and close once startup finishes. Owner: lead. | POSSIBLE (confirm by sending SIGTERM during a delayed startup) | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| `pnpm --filter api build` passes | Met | Met | re-run in a clean worktree at 56d199e, PASS |
| api answers an unknown path with a JSON 404 | Met | Met | main.spec.ts; container curl on `/`, `/unknown` (GET, POST), `/api/v1`, `/api/v1/unknown`, `/api/v10/x`: all 404 JSON |
| worker starts and stops cleanly on SIGTERM | Met | Met | worker.spec.ts; container stayed up, `docker stop` ended it with exit 0 (see R79-01) |
| a unit test per entry point runs in `pnpm test` | Met | Met | 3 spec files, 4 tests, through `turbo run test` |

Ticket scope: all listed files and the five module skeletons are present; `rawBody: true` is set (main.ts:17); the http/jobs module wiring follows ADR-002 rule 4.

Documentation consistency: Scaffold Spec b.3 lists more than the ticket. The handoff maps the rest to later tickets (section 8), and the backlog (authoritative over the spec's IDs) puts the module agent files in T-P-016. No approved decision is contradicted.

Not counted as requirements (proposals or open questions): Scaffold Spec b.3 location of `signer-internal/`; `trixie` as the `<debian>` of ADR-001 rule 5 (labelled ASSUMPTION in the Dockerfile).

## 7. Security observations
- D (signer): `signer-internal/index.ts` exports nothing and has no alias. Lint probes: an M2 non-handler file and a `src/platform` file importing it by relative path both fail `boundaries/dependencies`. An M2 import of M1's `pipeline.module.js` also fails; D1's DI scope and runtime check belong to the M1 signer ticket.
- J (secrets): `.dockerignore` excludes `.env*`; no `.env*` file found in the built image; the final stage holds `dist`, production `node_modules` and `package.json`, and runs as `node` (uid 1000). No secrets seen in the diff.
- B (permissions): no routes or job handlers are added. The raw `app.use` 404 handler returns a fixed body and reads nothing from the request.
- Note, not a finding: responses carry `X-Powered-By: Express`. Security headers are only Proposed (IMP-S-044); handle them with that item.
- Note for T-P-011: 404 and 400 bodies differ inside and outside `/api/v1` (Nest's default echoes the path or parser message). The planned problem+json mapping should cover both handlers.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| pnpm exec turbo run lint lint:root typecheck test build --force | PASS | PASS (14 tasks; api 4 tests) |
| pnpm --filter api build | PASS | PASS |
| pnpm install --frozen-lockfile | PASS | PASS |
| pnpm exec commitlint (237c031..56d199e) | PASS | PASS |
| docker build -f apps/api/Dockerfile . | PASS | PASS |
| container: migrate | PASS | PASS (exit 0) |
| container: api 404 and stop, worker run and stop | PASS | PASS (both exit 0), on an image built from 56d199e |

- Coverage and the quality of the tests: no coverage run. The tests match the size of the skeleton; the 404 test covers paths inside and outside the prefix. The worker test uses an injected emitter and does not exercise the process lifetime.
- Missing tests: worker process lifetime and real signal (R79-01).
- Hygiene: both commits are Conventional with `Refs #79`; no AI co-author trailers; no `.skip` or `.only`.

## 9. Unverified items
- CI: no checks on the PR (T-P-003). Verify once CI exists.
- Host lint, typecheck, test and build ran on Node 24.18.0, not the pinned 24.23.0; only the image build and container runs used the pin.
- arm64 image, Windows and macOS: not built or run. Verify with the T-P-003 / `images.yml` builds.
- `pnpm-lock.yaml` contents: out of scope per the handoff.
