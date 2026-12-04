# Module overview

**SPEC-CONFIRMED:** M4 analyzes the exact revision already being executed by M1, normalizes findings, applies versioned project policy and records human decisions on a run. It exists to answer “What evidence supports allowing this revision to be deployed?” rather than “Did the scanner return an empty array?” (§8, pp15–16).

| Boundary | Responsibility |
|---|---|
| Owner | Module 4 / Member 4. Human names and academic owner labels belong in engineering documentation, not product UI. |
| Inputs | M1 run/commit, build/test results/logs, source inside run container, artifact references/fingerprints; M5 project policy settings and roles. |
| Outputs | Scan execution evidence, normalized findings, historical finding context, versioned policy and evaluation evidence, run approval decisions/notes; shared audit and notification events. |
| Owned entities | security_scans, findings, release_policies, policy_results, approvals. Run approval/policy truth is logically M4-owned even where pipeline_runs carries a projection. |
| Dependencies | M1 exact-run/container/artifact context; M5 roles/project settings/audit/notification delivery. |
| Consumers | M1 receives stage results; M2 consumes eligibility evidence; M5 dashboard/report/audit/notifications consume governance evidence; authorized project members inspect UI. |
| External analyzer | Slither runs within M1's isolated run container. No external scanner SaaS is specified. |
| Shared services | M1 job infrastructure where needed; M5 roles/membership checks, recordAudit, notification events. |
| Exclusions | M4 does not compile/test on behalf of M1, sign/deploy on behalf of M2, hold deployer keys, create a second audit/inbox, or introduce Release Candidates/artifact approval states. AI assistant is future work. |

The five submodules are analysis/evidence, finding lifecycle, release policy, run approval and governance integration. Their features are defined independently of the sidebar and Figma frame names. Audit and release report screens named “M4” in Figma remain M5 capabilities in the specification (§9.8–9.9, p18).

**DERIVED architectural rule:** a gate consumer needs enough identity to verify that the scan, policy result, approval and artifact all refer to the same run. Exact function payloads are not finalized (§12, p22); this documentation defines required capabilities without pretending that HTTP routes or transport schemas already exist.

Permissions must remain two-level: a user may be Org Owner but only Developer in a project. Owner status alone does not authorize approval (§3, pp3–4). The policy configuration row grants Owner/Admin some setting rights while §8.3 emphasizes PMs; that scope is recorded as unresolved rather than broadened to all PM actions.
