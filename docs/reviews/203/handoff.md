# Review Handoff - #203 deployments list and detail

## 1. Phase
- Ticket: #203 / C-07 - deployments list and detail
- Module: M2 Deployment & Registry
- Developer: Dulmina Sithara Jayasiri / Dulmina03
- Development tool: Claude Code
- Date: 2026-12-13
- Base: `4039738`. Reviewed code head: `87bf050` (SHAs after rebasing onto `main`; later commits change review docs only).

## 2. Objective
A member can see every deployment of a project and one attempt in detail, in every status. An outsider gets not found.

## 3. Implemented
- Response parsing, polling hooks, list screen and detail screen in `features/m2-deployment/deployments/`.
- Detail polls until the result is final; `unknown` is not final. Buttons only re-read status, never resend.
- Demo seed steps: run #128, two history environments with fake wallets (no key, no RPC URL), five attempts and one registry entry.
- Deployments is enabled in the project sidebar (`shell/feature-availability.ts`).
- No API, contract, migration or dependency change.

## 4. Changed files
- A apps/api/scripts/demo-seed/extensions.ts
- M apps/api/scripts/demo-seed/main.ts
- A apps/api/test/demo-seed-deployments.int.spec.ts
- A apps/api/test/support/m1/demo-release.ts
- A apps/api/test/support/m2/demo-deployments.ts
- M apps/web/package.json
- M apps/web/src/app/orgs/[orgSlug]/projects/[projectId]/deployments/[deploymentId]/page.tsx
- M apps/web/src/app/orgs/[orgSlug]/projects/[projectId]/deployments/page.tsx
- A apps/web/src/features/m2-deployment/deployments/deployment-detail-screen.tsx
- A apps/web/src/features/m2-deployment/deployments/deployments-api.ts
- A apps/web/src/features/m2-deployment/deployments/deployments-list-screen.tsx
- A apps/web/src/features/m2-deployment/deployments/deployments.module.css
- A apps/web/src/features/m2-deployment/deployments/deployments.spec.mjs
- A apps/web/src/features/m2-deployment/deployments/deployments.ts
- A apps/web/src/features/m2-deployment/deployments/index.ts
- A apps/web/src/features/m2-deployment/deployments/load-error.tsx
- A apps/web/src/features/m2-deployment/deployments/test-stubs.mjs
- A apps/web/src/features/m2-deployment/deployments/use-deployments.ts
- M apps/web/src/shell/feature-availability.ts
- M apps/web/src/shell/navigation.spec.mjs

## 5. Approved references
- GitHub issue #203; `ChainOps-Demo-Tickets.md` C-07.
- AGENTS.md R1-R10; M2 `AGENTS.md`; ADR-025 rule 3; M2 `Acceptance-Criteria.md` M2.2.F02, M2.3.F01.

## 6. Checks run
| Command | Result |
|---|---|
| `pnpm --filter @chainops/web test` | 45 + 89 passed, 0 failed |
| `vitest run test/demo-seed` | 3 files, 60 passed, including `[AC-M2.3.F01-06]` every status and `[-07]` outsider 404 |
| seed compile with `tsconfig.seed-demo.json` | builds, 3 extension steps |
| `pnpm typecheck` | 7/7 tasks passed |
| `pnpm lint` | Workspace lint passed. `lint:root` fails on one git-ignored local file |

`pnpm test` (7/7 tasks) and `pnpm build` (4/4 tasks) also passed after the rebase.

## 7. Not done
- Browser check by the author (13 Dec, after `pnpm db:seed:demo`): the list shows all four statuses and the outsider gets not found. The detail pages were not confirmed.
- Non-author run (13 Dec, Fazreen, M5): all three "How to test" steps passed at `f1785aa`, before the rebases. Report: PR #450, comment 7668267398.
- Full `pnpm test:int` and `pnpm test:e2e` not run locally.

## 8. ASSUMPTION
- Response shapes mirror `deployments-query.service.ts`; the generated client has no response types.
- Screens were compared with Figma frames 6290:41811, 41983, 42019, 42087 (13 Dec) and the saved 42053 and 42121 screenshots.
- Demo environments have their own names so real ChainVault environments and wallets are not affected.
- Text for queued, confirming, blocked before signing, signing failed and dropped or replaced is new.
- `unknown` is shown to users as "Unknown / Reconciliation Needed" (ADR-025 3.1, ticket).

## 9. OPEN
- **Demo project side effects, for the lead to decide** (S-02's fixture exceptions covered the baseline only). After seeding, ChainVault has:
  - a permanent Unknown and a permanent pending attempt (ADR-025: an unresolved attempt blocks archive, which affects TM16);
  - run #128 in the runs list (C-05) and two more environments in the F-08 chooser;
  - a confirmed Sepolia deployment with no M4 approval, and no `m2.deployment.*` audit events.
- M1 owner to review the M1 fixture rows in `test/support/m1/demo-release.ts`.
- **Sources disagree on Unknown.** `M2.2.F02.md`, `Functional-Architecture.md` and `Data-Contracts.md` list only Pending, Confirmed and Failed for users and call Unknown an internal recovery condition. ADR-025 3.1 and the ticket show it. This follows ADR-025.

## 10. Differences from Figma
The API or a later ticket does not provide these: search and filters, "+ New deployment", "Return to review", revision, run number, requested by, approved by, contract address, Explorer link, Release report, Logs and Raw tabs. The list shows the contract name where Figma shows the revision.
