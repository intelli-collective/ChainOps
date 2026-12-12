# Review Handoff - #108 shared test GitHub App and sample contracts repo

## 1. Phase

- Ticket: #108 / S-05 (TM0, enabler, size M)
- Module: M1, with platform files (`infra/`, `docs/predev`)
- Developer: Trishan
- Development tool: Claude Code
- Date: 2026-12-12

## 2. Objective

Let a member receive a GitHub push on a laptop through one shared test App, and record what a laptop Build container can reach (SP-08).

## 3. Implemented

- The smee relay posts to `/api/v1/github/webhook`, the route the API serves. ADR-007 rule 2 and the guides are corrected.
- Guide for the shared App: Local-Setup section 3.1. SET-04 allows this one App, on `chainvault-demo` only.
- SP-08 result for Linux Docker Engine. C-1 fixed with a doc note; dev ports unchanged.
- Public repository `intelli-collective/chainvault-demo` created and filled from the `chainvault` fixture.
- Shared App created by the lead and installed on that repository.

## 4. Changed files

- M `.env.example`
- M `README.md`
- M `docs/predev/01-Decisions/ADR/ADR-007-api-conventions.md`
- M `docs/predev/02-Platform/Configuration-List.md`
- M `docs/predev/02-Platform/Hosting-Outline.md`
- M `docs/predev/02-Platform/Local-Setup-and-CI-Outline.md`
- M `docs/predev/05-Security/Security-Decisions.md`
- A `docs/predev/07-Development-Plan/Spike-Results/SP-08.md`
- M `infra/compose/compose.dev.yaml`

## 5. Approved references

- ADR-015 rules 3.3 and 7, ADR-016 rule 6.3, ADR-018 rules 1.1, 2 and 3.7
- Risk R-09, Security-Decisions conflict C-1, `Spikes.md` SP-08
- Lead decisions in the development session, 2026-12-12: keep the API's webhook path, allow one shared test App in SET-04, create the public sample repository, fix C-1 with a doc note.

## 6. Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| Result table per platform | Partially met | `SP-08.md`: Linux measured; Docker Desktop NOT VERIFIED, deferred to #443 by the lead |
| C-1 fix chosen | Met | `Security-Decisions.md` C-1, SET-03a |
| Follow the guide on a second laptop | Not verified | Works on the lead's laptop; needs a second person |
| Record the runner check on a real laptop | Deferred | Docker Desktop amd64 (#387), moved to #443 by the lead, 2026-12-12 |
| No credentials in chat or in the repo | Met for this diff | Placeholders only |

## 7. Verification

| Command | Scope | Result | Key output |
| --- | --- | --- | --- |
| Signed synthetic push through a temporary smee channel | Relay to API | PASS | 404 before the fix, 200 after; row `unknown_repository` |
| Same push, wrong secret | Signature check | PASS | 401; row `invalid_signature` |
| Throwaway PEM through `docker compose config` | `.env` format | PASS | Quoted key is intact; unquoted `\n` key is broken |
| App ID and PEM set, `GET /api/v1/setup/status` | Override | PASS | `{"configured":true}`; key parses in api and worker |
| SP-08 probe | Reachability | PASS | See `SP-08.md` |
| `pnpm lint`, `pnpm typecheck` | Workspace | PASS | |

- Not run: `pnpm test`, `pnpm test:int`, `pnpm test:e2e`. No application code changed.
- Real GitHub push through the shared App, on the lead's laptop, 2026-12-12: PASS. The relay logged 200 and the API stored commit `573b3868` on `main` as `unknown_repository` (expected until C-03 and C-04 link it).

## 8. Known limitations and unfinished items

- OPEN: a second person follows section 3.1 on another laptop.
- Deferred to #443: Docker Desktop column of `SP-08.md` and the #387 runner check. Keep branches `108-sp08-probe` and `94-offline-runner-experiments` until then.
- ASSUMPTION: callback URL `http://localhost:3000/setup`. C-03 may change it.
- C-03 says "Run /setup with the shared test app". With the App in `.env`, setup is already complete, so that test step needs new wording.
- Every running laptop receives every push. Two laptops that both use the sample repository both start a run.

## 9. Git

- Base branch: main
- Base commit SHA: `359b8749784f321fb270ef4fea38eb9818cfdb3e`
- Implementation branch: `108-shared-test-github-app`
- Reviewed implementation commit SHA: `fb2801add5541940659ffe87b39ceff8309e3070`
- Pushed to origin: yes
- Working tree at handoff: one uncommitted local change, the developer's own Postgres port in `compose.dev.yaml`. It is not part of this PR.
- PR: [#442](https://github.com/intelli-collective/ChainOps/pull/442), draft

## 10. Instructions for Claude's review

- Review range: `359b8749784f321fb270ef4fea38eb9818cfdb3e...fb2801add5541940659ffe87b39ceff8309e3070`
- Focus first on: the SET-04 exception, App permissions and rotation in section 3.1, and whether SP-08 claims more than it measured.
- Documentation consistency check needed: yes, webhook path across ADR-007, Hosting-Outline and Local-Setup.

## Fix round 1

- New reviewed commit SHA: `761f98f585b21528dbe822221b603fc830225581`
- Previous reviewed SHA: `fb2801add5541940659ffe87b39ceff8309e3070`
- Base unchanged.

| Finding | Change | Evidence |
| --- | --- | --- |
| R108-01 | Lead gave write access on `chainvault-demo`; guide section 3.1 names who can push | GitHub API: `Dulmina03`, `kaveesha-neth`, `achinthailusha` have write; `Fazreen11` still has read |
| R108-02 | New reviewed SHA above | This section |
| R108-03, R108-04 | `SP-08.md` corrected; probe fixed on `108-sp08-probe` (`f955d343`) | Re-run on Linux: LAN control reachable, published ports refused |
| R108-05, R108-06 | SET-03a and step 4 reworded in Local-Setup | Doc change |
| R108-07 | Pointer to SET-04 in the ADR-018 status line | Doc change |
| R108-08 | Lead decisions posted on #108; `lead-review` label on #442 | Issue and PR |

- Ticket S-05 amended by the lead, 2026-12-12: the Docker Desktop column and the runner check are in #443.
- Second-laptop test: no run is recorded. The lead reports that a teammate said it worked and accepted it without a recorded run, 2026-12-12.
- Commands: commit hook (lint, typecheck) PASS.
