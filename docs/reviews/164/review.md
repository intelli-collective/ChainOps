# Claude Review - #164 Add organization create and projects list screens

## 1. Phase and reviewed revision
- Handoff: docs/reviews/164/handoff.md
- Module / developer / tool: M5 (web) / Fazreen Fathima / Claude Code (Sonnet 5.5)
- Review range: c602dfc...4b64f5a (branch 164-org-create-projects-list, PR none)
- Revision check: handoff matches the code. Base SHA equals `git merge-base origin/main 4b64f5a`. Code after the reviewed SHA is only the handoff file. Minor: the handoff says 26 changed files, the diff has 27 (R164-05).
- Reviewer: Claude (Sonnet 5.5), 2026-12-09. Same tool and session as the author, so this is not an independent pass; a human M5 reviewer is still required (ADR-030 r10).
- Skills applied: code-review (documentation-consistency, light: Figma/AC/ADR-027 only). security-deployment-review not applied: no security surface changed.

## 2. Overall decision
**PASS WITH WARNINGS** - no Critical or High finding, both acceptance criteria are Met, but the screens have no automated render tests and the contracts change still needs the lead's recorded approval.
Blocking items: none for review. Before merge: R164-02 (lead approval).

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R164-01 | Medium | apps/web/src/features/m5-platform/orgs/orgs.spec.mjs | No automated test renders the empty state, the Owner/Admin-only create actions, the form's field-error mapping or the switcher. `orgs.spec.mjs` tests only pure functions; the handoff cites a parser test as evidence for "Empty state when no projects". | Add render tests (the `register-test-modules.mjs` loader already handles `.tsx`) for: empty state per role, hidden "New project" for `member`, slug error shown on the slug field, Create button disabled while pending. | CONFIRMED | Open (owner: M5 dev) |
| R164-02 | Medium | packages/contracts/src/links.ts:27,29 | Adds `newOrganization` and `newProject`; the ticket does not list `packages/contracts` (R4). The developer chose "ask lead", but no approval is recorded. The change is additive and `links.spec` passes. | Record the lead's approval on the PR (CODEOWNERS will request it anyway). No code change. | CONFIRMED | Open (owner: lead, Trishan) |
| R164-03 | Low | apps/web/src/features/m5-platform/orgs/create-organization-form.tsx:~100 | `ErrorDisplay` is rendered without `retryAfter`, so a 429/503 shows no wait time (lib/api README: parse `Retry-After` and pass it). | `retryAfterSeconds(error.response.headers.get("Retry-After"))` into `ErrorDisplay`. | CONFIRMED | Open |
| R164-04 | Low | apps/web/src/features/m5-platform/orgs/create-organization-form.tsx:~45 | Local "Enter an organization name/slug" errors stay until the next submit, even after the user types a value. | Clear `local[field]` in the field's `onChange`. | CONFIRMED | Open |
| R164-05 | Low | docs/reviews/164/handoff.md; PR size | Handoff says 26 files, diff has 27. The change is 1116 insertions, over the ~600-line aim (ADR-030 r9), in one web commit because the pre-commit hook typechecks the whole tree (explained in handoff section 8). | Fix the count when the handoff is next updated. Accept the size or split the PR. | CONFIRMED | Open |
| R164-06 | Low | apps/web/src/styles/README.md:160 | Still refers to the switcher fixtures that this change deletes. | Update the sentence in a docs follow-up. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Match the Figma organization and projects frames | Partially met | Met for what is in scope | Reviewer render of `/orgs/chainops-team` with a mocked API: org sidebar, heading, search, All/Active, project cards, empty state with "No projects yet" and "Create first project →". Repository/Network/Pipeline rows are M1/M2 data and were scoped out by the owner's answer; the public top bar is not part of the app shell. |
| Empty state when no projects | Met | Met | Reviewer render: Owner sees "Create first project →" once and no header button; Member sees the empty state with no create action. Not covered by an automated test (R164-01). |
| Replace the shell switcher stand-in hook with real endpoints | Met | Met | `git grep standIn` finds nothing; the switcher dialog (reviewer render) lists the org and its projects from the mocked endpoints. |
| M5.3.F01 duplicate slug refused | Partially met | Met on the web side | Server `400` with a `slug` error renders on the slug field (developer render, same code path read in `create-organization-form.tsx`). Server refusal itself is #144's test, not re-run. |
| ADR-027 r5.1 hide what a role can never do | - | Met | Reviewer render: Member sees no "+ New project" in the list view and no "Create first project" in the empty view. UX only; the API enforces `project.create`. |
Not counted as requirements (proposals or open questions): slug and team-size rules (ASSUMPTION in `org-slug.rules.ts`), project-creation visibility derived from the org `role` (handoff question 2).

## 7. Security observations
No security surface (A-K) touched: no auth, permission, session, signer, webhook, sandbox or validation change. Checked: untrusted project names and descriptions are rendered as React text (no `dangerouslySetInnerHTML`); links are built with `links.*`, which encode path segments; the API client still enforces same-origin and the 401 redirect; no secrets in the diff; no AI trailers (`git log --format=%B c602dfc..4b64f5a | grep -i co-authored` is empty). Hiding actions in the UI is display only and is not relied on for access control.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `pnpm --filter @chainops/web typecheck` | PASS | PASS |
| `eslint .` in apps/web | PASS | PASS |
| `node --test src/shell/*.spec.mjs src/features/m5-platform/orgs/*.spec.mjs` | PASS 15/15 | PASS 15/15 |
| shared web specs via `register-test-modules.mjs` | PASS 60/60 | PASS 60/60 |
| `pnpm --filter @chainops/web test` | FAIL (`tokens.spec.mjs` #91, also on `main`) | not re-run; the developer's clean-`main` check was taken as given |
| `pnpm --filter @chainops/web build` | PASS | not re-run (served the existing build for the renders) |
| `pnpm --filter @chainops/contracts test` | 472 pass, 141 fail (also on `main`) | same: 472 pass, 141 fail |
- Coverage and quality: unit tests cover parsers, slug suggestion, filtering and the role helper well, including malformed responses. The components themselves have no committed test (R164-01).
- Missing tests: render tests per R164-01; a test that `useShellContext` shows no name for an organization the caller does not belong to is covered at the pure-function level only.

## 9. Unverified items
- The Figma match was judged from screenshots, not a pixel diff.
- The create form's server-error path (slug taken) and the Back button were not exercised by the reviewer; read in code only.
- Behaviour against the real API and a real session (sign-in UI does not exist yet).
- Pre-existing failures (`tokens.spec.mjs` #91, 141 `AC-T-P-006-01`): the claim that they also fail on `main` was not re-checked by the reviewer.
