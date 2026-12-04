# Claude Review - #76 docs(platform): record SP-06 Drizzle parallel migrations result

## 1. Phase and reviewed revision
- Handoff: docs/reviews/76/handoff.md
- Module / developer / tool: platform / trishan-dev / Claude Code (Claude Sonnet 5.5)
- Review range: 41283001b11d2ab29e35768872467081e208e885...14ec054ef220d6959a27a4db6639f9efe2e88cad (branch 76-drizzle-parallel-migrations-spike, PR https://github.com/intelli-collective/ChainOps/pull/311)
- Revision check: handoff matches the code (merge base, one added file; later commits touch only the handoff)
- Reviewer: Claude (Claude Sonnet 5.5), 2026-12-04
- Skills applied: code-review + documentation-consistency

## 2. Overall decision
**PASS WITH WARNINGS** - both acceptance criteria are met and the spike's FAIL verdict reproduces; two Low follow-ups and some unverified items remain.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R76-01 | Low | docs/predev/07-Development-Plan/Spike-Results/SP-06.md:63 | The only ADR follow-up named is rule 5.2. ADR-004 "Verification" also says the second PR "fails `drizzle-kit check` until it is rebased and regenerated"; the result shows git conflicts first and `check` passes on a hand merge (rows 3, 3a). | Include that Verification line, and rule 6 (journal order step), in the follow-up amendment. Owner: lead. | CONFIRMED | Open |
| R76-02 | Low | docs/predev/07-Development-Plan/Spike-Results/SP-06.md:27 | The accepted `migration` label is not tracked where labels are made: #89 scope lists only `lead-review` and has no comment. It is mentioned only in a comment on #118. | Add a comment or scope line on #89. Owner: lead. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| All SP-06 pass criteria recorded | Met | Met | SP-06.md "Results" covers Spikes.md steps 1-6; the verdict FAIL matches the "Fail" line (stale migration passes CI), and "What changes" follows "If it fails" |
| Exact regenerate commands written for CLAUDE.md | Partially met | Met | The ticket asks for the commands and limits the PR to the result note. Run as written in a throwaway `apps/api` layout, with `drizzle-kit generate` in place of `pnpm db:generate`: rebase completed, `0002_m4_*` created, check and "No schema changes" passed, applied on an empty database. Wrapper and real paths: see section 9 |
| ADR-004 r5-r6, DB-29..32 | - | Consistent, except R76-01 | The folded commit differs from r5.2; the note says so and marks the amendment as a follow-up |

Not counted as requirements (proposals or open questions): the journal order snippet (prototype for #118); the ADR-004 r5.2 amendment (not yet written).

## 7. Security observations
No security surface touched: the diff adds one Markdown file. No secrets found in it.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| drizzle-kit 0.31.11 check / generate / migrate on PostgreSQL 18: stale hand repair | PASS | PASS: check exit 0 with the skip warning, "No schema changes", empty database gets all 3; a database with the newer one stays at 2 rows and the table is missing |
| Same: hand-merged conflict (row 3a) | PASS | PASS: check exit 0 with warning; generate writes a new migration and exits successfully |
| Regenerate command sequence | PASS | PASS (see section 6) |
| Journal order prototype, 4 inputs | PASS | PASS: stale 1, regenerated 0, unchanged main 0, not rebased 1; snippet taken verbatim from the note |
| Row 3b (same parent snapshot collision) | PASS | not re-run |
| pnpm lint, pnpm typecheck | PASS | not re-run (docs only) |

- Coverage and the quality of the tests: no code change; the experiments cover the High-risk claim.
- Missing tests: a branch with a `--custom` migration (declared NOT TESTED in the note).
- `docs/predev/08-Review/scripts/consistency.py` was run; only the tail of its output was inspected.

## 9. Unverified items
- `pnpm db:generate` and the real `apps/api` paths: verify in #87.
- The journal order step inside a real CI job, including a base without a journal: verify in #118.
- Migrate as the migrator role (the spike and this re-run used the superuser): verify in #87.
- No CI checks are reported on PR #311.
- "DECIDED by the lead, 4 Dec 2026" rests on the note and the #118 comment; the lead confirms by approving the PR.
