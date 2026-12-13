# Claude Review - #149 sign out from the profile menu (C-02)

## 1. Phase and reviewed revision
- Handoff: none. Not written for this ticket (size S, no security path: ASSUMPTION, root AGENTS.md §9 asks for one only on M/L, lead-path and security tickets). The review used the ticket's "How to test" and original acceptance lines.
- Module / developer / tool: M5 / Fazreen Fathima / Claude Code (author session)
- Review range: 2f240aec5aff9d973b442acb115ac140323b904f...1c100f1055d66e61ff6d5a9e17224f4836f7c7d8 (branch 149-sign-out-profile-menu, PR https://github.com/intelli-collective/ChainOps/pull/451, draft)
- Revision check: no handoff to compare. `git merge-base origin/main HEAD` = 2f240ae (the base above). Changed files (12) are all under `apps/web/`; no API, contract, migration or lead-path file.
- Reviewer: Claude (Sonnet 5.5), 2026-12-13. **Not an independent review**: the same agent session wrote the code. Treat it as a structured self-review; the module owner's approval and the non-author test run are still required.
- Skills applied: code-review, documentation-consistency (phase mode, against the ticket, Figma and Definition-of-Done §A). security-deployment-review not applied: no auth, permission, session or cookie code changed (the sign-out and `me` routes are untouched).

## 2. Overall decision
**FAIL** - no Critical or High code defect was found, but two acceptance criteria are Not met / Not verified on the running app (Figma match; the three "How to test" steps), and the skill's rules make that a FAIL until they are checked.
Blocking items: R149-01 (Figma deviation needs an owner decision and a visual check); ticket steps run in the real app (section 6).

## 3. Critical findings
None.

## 4. High findings
None.

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R149-01 | Medium | apps/web/src/shell/profile-menu.tsx:78-110 | The Figma popup (6290:44560) has an image avatar, "My Profile", "Account Settings" and the organization name as subtitle. The code has initials, Sign out only, and the e-mail as subtitle. The ticket AC is "Match Figma Account frame". The PR body lists these as ASSUMPTION/OPEN, but no owner has accepted them and no side-by-side check was made. | Owner decides: accept the deviations (record name and date), or add the two links (to `links.account()`; #430 builds the page) and compare against the frame in a browser. | CONFIRMED | Open - owner M5 |
| R149-02 | Low | apps/web/src/shell/profile-menu.tsx:80-106 | `role="menu"` contains a plain identity `<div>` and a `<p role="alert">`. ARIA allows only menuitems, groups and separators inside a menu, so a checker such as axe will flag it. | Put the identity block and the error outside the `role="menu"` element, or give them `role="group"`/`presentation`. | CONFIRMED (by reading; no a11y tool run) | Open - developer |
| R149-03 | Low | apps/web/src/shell/profile-menu.tsx:37-53 | The menu closes on Escape and outside pointer-down, but not when focus leaves it with Tab. A keyboard user tabs away and the popup stays open over the sidebar. | Close on `focusout` when the new focus target is outside `root`. | CONFIRMED | Open - developer |
| R149-04 | Low | apps/web/src/shell/profile-menu.tsx:40-42 | In the mobile drawer the sidebar sits inside a modal `<dialog>`. Escape is handled with `close(true)` but without `event.preventDefault()`, so the browser's own Escape handling probably also closes the drawer. jsdom does not model this, so no test covers it. | Call `event.preventDefault()` in the Escape handler when the menu is open; check in a narrow browser window. | POSSIBLE (confirm in a browser at width < 768 px) | Open - developer |
| R149-05 | Low | PR #451 body | The PR says `[#91] drift check detects edited output without overwriting it` fails on clean `main`. That is true only on this Windows machine; CI `test-unit` passes on the PR. The text could mislead a reviewer into ignoring a real failure. | Edit the PR text: "fails locally on Windows only; CI green". | CONFIRMED (`gh pr checks 451`) | Open - developer |
| R149-06 | Low | apps/web/src/shell/profile-menu.tsx:56-62 | The desktop sidebar and the mobile drawer both render `ProfileMenu`, so two `pageshow` listeners exist and a restored page calls `reload()` twice. Harmless (the second call is a no-op on a reloading page); noted for completeness. | None needed; optionally move the listener to the shell. | POSSIBLE | Accepted risk pending owner |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| Visible result: the profile menu has Sign out, and it ends my session | none | Met in code; **Not verified** in the running app | Menu calls `POST /auth/sign-out` then `/sign-in` (`profile.ts` `performSignOut`, `[AC-#149-02]`); the API deletes the session row (`sign-in.int.spec.ts:177`, CI `test-integration` green). Not run in a browser. |
| How to test 1: sign in, open the profile menu, sign out | none | **Not verified** | jsdom click-through only (`profile-menu.spec.mjs`). DoD A19 needs a non-author run. |
| How to test 2: press Back, no protected data shown | none | **Not verified** | Only the bfcache branch is tested (`[AC-#149-08]`, `pageshow` persisted → reload). The normal Back path depends on each screen refetching and the API client redirecting on 401 (`apps/web/src/lib/api/client.ts`); not exercised. |
| How to test 3: stop the API and try again, an error is shown | none | Met in jsdom; **Not verified** live | `[AC-#149-03]` network `TypeError` → "Couldn't sign out…", user stays, no navigation. |
| [#149] Match Figma Account frame | none | **Not met / Not verified** | See R149-01; no visual comparison made. |
| DoD A20: real API, no mock data | none | Met | `useMe` and `signOut` use `#api/client`; no hard-coded names. |
| DoD A21: seed data for the ticket's steps | none | Met (none needed) | Steps use the #193 demo users. |
| DoD A10: lint, typecheck, test, test:int green | none | Met in CI | All 14 checks pass on `1c100f1` (`gh pr checks 451`). |
| DoD A13/A15: assumptions labelled, PR body per template | none | Met, one inaccuracy | R149-05. |
Not counted as requirements (proposals or open questions): "from the header" wording in the ticket Outcome (Figma shows the sidebar footer; decided in the PR as ASSUMPTION); "My Profile" and "Account Settings" (#430 scope).

## 7. Security observations
No security surface touched: no route, guard, cookie, session, CSRF, password or token code changed. Checked invariants:
- The browser client stays same-origin with cookies (`client.ts` unchanged); sign-out sends no body and no secret.
- `parseMe` keeps only `fullName` and `email`; nothing else from `/auth/me` reaches the UI or the query cache.
- No secret, token, RPC URL or real e-mail in code or tests (test e-mail is `alex@example.test`).
- Sign-out failure keeps the user signed in and says so; the user is never shown as signed out while the cookie still works.
- Display only: the menu makes no access decision (R2 not affected).

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `node --import ./src/components/register-test-modules.mjs --test` on `profile.spec.mjs` and `profile-menu.spec.mjs` | none (PR body: 6 + 8 pass) | PASS (14 tests, 0 fail) |
| `pnpm lint`, `pnpm typecheck` (apps/web) | PR body: pass | CI `lint` and `typecheck` PASS; not re-run locally by the reviewer |
| `pnpm test` (apps/web) | PR body: one existing failure on `main` | CI `test-unit` PASS; locally `[#91] drift check…` fails (Windows only, also on clean `main`) |
| `pnpm test:int` | not stated | CI `test-integration` PASS (API untouched) |
- Coverage and quality: the rules (`initials`, `parseMe`, `performSignOut`) and the menu behaviour (open, Escape and focus return, success, double click, server error, network error, no profile yet, bfcache reload) have tests whose names start with an AC ID (TST-02). The double-click test would also pass on the `disabled` attribute alone, which is the intended guard. All run in jsdom against a stubbed API client.
- Missing tests: Tab-out closing (R149-03), Escape inside the drawer (R149-04), an accessibility check of the menu (R149-02), any browser-level test of sign-out then Back (e2e `test:e2e` not extended).

## 9. Unverified items
- Visible match with Figma 6290:44560 and the trigger position in 6290:40484: verify by opening the app at desktop and mobile widths next to the frames.
- The three "How to test" steps in a real browser against the compose stack with the #193 demo users, by someone other than the author (DoD A19); record commit, name and date on the PR.
- Back button after sign-out on a page that is not restored from the bfcache: verify in Chrome and Firefox.
- Escape inside the mobile drawer (R149-04).

---

## Review round 2 - 2026-12-13
- Previous reviewed SHA: 1c100f1055d66e61ff6d5a9e17224f4836f7c7d8; new reviewed SHA: 680bb503eca159fac1e3a935651240588067cfbb; delta reviewed: 1c100f1..680bb50 (`apps/web/src/shell/profile-menu.tsx`, `profile-menu.spec.mjs`). The fix is a `fixup!` commit: after autosquash the SHAs change, so a later round must use `git range-diff`.
- Same caveat as round 1: written by the author's agent session, not an independent review.

| ID | Previous status | Outcome (Fixed and verified / Partially fixed / Not fixed / Accepted by <owner, date>) | Evidence |
|---|---|---|---|
| R149-01 | Open - owner M5 | Not fixed (owner decision, no code change) | Figma deviations still in place; PR body lists them. |
| R149-02 | Open - developer | Fixed and verified | `role="menu"` now wraps only the Sign out item; identity and error are siblings. `[AC-#149-09]` fails before the fix, passes after. |
| R149-03 | Open - developer | Fixed and verified | `onBlur` on the container closes the menu when focus moves outside it; `[AC-#149-10]` fails without the change (checked by stashing the component), passes with it. A null focus target keeps it open by design. |
| R149-04 | Open - developer | Partially fixed | `preventDefault()` runs only while the menu is open; `[AC-#149-11]` proves the event is cancelled only then. Behaviour inside the real mobile drawer is still not checked in a browser. |
| R149-05 | Open - developer | Fixed and verified | PR #451 body now says the `[#91]` failure is local to Windows and CI is green. |
| R149-06 | Accepted risk pending owner | Not fixed (no change planned) | Two `pageshow` listeners remain; harmless. |

- Re-run by reviewer: `profile.spec.mjs` + `profile-menu.spec.mjs` PASS (17 tests); other web specs PASS (96 in the register-modules group, 9 in the shell group); `pnpm lint` and `pnpm typecheck` PASS locally. CI for `680bb50` not yet seen.
- New findings: none.
- Decision: **FAIL** - unchanged. No code defect is open above Low, but R149-01 needs the owner's decision and the ticket's "How to test" steps and the Figma comparison are still Not verified in the running app (section 6, section 9).

---

## Review round 3 - 2026-12-13
- Reviewed SHA: unchanged (680bb503eca159fac1e3a935651240588067cfbb); this round records an owner decision only, no code delta.

| ID | Previous status | Outcome (Fixed and verified / Partially fixed / Not fixed / Accepted by <owner, date>) | Evidence |
|---|---|---|---|
| R149-01 | Open - owner M5 | Accepted by Fazreen Fathima (M5 owner), 2026-12-13 | Deviations accepted as they are: initials instead of an image avatar, the e-mail as subtitle instead of the organization name, and no "My Profile" / "Account Settings" items until the account page exists (#430). The decision is recorded in PR #451. |

- Effect on the acceptance criterion "Match Figma Account frame": the three deviations above are no longer counted against it. It stays **Not verified** until someone compares the running menu with frames 6290:44560 and 6290:40484 at desktop and mobile widths.
- New findings: none.
- Decision: **FAIL** - unchanged, for one reason only: the ticket's three "How to test" steps, the Figma comparison and the mobile Escape check (R149-04) have not been run in the real app by someone other than the author (DoD A19). No code finding above Low is open. Expected next outcome once that run is recorded and R149-04 is confirmed: PASS WITH WARNINGS.

---

## Review round 4 - 2026-12-13
- Previous reviewed SHA: 680bb503eca159fac1e3a935651240588067cfbb (+ d3e7587, d118902 docs); new reviewed SHA: b3f66b2 (code unchanged since the old head bbf9d99dcd55b3011c872391dcff6733d1ea93b2, which this round also covers).
- Delta reviewed: `680bb50..bbf9d99` (Trishan Fernando's fix `bbf9d99`: `profile.ts`, `profile.spec.mjs`, `apps/web/package.json`), then the history rewrite. Before this round the branch was squashed (the `fixup!` commit folded into the feature commit, the merge-from-main commit dropped) and replayed on `origin/main` (6afc260); the old SHAs 1c100f1, 680bb50, d3e7587, d118902, bbf9d99 became 0ad42e9, 70f315a, 953ef50, b3f66b2. A rebase I did locally and the one that reached the remote have identical content (`git diff` empty), so the code reviewed here is the code on the branch. The only conflict was the web `test` script in `apps/web/package.json` (main's version plus the two profile specs). `bbf9d99` also re-added the specs to that script; the squashed `b3f66b2` does not need to.
- Same caveat as earlier rounds: written by the author's agent session, not an independent review. The tester's record is on PR #451 (Trishan Fernando, commit `bbf9d99d`, 2026-12-13).

| ID | Previous status | Outcome (Fixed and verified / Partially fixed / Not fixed / Accepted by <owner, date>) | Evidence |
|---|---|---|---|
| R149-01 | Accepted by Fazreen Fathima, 2026-12-13 | Accepted (unchanged) | Round 3. |
| R149-02 | Fixed and verified | Fixed and verified (unchanged) | Round 2. |
| R149-03 | Fixed and verified | Fixed and verified (unchanged) | Round 2. |
| R149-04 | Partially fixed | Fixed and verified | Tester record: "Mobile drawer: Escape closes only the profile menu: Pass" (Chrome, Linux). |
| R149-05 | Fixed and verified | Fixed and verified (unchanged) | PR body. |
| R149-06 | Accepted risk pending owner | Open - owner M5 (harmless, no change planned) | Two `pageshow` listeners. |

- Review of `bbf9d99`: correct. `performSignOut` now treats any error body without a string `code` and `detail` as "no readable answer", so the plain-text 500 from the web proxy (API stopped) shows the sign-out message instead of an empty one. `[AC-#149-03]` covers a string, an empty string, `undefined`, `{}` and a body with `detail` only. It is the defect my own tests missed: they only threw well-formed Problem Details. The `apps/web/package.json` change keeps both profile specs in the `test` script.

### New findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R149-07 | Low | apps/web/src/shell/profile-menu.tsx:56-62 | Tester note: in the first run, Back after sign-out showed the signed-in page until a hard refresh; it passed on retest with no code change and the cause was not found. The reload on `pageshow` (persisted) is the only guard, and it does not cover a page served from the HTTP cache. Risk is limited: sign-out deletes the session on the server, so the stale page cannot load new data. | Open a follow-up issue to reproduce it (Chrome, Back immediately after sign-out, with devtools "Disable cache" off); consider `Cache-Control: no-store` on authenticated pages, a platform decision (`next.config.ts`). | POSSIBLE | Open - owner M5, not blocking |
| R149-08 | Medium | PR #451 test record | DoD A19 asks for a non-author run. The tester wrote the step 3 fix and retested it themself; they asked the owner to decide. Step 3 after the fix is therefore not independently verified. | A second person (for example one of the requested reviewers) repeats step 3 only: stop the API, click Sign out, see the error, start the API, sign out; post the result on the PR. Or the owner or lead accepts and records name and date. | CONFIRMED | Open - owner M5 / lead |

- Re-run by reviewer, in a separate worktree at the rebased head: `pnpm lint` and `pnpm typecheck` (apps/web) PASS; web `test` script second group PASS (112 tests); first group has one failure, `[#91] drift check detects edited output without overwriting it`, which also fails on clean `main` locally (Windows) and passes in CI. CI for the rebased head not yet seen.
- Decision: **PASS WITH WARNINGS** - every acceptance criterion is Met per the tester's record and no Critical or High finding is open. Warnings: R149-08 (Medium, step 3 not independently verified; this does not waive the DoD A19 requirement, it needs a second tester or an owner/lead acceptance) and R149-06, R149-07 (Low).
