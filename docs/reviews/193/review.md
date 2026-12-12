# Claude Review - #193 chore(platform): demo seed with test users and a project

## 1. Phase and reviewed revision
- Handoff: docs/reviews/193/handoff.md
- Module / developer / tool: TM0 shared platform, with M5 and M1 fixture writes / Kaveesha Nethmal / Codex
- Review range: `20f0a13339c66e13b22881a7b80e40485f7b4a71...c3d241d4f0a0a411d8c4c20dec1192d1a76cecd9` (branch `193-demo-seed-setup`, PR https://github.com/intelli-collective/ChainOps/pull/447, draft)
- Revision check: the handoff matches the code.
  - The base is the live `main` tip, which is the PR #444 merge (S-01; #411 is closed).
  - All 17 changed files match handoff §4.
  - The handoff's reviewed SHA is `c09713a`. `c09713a..c3d241d` adds only `docs/reviews/193/handoff.md`, so the final head was reviewed in full.
  - No AI trailers are present. The two `Merge branch 'main'` commits are permitted by the ADR-030 r3.3 Update-branch exception (#378). `commit-hygiene` passed.
- Reviewer: Claude (independent automated review; not a human acceptance), 2026-12-12
- Skills applied: code-review + security-deployment-review (surfaces A, B, H, I, J, K) + documentation-consistency

## 2. Overall decision
**PASS WITH WARNINGS** - Every How-to-test step and both original #193 acceptance lines were reproduced by the reviewer, on a real Compose stack and on PostgreSQL 18. No Critical or High defect was found.
Blocking items: none. The remaining Medium and Low findings and the human gates in §9 must be closed or accepted by an owner before merge.

## 3. Critical findings
None.

## 4. High findings
None.

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R193-01 | Medium (non-blocking) | `apps/api/test/demo-seed.int.spec.ts`, `apps/api/test/demo-seed.spec.ts` | The safety logic is broader than its tests. Only two refusals are tested: a user e-mail collision and a different password. The following are untested: M1 conflicts (reserved installation ID, an existing ChainVault repository binding, an existing `-193` GitHub ID); an org slug or project name collision; partial states (users only; tenancy complete but no repository); refusal on the wrong database or role (`provision.ts:20-27`); the stdin parser in `main.ts:4-23` (size limit, invalid UTF-8, embedded newline or NUL); and the TTY prompt in the launcher. The code paths look correct when read, but a regression in them would go unnoticed. | Add table-driven PostgreSQL cases for each conflict and partial state, asserting `conflicting` and no new rows. Add a unit test for the identity refusal and the stdin parser. | CONFIRMED | Open - Codex / M4 |
| R193-02 | Low (non-blocking) | `docs/reviews/193/handoff.md` §7, §8, §9; PR #447 body | The validation evidence is stale. (a) The handoff pins `c09713a`, but CI and E2E on that SHA (runs 48994327262 and 48994327350) were cancelled. (b) Handoff §7 and the PR "Tests" section cite CI on `e249084` and say the local full suite was blocked. (c) A later PR comment reports a local `pnpm test:int` pass with 577 passed and 1 skipped on `c3d241d`; the reviewer cannot verify that. (d) The PR checklist still leaves "Final-head CI" unchecked. In fact green CI (run 48994507251, `test-integration` 577 passed and 1 skipped) and E2E (run 48994506649) exist on `c3d241d`, which has the same code as `c09713a`. | Update the handoff verification table and §9 to cite the `c3d241d` runs. Record the later local run as author-side. Tick the PR checklist item. | CONFIRMED | Open - Codex |
| R193-03 | Low (non-blocking) | `apps/api/test/support/m5/demo-seed.ts:28` | `projects.created_by_user_id` is set to the PM, whose org role is `member`. Permission-Catalogue #8 limits `project.create` to Owner and Admin, so no real command can produce this row. The two authorized exceptions (direct fixture writes; omitting `m5.project.created`) do not name creator attribution. The column is not used for authorization (no production read besides the insert repositories), so the security impact is nil. The handoff §3 discloses it. | The M5 owner and the lead should confirm the attribution explicitly in their final reviews. If they reject it, use the owner as creator and document that the PM role comes from membership. | CONFIRMED | Open - owner decision (M5, lead) |
| R193-04 | Low (non-blocking) | `.github/CODEOWNERS`; `apps/api/test/support/{m1,m5}/demo-seed.ts`; `apps/api/scripts/demo-seed/` | The "module-owned" fixture writes are not owner-enforced. No CODEOWNERS entry covers these paths, so GitHub will not require the M5 or M1 owner to approve the code that writes `platform.*` and `pipeline.*` tables. Only the lead paths (`infra/`, `package.json`, `docs/predev/`, `AGENTS.md`) require the lead. The authorization record is also thin. The lead's GitHub review 6312726179 is DISMISSED, has no body, and was given on `7bd6a51` (the config-only commit), before the fixture-write commit `2315fa3`. The M5 authorization is verbal, as relayed by the developer. | Before merge, get explicit GitHub reviews of the final head from the lead/M1 owner and the M5 owner, covering the exceptions and R193-03. Optionally add CODEOWNERS lines for `apps/api/test/support/m5/`, `apps/api/test/support/m1/` and `apps/api/scripts/`. | CONFIRMED | Open - human gate |
| R193-05 | Low (non-blocking) | `apps/api/test/support/m1/demo-seed.ts:12-30,75` | Audit scope wording. The reviewer ran the seed on Compose; afterwards `platform.audit_events` held 0 rows and `pgboss.job` held 0 rows. On the M5 side only `m5.project.created` is omitted: the catalogue has no sign-up or org-creation event, and memberships were not granted through invitations. On the M1 side, the synthetic installation is stored as already disconnected and unlinked, with no `m1.github.connected` or `m1.github.disconnected` event. No real lifecycle happened, so this is defensible, but the recorded authorization names only `m5.project.created`. | State in the handoff and authorization record that the synthetic M1 rows carry no lifecycle audit event, or have the M1 owner confirm it. | CONFIRMED | Open - documentation |
| R193-06 | Low (non-blocking) | `apps/api/scripts/demo-seed/provision.ts:32-49` | Extensibility. The state machine is all-or-nothing: "both complete" returns `already seeded` before anything else runs. DoD A21 requires later tickets to add their own seed data. A database already holding the S-02 baseline therefore cannot receive a later ticket's increment unless the flow is restructured. The current test covers only coexisting extra data that was inserted by hand. | Add a seam now or in the first follow-up ticket: an ordered list of per-module `{inspect, insert}` steps in one transaction, where a baseline that is complete but has a missing extension inserts only the extension. Document the extension rule in Local Setup §2.1. | CONFIRMED (design) | Open - follow-up ticket |
| R193-07 | Low (non-blocking) | PR #447 | The PR has 827 changed lines excluding the handoff, against the ~600-line aim in AGENTS.md §6.9. No size exception is recorded. | Record the lead's acceptance of the size in the PR. | CONFIRMED | Open - lead |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| How to test 1: run `pnpm db:seed:demo` twice, no duplicates | Met | **Met** (reviewer-run) | Actual root command on an isolated Compose stack: run 1 printed `seeded`, run 2 printed `already seeded`, both exit 0. The database then held exactly 5 users, 4 org memberships, 2 project memberships, 1 installation and 1 repository. |
| How to test 2: sign in as owner, admin, PM, developer and outsider | Met | **Met at API level** (reviewer-run); UI step pending a non-author | The dev `api` service on the seeded stack returned 200 on `POST /auth/sign-in` for all five accounts. `GET /orgs/chainops-team/projects` returned owner→owner/null, admin→admin/null, pm→member/`pm`, developer→member/`developer`, and outsider→404. The PostgreSQL integration test asserts the same. The browser check is author-side only. |
| How to test 3: hosted install profile refuses | Met | **Met** (reviewer-run) | `CHAINOPS_INSTALL_PROFILE=hosted` gave exit 1 with `Invalid demo seed config: CHAINOPS_INSTALL_PROFILE` from the launcher, before Docker started. The container check is `config.ts:13`. |
| Original #193: second run reports `already seeded` | Met | **Met** | As in step 1. A different password gave exit 1 with the conflict message, and the stored hashes were unchanged (also asserted in the integration test). |
| Original #193: refuses `NODE_ENV=production` | Met | **Met** (reviewer-run) | Exit 1 with `Invalid demo seed config: NODE_ENV`. Also refused: `DB_PROFILE=neon` and `CHAINOPS_EMAIL_VERIFICATION=required`, both at the container level. |
| Visible result / DoD A23: five sign-ins and a ready org and project through existing screens | Met | Met at API level; UI **Not verified** by the reviewer | It is an enabler, and the existing screens call the same APIs. The UI run belongs to the non-author gate (A19). |
| DoD A19: a non-author ran the How-to-test steps | Not verified | **Pending (human gate)** | This review does not substitute for Achintha's run (ADR-031 d4 as amended by #413). |

Not counted as requirements: the original T-P-019 rule "call the real commands, no direct table inserts" (superseded by the authorized exception); later demo-ticket seed data (A21, future tickets).

## 7. Security observations
- **I - environment separation.** Refusal happens in three layers, all before any write.
  - Layer 1, the launcher: an explicit non-development `NODE_ENV` or non-`local` `CHAINOPS_INSTALL_PROFILE` in the shell refuses before Docker starts. The launcher accepts no arguments.
  - Layer 2, the container configuration (`config.ts`):
    - requires `NODE_ENV=development`, `local` profile, `DB_PROFILE=standard`, open sign-up and non-required verification;
    - requires `DATABASE_URL` to equal exactly `postgresql://chainops_app:…@postgres[:5432]/chainops`, with no query or fragment.
  - Layer 3, the database: `current_database()`/`current_user` are checked before the transaction.
  - The database/role check alone does not distinguish local from hosted. The decisive control is the hostname pin plus the `internal: true` `demo-seed` network, which the reviewer verified:
    - inside `chainops_demo-seed`, `postgres` resolved to the dev container, which is the only member of that network;
    - external DNS failed (`EAI_AGAIN`) and HTTPS egress failed.
  - A misconfigured `.env` therefore cannot reach a hosted database through this path.
  - `docker compose config` shows that shell values override `.env` interpolation (`NODE_ENV=production` and `DB_PROFILE=neon` propagate and are refused). Bare pass-through variables resolve from the env file, consistent with the `api` service.
- **I - packaging.**
  - `tsconfig.build.json` compiles only `src`, and `apps/api/package.json` `files` lists only `dist` and `db/migrations`.
  - The reviewer ran `pnpm --filter @chainops/api deploy --prod --legacy`: the output contains `db`, `dist`, `node_modules` and `package.json`, and no `dist` file references the seed or the fixtures.
  - `compose.hosted.yaml` has no seed service. The launcher always uses the dev overlay.
- **A and J - credentials.**
  - The password travels only through stdin: hidden TTY prompt with `historySize: 0`, or one line piped in. It never appears in process arguments, the container environment (the root `.env` is masked by `dev-empty.env`) or the Compose config.
  - Error output is fixed text, and driver errors are replaced by a generic message.
  - The reviewer's password string appeared in none of the captured outputs.
  - The temporary build directory holds compiled JS only and is removed by an EXIT trap.
  - The existing `meetsPasswordPolicy` and Argon2id `hashPassword` are used, and the stored hashes are `$argon2id$`.
  - A rerun never rehashes or resets: inspection only verifies.
- **H - synthetic GitHub data.** The `-193` IDs pass the existing schema. No positivity check exists, and the partial unique indexes ignore unlinked or disconnected rows. Every production path that could use them excludes them:
  - `findActiveByGithubIdInTx` and `findActiveForOrgInTx` require `unlinked_at IS NULL`;
  - `linkForOrgInTx` updates only an active row and otherwise inserts a new one, so the synthetic row is never revived;
  - `mintToken` is reached only from a connected active installation (`repositories.service.ts:150-173`);
  - webhook IDs must be positive (`webhook.service.ts:20`), and push admission requires a connected repository;
  - `m1.execute-run` is enqueued only through `admitPushInTx`, and `m1.process-github-event` has no consumer yet.
  - The integration test proves no token mint, a 409 `M1_GITHUB_NOT_CONNECTED` response, and no run or job after a signed push using the synthetic IDs. Real GitHub IDs are positive, so a collision is impossible.
- **B - authorization.** No guard, role or permission code changed. Owner and admin see ChainVault only through org roles (project role null), and the outsider gets 404 from the real context resolution. The fixture introduces no implicit PM rights. See R193-03 for creator attribution.
- **K - duplicates and concurrency.**
  - One transaction holds `pg_advisory_xact_lock(193, 2)` across both probes, the inserts and the post-insert verification. Concurrent seeds were tested: one `seeded` and one `already seeded`.
  - Forced M1 failure rolls everything back and leaves no lingering connections (tested).
  - The lock does not cover ordinary app transactions. A concurrent sign-up with a demo e-mail is caught by `users_email_key`, and the seed rolls back with a generic message, so data stays safe.
  - Unrelated rows are untouched, and later members or data coexist.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `pnpm lint` | PASS | **PASS** (Node 22 host) |
| `pnpm typecheck` | PASS | **PASS** |
| `vitest run --project unit test/demo-seed.spec.ts` | PASS (28) | **PASS** (28) |
| `vitest run --project integration test/demo-seed.int.spec.ts` | PASS (4) | **PASS** (4, PostgreSQL 18 Testcontainers) |
| `pnpm test:int` | PASS (CI) | **Partial.** 571 passed, 3 failed, 4 skipped on Node 22. All failures are environmental: `randomUUIDv7` is missing on Node 22, and the runner-control image build hit a Docker Hub 429 and a BuildKit lease error. Re-run on Node 24: `database.int.spec.ts` passed, and runner-control remains UNVERIFIED locally. CI on `c3d241d`: 74 files, 577 passed, 1 skipped. |
| Root command twice + refusals (prod, hosted, neon, verification required, wrong password) | PASS | **PASS** (isolated Compose stack) |
| Hosted package exclusion (`pnpm deploy --prod`) | PASS | **PASS** |
| Five sign-ins + project visibility on the seeded stack | PASS (author Chromium, host-run API/web) | **PASS at API level** (reviewer, dev `api` container on the seeded Compose DB) |
| CI / E2E on the final head | Pending in PR | **Verified**: run 48994507251 all green; E2E 48994506649 green (existing smoke; it does not exercise the seed) |

- Reviewer environment changes (none are repository changes):
  - started dockerd in this container;
  - built `chainops-dev:local` from a scratch copy of `dev.Dockerfile` with the proxy CA added;
  - ran the `deps` one-shot with host networking to install packages;
  - changed ownership of the scratch worktree to uid 1000.
  - The `demo-seed` service itself ran unmodified through the real launcher and overlay.
- The author's Chromium check ran the API and web on the host against Compose PostgreSQL. It proves the screens render for the seeded accounts. It does not prove the full Compose dev stack. It is not an independent acceptance.
- Test quality: the assertions are meaningful (real HTTP, real lookups, rollback, concurrency). The tests run in order and depend on one another's state. Missing tests are listed in R193-01.

## 9. Unverified items
- The UI-level sign-in and project list on the full `pnpm dev` stack: closed by the non-author A19 run (Achintha).
- The hidden TTY prompt path, and Windows and macOS portability of the launcher (spawning `docker` without a shell is expected to work; not exercised): closed by a manual run on each OS.
- Runner-control integration suite locally (environmental); covered by CI on `c3d241d`.
- The author's later local full-suite pass (PR comment); only CI is independently verified.
- The content of the lead's and M5 owner's authorizations beyond what the PR and handoff record (R193-04). Final owner approvals of the completed diff remain outstanding.

---

## Review round 2 - 2026-12-12
- Previous reviewed SHA: `c3d241d4f0a0a411d8c4c20dec1192d1a76cecd9` (review commit `522eaa5a5246f76e91ea69cbfae5242d8346b1d9`). New reviewed code SHA: `2a513e0fc927a51e02306dda200a62c6368b76fc`. Branch head reviewed: `3c1a5dea1d8b4dc579bc4eaf80a900c582b6aa99`.
- Delta reviewed: `522eaa5...3c1a5de` (9 files: `config.ts`, `main.ts`, `provision.ts`, `seed-demo.mjs`, `demo-seed.spec.ts`, `demo-seed.int.spec.ts`, `test/support/db/global-setup.ts`, Local Setup §2.1, handoff).
- Revision check: the branch head matches the handoff. `2a513e0..3c1a5de` changes only `docs/reviews/193/handoff.md`. `main` has not moved (`20f0a13`). Both earlier commits are still ancestors, `docs/reviews/193/review.md` is byte-identical to Round 1 up to this section, and the handoff diff is +36/-0, so earlier history is preserved. No AI trailers or fixup subjects remain, and every commit carries `Refs #193`.
- Security surfaces touched: A (credential input path), I (launcher and build-mode gating), J (error output), K (rollback and lock boundary). Not touched: B, H and the production audit paths; the production artifact still excludes the seed (see validation).

### Finding dispositions
| ID | Round 1 | Round 2 outcome | Evidence |
|---|---|---|---|
| R193-01 | Medium | **Resolved - independently verified** (two Low follow-ups below, R193-08 and R193-09) | The integration suite now has 17 tests. Collision cases cover reserved installation and repository IDs, an existing ChainVault repository binding, both synthetic external IDs, org slug, project name, users-only, tenancy-only and a user e-mail collision. Each case asserts a deep-equal snapshot of seven tables before and after, including password hashes, so preservation is asserted and not just the error. The wrong-database and wrong-role cases assert that no fixture inspection ran and that the snapshot is unchanged. The unit tests cover oversize input (515 bytes against the 514 limit), invalid UTF-8, an embedded newline and NUL, and config refusal before stdin is read (the stream throws if touched). The hidden prompt test is described below. Mutation checks (see Validation) show that these tests fail when the guarded behaviour is removed. |
| R193-02 | Low | **Resolved - independently verified** | The handoff and PR body now separate: original CI on `e249084` and `c3d241d`; the cancelled `c09713a` runs; author-side local results; my original independent results (with the Node 22 limitation stated); and remediation validation. The two failed intermediate CI runs (`5fc5bb8`, `d7f48b0`) are named as superseded. The final-head CI (run 49007420471, 74 files, 590 passed, 1 skipped) and E2E (run 49007420579) are both green on `3c1a5de`. No earlier result is presented as validating later code. The PR "Final-head CI" wording now points to the live checks. |
| R193-03 | Low | **Pending owner confirmation** | No comment or review from the lead or the M5 owner on #193 or PR #447 addresses creator attribution. The code is unchanged (`test/support/m5/demo-seed.ts:28`). |
| R193-04 | Low | **Pending formal owner review** | The only review on the PR is the dismissed, empty review 6312726179 on `7bd6a51`. Trishan0 and Fazreen11 are requested reviewers (GitHub review requests from 11:41 and 15:57), and the `lead-review` label was added at 15:56. I found no review comment, or any statement on the PR or the issue, asking either owner to confirm specific items. The handoff's statement that they "have been asked" is supported only by those review requests. CODEOWNERS is unchanged. |
| R193-05 | Low | **Pending owner confirmation** | No M1 owner response exists. The handoff's explanation is a rationale, not an approval. |
| R193-06 | Low | **Resolved - independently verified** (see R193-09 for one untested invariant) | `provision.ts:11-77`: the baseline step is built first and always runs, followed by the supplied extensions in order. All steps run inside one transaction under `pg_advisory_xact_lock(193, 2)`. A step that is `complete` is skipped. `conflict` throws and rolls everything back. `empty` runs the step's `insert` and then re-inspects it, and any non-complete re-inspection throws. The result is `seeded` only if something was inserted, otherwise `already seeded`. The extension test seeds the baseline, adds an extension (`seeded`), repeats (`already seeded`), then runs a later conflicting step and asserts that an earlier new step is rolled back and the snapshot is unchanged. The CLI itself passes no extensions, and no environment or plugin loading exists, so S-02 remains the only production seed. The seam is a 4-method interface and a loop, not a framework. Local Setup §2.1 documents the contract accurately. |
| R193-07 | Low | **Pending owner confirmation** | The size increased: 1,158 changed lines excluding review documents (1,155 added, 3 deleted), against 827 before. No lead acceptance is recorded. The additional lines are mostly regression tests. |

### New findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R193-08 | Low (non-blocking) | `infra/compose/scripts/seed-demo.mjs` `main()` (spawn and stdin wiring); `apps/api/test/demo-seed.spec.ts` | The subprocess PTY probe was replaced by a direct test of `readHiddenPassword` with a stub terminal stream. That test is valid, but nothing committed now checks that the launcher passes the password only through the child's stdin. Mutation check: adding the password to the `docker compose` argument list (`-e PW=<password>`) leaves all 36 unit tests passing. The author's separate real-pseudoterminal check is not part of the repository. | Add a unit test that runs the launcher with a stub `docker` executable earlier in `PATH` and asserts that the argument list never contains the password and that stdin received it. I used exactly this shim for my own check. | CONFIRMED | Open - Codex |
| R193-09 | Low (non-blocking) | `apps/api/scripts/demo-seed/provision.ts:58`; `apps/api/test/demo-seed.int.spec.ts` | The documented invariant "S-02 is always verified first" has no test. Mutation check: reordering to `[...extensions, baseline]` leaves all 17 integration tests passing. Also untested: an extension is never run when the baseline conflicts; a single fresh run in which the baseline is inserted and a later extension conflicts rolls back the baseline too; concurrency with an extension. | Add three cases: a recording extension that must not be called when the baseline conflicts; a fresh run with a conflicting extension that leaves the tables empty; and two concurrent extended runs. | CONFIRMED | Open - Codex |

Observations (not findings):
- The wrong-role case is rejected by the pool's role guard (`must use chainops_app`) before `provision.ts` reaches its own `current_user` check, so that second check is defence in depth and has no direct test.
- `test/support/db/global-setup.ts` only adds `migratorUrl` to the object returned by `startTestDatabase()`. Other suites ignore it, the credentials are random per run, and teardown is unchanged. No isolation effect was found.
- The extension `insert` receives the full transaction, so the seam does not enforce table ownership by itself. That stays with review and CODEOWNERS (R193-04).
- `import.meta.main` gating works on Node 24.23.0 and Node 22.23.5.

### Independent validation (reviewer-run, pinned Node 24.23.0 downloaded from nodejs.org)
| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | PASS |
| Seed unit tests (`test/demo-seed.spec.ts`) | PASS, 36 |
| Seed PostgreSQL 18 tests (`test/demo-seed.int.spec.ts`) | PASS, 17 |
| Same suite, shuffled with `--sequence.shuffle.tests`, seeds 1, 7 and 42 | PASS, 17 each |
| Full `pnpm test:int` | 587 passed and 4 skipped; one file (`run-docker.client.int.spec.ts`, 3 tests) could not start because Docker Hub rate-limited pulling the socket-proxy image. 587 + 3 + 1 optional skip = 591, matching CI. **Environmental, not a code failure.** CI on `3c1a5de` independently shows 74 files, 590 passed, 1 skipped. |
| Compiled seed entry (`tsc -p tsconfig.seed-demo.json`) | Production profile refused with `Invalid demo seed config: NODE_ENV`, exit 1. Valid config with an unreachable database printed only the generic failure message, with no URL or password. Importing the module does not run `main`. |
| Real pseudoterminal launcher probe, with a stub `docker` | Prompt shown; password not echoed to the terminal; the stub's argument list contained no password; the stub's stdin received it. This is a reviewer-run check with a stub, not real Docker. |
| Mutation checks (scratch worktree) | Unit tests failed when: `provision` was called before validation; the NUL rejection was removed; `terminal: true` was removed; the prompt output was made visible. PostgreSQL tests failed when: repository state was ignored by the baseline; the advisory lock was removed. They **passed** with the password added to docker argv (R193-08) and with extensions ordered before the baseline (R193-09). |
| Hosted package (`pnpm --filter @chainops/api deploy --prod --legacy`) | No seed or fixture JavaScript in the output. A local `dist/.tsbuildinfo` listing source paths exists only because `pnpm typecheck` ran in the review worktree; `.dockerignore` excludes `dist`, so the image build does not contain it. |
| CI and E2E on the final head | Verified through the GitHub API: all required checks green on `3c1a5de`. The same head also shows a superseded cancelled duplicate run. |

Not reproduced by the reviewer: the Compose root command (`pnpm db:seed:demo` twice and the container-level refusals) on the remediation code. After the dev image built, the in-container dependency install timed out reaching the npm registry through the Cloud proxy, so the stack could not be brought up. The author's Compose run, the author's local full suite and the author's pseudoterminal check remain author-side evidence. The changes since the original review that touch this path (`main.ts`, `config.ts` and the launcher) were exercised on the host as described above. The original review's Compose and sign-in results were on the original code.

### Remaining human gates
- R193-03 creator attribution: lead and M5 owner.
- R193-04 fresh formal GitHub reviews of the final head: Trishan and Fazreen. The earlier dismissed review and the verbal authorization are historical.
- R193-05 omission of synthetic GitHub lifecycle audit events: lead and M1 owner.
- R193-07 acceptance of the final PR size: lead.
- Achintha's independent run of the How-to-test steps (DoD A19), including the UI sign-ins. This review is not a substitute.

### Decision
**PASS WITH WARNINGS** - R193-01, R193-02 and R193-06 are independently verified as resolved, and no Critical or High finding exists. Two new Low test-coverage findings (R193-08, R193-09) remain open for Codex, and the human-dependent findings R193-03, -04, -05 and -07 stay open for their owners. Nothing here approves or merges the PR.

---

## Review round 3 - 2026-12-12
- Previous reviewed head: `3c1a5dea1d8b4dc579bc4eaf80a900c582b6aa99` (Round 2 review commit `1d20e2e`). New reviewed head: `44f1f4fbfeefed993f6eba2afdd78ac775569478`.
- Delta reviewed: `1d20e2e...44f1f4f`: `apps/api/test/demo-seed.spec.ts`, `apps/api/test/demo-seed.int.spec.ts` and the handoff's Fix round 2 section. No production implementation file changed. The three commits carry `Refs #193`, with no AI trailers or fixup subjects.
- Scope: lightweight verification by code inspection and CI evidence. I did not rebuild the environment, start Docker or run any test locally.

| ID | Round 2 | Round 3 outcome | Evidence |
|---|---|---|---|
| R193-08 | Open (Low) | **Resolved** (code inspected; CI-verified; mutation evidence is author-reported) | The new unit test runs the real launcher. It replaces only the `docker` executable with a Node child that keeps the launcher's real arguments, environment and stdio, and it forces the prompt path without a PTY. The child hashes the stdin it received and reports argv and environment leak flags. The test asserts: exit 0; the password absent from the launcher's stdout and stderr; the stderr is exactly the prompt plus a newline; the stdin digest equals that of the credential plus newline; and no leak in argv or environment. It also fails if the spawned command is not `docker`. The password-in-argv mutation that passed all 36 tests in Round 2 would trip the explicit `argvLeak` assertion. |
| R193-09 | Open (Low) | **Resolved** (code inspected; CI-verified; mutation evidence is author-reported) | Four new PostgreSQL cases. (1) The extension asserts a complete baseline inside both `inspect` and `insert`, and the call trace is `inspect, insert, inspect`; running extensions before the baseline, which passed in Round 2, would now see an empty baseline and fail. (2) With a conflicting baseline, the extension's `inspect` and `insert` spies are never called, and the snapshot and extension table are unchanged. (3) A fresh run in which the baseline is inserted and a later extension conflicts leaves the snapshot and extension table identical to the empty start (full rollback). (4) Two concurrent extended runs return `seeded` and `already seeded`, the extension `insert` is called exactly once, and the baseline stays complete. The first extension test was only moved to shared helpers, with no change in behaviour. |

- New findings: none.
- Final-head CI: run 49025640687 on `44f1f4f` is green. `test-integration` shows 74 files, 594 passed and 1 skipped, which includes the new tests. The Compose smoke (E2E run 49025556442) is green. Two earlier runs on the same head were cancelled and superseded by PR body edits.
- Reported evidence not reproduced by me: the author's focused counts (37 unit, 21 PostgreSQL, shuffled with seed 193), both scratch mutation failures, and the author's local full suite (594 passed, 1 skipped, which matches CI).

### Human gates (unchanged, none closed)
- **R193-03** creator attribution: pending lead and M5 owner confirmation. No response exists.
- **R193-04** fresh formal reviews of the final head: pending. The PR now shows two reviews by Trishan0, on `7bd6a51` (11:58) and on `e0e3fc8` (20:18). Both have empty bodies and both were dismissed (12:12 and 20:59) when later commits were pushed. The dismissal events show that both reviews were in the approved state. Neither covers `44f1f4f`, and neither states which items it covers, so neither is a final approval. There is no review from Fazreen11.
- **R193-05** omission of synthetic GitHub lifecycle audit events: pending lead and M1 owner concurrence.
- **R193-07** PR size acceptance: pending the lead.
- **Achintha's independent run** of the How-to-test steps (DoD A19): pending.

### Decision
**PASS WITH WARNINGS** - All technical findings are now resolved: R193-01, -02, -06, -08 and -09 are closed, and there is no open Critical, High or Medium finding. The warnings that remain are the human decisions above and the author-reported mutation evidence that I did not re-run. This review does not approve or merge the PR, and #193 stays open.
