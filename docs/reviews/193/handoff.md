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
