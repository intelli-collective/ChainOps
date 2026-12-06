# Codex Review - #127 add versioned pipeline configs with a default config

## 1. Phase and reviewed revision

- Handoff: `docs/reviews/127/handoff.md`
- Module / developer / tool: M1 Pipeline & Execution / Trishan Fernando / Codex
- Review range: `f5e6b3cb8db49c8e10e943866b59de99caf0f801...e8756183d0d51c2d3df68eeb597c7bfc0f3e4cff` (branch `127-add-versioned-pipeline-configs`, PR none)
- Revision check: The merge base and all ten implementation paths match the handoff. The only later committed change is the handoff. Both implementation commits use Conventional Commits and `Refs #127`.
- Reviewer: Codex, 2026-12-05. Requested interim self-review by the same assistant that implemented the change.
- Skills applied: code-review, security-deployment-review and documentation-consistency.

## 2. Overall decision

**PASS WITH WARNINGS** - #127's persistence criteria pass. Database error handling and concurrent-save test coverage need follow-up. Two platform migration tests also fail on the unchanged base.

Blocking items introduced by #127: none found. The full integration suite remains red under the repository Definition of Done (R127-03).

## 3. Critical findings

None.

## 4. High findings

None.

## 5. Medium and Low findings

| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
| --- | --- | --- | --- | --- | --- | --- |
| R127-01 | Medium | `apps/api/src/modules/m1-pipeline/infra/pipeline-config.repository.ts:22` | Insert failures other than the handled version collision propagate a raw `DrizzleQueryError`. The installed Drizzle version embeds all SQL parameters, including command text, in the error message. A future HTTP caller that passes it through reaches the shared filter's error log. | Translate unexpected database failures to a safe `PlatformError` before exposing the save command. Test an insert failure with a harmless marker as a command and assert that the error and logs omit it. | CONFIRMED for propagation, POSSIBLE for log exposure once exposed through HTTP. BE-15, J1/LOG-05. | Open, M1 owner, before the #142 settings command is exposed. |
| R127-02 | Low | `apps/api/src/modules/m1-pipeline/application/pipeline-config.service.int.spec.ts:87` | The collision test calls initial creation twice in one transaction. It covers the unique constraint and conflict result. It does not exercise two `saveVersionInTx` calls reading the same latest version on separate connections. | Add a PostgreSQL test that coordinates two appends after both read v1, verifies one v2 and one conflict, then retries to produce v3. | CONFIRMED test gap. The code's conflict handling is consistent with ADR-026 r4.3. | Open, M1 owner. |
| R127-03 | Medium | `apps/api/src/platform/db/database.int.spec.ts:107` and `:192` | The unchanged base and reviewed revision both fail. The journal assertion expects 3 migrations, versus 6 on the base and 8 here. The probe produces no matching migration file and reads a directory, yielding EISDIR. | Compare the applied journal with the checked-in journal. Give the first-table generation probe an isolated base fixture, or generate it with the current schema plus its probe table, and assert that generation produced the expected file. | CONFIRMED on both revisions. | Open, shared platform owner, restore green integration before merge. |

## 6. Requirements compliance

| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
| --- | --- | --- | --- |
| T-16 / FR-M1-014 - default version | Met | Met | PostgreSQL test verifies v1, canonical defaults, creator and main trigger branch. DECIDED OQ-14 and accepted RCR-01 (2026-12-03) set the Node 24 default. |
| #127 save AC / FR-M1-015 / BR-003 | Met | Met | Saving identical settings twice creates v2 and v3; the test reads the unchanged original v1. T-16 has no application update path. |
| #127 queued-version AC / FR-M1-016 | Met | Met for #127 | A queued-run fixture retains the original ID across two saves. The lookup returns v1 while the latest lookup returns v3. The real trigger and executor wiring are later tickets. |
| ADR-026 r4.3 / DB-27 | Met | Met | Targeted PostgreSQL conflict handling returns the canonical error and leaves v1 intact. Lookup by ID includes the project predicate and the cross-project test passes. R127-02 tracks parallel coverage. |
| FR-M1-013 / FR-M1-078 - settings entry point and audit | Outside #127 persistence scope | Not verified here | The service is private to M1. Project wizard integration is #163 and the settings command and audit are #142. |

Not counted as requirements for #127: LATER-M1-001 command/root validation and the later public settings, wizard and run integrations.

## 7. Security observations

- B2: Reads and writes use the trusted project context on the project-scoped T-16 table (DB-27 and SC-2). Bound-version reads require both the config ID and project ID. The module exports no config provider, route or job.
- J1/J2: The diff adds no credentials or log calls. R127-01 records the database error propagation risk before a caller exposes the service.
- K: The unique key and targeted conflict handling preserve old versions. The focused suite verifies the database conflict path.
- Migrations use forward-only DDL and cross-schema `ON DELETE RESTRICT` foreign keys to primary keys. Snapshot comparison confirmed the only schema addition is T-16 and the original journal entries are intact.
- Decisions needed: none for #127.

## 8. Testing assessment

| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
| --- | --- | --- |
| `pnpm test:int --maxWorkers=1 --testTimeout=30000 src/modules/m1-pipeline/application/pipeline-config.service.int.spec.ts` | PASS | PASS, 4 tests on PostgreSQL 18. |
| `pnpm typecheck` | PASS | PASS, 6 tasks. |
| `pnpm --filter @chainops/api exec drizzle-kit check` | PASS | PASS. |
| `pnpm test:int --maxWorkers=1 --testTimeout=30000` | FAIL, 163 passed and 2 failed | Full suite not re-run. Both failing tests re-run and failed on the reviewed and baseline revisions. |
| `pnpm lint`, `VITEST_MAX_WORKERS=1 pnpm test`, `pnpm db:generate --name m1_check_pipeline_configs` | PASS | Not re-run. Schema snapshots and journal checked directly. |

- Coverage and quality: No coverage report. The four focused tests use a migrated PostgreSQL database and exercise writes, historical reads, project scoping and a unique-key collision.
- Missing tests: Separate-connection save race and unexpected database error redaction (R127-01 and R127-02).

## 9. Unverified items

- Full-suite pass counts, lint, unit tests and the no-drift generation result are implementation-session evidence as shown above.
- Actual run-row binding and execution are pending #140, #154 and #155. The scoped config lookup is verified here.
- A merge-ready result still requires green required checks and the repository's human approval.
