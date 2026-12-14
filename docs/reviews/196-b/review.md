# Claude Review - #196 F-01a, part B: real checkout

## 1. Phase and reviewed revision
- Handoff: docs/reviews/196-b/handoff.md
- Module / developer / tool: M1 / Trishan / Claude Code
- Review range: `53720db3...23c8a07a` (branch `196-checkout-real-source`, PR #466, draft, stacked on #464)
- Revision check: matches. `merge-base` with `origin/main` is `cda177f9`; only the handoff changed after `23c8a07a`. The changed files are given as a git command (24 files, confirmed).
- Reviewer: Claude (Sonnet 5.5), 2026-12-14
- Skills applied: code-review. The security and documentation checklists were not loaded as separate skills; the listed surfaces and documents were checked directly.

## 2. Overall decision
**FAIL** - a pushed repository with deeply nested folders blocks the whole worker while the source is repacked, and the Checkout time limit cannot stop it.
Blocking items: R196-09.

## 3. Critical findings
None.

## 4. High findings
### R196-09 Repacking an untrusted archive takes quadratic time and blocks the worker
- File: apps/api/src/modules/m1-pipeline/domain/source-tar.ts:74-83
- Evidence: for every file, `pack()` rebuilds each parent path with `segments.slice(0, depth).join("/")` before checking whether it was already seen. Nothing limits depth or path length. A probe ran the reviewed `repackSource` on 20,000 files (the allowed maximum), with reading the same tar as the baseline:

  | Folder depth (path length) | Compressed size | `readTarFiles` | `repackSource` |
  |---|---|---|---|
  | 200 (about 400 B) | 217 KB | 0.3 s | 6.3 s |
  | 500 (about 1 KB) | 206 KB | 0.5 s | 34 s |

  At depth 2000, 2,000 files took 51 s, which is about 8 minutes at 20,000 files (extrapolated).
- Impact: the work is synchronous, so `AbortSignal.timeout` cannot interrupt it and the Checkout limit (ADR-015 rules 6 and 6.1) is not enforced during it. The worker runs nothing else meanwhile, including other projects' jobs. Anyone who can push to a connected repository can cause this with a small push.
- Recommended fix: cap folder depth and path length (refuse with `SourceArchiveError`), and build parent paths so that the cost grows with the path length, not its square (walk up from the deepest parent and stop at the first one already seen). Add a spec with a deep-path archive.
- Status: CONFIRMED (cost measured on the reviewed code; that GitHub accepts such a push was not tried) - Open. Owner: Trishan.

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R196-10 | Low | infra/github/source-archive.client.ts:43,52 | For a commit that does not exist, `api.github.com` answers 302 and `codeload` then answers 404 (checked without a token on `octocat/Hello-World`). `!archive.ok` reports `unreachable`, so the member reads "Checkout failed", not "Commit not found on GitHub". The run still ends as Execution error. The specs mock a 404 from the API instead. | Map a 404 from codeload to `not_found` and add that case to the client spec. | POSSIBLE (confirm with an installation token on a private repository) | Open (Trishan) |
| R196-11 | Low | docs/predev/01-Decisions/ADR/ADR-015-run-sandbox.md:32-33 | Rule 1.7 says every run stores the image digest, and rule 1.8 relies on it before deleting an image. The digest is now a setting. The decision is recorded only in the handoff and in `Runner-Control.md`. | Lead records it in ADR-015, or a later ticket stores the digest per run. | CONFIRMED | Open (Trishan) |
| R196-12 | Low | application/checkout-stage.service.ts:54,70 | One digest serves every run, so the project's Node version (22/24/26, ADR-015 rule 1.1) has no effect on the image. No stage runs repository code yet. | Handle in F-01b (#210) before Build runs in the container. | CONFIRMED | Open (Trishan) |
| R196-13 | Low | application/checkout-stage.service.ts:82; domain/source-tar.ts | A refused archive shows only "Source archive cannot be used". A repository with a symlink cannot tell why it fails. | Put the reader's reason (link, size, file count) in the stage log, without paths. | CONFIRMED | Open (Trishan) |
| R196-14 | Low | infra/github/source-archive.client.ts:38 | GitHub archives follow `.gitattributes`: `export-ignore` leaves files out and `export-subst` rewrites them, so the workspace can differ from the commit. ADR-015 rule 8.2 chooses the tarball. | Confirm with a fixture, then document it as a limit next to "no submodules". | POSSIBLE | Open (Trishan) |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| #196 Fixture repo checked out at the exact SHA | Met | Met | `checkout-stage.service.spec.ts`, client spec (URL carries the SHA), runner int spec (real upload, owner 10001). Run #3 checked in the local database and stored log: `4436ed51`, 9 files |
| #196 Token absent from stored logs | Met | Met | service spec; run #3 stored logs (5 files) and worker output have no token-like string |
| F-01a step 3: a deleted commit ends as Execution error | Partially met | Met for the outcome, not for the message (R196-10) | every non-200 path fails the stage; handler int spec ends `execution_error`. Not run against a real deleted commit |
| #197 Secret echoed by fixture is masked | Deferred to F-01b | Deferred, accepted by the M1 owner (2026-12-14) | #210 |
| #197 Log over budget is truncated with a marker | not listed | Met in part A | docs/reviews/196/review.md, round 2 |
| Visible result: run page shows the Checkout stage and its log | not listed | Met (author run) | stored `checkout.log` for run #3; screen from part A. Not opened in a browser by the reviewer |

Not counted as requirements (proposals or open questions): the ASSUMPTIONs on symlinks, executable bits, the 100 MB and 20,000-file caps, and the `codeload.github.com` host.

## 7. Security observations
- **Token:** scoped to one repository with `contents: read`, not cached, revoked before the container is created. It goes to `api.github.com` only; the signed address gets no `Authorization` header and is not kept in errors. It is registered with the log masker.
- **Container:** the create spec is unchanged (`NetworkMode: none`, read-only root, all capabilities dropped). The upload checks ownership labels first and targets `/workspace` only. No user value reaches the spec.
- **Archive:** links, devices, absolute paths and `..` are refused; size and file count are capped. Depth and path length are not (R196-09).
- **Cleanup:** the container and volume are removed by the Cleanup stage or `dispose()`. No run container or workspace volume was left after the test runs.
- No migration, contract, enum, route or signer change. Commits carry `Refs #196` and no AI trailers.

## 8. Testing assessment
Re-runs used the working tree at `bc539894`, whose code equals `23c8a07a`. The only uncommitted file is a local Compose change.

| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `vitest run src/modules/m1-pipeline` | API unit PASS | PASS: 361 passed, 1 skipped |
| `vitest run --project integration src/modules/m1-pipeline` | FAIL (2), then PASS alone | PASS: 209 passed, 1 skipped |
| `pnpm lint`, `pnpm typecheck` | PASS | not re-run; pass in CI |
| CI on PR #466 at `bc539894` | - | all 14 checks pass |
| web unit `#91 drift check` | FAIL (path with spaces) | not re-run |

- Coverage and the quality of the tests: not collected. The token, redirect, ownership and cleanup cases are well covered.
- Missing tests: deep or long paths (R196-09); 404 from codeload (R196-10); a create that fails after the volume exists.

## 9. Unverified items
- A real deleted commit on a private repository (R196-10): push, force-remove the commit, re-run.
- Whether GitHub accepts the folder depths in R196-09.
- DoD A19: the PR says no non-author has run the test steps.
- Figma frame `6290:40863` not compared.
- A crashed worker, or a create that fails after the volume exists, leaves resources until the sweeper exists (acknowledged in the handoff).

---

## Review round 2 - 2026-12-14
- Previous reviewed SHA: `23c8a07a`; new reviewed SHA: `aff04f8c`; delta reviewed: `bc539894..aff04f8c` (6 files; only review documents lie between `23c8a07a` and `bc539894`).
- **Not independent:** the reviewer (Claude, Sonnet 5.5) wrote these fixes, at the owner's request. The owner or another reviewer should read `31e5b750` and `aff04f8c`.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R196-09 | Open (High) | Fixed and verified | `source-tar.ts` walks up to the first folder already written and caps depth (64), path length (1,024 bytes) and folders (20,000). The round 1 probes at depth 200 and 500 with 20,000 files are now refused in 0.3 s and 0.5 s. The slowest accepted case tried (19,900 files, 63 folders deep) takes 0.7 s |
| R196-10 | Open (Low) | Fixed and verified against a faked GitHub | a 404 from the signed address is `not_found`; new client spec. Not run with an installation token |
| R196-11 | Open (Low) | Not fixed | needs the lead's decision on ADR-015 |
| R196-12 | Open (Low) | Not fixed | belongs to F-01b (#210) |
| R196-13 | Open (Low) | Fixed and verified | the stage summary names the reason, without paths; service spec |
| R196-14 | Open (Low) | Not fixed | needs a fixture to confirm |

- New findings: R196-15 (Medium, found while fixing): `source-tar.ts` had no limit on the number of folders, so a small archive with many different deep paths could produce an output far larger than the input cap. Found by reading the code, not measured. Fixed and verified by the spec "refuses more folders than the file cap". The path fix was needed with it.
- ASSUMPTION added by the fix: no repository nests deeper than 64 folders, has paths over 1,024 bytes or has more than 20,000 folders. Such a run ends as Execution error. The PR text does not list this yet.

| Command | Result |
|---|---|
| `vitest run src/modules/m1-pipeline` | PASS: 368 passed, 1 skipped |
| `vitest run --project integration src/modules/m1-pipeline` | PASS: 209 passed, 1 skipped |
| `pnpm lint`, `pnpm typecheck` | PASS |
| CI | not yet run on the new commits at the time of writing |

- Requirements compliance: unchanged. F-01a step 3 now also has the right message, against a faked GitHub.
- Still unverified: the round 1 list, except that the folder-depth question no longer matters.

### Decision
**PASS WITH WARNINGS.** Replaces the FAIL of round 1. Open items, owner Trishan:
- R196-11, R196-12, R196-14 (Low).
- DoD A19: no non-author run of the test steps yet.
- Figma frame `6290:40863` not compared.
- A second reader for the reviewer-written fixes.
