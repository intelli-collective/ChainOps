# Claude Review - #81 feat(web): add Next.js app skeleton with route groups

## 1. Phase and reviewed revision
- Handoff: docs/reviews/81/handoff.md
- Module / developer / tool: platform / Dulmina03 / Claude Code (Claude Opus 5.5)
- Review range: 237c0312693ca6027a07d52790e55868510d6be5...20d1e9d5615c6531e87eec404d2563df47e48a88 (branch 81-add-nextjs-app-skeleton, PR https://github.com/intelli-collective/ChainOps/pull/308)
- Revision check: handoff matches the code (SHA exists, merge-base = stated base, 70 A + 1 M files match section 4; commits after the reviewed SHA touch only docs/reviews/81/handoff.md)
- Reviewer: Claude (Claude Opus 5.5), 2026-12-04. Same session as the implementation, so this is not an independent review; see section 9
- Skills applied: code-review (security-deployment-review not needed: no A–K surface; documentation-consistency limited to the folder-name check)

## 2. Overall decision
**PASS WITH WARNINGS** - all three acceptance criteria are met (AC 3 against a stand-in API), and there is one open Medium finding about build caching.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R81-01 | Medium | turbo.json:5 (affects apps/web) | `build.outputs` is `["dist/**"]`, but Next writes `.next/`. Turbo caches no output for `@chainops/web#build`. A cache hit then prints "Compiled successfully" while `.next/` is missing, so a later `next start`, Docker image build (T-P-007) or CI image job fails or ships nothing. Reproduced: `pnpm build`, `rm -rf apps/web/.next`, `pnpm build` → `cache hit, replaying logs`, and `apps/web/.next` does not exist | Add `apps/web/turbo.json` with `{"extends":["//"],"tasks":{"build":{"outputs":[".next/**","!.next/cache/**"]}}}`. This stays inside the ticket's `apps/web/**` file scope; the alternative is a root `turbo.json` change, which needs the lead | CONFIRMED | Open |
| R81-02 | Low | docs/reviews/81/handoff.md §6, §7 | The handoff marks AC 3 "Not verified". The reviewer verified it with a stand-in on :3001 (section 6), so the handoff understates it. No code impact | When fixing R81-01, record in the Fix round that AC 3 was verified with a stand-in | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| `pnpm --filter web build` passes | Met | Met | re-run in a clean worktree at 20d1e9d: "Compiled successfully" |
| `/` renders a placeholder | Met | Met | `next dev` + `curl localhost:3000/` → `<h1>Home</h1>`; a nested route (`/orgs/a/projects/b/registry/c/report`) → `<h1>Release report</h1>` |
| A request to `/api/v1/health` from the web dev server reaches the api | Not verified | Met (web side) | A stand-in HTTP server on :3001 received the request: `curl localhost:3000/api/v1/health/live` → `{"stub":true,"path":"/api/v1/health/live"}`, so the rewrite keeps the path. Re-check against the real Nest API in #79 / T-P-007 (warning W1) |
| ADR-003 r6 route layout | - | Met | all 47 routes in the build output match ADR-003 r6 and Repository-Structure §5 |
| ADR-003 r3 rewrite from env, no CORS | - | Met | apps/web/next.config.ts:6, :12-16; default matches Configuration-List `CHAINOPS_API_INTERNAL_URL` |
| ADR-003 r7 feature/shell/lib folders | - | Met | apps/web/src/features/m1-pipeline … m5-platform, src/shell, src/lib |
Not counted as requirements (proposals or open questions): Scaffold-Spec §b.4 feature `AGENTS.md` text (PROPOSED); `agentRules: false` (open question for the lead, see handoff §8)

## 7. Security observations
No security surface (A–K) touched. Checked: no secrets or `NEXT_PUBLIC_*` variables; the rewrite target comes only from the server-side env `CHAINOPS_API_INTERNAL_URL` and never from a request (no SSRF path); no server actions or route handlers (ADR-003 r2); no `.env` files in the diff; no AI attribution in commits.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| pnpm install --frozen-lockfile | PASS | PASS |
| pnpm lint | PASS | PASS |
| pnpm typecheck | PASS | PASS |
| pnpm test | PASS | PASS (config: 24 pass, 0 fail) |
| pnpm --filter web build | PASS | PASS |
| next dev + curl `/`, nested route, `/api/v1/health/live` | PASS | PASS (with a stand-in on :3001) |
- Coverage and the quality of the tests: no automated tests for web. The ticket asks for none; the Playwright smoke test is T-P-018
- Missing tests: the ADR-003 Verification `links.*` → route-exists test, which belongs with links.ts (#82)

## 9. Unverified items
- Independence: the implementer session also wrote this review. The lead's review on PR #308 is the independent check
- AC 3 against the real Nest API: needs #79 (api) and T-P-007 (Compose `http://api:3001`)
- Whether the lead accepts disabling Next's generated AGENTS.md (`agentRules: false`, `experimental.agentUpgrade: false`)
- Warnings to track: W1 = AC 3 re-check with the real API (owner: the developer of #79 / T-P-007); R81-01 (owner: Dulmina03)

---

## Review round 2 - 2026-12-04
- Previous reviewed SHA: 20d1e9d5615c6531e87eec404d2563df47e48a88; new reviewed SHA: 4eeb523e157d88ba3b43baa4f375017d19bb1ba3; delta reviewed with `git range-diff 237c031..20d1e9d 237c031..4eeb523`. The only change is the new file apps/web/turbo.json; the base is unchanged, and commits after 4eeb523 touch only docs/reviews/81/

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R81-01 | Open | Fixed and verified | apps/web/turbo.json declares `.next/**` (excluding `.next/cache/**`) and extends the root config; reproduction re-run: after `rm -rf apps/web/.next` the cache hit restores `.next/BUILD_ID`; lint and typecheck PASS |
| R81-02 | Open | Fixed and verified | handoff "Fix round 1" records AC 3 as Met (web side), with the stand-in evidence |

- New findings: none
- Decision: **PASS WITH WARNINGS** - no open findings; warning W1 (re-check AC 3 against the real Nest API in #79 / T-P-007) and the lead's answer on `agentRules: false` remain tracked. The review is not independent (same session as the implementation); the lead's review on PR #308 is the independent check
