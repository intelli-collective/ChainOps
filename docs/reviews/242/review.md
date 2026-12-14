# Claude Review - #242 artifact summary and project artifacts

## 1. Phase and reviewed revision
- Handoff: docs/reviews/242/handoff.md
- Module / developer / tool: M1 / Fazreen Fathima / Claude Code (claude-sonnet-5-5)
- Review range: 5672734b4d7e2a7392bd1770792a0a0b2b0c2a89...6f0e34a8cbd2b547f796823cb44cfa11f2ad26fd (branch 242-artifact-summary-and-list, PR https://github.com/intelli-collective/ChainOps/pull/468)
- Revision check: handoff matches the code; only `docs/reviews/242/` changed after the reviewed SHA
- Reviewer: Claude (claude-sonnet-5-5), 2026-12-14
- **Not an independent review:** the same Claude session wrote the code and reviewed it. A person or a fresh session should not treat this as a second pair of eyes.
- Skills applied: code-review + security-deployment-review

## 2. Overall decision
**FAIL** - the ticket's test steps have not been run on the running app and the screens have not been compared with Figma. No Critical or High code finding.
Blocking items: section 6 rows marked Not verified; one Medium finding (R242-01) is worth fixing first.

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R242-01 | Medium | `apps/web/src/features/m1-pipeline/artifacts/artifact-screen.tsx:58` | The summary says "Build successful" and never shows `run.outcome`. An artifact of a run whose tests failed or that policy blocked reads as good and "Deployable"; the Figma panels that would have said otherwise were left out. | Show the run outcome in the subtitle (the list header already does) and test it with a `test_failed` run. | CONFIRMED | Open |
| R242-02 | Low | `apps/web/src/features/m1-pipeline/artifacts/project-artifacts-screen.tsx:56` | Stored cursors come back when a filter is undone: on page 2, typing a search and clearing it returns to page 2, not page 1. | Reset `paging` when a filter changes. | CONFIRMED | Open |
| R242-03 | Low | `apps/web/src/features/m1-pipeline/artifacts/artifact-screen.tsx:63` | A missing or unreadable file is also reported as "no longer matches its SHA-256" (same wording as the run tab). | Say the file could not be verified. The exact missing-file UX is LATER-M1-011. | CONFIRMED | Open |
| R242-04 | Low | `apps/api/src/modules/m1-pipeline/http/artifacts.schema.ts:9` | `cursor` max 2000 can be shorter than a cursor the server itself issues for a 512-character non-ASCII source path, so the next page would answer 400. | Raise the limit to 4000. | POSSIBLE (needs such a path to be ingested) | Open |
| R242-05 | Low | `apps/api/src/modules/m1-pipeline/http/artifacts.controller.int.spec.ts` | Paging is not tested with two contracts in one source file, the common case for the `contract_name` tiebreak. | Add one row sharing a source file and page across it. | CONFIRMED | Open |
| R242-06 | Low | `apps/api/src/modules/m1-pipeline/infra/artifacts.repository.ts:99` | Project-wide reads filter `artifacts.project_id`, which has no index (migration 0010). | Follow-up ticket for M1; a migration is outside this ticket. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| Open an artifact: contract, commit, run, SHA-256 shown | Met in tests | Not verified on the running app | API and DOM specs pass |
| The project list has every passed run's artifacts | Met in tests | Not verified on the running app | `[AC-M1.5.F02-01]`; other outcomes are listed too, with the outcome |
| An outsider gets not found | Met | Met in tests (permission stand-in) | `[TST-09]` in the API spec |
| Match Figma frames `6290:43883`, `6290:44048` | Partially met | Not verified | no browser check; omissions listed in handoff section 8 |
| DoD A19: a non-author runs the test steps | not recorded | Not met | PR #468 |
| DoD A20: real API, no hard-coded demo values | Met | Met | `use-project-artifacts.ts` |

Not counted as requirements (proposals or open questions): LATER-M1-011

## 7. Security observations
Surfaces checked: B (authorization) and F (artifacts).
- B1, B2: both routes have `@Requires('project.view')`, check the permission service again, compare the path project with the context project, and every query filters by `project_id`. The run join also matches `project_id`.
- F1: read only; no write path is added. Storage keys and bytecode are not returned; the file is rehashed before the artifact page reports "verified".
- Input: the search pattern escapes `\`, `%` and `_` and is a bound parameter; a bad cursor is a 400.
- ADR-024: both routes still answer for an archived project, and a test covers it.
- J1: no secret found in the diff. No AI trailer in the commits.
- The list does not rehash files; only the artifact page and the run tab report a changed file.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| artifacts integration spec + `test/demo-seed-artifacts.int.spec.ts` | PASS 16/16 (first file) | PASS 20/20 |
| artifacts DOM spec | PASS 17/17 | PASS 17/17 |
| shell and artifacts unit specs | PASS 14/14 | PASS 14/14 |
| `gh pr checks 468` (lint, typecheck, unit, integration, e2e, build, openapi drift, hygiene) | local lint and two tests failed on Windows | PASS in CI, all checks |
- Coverage and the quality of the tests: not collected. Denial, other project, archived, changed file, missing file, filters and paging are covered. The permission service is a stand-in.
- Missing tests: R242-01 (outcome on the summary), R242-05.

## 9. Unverified items
- Live stack and browser behaviour, including the Figma match: run `pnpm dev`, `pnpm db:seed:demo`, then the ticket's steps.
- Outsider against the real permission service: covered by the same live run with a second account.
- Independent review: this report was written by the author's own session.

---

## Review round 2 - 2026-12-14
- Previous reviewed SHA: `6f0e34a8cbd2b547f796823cb44cfa11f2ad26fd`; new reviewed SHA: `e2dacf86b4ae0391da58fe515bc788b022b8a586`; delta reviewed: `6f0e34a..e2dacf8` (code only; the handoff commit between them is docs)
- Same session as the author again, so still not an independent review.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R242-01 | Open | Fixed and verified | DOM test with a `test_failed` run |
| R242-02 | Open | Fixed and verified | its test fails with the fix removed |
| R242-03 | Open | Fixed and verified | `[AC-M1.5.F02-04]`; the run tab's #225 wording is unchanged |
| R242-04 | Open | Fixed and verified | its test fails with the limit back at 2000 |
| R242-05 | Open | Fixed and verified | four one-row pages, two inside one source file |
| R242-06 | Open | Not fixed | needs a migration; follow-up for the M1 owner |

- Re-run: typecheck and eslint PASS; integration 21/21; artifacts DOM 19/19; unit 14/14. CI for this SHA had not run when this was written.
- New findings: none
- Decision: **FAIL** - unchanged reason: DoD A19 is not met and the running app and Figma match are not verified. Open code warning: R242-06 (Low).

## Review round 3 - 2026-12-14
- Delta `e2dacf8..afa05c9`: `apps/api/openapi.json` only, `cursor` `maxLength` 2000 to 4000, generated. It fixes the `openapi-drift` failure that round 2 predated.
- New findings: none. Decision unchanged: **FAIL** (DoD A19, running app and Figma not verified).
