# Review Handoff - #193 chore(platform): demo seed with test users and a project

## 1. Phase

- Ticket: #193 / S-02 · TM0 Setup · Size M
- Module: Shared platform with M5 Platform & Access and M1 Pipeline & Execution fixture ownership
- Developer: Kaveesha Nethmal
- Development tool: Codex
- Date: 2026-12-12

## 2. Objective

Provision the offline demo baseline on a standard local Compose stack. Five accounts can sign in through the existing app. Four can see ChainVault, and the outsider has no membership in ChainOps Team or ChainVault.

## 3. Implemented

- The one-shot Compose service uses the running dev PostgreSQL service over a dedicated internal network. The launcher passes the password through stdin. The container validates explicit local/development modes and the configured endpoint before opening a pool, then checks the server database and role before writes.
- M5 uses the canonical UUIDv7 fixture identities and app password policy and hashing. The org owner is also the org creator. The recorded project creator is the canonical PM, satisfying the creator/PM relationship. The PM is an org member, and the owner and admin retain their separate org roles and inherited read access.
- M1 writes a disconnected repository and its disconnected, unlinked FK target. Negative external ID `-193` is reserved in each ID domain. Before insertion the M1 probe checks reserved internal IDs, the project repository binding, and the synthetic numeric IDs. Active lookups skip the unlinked row, and GitHub ingress accepts only positive IDs.
- One PostgreSQL transaction holds an advisory lock across both module probes, writes and verification. Reruns verify password matches without resetting credentials. Incomplete or conflicting baselines roll back. Additional members and later module data can coexist. The seed introduces no external service clients or jobs.
- The CLI and fixture helpers are built separately from the hosted API. The seed service is defined in the dev overlay.

## 4. Changed files

| Change | Files |
|---|---|
| A | `apps/api/scripts/demo-seed/{config,main,provision}.ts`, `apps/api/tsconfig.seed-demo.json` |
| A | `apps/api/test/demo-seed.spec.ts`, `apps/api/test/demo-seed.int.spec.ts`, `apps/api/test/support/{m1,m5}/demo-seed.ts` |
| A | `infra/compose/scripts/seed-demo.mjs` |
| M | `apps/api/test/support/fixtures/index.ts`, `apps/api/tsconfig.json`, `infra/compose/compose.dev.yaml`, `package.json` |
| M | `AGENTS.md`, `docs/predev/06-AI-Dev-Kit/AGENTS.md`, `docs/predev/02-Platform/Local-Setup-and-CI-Outline.md` |

## 5. Approved references

- [#193](https://github.com/intelli-collective/ChainOps/issues/193) and December redesign S-02. ADR-010 rules 9–12, ADR-019 §4 and §8, ADR-020 project visibility, ADR-024 §6, ADR-030 and ADR-031.
- Trishan, lead and M1 owner, formally approved the initial safety commit on [GitHub](https://github.com/intelli-collective/ChainOps/pull/447#pullrequestreview-6312726179). Kaveesha confirmed this covers the fixture exceptions below.
- Fazreen, M5 owner, gave verbal authorization confirmed by Kaveesha on 2026-12-12. No GitHub approval is claimed for Fazreen.
- Both owners authorized direct development-only fixture writes by the table-owning modules and omission of `m5.project.created` for this baseline. The wizard event requires a first-run ID. The fixture supplies data without a first run, and the normal wizard and its permission and audit checks retain their existing implementation. [Authorization record](https://github.com/intelli-collective/ChainOps/pull/447)
- Open approvals: final reviews of the completed diff from the lead and M5 owner. The earlier GitHub approval and verbal authorization cover the architectural exception.

## 6. Acceptance criteria

| AC | Status | Evidence |
|---|---|---|
| S-02 offline baseline | Met | PostgreSQL integration suite and root Compose command without a GitHub connection |
| S-02 five sign-ins and project visibility | Met | Real HTTP and RBAC assertions in `apps/api/test/demo-seed.int.spec.ts` plus the existing Chromium UI |
| S-02 hosted refusal and #193 production refusal | Met | 28 focused unit tests and explicit refusals in the launcher and Compose CLI |
| #193 rerun prints `already seeded` safely | Met | Actual Compose rerun and PostgreSQL concurrency, conflict, rollback and extension tests |
| S-02 independent test run | Not verified | Achintha to record date, commit and result |

## 7. Verification

| Command | Scope | Result (PASS / FAIL / NOT RUN) | Notes |
|---|---|---|---|
| `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` | Repository | PASS | Local and PR CI |
| `pnpm --filter @chainops/api exec vitest run --project unit test/demo-seed.spec.ts` | Seed safety | PASS | 28 tests |
| `pnpm --filter @chainops/api exec vitest run --project integration test/demo-seed.int.spec.ts` | PostgreSQL 18, real HTTP and M1 paths | PASS | 4 tests, including synthetic ID checks and rollback after a forced M1 failure |
| `pnpm test:int` | Repository integration | PASS | [GitHub CI on the seed implementation](https://github.com/intelli-collective/ChainOps/actions/runs/48973071626). The local full-suite attempt could not start after Docker VFS exhausted disk. |
| Rule-0 check, migration journal, Drizzle check and generation, `pnpm openapi:generate` | Contract, migration and OpenAPI consistency | PASS | No schema or OpenAPI drift |
| `pnpm db:seed:demo` twice, then production and hosted refusal checks | Isolated dev Compose PostgreSQL, actual launcher and container | PASS | `seeded`, `already seeded`, and nonzero exits for refused profiles |
| `pnpm --filter @chainops/api deploy --prod --legacy` and hosted Compose service inspection | Hosted package and wiring | PASS | Seed scripts, test fixture code and seed build config absent from deployment output, and no hosted seed service |
| `pnpm test:e2e` | Existing browser smoke | PASS | [GitHub Compose smoke](https://github.com/intelli-collective/ChainOps/actions/runs/48973071647) on the seed implementation |
| Chromium existing sign-in/projects UI | S-02 visible result | PASS | Playwright with Chromium verified all five sign-ins, four project listings and outsider HTTP 404. Author-side check against the isolated seeded database. |

- Coverage: UNAVAILABLE - the runners did not emit coverage for this work.
- Not run: Achintha's independent acceptance and Claude's review.
- Test limitations: Cloud uses VFS with limited space. The isolated stack ran the actual Compose seed and PostgreSQL container with workspace dependencies bound into the dev volumes. The host ran the API and web for the S-02 browser check when the full stack could not fit in VFS.

## 8. Known limitations and unfinished items

- S-01 [#411](https://github.com/intelli-collective/ChainOps/issues/411) closed after [PR #444](https://github.com/intelli-collective/ChainOps/pull/444) merged on 2026-12-12. The reviewed revision includes that merge.
- Achintha should start a standard local stack with `pnpm dev`, run `pnpm db:seed:demo` twice with the same local password, and confirm the second output is `already seeded`. Sign in as all five accounts from Local Setup §2.1. Four see ChainVault, and direct navigation to ChainOps Team as the outsider must refuse access. Verify nonzero refusal by running with `NODE_ENV=production` and separately with `CHAINOPS_INSTALL_PROFILE=hosted`. Record the commit, date and results on #193 or PR #447.
- Pending Claude review and final owner reviews. [CI for the S-01-synced implementation](https://github.com/intelli-collective/ChainOps/actions/runs/48994327262) and [its Compose smoke](https://github.com/intelli-collective/ChainOps/actions/runs/48994327350) are tracked in PR #447.

## 9. Git

- Base branch: `main`
- Base commit SHA: `20f0a13339c66e13b22881a7b80e40485f7b4a71`
- Implementation branch: `193-demo-seed-setup`
- Implementation commits: `7bd6a51154040b506f5a3a00a444c8c8f8502e37`, `2315fa3f360610b7db876510515a9dc906374be6`, `63066faccaa15631848472a7abb38ce4a3fc8d0e`
- Reviewed implementation commit SHA: `c09713a4602df0ddf015c9538d9ceec4ca4ca318` (GitHub Update branch over the last code commit)
- Pushed to origin: yes
- Working tree at handoff: clean after committing this handoff
- PR: [#447](https://github.com/intelli-collective/ChainOps/pull/447) (draft)

## 10. Instructions for Claude's review

- Review range: `20f0a13339c66e13b22881a7b80e40485f7b4a71...c09713a4602df0ddf015c9538d9ceec4ca4ca318`
- Focus first on: target and profile validation, stdin-only credentials, both module boundaries and authorized exceptions, and persisted verification under concurrency or conflict.
- Security surfaces touched: A, B, H, I, J and K.
- Documentation consistency check needed: yes, Local Setup §2.1, scope of authorization, and guarantees for hosted exclusion and later fixture extensions.
- Commands to re-run: the focused unit and PostgreSQL commands in §7, then the root command twice and both profile refusals on an isolated stack.
- Out of scope: S-01, normal GitHub wizard changes and later module fixture data.

## Fix round 1

- Original reviewed head: `c3d241d4f0a0a411d8c4c20dec1192d1a76cecd9`. The original code review range and evidence in §§1–10 remain historical.
- Claude review commit: `522eaa5a5246f76e91ea69cbfae5242d8346b1d9`. The [original review](https://github.com/intelli-collective/ChainOps/blob/522eaa5a5246f76e91ea69cbfae5242d8346b1d9/docs/reviews/193/review.md) records PASS WITH WARNINGS, with no blocking findings.
- Remediation code: `5fc5bb8d74e54c3d19a721a8c52e90b90d793065`. Review the delta from `522eaa5` to `2a513e0`. The remediation fixup was autosquashed into the new code commit. The original reviewed and review-document commits retain their SHAs. The final code revision is `2a513e0fc927a51e02306dda200a62c6368b76fc`.
- Base: `20f0a13339c66e13b22881a7b80e40485f7b4a71`. S-01 remains merged. Achintha's independent acceptance is pending.

| Finding | Status | Remediation and evidence |
|---|---|---|
| R193-01 | Fixed, pending independent delta review | `apps/api/test/demo-seed.int.spec.ts` covers reserved and synthetic IDs, existing repository binding, slug and project name, partial users and tenancy, wrong database and role, and persisted-state preservation. Tests reset the private database between cases. `apps/api/test/demo-seed.spec.ts` exercises real input parsing and configuration refusal before provisioning, including oversized input, malformed UTF-8, newline and NUL. A unit test exercises the real readline prompt with a terminal-like input stream. A separate local Linux pseudoterminal run verified stdin-only delivery to a Docker test double without disclosure. |
| R193-02 | Fixed, pending independent delta review | Validation evidence is reconciled below and in PR #447. Final-head status is tracked against the current PR revision. |
| R193-03 | Pending owner confirmation | `apps/api/test/support/m5/demo-seed.ts` retains the canonical PM as synthetic creator to preserve creator/PM consistency and separate owner/admin roles. A PM with the organization member role lacks normal `project.create` permission. The lead and M5 owner have been asked to explicitly confirm the attribution. The existing authorization did not explicitly address it. |
| R193-04 | Pending formal review | The lead's [initial GitHub review](https://github.com/intelli-collective/ChainOps/pull/447#pullrequestreview-6312726179) on `7bd6a51` is dismissed. Fazreen's verbal authorization remains recorded as reported by Kaveesha. Fresh formal reviews are requested from both owners for the fixture writes, M5 audit omission, attribution and the final implementation. CODEOWNERS is unchanged. |
| R193-05 | Pending owner confirmation | The M1 rows express an offline fixture baseline. No actual GitHub connection or disconnection occurred, so no synthetic `m1.github.connected` or `m1.github.disconnected` event is emitted. M1 owner concurrence is requested. Normal lifecycle audit behavior is unchanged. |
| R193-06 | Fixed, pending independent delta review | `apps/api/scripts/demo-seed/provision.ts` verifies the S-02 baseline before ordered, module-owned extensions, with one transaction and advisory lock. The PostgreSQL test proves extension-only provisioning, a complete rerun and rollback of an earlier new extension when a later step conflicts. Local Setup §2.1 documents the seam. |
| R193-07 | Pending owner confirmation | Lead acceptance of the final PR size is requested. The PR exceeds the approximate 600-line guideline. Development-only isolation and regression coverage for credential delivery, persistence and rollback account for much of the cohesive diff. |

### Validation evidence

- Original code passed CI and E2E on `e249084`. Later workflows on `c09713a` were cancelled as superseded. The original final head `c3d241d` passed [CI](https://github.com/intelli-collective/ChainOps/actions/runs/48994507251) and [Compose smoke](https://github.com/intelli-collective/ChainOps/actions/runs/48994506649). Kaveesha's local integration rerun passed 577 tests with one skipped. The original Chromium verification was also author-side. [Author validation](https://github.com/intelli-collective/ChainOps/pull/447#issuecomment-7655138264)
- Claude independently verified the original Compose seed and refusals, real API sign-ins and visibility, focused tests and hosted exclusion. The independent full local suite was partial on Node 22 due to runtime and Docker runner-control limitations. An affected database suite passed on Node 24. The author-side full local result was not independently reproduced. [Claude review §8](https://github.com/intelli-collective/ChainOps/blob/522eaa5a5246f76e91ea69cbfae5242d8346b1d9/docs/reviews/193/review.md#8-testing-assessment)

| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
|---|---|---|---|
| `pnpm --filter @chainops/api exec vitest run --project unit test/demo-seed.spec.ts` | Seed and TTY | PASS | 36 tests including raw-mode transitions and hidden prompt output |
| `pnpm --filter @chainops/api exec vitest run --project integration test/demo-seed.int.spec.ts` | PostgreSQL 18 | PASS | 17 tests, also passing in shuffled order |
| `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` | Repository | PASS | Node 24.23.0 |
| `pnpm test:int` | Repository PostgreSQL suite | PASS | 74 files, 590 passed and one skipped on Node 24.23.0 |
| Rule-0 advisory, migration journal, Drizzle check and generation, `pnpm openapi:generate` | Consistency | PASS | Zero Rule-0 warnings, no schema or OpenAPI drift |
| `pnpm db:seed:demo` twice and production/hosted refusals | Isolated Compose with migrated PostgreSQL 18 | PASS | `seeded`, `already seeded`, host and container refusals exited nonzero |
| `pnpm --filter @chainops/api deploy --prod --legacy` and hosted Compose service inspection | Hosted isolation | PASS | Seed code and service are absent from the deployment package and hosted services |

- Two superseded remediation CI runs failed in subprocess pseudoterminal probes with exit status 9. The committed regression now exercises the same launcher prompt directly with a terminal-like stream, independent of a subprocess PTY wrapper. The real Linux pseudoterminal probe passed locally on the final launcher, verifying no echo and stdin-only credential delivery. [First CI run](https://github.com/intelli-collective/ChainOps/actions/runs/49006355959) · [Second CI run](https://github.com/intelli-collective/ChainOps/actions/runs/49006815087)
- The Compose rerun used the existing dev overlay with bound workspace dependencies and a temporary Cloud proxy CA for building the dev image. Neither setup adjustment is part of the PR.
- [Latest PR checks](https://github.com/intelli-collective/ChainOps/pull/447/checks) cover CI and Compose smoke on the final remediation head. Independent delta review and Achintha's acceptance remain pending.

## Fix round 2

- Prior reviewed head: `3c1a5dea1d8b4dc579bc4eaf80a900c582b6aa99`. Claude's [Round 2 review](https://github.com/intelli-collective/ChainOps/blob/1d20e2e501a2071ef0759076c643069320f6be13/docs/reviews/193/review.md#review-round-2---2026-12-12) is preserved at `1d20e2e501a2071ef0759076c643069320f6be13`.
- Test commits: `4cd761815b022ba75319b743b7efacd0e51c737b` (transport) and `e0e3fc8831685ac35f66792878147958cbb6dfc5` (extension invariants). Review the delta `1d20e2e...e0e3fc8`. The base remains `20f0a13339c66e13b22881a7b80e40485f7b4a71`.

| Finding | Status | Remediation and evidence |
|---|---|---|
| R193-08 | Fixed, pending independent verification | `apps/api/test/demo-seed.spec.ts` runs the actual launcher with a Node child in place of Docker. The preload supplies terminal-like input without a PTY and preserves real subprocess args, environment and stdio. The child verifies delivery by digest and reports only leak flags. The test verifies no credential appeared in argv, environment or captured output. The existing prompt stream test remains. |
| R193-09 | Fixed, pending independent verification | `apps/api/test/demo-seed.int.spec.ts` runs four new PostgreSQL cases using the existing private database and snapshots. An extension sees a verified baseline during inspection and insertion. A conflicting baseline prevents extension calls. A later conflict rolls back a newly created baseline and prior extension. Concurrent extended runs insert each step once. |
| R193-01, R193-02, R193-06 | Resolved, independently verified | Claude recorded these dispositions in Round 2. |
| R193-03, R193-04, R193-05, R193-07 | Pending human decisions | Lead and M5 creator attribution, fresh formal reviews, lead/M1 audit concurrence, and lead size acceptance remain open. The PR retains the specific requests. |

### Validation

- Node 24.23.0. Focused seed unit suite: **37 passed**. Focused PostgreSQL 18 suite: **21 passed**, also passing with test order shuffled using seed 193.
- Disposable scratch mutations failed as intended. Adding the generated password to Docker argv triggered `Credential appeared in Docker argv`. Placing extensions before the baseline triggered `expected 'empty' to be 'complete'` in the ordering test. The scratch worktree was removed. Neither mutation touched the ticket checkout or its commits.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, Rule-0 advisory, migration journal, Drizzle check and generation, and OpenAPI regeneration passed. No migration or OpenAPI drift.
- `pnpm test:int`: **594 passed, one skipped** across 74 files.
- Hosted runtime exclusion: The production API package excluded the seed scripts, tests, seed TypeScript configuration and seed output. Hosted Compose excluded the seed service. The serial packaging run passed after the initial parallel attempt exhausted Cloud disk space.
- Production launcher and provisioner sources are unchanged. The earlier real Compose seed evidence remains in Fix round 1. [Final-head CI and Compose smoke](https://github.com/intelli-collective/ChainOps/pull/447/checks) track this revision. Achintha's independent acceptance remains pending.
