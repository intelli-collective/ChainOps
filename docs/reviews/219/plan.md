# #219 release policy stage: plan

Sources: ADR-022 r3, r5; ADR-026 r2, r13; C-009; Deferred-Decisions/M4 (#162); Figma 6290:44565, 6290:46159.

## Stages (one commit each)
1. `domain/policy-evaluation.ts`: rules + finding counts to decision and reasons. Blocked > Review required > Allowed. Table tests.
2. `application/policy-stage.service.ts`, called by `StageService.evaluatePolicy`: system actor and permission check, one stage evaluation per run (replayed), evidence checks, policy version current at stage start. Integration tests and the C-009 contract suite on the real service.
3. `GET projects/:projectId/runs/:runId/policy` (`project.view`), M4-owned response schema; regenerate OpenAPI and client.
4. Policy Decision page at `build/runs/[runNumber]/policy`.
5. Link and blocked state on M1's run screen (needs the owner decision below; M1 review).

No migration, no change to `packages/contracts`, no new dependency.

## Assumptions
- Every finding counts, dependency findings included; acknowledgement never changes the result (BR-005).
- Reasons are plain sentences; no stored format is defined.
- Missing evidence means: no succeeded scan for this run, commit and branch, Build or Test not passed, or no policy version. An empty artifact list is not treated as missing.

## Decisions for the owner
- Editing `m1-pipeline` run screen (AGENTS.md §8.6).
- Figma shows "2 Security Reviewers" and a "Compiler errors" row; ADR-022 has one approval.
