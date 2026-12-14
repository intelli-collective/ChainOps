# Claude Review - #147 project audit log screen

## 1. Phase and reviewed revision
- Handoff: docs/reviews/147/handoff.md
- Module / developer / tool: M5 / Fazreen / Claude Code
- Review range: 5672734...1393bb7 (branch 147-project-audit-log-screen, PR https://github.com/intelli-collective/ChainOps/pull/460)
- Revision check: handoff matches the code
- Reviewer: Claude (Claude Sonnet 5.5), 2026-12-14
- Skills applied: code-review + security-deployment-review (B, J) + documentation-consistency
- **Independence:** this review was done in the same session that wrote the code. It does not count as an independent review.

## 2. Overall decision
**FAIL** - the screen does not match the Figma frame, and the approval entries in test step 1 cannot be produced yet.
Blocking items: R147-01, R147-02

## 3. Critical findings
None

## 4. High findings
### R147-01 Screen does not match Figma `6290:41726`
- File: apps/web/src/features/m5-platform/audit/audit-screen.tsx:71
- Evidence (frame vs screen):
  - Breadcrumb and title: "Operate > Audit Trail" vs "Manage > Audit log"; different subtitle.
  - Columns: Time (UTC), Actor, Event, Resource, Project, View vs Date & time, Who, Action, Resource.
  - Resource: names ("Escrow v1.4", "Run #128") vs type plus ID fragment.
  - Footer: visible/total count, results per page, first/last vs previous/next only.
  - The frame has an event detail drawer with a technical payload and sortable headers; the screen has neither.
  - The frame has search and filters. Those belong to P-55 and are not counted here.
- Impact: original acceptance line "[#147] Match the Figma Audit frame" is not met.
- Recommended fix: match title, breadcrumb, subtitle, column names and View link in this PR. The module owner decides where the drawer, names, totals and page size go. The frame's own breadcrumb ("Operate") differs from its sidebar group ("Manage"), so raise that as a design note.
- Status: CONFIRMED - Open

### R147-02 "Approval and deployment entries are listed" is not verifiable
- File: apps/api/src/modules/m5-platform/http/audit.int.spec.ts (rows are inserted directly)
- Evidence: no code on `main` writes `m4.run.approved` or `m4.run.rejected`; #208 (approve or reject a run) is open. The only deployment writer is `m2.deployment.requested`.
- Impact: test step 1 cannot be run end to end by a non-author.
- Recommended fix: none in this PR. Run step 1 after #208 lands, or the lead accepts a deployment-only check for now.
- Status: CONFIRMED - Open (external dependency)

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R147-03 | Medium | apps/web/src/features/m5-platform/audit/audit.ts:117 | The label uses the first 8 characters of a UUIDv7, which are timestamp bits. Resources of one type created within about 65 s get the same label. | Use the last 8 characters, or a real name. | CONFIRMED | Open |
| R147-04 | Medium | apps/web/src/features/m5-platform/audit/audit.ts:142 | Run entries have no link, so approvals cannot be followed to their run (FR-M5-083). | Return the run number for run resources through M1's run reads. | CONFIRMED | Open |
| R147-05 | Low | apps/web/src/features/m5-platform/audit/audit-screen.tsx:65 | If page 2 or later fails to load, only "Try again" shows; there is no way back to page 1. | Keep the Previous control in the error state. | CONFIRMED | Open |
| R147-06 | Low | apps/web/src/shell/feature-availability.ts:15 | The Audit sidebar item shows to Developers, who land on the forbidden state. ADR-027 r5.1 says hide what a role can never do. | Gate the item on `audit.view` when the shell filters by permission. | POSSIBLE - confirm r5 covers navigation | Open |
| R147-07 | Low | apps/api/src/modules/m5-platform/http/audit.int.spec.ts | Test names use AC IDs that the requirements do not number, and tag the read screen as M5.8.F01 (recording) rather than F02. | Retag to M5.8.F02 and name #147. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Lists who did what and when | Met | Met | int and web specs |
| Approval and deployment entries listed | Not verified | Not verified | R147-02 |
| A developer is refused | Met | Met | int spec, 403 |
| Match the Figma Audit frame | Not met | Not met | R147-01 |
| Forbidden state without permission | Met | Met | web spec |
| FR-M5-083 link to related resources | not listed | Not met for runs | R147-04 |
| FR-M5-084 reading restricted by role | not listed | Met | int spec: Owner, PM, Developer, other PM, outsider |

Not counted as requirements (proposals or open questions): FR-M5-082 search and filters (P-55).

## 7. Security observations
- B: `assertCan("audit.view")` runs before any read (audit-log.service.ts). The organization comes from the session and route. The query is scoped to organization and project, and so is the cursor subquery, so another tenant's event ID returns an empty page. Queries are parameterised.
- J: `details` is never returned. Only actor display names are exposed, not e-mail addresses. No secrets in code or fixtures.
- No finding.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| audit + cleanup int specs | PASS | PASS (16/16) |
| api unit | 1 failed (M1, from `main`) | same run |
| web tests | 1 failed (`[#91]`) | same run |
| api `test:int`, full | NOT RUN | not finished when written |
| CI on the old head 8eb9eb1 | - | `test-integration` FAIL (fixed by 1393bb7), 13 others PASS |

- Coverage and quality: roles, tenant isolation, paging, validation and archived projects are covered against real PostgreSQL. The acceptance rows are inserted by the test, not produced by the real writers.
- Missing tests: two events with the same timestamp across a page boundary; distinct labels for resources with close IDs.

## 9. Unverified items
- The full integration suite on 1393bb7: CI after the push.
- The screen in a running browser against the stack.
- The non-author run of the ticket's test steps (DoD A19).

---

## Review round 2 - 2026-12-14

- Previous reviewed SHA: 1393bb7; new reviewed SHA: 108c591; delta reviewed: a150647..108c591
- Same session as the implementation, so still not an independent review.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R147-01 | Open | Partially fixed: header and columns match; the detail drawer, resource names, paging footer and sortable headers are missing | `audit-screen.tsx`, spec |
| R147-02 | Open | Not fixed: waits for #208 | - |
| R147-03 | Open | Fixed and verified | distinct-labels test |
| R147-04 | Open | Not fixed: runs show "—" in the View column | `audit.ts` |
| R147-05 | Open | Fixed and verified | later-page test |
| R147-06 | Open | Not fixed | - |
| R147-07 | Open | Not fixed; the new tests are tagged `#147` | - |

- New finding R147-08 (Low, CONFIRMED): the frame's subtitle says "across your workspace", but the page lists one project. The frame's breadcrumb also says "Operate" while its sidebar group is "Manage". Both copy the frame; raise as a design note.
- CI on a150647 (before this delta): all reported test jobs PASS, including `test-integration`. The delta changes only the web audit feature.
- Not verified: the screen in a running browser.
- Decision: **FAIL** - R147-01 and R147-02 are still open.
