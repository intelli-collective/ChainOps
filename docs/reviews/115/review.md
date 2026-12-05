# Claude Review - #115 feat(m5): add organization, project, membership and approver tables

## 1. Phase and reviewed revision
- Handoff: docs/reviews/115/handoff.md
- Module / developer / tool: M5 / Dulmina03 / Claude Code (Opus 5.5)
- Review range: 5b852184395a19d64ebc4a44f609a9afe8ba1b60...6c0d95d6511e71f07d4f0cf22715ddd01c982ad4 (branch 115-m5-tenancy-tables, PR none)
- Revision check: handoff matches the code (merge-base = stated base; name-status = handoff list; after the reviewed SHA only `docs/reviews/115/handoff.md`)
- Reviewer: Claude (Opus 5.5), 2026-12-05
- Skills applied: code-review + documentation-consistency (security-deployment-review limited to tenant scoping)

## 2. Overall decision
**PASS WITH WARNINGS** - both ACs are met and verified; one Medium scoping gap (R115-01) and one Low item remain.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R115-01 | Medium | apps/api/src/modules/m5-platform/infra/projects.repository.ts:22 | `inScope` checks only the project's tombstone, not the organization's. Org delete archives projects but does not delete them (ADR-024 r4.3), so `findInTx`/`findMemberInTx`/`listRunApproverIdsInTx` still return the project, its PM membership and approvers of a **deleted** organization. ADR-024 r4.3 / ADR-029 R-01: the org tombstone must make memberships unusable. | Join `platform.organizations` in the three reads and require `organizations.deleted_at IS NULL`; add an integration test "deleted organization → project, member and approvers not found". | CONFIRMED (code at :22-27; ADR-024 r4.3) | Open |
| R115-02 | Low | apps/api/src/modules/m5-platform/infra/tenancy.int.spec.ts:29 | `pgFailure` duplicates the helper in `infra/tables/users.table.int.spec.ts:21`. | Move it to `apps/api/test/support/db/` in a later lead-path ticket; not required here. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| `migrations-check` passes | Met (local equivalent) | Met | `drizzle-kit check` and "No schema changes" after generate (handoff §7); migrate on empty PG 18 by integration global setup, 71/71 re-run PASS |
| BR-024 exactly one Owner per organization (integration test) | Met | Met | `organization_members_organization_id_key` partial unique (migration 0004); tests `[BR-024] …` ×3 in tenancy.int.spec.ts |
| Shared-Tables T-04/T-05/T-07/T-08/T-09 fields | - | Met | All columns, nullability, keys and enum codes match; OrgRole/ProjectRole/Framework codes match Shared-Enums §1, §2, §11 |
Not counted as requirements (proposals or open questions): slug/project-name uniqueness among non-deleted rows (PROPOSED T-04/T-07); SC-2 composite FK (PROPOSED).

## 7. Security observations
- Tenant isolation (ADR-020 r7, DB-27): every repository read filters by `organizationId` and `projectId` from the scope; the ID-swap test proves another org's project returns nothing. Gap R115-01 (deleted org).
- No routes, jobs, permission logic, secrets or cross-module imports. The repositories are private providers and are not exported (ADR-002 r5).
- Fixture password hash is a placeholder (TST-07).

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `vitest run --project integration src/modules/m5-platform` | PASS (71) | PASS (10 files, 71 tests) |
| `drizzle-kit check`, `pnpm lint`, `pnpm typecheck`, `pnpm test` | PASS | not re-run (same session, same tree) |
| `pnpm test:int` | FAIL (pre-existing) | not re-run; the handoff shows the same 2 failures on clean `main` in `src/platform/db/database.int.spec.ts` (outside this PR) |
- Quality: negative cases for every CHECK, the unique keys (with the slot freed after a delete), the composite FK in both directions, scope swap, archived vs deleted. The tests would fail without the change.
- Missing tests: deleted organization → project reads (R115-01).

## 9. Unverified items
- The pre-existing `database.int.spec.ts` failure is outside this PR; it needs a lead-path ticket to make the migration count dynamic.

---

## Review round 2 - 2026-12-05
- Previous reviewed SHA: 6c0d95d6511e71f07d4f0cf22715ddd01c982ad4; new reviewed SHA: cd8c258838deb6aaab5f92fb974b667994bb921a; delta reviewed: `git range-diff 5b85218..6c0d95d 5b85218..cd8c258` (base unchanged, fixup autosquashed before the first push)

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R115-01 | Open (Medium) | Fixed and verified | `projects.repository.ts`: `inScope` adds `organizations.deleted_at IS NULL` and all three reads join `organizations`; test `[ADR-024 r4.3] treats every project of a deleted organization as not found`; re-run M5 integration PASS (10 files, 72 tests) |
| R115-02 | Open (Low) | Not fixed - deferred (helper belongs in lead path `apps/api/test/support/`); tracked by Dulmina03 for a follow-up ticket | - |

- New findings: none (the delta only touches `projects.repository.ts` and adds one test; the table and migration commit is unchanged in the range-diff)
- Decision: **PASS WITH WARNINGS** - all ACs Met and verified; only Low R115-02 remains, owner Dulmina03.
