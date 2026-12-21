# Claude Review - #150 change roles, remove and leave

## 1. Phase and reviewed revision
- Handoff: docs/reviews/150/handoff.md
- Module / developer / tool: M5 (with the M3 hook) / Fazreen Fathima / Claude Code
- Review range: d03b97155cec5e5f6fe9a91cc87e772c7f29d65a...1b14cf89875e70913c9c6d86f5705f3dd25a57e4 (branch 150-change-roles-and-remove-members, PR https://github.com/intelli-collective/ChainOps/pull/514, draft)
- Revision check: base, head, 36 changed files and commit hygiene match. One verification claim does not (R150-01).
- Reviewer: Claude (claude-sonnet-5-5), 2026-12-21
- Skills applied: code-review + security-deployment-review (surfaces B, J, K) + documentation-consistency

## 2. Overall decision
**FAIL** - the required CI `lint` check is red on a file in this diff; the handoff attributes the lint failure to a file outside it. No Critical or High authorization or tenant-scoping defect was found.
Blocking items: R150-01

## 3. Critical findings
None.

## 4. High findings
### R150-01 Required CI `lint` check fails on a file in this PR
- File: apps/api/src/modules/m5-platform/public/membership-commands.int.spec.ts:4
- Evidence: `gh pr checks 514` shows `lint fail`; the job log reports Prettier on this file only. `prettier --check` on the changed files reproduces it. Lines 4-5 are two hand-merged type imports (`import type { m5} from ...`). Handoff section 7 says root Prettier flags only `apps/web/next-env.d.ts`, "not in this diff".
- Impact: the PR can't merge (DoD A10), and the handoff's lint record is wrong.
- Recommended fix: merge the two imports, run `pnpm exec prettier --write` on the file, push, and correct the handoff.
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R150-02 | Medium | apps/api/src/modules/m5-platform/application/create-project.service.ts:124-158 | `project.create` is checked, then GitHub reads run, then the transaction inserts the creator as PM without re-reading the organization membership. A removal or demotion that commits during those calls (not only one that overlaps the transaction, as handoff section 8 says) still ends with the project, the first run and a PM row for the removed person. They get no page access (K3), but they count as a PM in the sole-PM check, receive project notifications (notification.service.ts:95 reads project members only) and are PM again if re-invited. The file is unchanged; this ticket makes it reachable. | In the create transaction, lock the creator's `organization_members` row `FOR SHARE` (conflicts with removal's `FOR UPDATE`), refuse unless it is still Owner or Admin, and add a test. If deferred, record an owner-accepted follow-up. | CONFIRMED (code trace; not reproduced by a test) | Open |
| R150-03 | Low | apps/api/src/modules/m5-platform/application/membership.service.ts:54, 88, 118, 138, 171 | The actor's permission is checked in its own transaction and not re-read in the write transaction, which locks only the target. A concurrent removal or demotion of the actor does not stop the command: two Admins can remove each other, and an Admin being removed can still promote someone. M4 re-checks `can()` after its lock (decide-approval.service.ts:170, 206). | Re-check `can()` inside the transaction after the locks, with the actor's membership row locked `FOR SHARE`. Take actor and target rows in user-ID order to avoid a deadlock. | CONFIRMED (code trace) | Open |
| R150-04 | Medium | apps/api/test/support/m5/demo-seed.ts; apps/api/test/support/m3/demo-alert-rules.ts:38 | Test step 3 can't be run by a non-author. There is no approver-list screen (#151), the seed adds no approver, the seeded rule uses default recipients, and no screen shows a rule's recipients. DoD A19/A21. | Seed an approver and a named recipient and say how to observe them, or have the lead defer step 3 to #151 explicitly (partial delivery). | CONFIRMED | Open |
| R150-05 | Low | apps/web/src/features/m5-platform/people/members.ts:106 | A sole PM still gets an enabled Leave or Remove that fails after confirming. Error-Codes section 3.1 (`SOLE_PM`) says disable with the reason. The message "Assign another PM first" also can't be followed until #168. | Return a sole-PM flag or reason from the list and disable with it, or record the deviation with #168. | CONFIRMED | Open |
| R150-06 | Low | apps/api/src/modules/m3-monitoring/infra/alert-recipients.repository.ts:36-50 | A rule left without named recipients is permanently switched to default recipients (PMs and Developers), with no `m3.alert_rule.changed` event and no version bump. This widens the audience. | M3 owner confirms or rejects the fallback and whether it needs an audit event. | POSSIBLE (needs the M3 decision) | Open |
| R150-07 | Low | apps/web/src/features/m5-platform/people/members.ts:122 | For a Member, other people's Projects cell shows a dash when they only share no project with the viewer, which reads as "no projects". | Label the column or cell as limited to shared projects for Members. | CONFIRMED | Open |
| R150-08 | Low | apps/web/src/features/m5-platform/people/members-section.tsx:138-147 | After the viewer is removed elsewhere, the next list request shows "Members could not be loaded. Try again shortly." and drops the problem detail and correlation ID (API-23). | Show `ActionError`/`ErrorDisplay` for a problem response so a 404 reads as no access. | CONFIRMED (code trace) | Open |

Owners: R150-02 to -05, -07, -08: Fazreen (M5); R150-06: M3 owner.

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| Change a role; rights change | Met | Met | `[AC-M5.5.F03-15]` re-run PASS; web DOM spec |
| Removed signed-in member refused on next click | Met | Met | `[AC-M5.5.F03-17]` re-run PASS |
| Gone from approver list and alert recipients | Met (tests only) | Met by tests; not runnable as a user step (R150-04) | `[AC-M5.5.F03-17]` with the real M3 hook |
| Last Owner can't leave (BR-024) | Met | Met | `[AC-M5.5.F03-04]`, `-18`; Leave disabled in web spec |
| [#150] Access lost immediately | Met | Met for new requests; see R150-02, -03 for in-flight ones | live role reads |
| [#218] Contract suite passes | Met | Met | member-hooks.int.spec.ts stand-in and real, re-run PASS |
| ADR-027 r4.2-4.4, r4.9 (cleanup, role change, audit) | - | Met | membership.service.ts; event names and details match Jobs-and-Events 32, 43-45 |

Not counted as requirements: ADR-027 r4.6 (PROPOSED: invitations sent by a removed person stay valid); Figma sorting, status filter and page size.

## 7. Security observations
- B1-B3, B7: every new route has `@Requires`; services call `can()`. B7 intent is weakened by R150-02.
- B2: the organization comes from the slug through the caller's membership; target reads and writes are scoped by organization, or by organization and project. No cross-tenant path found.
- Owner rules are re-checked on the locked membership row. PM counts are read in statements after the project locks.
- Lock order: organization member row, project rows in ID order, approver and member rows, M3 rule rows. The M3 paths take the project `FOR SHARE` before a rule lock, so no cycle was found (by reading). M4 decisions re-check after the project lock, so a removed approver's concurrent decision is refused.
- Members list: a Member sees names, e-mails, roles and only shared projects, consistent with `org.view`. No password or backoff columns are selected.
- Observations, not findings: `removeProjectMember`/`changeProjectRole` overwrite `ctx.projectId` with the input, which bypasses the ADR-020 r7.2 mismatch check (no route yet, check at #168); `lockProjectInTx` does not filter deleted organizations (no org delete yet); #151's `setRunApprovers` must take the same project lock.
- J: no secret-like strings added.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `vitest run --project integration membership-commands members.int member-hooks` | PASS (within 890) | PASS, 3 files, 42 tests |
| People web specs (`people`, `members`) | PASS | PASS, 14 tests |
| People web specs (`people-screens`, `members-dom`) | PASS | PASS, 13 tests |
| `prettier --check` on changed files (generated excluded) | - | FAIL (R150-01) |
| `pnpm lint` | FAIL (other file) | CI FAIL (R150-01) |
| `pnpm typecheck`, unit, integration, e2e | PASS / full suite NOT RUN | not re-run; CI PASS on PR 514 (typecheck, test-unit, test-integration, e2e, build) |

- Coverage and quality: not collected. Denial, Owner, sole-PM, archived, rollback and repeat-removal cases are covered. The concurrency test covers two PMs leaving only.
- Missing tests: `set-role` on a user who is not a member (404); remove with another organization's user ID (no effect); removal against a concurrent project creation (R150-02).

## 9. Unverified items
- Live browser screen check and Figma frames 6290:39997, 6801:23040, 6801:23078: not repeated.
- Non-author run of the test steps (DoD A19): not done.
- R150-02, R150-03 and the deadlock analysis: by code reading, not by a concurrency test. Assumes the default READ COMMITTED isolation.
- Possible brief "Organization not found" on the People page between leaving and navigation (member-dialogs.tsx:155-162): would need a slow-navigation browser check.
- Local full API suite: not run by this review.

Decisions needed: M3 owner (R150-06); lead (defer test step 3, R150-04).

## Review round 2

- New reviewed commit: 36705c47d632e2027b616656e12ab29ad0863a24 (base 2488d3cb054e1faceb3f7e617da18dd5a03d6845; previous 1b14cf89875e70913c9c6d86f5705f3dd25a57e4)
- Revision check: SHA and merge base match the handoff's "Fix round 1"; only the handoff and review docs follow the reviewed SHA; 3 commits with `Refs #150`, no AI co-author trailer. `range-diff`: the M3 commit is unchanged, the M5 and web commits changed.
- Reviewer: Claude (claude-sonnet-5-5), 2026-12-22. **Not independent:** run in the same session that wrote the fixes. A human reviewer should read the lock and re-check code (R150-02, -03).

### Decision: PASS WITH WARNINGS
No open Critical or High finding. Warnings: R150-04 (lead), R150-06 (M3 owner), R150-09 (M5).

### Findings
| ID | Outcome | Evidence |
|---|---|---|
| R150-01 | Fixed and verified | CI `lint` passes on PR 514 |
| R150-02 | Fixed and verified | Creator row locked `FOR SHARE`, then `project.create` asserted again before the insert; `[AC-M5.5.F03-24]` and `projects.int` re-run PASS. No two-connection test |
| R150-03 | Fixed and verified | `holdActorInTx` takes organization rows in user-ID order, then `can()` runs again; project roles are held by the project row lock; `leaveOrganization` re-checks the actor's own locked row. `-21`, `-22`, `-25` re-run PASS; no lock cycle found (by reading) |
| R150-04 | Partially fixed (owner: lead) | By code, the demo PM can name the demo developer on the demo rule through the #290 screens; not run by hand. The approver list still has no screen until #151: the lead should move that check there |
| R150-05 | Fixed and verified | `solePm` in the list; Remove and Leave disabled with the reason; `-12` and the People specs PASS |
| R150-06 | Not fixed (owner: M3) | Code unchanged; needs the M3 owner's decision |
| R150-07 | Fixed and verified | "Shared projects" for a Member; DOM spec PASS |
| R150-08 | Fixed and verified | Problem responses use `ErrorDisplay`; DOM spec PASS |

### New findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Owner |
|---|---|---|---|---|---|---|
| R150-09 | Low | application/membership.service.ts, application/create-project.service.ts | The second `can()` / `assertCan()` takes a second pool connection while the transaction holds one. With as many concurrent commands as the pool size, they wait and fail after the 10 s connection timeout. M4's decision service uses the same pattern. | Accept, or later give the permission service a transaction-aware check (contract change, lead) | POSSIBLE (not load-tested) | Fazreen |

### Verification
| Command | Result |
|---|---|
| `vitest run membership-commands members.int member-hooks create-project projects.int` | PASS, 6 files, 78 tests |
| People web specs (`members`, `people`; `members-dom`, `people-screens`) | PASS, 15 and 15 tests |
| `gh pr checks 514` | all 14 checks PASS |

### Unverified
- Non-author run of the test steps (DoD A19).
- Browser and Figma check after the fixes, including the alert-recipient steps.
- R150-02 and -09 under real concurrency.
