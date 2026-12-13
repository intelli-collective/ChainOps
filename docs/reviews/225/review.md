# Claude Review - #225 feat(m1): store build artifacts and show them on the run

## 1. Phase and reviewed revision
- Handoff: none (plain branch review; acceptance taken from the ticket, `ChainOps-Demo-Tickets.md` F-03a)
- Module / developer / tool: M1 (ticket owner M5) / Fazreen / Claude Code
- Review range: `87395a2...d77362e` (branch `225-store-build-artifacts`, PR: none yet)
- Revision check: no handoff to compare. `git merge-base origin/main HEAD` = `87395a2`; 4 commits, 27 files; all commits Conventional, each `Refs #225`, no AI trailers.
- Reviewer: Claude (Sonnet 5.5), 2026-12-13. **Independence caveat:** the same session wrote this code. A non-author review and the non-author run of the test steps (DoD A19) are still needed.
- Skills applied: code-review + security-deployment-review (extraction, storage, untrusted input only) + documentation-consistency

## 2. Overall decision
**FAIL** - the ticket's visible result (the Artifacts tab on a passed run) is not built, so two of the three "How to test" steps cannot be run. The backend slice itself has no Critical or High finding.
Blocking items: R225-01

## 3. Critical findings
None

## 4. High findings
### R225-01 Artifacts tab is not built
- File: `apps/web/src/features/m1-pipeline/` (nothing added); `apps/web/src/app/orgs/[orgSlug]/projects/[projectId]/build/runs/[runNumber]/page.tsx` is still `PlaceholderPage`
- Evidence: the diff has no `apps/web` file. The real run detail screen is in open PR #449 (conflicting with `main`).
- Impact: "The Artifacts tab of a passed run lists each contract with its SHA-256" and "Test contracts and mocks are marked Test only" cannot be tested by a person. The ticket is a product ticket, so it needs screen + API + data (AGENTS section 7).
- Recommended fix: build the tab against Figma `6290:40949` using `GET .../runs/{runNumber}/artifacts`; mount it after #449 merges.
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R225-02 | Medium | `domain/artifact-extraction.ts` (header), `domain/artifact-tar.ts:162` | Only the Hardhat 2 layout is read. SP-05a and ADR-015 rule 2.1 also cover Hardhat 3 (`compilers-v3`). A Hardhat 3 repository fails closed on every build (`build_info_missing`), so the run ends Execution error. | Ask the M1 owner which Hardhat versions the demo repo uses; add the Hardhat 3 layout with a fixture from SP-05a before #210 calls ingest. | POSSIBLE (depends on the repo's Hardhat version) | Open |
| R225-03 | Medium | `domain/artifact-tar.ts:162`, `artifact-extraction.ts:19,57` | The build-info files count against the 10 MB per-file and 50 MB total caps, but only `solcVersion` and `input.settings` are used. Hardhat build-info holds all sources and compiler output and is often larger than 10 MB for a real project, which would fail the whole ingest. The 10 MB sub-cap is PROPOSED in ADR-015. | Measure the ChainVault fixture's build-info; if near the cap, exempt `artifacts/build-info/` from the per-file cap or raise it (needs owner OK: ADR-015 limits). | POSSIBLE | Open |
| R225-04 | Medium | `contracts/src/common/helpers.ts:79`, `application/artifacts-query.service.ts:69` | Pure TypeScript SHA-256 takes about 266 ms per 10 MB (node:crypto: 51 ms; measured here) and copies the file into a padded buffer. The artifacts route rechecks every file on each request, on the event loop: up to roughly 1.3 s of blocked loop at the 50 MB cap, on every page view of the tab. | Keep a server-side `node:crypto` implementation behind a server-only entry (for example a `@chainops/contracts/node` export) and keep the pure one for the browser, or cache the recheck by file size and mtime. Needs the lead's OK because it changes the contracts package layout. | CONFIRMED (benchmark) | Open |
| R225-05 | Low | `infra/artifact-store.fs.ts:3-4,54` | The header says "written once with the `wx` flag, so a second writer can never replace a stored file". `wx` only protects the temporary name; `rename` replaces an existing file on POSIX and fails with EPERM on Windows. Content is addressed by hash, so the bytes are the same, but the comment and the write-once claim are not exact. | Use `link(temporary, path)` and treat `EEXIST` as success, then remove the temporary file; correct the comment. | CONFIRMED | Open |
| R225-06 | Low | `application/artifact-ingest.service.ts:76-105` | Two concurrent ingests of the same run both see no rows; the second insert hits the unique key and throws a raw database error instead of returning `ok: false` or reusing the rows. A queue retry would find the rows, so the effect is one failed attempt. | Catch the unique violation and re-read the rows (reuse path), or take an advisory lock per run. | POSSIBLE | Open |
| R225-07 | Low | `http/artifacts.controller.int.spec.ts:189` | The test named "an archived project still answers" does not archive the project; it repeats a plain read (same pattern as `runs.controller.int.spec.ts`). DoD asks for an archived-project test. | Use the lifecycle stand-in or a seeded archived project and assert 200. | CONFIRMED | Open |
| R225-08 | Low | `infra/artifact-store.fs.spec.ts:86,98` | Two symlink tests skip when the OS refuses `symlink()` (this Windows machine). The store-level "Symlinked artifact refused" check was therefore not run locally; the tar-level symlink tests do run everywhere. | Confirm both tests run (not skipped) in Linux CI. | CONFIRMED (skipped here) | Open |
| R225-09 | Low | `pipeline.module.ts:56-60` | `ARTIFACT_STORE` and `ArtifactsRepository` are exported from `PipelineModule`, but only M1 code uses them. Another module could inject the store and read artifact bytes without the C-017 integrity check (R3). | Remove both from `exports`. | CONFIRMED | Open |
| R225-10 | Low | `packages/contracts/src/common/helpers.ts`, `apps/api/openapi.json`, `packages/api-client/src/schema.ts` | `packages/contracts` is a lead path (R4, CODEOWNERS). The ticket lists C-036, and `contracts.d.ts` already declares the helper, so the signature is unchanged; the lead still has to approve. The new route has no response schema in OpenAPI (`"200": {"description": ""}`), so the api-client type for the Artifacts tab is untyped; the other runs routes have the same gap. | Flag the lead in the PR; add a Zod response schema if the web needs the type. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| How to test 1: Artifacts tab of a passed run lists each contract with its SHA-256 | none | **Not met** (API Met, screen missing) | R225-01; route test `artifacts.controller.int.spec.ts` "lists each contract ... SHA-256" |
| How to test 2: changed stored file is detected and the artifact refused | none | Met in API and service; **Not met** on screen | `artifact-read.int.spec.ts` "a stored file changed on disk is refused"; route marks `integrity: failed` |
| How to test 3: test contracts and mocks are marked Test only | none | Met in API (`kind: test_only`); **Not met** on screen | `artifact-extraction.spec.ts`; route test shows `MockToken test_only` |
| Original: Symlinked artifact refused | none | Met at tar level; store level Not verified locally | `artifact-tar.spec.ts` (symlink, hard link); `artifact-ingest.int.spec.ts`; R225-08 |
| Original: Fingerprint recheck helper detects a changed file | none | Met | `artifact-store.fs.spec.ts` "detects a changed file", same-size case |
| Original: Contract suite passes | none | Met | `artifact-read.int.spec.ts` 17 tests, real + stand-in |
| AC-M1.5.F01 (immutable records, copied before Cleanup, Test only not deployable) | none | Records and Test-only refusal Met; "copied before Cleanup" is #210's call | `getDeployableArtifact` returns `M1_ARTIFACT_NOT_DEPLOYABLE`; nothing calls `ingestFromTar` yet |
Not counted as requirements (proposals or open questions): Hardhat 3 layout; the PROPOSED 10 MB / 2,000 file sub-caps; LATER-M1-012 storage path (the ADR-012 content-addressed key is used).

## 7. Security observations
Surfaces checked: sandbox artifact extraction (ADR-015 r11), untrusted JSON (ADR-021 r3.1), storage paths, integrity check before deploy bytes (ADR-026 r9.3).
- Tar reader: regular files and directories only; links, devices, `..`, absolute paths, drive letters, backslashes, NUL, repeated paths, PAX `size`, checksum and truncation are refused (unit-tested). Memory only; nothing from the archive reaches a disk path. OK.
- Store: keys must match `artifacts/<uuid>/<64 hex>`; `lstat` refuses a symlinked file or project folder; temporary names are not guessable keys. OK, subject to R225-05, R225-08.
- `getDeployableArtifact` rechecks size and SHA-256 and re-parses the file; Test only is refused first. The signer-side recheck (ADR-017 r3.3) is the signer's ticket.
- ABI schema: known item types, names, 500 entries, depth 8, hex bytecode; unknown keys dropped. Linked-library placeholders in bytecode fail the schema, which fails the whole run closed (accepted, ASSUMPTION in code).
- The route is `@Requires("project.view")`; denial is 404; no bytecode or storage key in the response (tested).
- No secrets, no `.env`, no signer, no container spec touched.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `pnpm --filter @chainops/contracts test` (helpers spec) | none | PASS (24 tests) |
| `vitest run --project unit` in `apps/api` | none | PASS (573 passed, 2 skipped) |
| `vitest run --project integration` `public/artifact-read` | none | PASS (17) |
| `vitest run --project integration` `application/artifact-ingest` | none | PASS (4) |
| `vitest run --project integration` `http/artifacts` | none | PASS (8) |
| `vitest run --project integration` all of `m1-pipeline` and `m2-deployment` | none | still running when this was written; result not seen |
| `pnpm lint`, `pnpm typecheck` | none | PASS through the pre-commit hook on each commit |
| CI (`gh pr checks`) | none | not available: no PR yet |
- Coverage and quality: new logic has negative cases (hostile tar, bad ABI, missing build-info, changed file, another project, denied permission, delivered twice). Test names carry AC IDs.
- Missing tests: archived project (R225-07); concurrent ingest (R225-06); store-level symlink in an environment that can create symlinks (R225-08); the web screen (not built).

## 9. Unverified items
- The M1 + M2 integration run was unfinished at review time. Verify with `pnpm test:int` or CI after the push, because `PipelineModule` no longer binds the TEMP-STAND-IN for `ARTIFACT_READ_SERVICE` and now needs `ConfigService` for the store.
- Hardhat 2 layout (`.dbg.json` -> build-info) is an ASSUMPTION verified only against fixtures written in this branch, not against a real Hardhat build. Verify with a real ChainVault build archive.
- Behaviour with the real Docker `GET /containers/{id}/archive` output (header format, PAX use) is untested until #210.
- Non-author run of the "How to test" steps (DoD A19): not done.

## Review round 2
- Reviewed revision: `243d559` (delta `d77362e..243d559`: 5 commits). Reviewer: Claude (Sonnet 5.5), 2026-12-13, same session as the author (independence caveat unchanged).
- Re-run: contracts helper specs (62 pass); api unit (574 pass, 2 skipped); integration `artifact-read`, `artifact-ingest`, `artifacts` route (29 pass); web `artifacts.spec.mjs` (5) and DOM specs (67 incl. 8 new); web lint, typecheck, `tokens:check` clean.

| ID | Outcome |
|---|---|
| R225-01 | **Partially fixed.** The Artifacts tab is built (`apps/web/src/features/m1-pipeline/artifacts/`, route `build/runs/{runNumber}/artifacts`) to Figma `6290:40949`, with SHA-256, Kind and an integrity warning, and 8 DOM tests. It is reachable by URL only: the run detail page and its tab strip belong to PR #449 (still open, conflicting), and nothing links to the route yet. Not run in a browser; not run by a non-author. |
| R225-02 | Not fixed. Needs a real Hardhat 3 build archive; no layout is documented in SP-05a. Question for the M1 owner. |
| R225-03 | Not fixed. Changing the ADR-015 sub-caps is the M1 owner's decision (module AGENTS: stop and ask). Needs the ChainVault build-info size. |
| R225-04 | Fixed and verified. `sha256OfStoredBytes` uses `node:crypto` found at run time (`process.getBuiltinModule`) and falls back to `sha256Portable`; both are tested against `node:crypto`. |
| R225-05 | Fixed and verified. Files are hard-linked into place (`EEXIST` is success), temporary names are random; a concurrent-write test found and fixed a clash in the first version. |
| R225-06 | Fixed and verified. `insertOnceInTx` takes a per-run advisory lock; the ingest test runs two ingests at once (one inserts, one reuses). |
| R225-07 | Fixed and verified. The route test archives the project (`archivedAt` set) and expects 200. |
| R225-08 | Not fixed here (Windows cannot create symlinks). Check that both store tests ran in Linux CI on PR #459. |
| R225-09 | Fixed. `ARTIFACT_STORE` and `ArtifactsRepository` are no longer exported; the HTTP module provides its own instances. |
| R225-10 | Not fixed. Lead approval for `packages/contracts` is requested in the PR. The route still has no OpenAPI response schema, so the web side parses the body by hand (as the runs screens do). |

New observations:
- **R225-11 (Medium, CONFIRMED):** the demo seed (`test/support/m1/demo-release.ts` via `seedRun128`) stores run #128's artifacts with placeholder storage keys. The tab will show them as "Integrity check failed", and `getDeployableArtifact` refuses them. Fixing it needs the `demo-seed` service to mount the `storage` volume (`infra/compose`, a lead path) so real files can be written. Not changed.
- **R225-12 (Low, CONFIRMED):** Figma `6290:40949` has no SHA-256 column and has a "View record" link (F-03b). The ticket asks for the SHA-256, so it is shown under the compiled file name with a copy button, and "View record" is left out. Needs a design note (AGENTS section 8, point 4). The integrity warning is also not in the frame.
- Pre-existing, not from this branch: on Windows, `packages/contracts` `facades.spec.ts` (141 tests, path separators) and `apps/web` `tokens.spec.mjs` "drift check" (doubled `C:\C:\` path) fail; they pass on Linux CI.

**Decision after round 2: FAIL (unchanged).** Open blockers: R225-01 (tab not reachable from a run and not browser-checked), R225-11 (demo data shows failed integrity). Everything else is Medium/Low and has an owner decision or a CI check pending.

## Review round 3
- Reviewed revision: `046338f` (delta `a42a915..046338f`: demo seed). Reviewer: Claude (Sonnet 5.5), 2026-12-13, same session as the author.
- **R225-11: Fixed and verified (tests only).** `demo-seed` mounts the `storage` volume and gets `CHAINOPS_STORAGE_DIR` (`infra/compose/compose.dev.yaml`; `docker compose config` renders). A new seed step, `demoArtifactFilesStep`, stores run #128's two files and points the rows at them with their real SHA-256. A database seeded before this is repaired on the next run (placeholder rows count as "not done"); a missing row is a conflict. The M2 demo deployment now records the same SHA-256 as the artifact.
- Re-run: `test/demo-seed-artifacts.int.spec.ts` (new, 4 tests: repair, idempotent, tab data verified, deployable bytes readable, mock refused, conflict), `demo-seed-deployments.int.spec.ts`, `demo-seed.int.spec.ts` (30 pass); artifact-read, artifacts route and ingest suites (29 pass); api unit `demo-seed.spec.ts` (37 pass); lint and typecheck clean.
- Unverified: the real `pnpm db:seed:demo` against the running Compose stack (Docker volume permissions, the `tsc` build inside `demo-seed`). Verify by running it once and opening `/orgs/{org}/projects/{project}/build/runs/128/artifacts`.
- Existing rows seeded before this keep the older "e5…" SHA-256 on the demo deployment (history only; the step does not rewrite M2 rows).
- Decision unchanged: **FAIL** until R225-01 is closed (tab reachable from a run, browser check, non-author run).

## Review round 4
- Reviewed revision: `5716216` (delta `26999a6..5716216`: run tabs). Reviewer: Claude (Sonnet 5.5), 2026-12-13, same session as the author.
- **R225-01: Partially fixed (was High).** The run page `build/runs/{runNumber}` now shows a tab strip (`RunTabs`, Figma `6290:40980`) with Summary and Artifacts; Artifacts links to `.../artifacts`, which shows the same strip with Artifacts current. Re-run: web DOM specs (10 in `artifacts-dom.spec.mjs`, incl. 2 new), shell specs (9), web lint and typecheck clean.
- Still open on R225-01: the run page body is still the placeholder (the real run screen is PR #449, conflicting with `main`), so #449 and this PR both change `[runNumber]/page.tsx`; whoever merges second resolves it by keeping #449's screen and rendering `<RunTabs current="summary" />` in it. Build logs, Test logs and Findings tabs are not listed because they have no screen. Not run in a browser; not run by a non-author.
- Decision unchanged: **FAIL** until the browser check and the non-author run (DoD A19) are done.

## Review round 5
- Reviewed revision: `9910e12` (no code change; a run of the real stack). Reviewer: Claude (Sonnet 5.5), 2026-12-13, same session as the author. Not a non-author run.
- Ran: `docker compose down --volumes`, `up -d`, `pnpm db:seed:demo` equivalent (`infra/compose/scripts/seed-demo.mjs`), then HTTP calls signed in as the demo PM.
- **R225-11 verified on the real stack.** `GET /api/v1/projects/{id}/runs/128/artifacts` returns Escrow (`deployable`, 462 bytes, `30eb69f7…`) and MockToken (`test_only`, 159 bytes, `a0463e09…`), both `integrity: "verified"`, compiler 0.8.28. Unknown run gives 404; no session gives 401. The run page HTML links to `.../runs/128/artifacts`; the tab page answers 200.
- **New finding R225-13 (Medium, CONFIRMED, lead path `infra/compose`):** on a fresh stack the `storage` volume is created owned by `root`, while the api, worker and demo-seed run as `node` (uid 1000). The first seed failed with "Demo seed failed" (the real cause was `ArtifactStoreError`, hidden by the seed's generic message). I fixed my local volume with a one-off `chown node:node` in a root container. Not changed in the repo. Without a fix, #210 (the worker storing artifacts) will fail the same way on any new stack. Fix options: an init step or `chown` in the Compose file, or create the directory in the image with the right owner. Needs the lead.
- **Not verified:** no browser was available in this session, so the tab's look (columns, badges, copy button, tab strip against Figma `6290:40949`) is unchecked; the page is client-rendered, so the HTML holds no table rows. The non-author run (DoD A19) and Linux CI results are still open.
- Decision unchanged: **FAIL** until the visual check and the non-author run are done.

## Review round 6
- Reviewed revision: `bc13035` (no code change since round 5). Reviewer: Claude (Sonnet 5.5), 2026-12-13.
- **Non-author run (DoD A19): reported by the developer, not seen by the reviewer.** A teammate of the M1 lead (Trishan) ran the three "How to test" steps on `bc13035`. Reported result: all three passed (SHA-256 shown per contract; a changed stored file is detected and refused; MockToken is marked Test only). Tester's name, date and screenshots: UNAVAILABLE - not given to the reviewer; the tester should confirm in a PR comment. Whether the tab was compared with Figma `6290:40949`: UNAVAILABLE.
- **R225-01: Fixed and verified** on the strength of that run (tab reachable from the run page; checked in a browser by someone other than the author).
- CI on PR #459 at the time of this round: 14 of 14 checks pass (`gh pr checks`), including `test-unit` and `test-integration` on Linux. The CI log was not opened, so that the two symlink tests ran rather than skipped is still UNVERIFIED (R225-08).
- Still open, none High or Critical: R225-02 (Hardhat 3 layout, M1 owner), R225-03 (build-info vs 10 MB cap, M1 owner), R225-08 (check the Linux log), R225-10 (lead approval for `packages/contracts`), R225-13 (root-owned `storage` volume in `infra/compose`, lead; blocks #210 on a fresh stack).
- **Decision: PASS WITH WARNINGS.** No open Critical or High finding, and the ticket's three test steps are met. The warnings above stay open until the named owner fixes or accepts each one. This does not replace the M1 owner's and the lead's approval.

## Review round 7
- Reviewed revision: `bc13035` (code unchanged; the report was `cea0fa9`). Reviewer: Claude (Sonnet 5.5), 2026-12-13.
- **Non-author run (DoD A19): done and confirmed in writing.** Tester: `@achinthailusha` (a person who did not write this ticket), PR #459 comment, 2026-12-13. Reported result: manual UI tests passed for artifact rows, kinds, SHA-256 copying, refresh, tamper detection, and recovery after restoring the file. The comment does not list the three ticket steps one by one, does not say which commit was tested (the earlier report said `bc13035`), and has no screenshots or Figma comparison. Those stay UNAVAILABLE. The comment text is the evidence; the reviewer did not see the run.
- **Mapping to the ticket's steps:** step 1 (SHA-256 per contract) and step 3 (Test only) are covered by "artifact rows, kinds, SHA-256 copying"; step 2 (changed file detected and refused) by "tamper detection". "Recovery after restoring the file" also shows the tab goes back to verified.
- **Setup problems the tester hit** (the tester asks that they are resolved or documented before merge):
  - **R225-13 confirmed** (Medium, now CONFIRMED by a second person): the `storage` volume needs an ownership fix on a fresh stack. Still not changed (`infra/compose` is a lead path).
  - **R225-14 (Low, CONFIRMED by the tester's report):** the web build needed a rebuild of `packages/contracts` first. This branch adds `sha256OfStoredBytes` to the contracts package, so a stale `dist` hides it (the author hit the same in the commit hook). Local-Setup does not say to rebuild after pulling. Fix: one line in `docs/predev/02-Platform/Local-Setup-and-CI-Outline.md` (lead path) or a `pnpm dev` pre-step.
  - **R225-15 (Low, POSSIBLE):** the tester needed a separate database because older demo data conflicted. The demo seed refuses partial or conflicting data by design (the author hit the same message on an old database). Not known whether this came from the new `demoArtifactFilesStep` (it reports a conflict if an artifact row is missing) or from the older demo data check. Confirm by asking the tester for the exact message. Workaround: `docker compose down --volumes` and seed again.
- Linux CI log for the two symlink tests (R225-08): still UNVERIFIED.
- **Decision: PASS WITH WARNINGS** (unchanged outcome; R225-01 and DoD A19 are now closed on the tester's written confirmation). Open warnings and owners: R225-02, R225-03 (M1 owner); R225-10, R225-13, R225-14 (lead); R225-08 (check CI log); R225-15 (confirm cause).
- **Merge readiness:** not ready. CODEOWNERS approvals from the M1 owner and the lead are still missing. The tester's request to resolve or document the setup issues should be answered first: either fix R225-13 and R225-14 in this PR (lead paths, lead must agree) or have the lead accept them in writing as follow-ups.

## Review round 8
- Reviewed revision: `99ff767` (delta `ef135e5..99ff767`: Dockerfiles and Local-Setup). Reviewer: Claude (Sonnet 5.5), 2026-12-13, same session as the author.
- **R225-13: Fixed for new volumes, partly verified.** `infra/compose/dev.Dockerfile` and `apps/api/Dockerfile` now create `/var/lib/chainops/storage` owned by `node`; a new named volume copies that owner. Checked on the rebuilt dev image: a fresh volume is owned by `node` and writable. Not verified: the production image (`apps/api/Dockerfile`, not built), and the full seed on a freshly rebuilt stack (the dependency install was still running when this was written). A `storage` volume made before this change stays root-owned until `down --volumes` (documented).
- **R225-14: Fixed (documented).** Local-Setup §2.1 says to run `pnpm build` after pulling a `packages/contracts` change before host-side typecheck, hooks or web build.
- **R225-15: Documented, cause still unconfirmed.** Local-Setup says an older demo database can make the seed refuse and how to reset it. Whether the new `demoArtifactFilesStep` can cause the conflict on its own is still unknown; ask the tester for the exact message.
- Lead paths changed in this round: `infra/compose/dev.Dockerfile`, `apps/api/Dockerfile`, `docs/predev/02-Platform/Local-Setup-and-CI-Outline.md`. The lead must approve them.
- **Decision: PASS WITH WARNINGS** (unchanged). Open: R225-02, R225-03 (M1 owner); R225-10 and the new lead paths (lead approval); R225-08 (Linux CI log); R225-15 (cause).

## Review round 9
- Reviewed revision: `9ec7cd1` (no code change; a run of the real stack). Reviewer: Claude (Sonnet 5.5), 2026-12-13.
- **R225-13: Fixed and verified for the dev stack.** After `down --volumes` and `up --build` with the new `dev.Dockerfile`, the `storage` volume is owned by `node`, the seed printed `seeded` with no manual `chown`, and the artifacts API returns Escrow (`deployable`) and MockToken (`test_only`), both `integrity: verified`.
- Still not verified: the production image (`apps/api/Dockerfile` was not built), the Linux CI log for the symlink tests (R225-08), and the cause of the tester's demo-data conflict (R225-15).
- **Decision: PASS WITH WARNINGS** (unchanged). Open owners: R225-02, R225-03 (M1 owner); R225-10 and the lead paths (lead); R225-08, R225-15 as above.

## Review round 10
- Reviewed revision: `24574e6` (PR #459 head after two rebases onto `main`; 21 commits). Reviewer: Claude (Sonnet 5.5), 2026-12-14, same session as the author.
- **Rebase:** the branch conflicted with `main` (the PR showed `CONFLICTING`, so CI did not run on the later pushes). It was rebased twice. Conflicts: `temp-stand-in.providers.ts` (the artifact stand-in is removed; `PROJECT_SETUP_SERVICE` was already removed on `main`), `apps/web/package.json` (test script and the `#m1/artifacts` alias, next to `main`'s `#m1/environments`), `demo-seed/extensions.ts` and `demo-release.ts` (`main` added `demoRunsStep`; the artifact-files step runs after the release step), and the run page. `main` now has the real run screen, so `RunTabs` (Summary and Artifacts) is rendered inside `RunScreen` and the page file is unchanged. The stand-in unit test now uses `PIPELINE_LIFECYCLE_HOOKS`. The tester's commit `bc13035` no longer exists on the branch.
- **One mistake, caught before the push:** a failed conflict-resolution script still let `git add` and `rebase --continue` run, so conflict markers were committed in `apps/web/package.json` for a short time. They were fixed into the same commit, and every commit was checked for markers before the push.
- **New failure found by CI and fixed:** on `8d7b013`, `test-integration` failed. `test/demo-runs-compat.int.spec.ts` (new on `main`) runs the full demo seed, and the artifact-files step wrote to the real storage path (`ArtifactStoreError write_failed`). The spec now uses a temporary storage folder, like `demo-seed-deployments.int.spec.ts`. The earlier local run missed it because the test filter did not name this spec.
- **CI on `24574e6`: 14 of 14 checks pass**, including `test-integration` and `test-unit`.
- **R225-08: Fixed and verified.** The CI log shows `artifact-store.fs.spec.ts` with 17 tests and none skipped, so both symlink tests ran on Linux.
- **R225-13 and R225-14: Fixed** (round 8, checked on the dev stack in round 9). The production image (`apps/api/Dockerfile`) built in the `build` check (passed); starting it with a fresh volume was not tried.
- **Tester result:** `@achinthailusha` tested `bc13035` (round 7). The code is the same, plus the rebase and the storage fix. A re-run on `24574e6` is for the approvers to decide.
- **Merge state:** `MERGEABLE`, no conflicts. Blocked only by missing approvals.
- **Who must approve (CODEOWNERS):** this PR changes `packages/contracts`, `packages/api-client`, `infra/`, `docs/predev/`, `apps/api/Dockerfile` and `apps/api/openapi.json`, all owned only by `@Trishan0`. The M1 module paths accept `@Trishan0`, `@kaveesha-neth`, `@Dulmina03` or `@achinthailusha`, but that does not cover the lead paths.
- **Open warnings:** R225-02 and R225-03 (M1 owner decisions), R225-10 (lead approval for `packages/contracts`), R225-15 (cause of the tester's demo-data conflict unknown; the tester's exact message is needed).
- **Decision: PASS WITH WARNINGS** (unchanged).
