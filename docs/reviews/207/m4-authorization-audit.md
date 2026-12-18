# M4 HTTP authorization audit (read-only), found while building #207

Date: 18 Dec 2026. Scope: every controller in `apps/api/src/modules/m4-governance/http/`. No code was changed for this audit.

## Background
`@Requires(...)` is a metadata marker only. `platform/http/requires.decorator.ts` says enforcement is each service's own permission check until T-M5-007 adds a guard. A route whose service does not check `project.view` is therefore reachable by any signed-in user whose request resolves to the project, including an organization member who is not a project member.

## What happened in #207
The first version of `GET /projects/:projectId/runs/:runId/scan` relied on `@Requires("project.view")` alone and returned 200 to an organization member without project access. The `scan-read.int.spec.ts` test caught it before the first push; the route now checks `project.view`, project lifecycle and run ownership itself (`run-scan-query.service.ts`). That version was never pushed, merged or deployed.

## Findings for the existing M4 routes
| Route | Check in the service | Result |
|---|---|---|
| `GET /projects/:projectId/approvals` | `ApprovalsQueryService.assertVisible`: `permissions.can(project.view)` and `ctx.projectId === projectId`, else 404 | OK |
| `GET /projects/:projectId/approvals/:runId` | same `assertVisible`; also 404 for a deleted project or a run of another project | OK |
| `POST /projects/:projectId/runs/:runId/approvals` | controller checks `ctx.projectId`; `DecideApprovalService` checks `project.view` (404 if hidden), then `run.approve` (403), project active, run ownership | OK |

No missing project-visibility check was found in M4 controllers. The member case for approvals is covered by `governance-service.int.spec.ts` (outsider gets 404).

## Residual risk outside M4 (not audited, not part of #207)
The same pattern applies to every module until T-M5-007. Recommendation for the lead: a platform-level check or lint rule that fails a controller route whose service has no `permissions.can` / `assertCan` call, or the T-M5-007 guard, and an integration test per route with an org member who is not a project member. Not changed here.
