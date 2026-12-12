# Claude Review - #153 connect GitHub to an organization

## 1. Phase and reviewed revision
- Handoff: docs/reviews/153/handoff.md
- Module / developer / tool: M1 / Trishan / Claude Code (Opus 5.5)
- Review range: 7b00207ec79161eaaa22e56017eafbc85c40ac28...edebc9a54507d8760ed8c48e6d98ab4e1a555b4d (branch 153-connect-github-org, PR https://github.com/intelli-collective/ChainOps/pull/448)
- Revision check: the handoff matches the code (merge base, 31 changed files; only `handoff.md` follows the reviewed SHA). `main` is 6 commits ahead; a trial merge has no conflicts.
- Reviewer: Claude (Opus 5.5), 2026-12-13
- Skills applied: code-review + security-deployment-review + documentation-consistency

## 2. Overall decision
**PASS WITH WARNINGS** - the connect flow, permission split and screens are correct and every test claim was reproduced; one Medium and six Low findings are open.
Blocking items: none from this review. Before merge, the rules still need a full non-author test run (DoD A19) and the backup reviewer's approval, because the M1 owner is the author (ADR-030 r5).

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
Owner of all items: M1 (Trishan), unless stated.

| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R153-01 | Medium | `apps/api/src/modules/m1-pipeline/application/installation-status.service.ts:58-74` | Each load of Integrations for a connected organization, by any member, mints a new installation token just to count repositories. ADR-018 rule 4.2 says tokens for "repository picker, status checks" are cached in process memory per installation. The page also waits for three GitHub calls in a row, up to 5 s each. `repositories.service.ts` has the same gap from before this PR. | Cache in `InstallationTokenService` as rule 4.2 says and use it here, or have the lead accept a follow-up ticket. | CONFIRMED | Open |
| R153-02 | Low | `apps/api/src/modules/m1-pipeline/application/installation.service.ts:260-287` | The install page is offered only when GitHub lists no installation. A user who can already access one cannot install the App on another account from ChainOps: a single one is linked at once, or refused if another organization has it, and the choice screen lists only existing ones. No effect while the App is private to one account (`public: false`). | Record the limit next to the `public: false` ASSUMPTION, or add an "Install on another account" link when public Apps are supported. | CONFIRMED | Open |
| R153-03 | Low | `docs/predev/05-Security/Security-Decisions.md:268` | Still describes the callback as "OAuth on install". This PR amends ADR-018 rule 1.1 to authorize first, then install or choose. | Update the line in this PR (lead path). | CONFIRMED | Open |
| R153-04 | Low | `apps/api/src/modules/m1-pipeline/application/installation.service.ts:164`, `github-setup.service.ts:309`, `apps/web/src/features/m1-pipeline/github/github.ts:8` | With only the App ID and private key in `.env`, `/setup` says the App is set up, but Connect says it is not and sends the user to `/setup`. Connect also needs the slug and client ID; the callback also needs the client secret. | Say in the message that App values may be missing from `.env`. | CONFIRMED | Open |
| R153-05 | Low | `apps/web/src/features/m1-pipeline/github/integrations-screen.tsx:73-82`, `setup-screen.tsx:175-184` | `pending` is not reset after the browser leaves for GitHub. If Back restores the page from the browser's back/forward cache, the buttons stay disabled until a reload. To confirm: press Back on GitHub's authorize page in Chrome, Firefox and Safari. | Reset `pending` on `pageshow` when `event.persisted` is true. | POSSIBLE | Open |
| R153-06 | Low | `apps/web/src/features/m1-pipeline/github/integrations-screen.tsx:94` | Frame `6290:43516` shows a dot in the Connected badge. The handoff says the shared badge has none. | Owner of the shared `StatusBadge` (lead) adds the dot or accepts the difference. | CONFIRMED | Open |
| R153-07 | Low | `apps/api/src/modules/m1-pipeline/application/installation.service.ts:72-102` | `FetchGitHubOAuthClient.listInstallations` has no test; every spec replaces it with a stub. Its result decides which installation may be linked. | Add a unit test with a stubbed `fetch`, as `installation-status.spec.ts` does: mapping, empty list, error status. | CONFIRMED | Open |

## 6. Requirements compliance
"Met" here means by code and automated tests. It does not replace the non-author run.

| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| Run /setup with the shared test app | Partially met | Met | `github-dom.spec.mjs` "already set up"; PASS by Dulmina on the PR at `d7444b4`. The shared App already exists, so creating a new App is not part of this step. |
| Integrations page shows Connected | Met | Met | API and web specs re-run; Dulmina connected an organization |
| An org member without rights sees read-only | Partially met | Met | `manageUrl` and `canManage` come from `org.github.manage`; specs re-run; PASS by Dulmina |
| Remove access on GitHub: the page shows the problem | Partially met | Met | Each step is tested: GitHub 404 gives `removed` (`installation-status.spec.ts`), the API returns it (`github-installation.controller.int.spec.ts`), the screen shows the problem and Connect (`github-dom.spec.mjs`). Not yet seen on real GitHub, see section 9. |
| [#153] Match the Figma Integrations frame | Met | Met, with R153-06 | Text, order and actions in the code match both frames. Rendered page not compared, see section 9. |
| [#153] Members without rights see read-only state | Met | Met | Same evidence as the member row above |
| ADR-018 rules 1.1 to 1.5 | - | Met | `installation.service.ts:204-336` |
| ADR-018 rule 4.2 | Not listed | Not met | R153-01; not a ticket acceptance criterion |
| ADR-026 rule 11.4 | - | Met | The status read writes nothing; asserted in the integration spec |

Not counted as requirements (proposals or open questions): the 10-minute state expiry (PROPOSED), the `/setup` design (no Figma frame, Kaveesha checks it).

## 7. Security observations
The handoff left the surface letters unmapped. Checked:
- **A (sessions):** only `/api/v1/setup/*` is exempt from the 401 redirect. A 401 from the install callback still goes to sign-in.
- **B (authorization):** start and callback need `org.github.manage`; the status read needs `org.view`, which C-032 also uses. The service checks again. Another organization's connection is not returned.
- **H (GitHub App):** the state is random, stored as a hash, expires, works once, and is bound to user, session and organization. An installation ID from the browser is linked only if GitHub lists it for that user. An installation linked to another organization is refused.
- **J (secrets):** no token, key or GitHub error text is logged or returned; the user token is not stored. Redirects and links must start with `https://github.com/`. No secrets in the diff.
- **K (timeouts):** the new status calls time out after 5 s. The OAuth calls have no timeout, as before this PR.

**Decisions needed**
- Lead: ADR-018 rule 1.1 accepts any installation the GitHub user "can access". My understanding, not checked against GitHub's docs in this review, is that this includes someone with read access to one repository. That person could link the whole installation, see the names of all its granted repositories (`repositories.service.ts`), and block the real owner through rule 1.3. The check was the same before this PR. Is it acceptable when one install serves several organizations?

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `pnpm --filter @chainops/api test` | PASS, 486 | PASS, 486 |
| `vitest --project integration` (GitHub routes, installation service, app wiring) | PASS, 24 | PASS, 24 |
| `node --test` (GitHub rules) | PASS, 12 | PASS, 12 |
| `node --test` (components, GitHub, orgs, wizard, API client) | PASS, 84 | PASS, 84 |
| `pnpm typecheck`, lint, format | PASS | not re-run; CI `typecheck` and `lint` pass |
| Full integration suite, E2E | not run | not re-run; CI `test-integration` and `e2e` pass |

- Coverage and the quality of the tests: good. Forged, reused, wrong-session and wrong-user states, denied roles, and removed, suspended and unknown access are all covered. GitHub is stubbed everywhere.
- Missing tests: R153-07.

## 9. Unverified items
- **Non-author run (DoD A19) is incomplete.** Open: repository count, access removed, reconnect, Cancel, "Manage on GitHub". Dulmina's local App key was invalid. Verify: another member runs steps 2 and 4 with a valid key.
- **Real GitHub behaviour:** creating an App, the return from the install page with `state`, and choosing between accounts. Verify: one run with a fresh test App.
- **Lead decisions of 2026-12-12** (rule 1.1 amendment, `org.view` for the status read) are recorded only in the ADR, PR and handoff, all written by the author, who is also the lead. Verify: the backup reviewer acknowledges them on the PR.
- **Rendered Figma match:** I compared the code with the frames, not a running page.
- **One earlier API unit run with failures** (handoff section 7) was never identified. It did not recur in my run or in CI.
- **Merged result:** CI ran on this branch, without the 6 newer commits on `main` (including `7639fc9f`, project-scoped organization lookup). Verify: use Update branch and let CI run.
