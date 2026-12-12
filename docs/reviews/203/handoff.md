# Review Handoff - #203 deployments list and detail

## 1. Phase
- Ticket: #203 / C-07 - deployments list and detail
- Module: M2 Deployment & Registry
- Developer: Dulmina Sithara Jayasiri / Dulmina03
- Development tool: Claude Code
- Date: 2026-12-12
- Base: `20f0a13`. Reviewed code head: `ac26334`.

## 2. Objective
A member can see every deployment of a project and one attempt in detail, in every status. An outsider gets not found.

## 3. Implemented
- Response parsing, polling hooks, list screen and detail screen in `features/m2-deployment/deployments/`.
- Detail polls until the result is final; `unknown` is not final. Buttons only re-read status, never resend.
- No API, contract, migration or dependency change.

## 4. Changed files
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

## 5. Approved references
- GitHub issue #203; `ChainOps-Demo-Tickets.md` C-07.
- AGENTS.md R1-R10; M2 `AGENTS.md`; ADR-025 rule 3; M2 `Acceptance-Criteria.md` M2.2.F02, M2.3.F01.

## 6. Checks run
| Command | Result |
|---|---|
| `pnpm --filter @chainops/web test` | 45 + 89 passed, 0 failed (10 new `AC-M2.*` tests) |
| `pnpm test` | 7/7 tasks passed |
| `pnpm typecheck` | 7/7 tasks passed |
| `pnpm build` | 4/4 tasks passed |
| `pnpm lint` | Workspace lint passed. `lint:root` fails on one git-ignored local file, `.github/modernize/.runtime/agent-hooks/guardModernizeDelegation.mjs` |
| `vitest run .../deployments.controller.int.spec.ts` | 2/2 passed, including `[S-01]` outsider gets 404 for list and detail |

## 7. Not done
- **Seed data.** S-02 (#193, PR #447) is not merged, and seeded deployments need M1 rows (run, artifact, environments, wallets). Ticket test step 1 cannot be run yet.
- **Not checked in a browser**, neither layout nor live API.
- Full `pnpm test:int` and `pnpm test:e2e` not run.

## 8. ASSUMPTION
- Response shapes mirror `deployments-query.service.ts`; the generated client has no response types.
- Frames 6290:41811, 41983, 42019 and 42087 were built from the Nov-18 frame text in `figma-nodes.json`; 42053 and 42121 also had screenshots. Current Figma was not opened.
- Text for queued, confirming, blocked before signing, signing failed and dropped or replaced is new.
- `unknown` is shown to users as "Unknown / Reconciliation Needed" (ADR-025 3.1, ticket).

## 9. OPEN
- **Sources disagree on Unknown.** `M2.2.F02.md`, `Functional-Architecture.md` and `Data-Contracts.md` list only Pending, Confirmed and Failed for users and call Unknown an internal recovery condition. ADR-025 3.1 and the ticket show it. This follows ADR-025.

## 10. Differences from Figma
The API or a later ticket does not provide these: search and filters, "+ New deployment", "Return to review", revision, run number, requested by, approved by, contract address, Explorer link, Release report, Logs and Raw tabs. The list shows the contract name where Figma shows the revision.
