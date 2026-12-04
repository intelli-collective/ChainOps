# Data responsibilities and contracts

The following fields are **SPEC-CONFIRMED as the preliminary data-model overview**, not a finalized SQL schema (§11, p21). No SQL types, new mandatory fields, indexes or cascade actions are inferred.

| Entity | Confirmed key fields | Created by | Updates and retention | Consumers |
|---|---|---|---|---|
| security_scans | id, run_id, commit_sha, tool, status, started_at, finished_at | M4 analyzer stage | Execution status/timing reflects scan; retention/delete behavior undefined | M1 run view; M4 scan/findings/review; M5 report |
| findings | id, project_id, code (SLT-001 example), severity, title, file, line, contract, status, first_seen_run, last_seen_run, fixed_in_run | M4 normalization | Comparison marks new/present/fixed; PM acknowledgement; representation of presence and risk acceptance unresolved | M4 UI/policy/review; M5 dashboard/report |
| release_policies | id, project_id, version, rules, created_by | Authorized policy save | Versioned; historical policy-result references preserved. Exact policy delete/retention unspecified | Policy stage, review/report |
| policy_results | id, run_id, policy_version, decision, evidence, evaluated_at | M4 exact-run evaluation | Stored result remains distinct from raw findings. Reevaluation/version selection unspecified | M1 run projection; M2 gate; M4 review; M5 report |
| approvals | id, run_id, reviewer_id, decision, note, is_self_approval, created_at | Authorized PM decision | Same approval never counted twice. Decision reversal and immutable-record rules beyond attribution unspecified | M2 gate; M4 queue/review; M5 report/audit |

## Owned truth versus shared storage

M1 owns `pipeline_runs`, including preliminary `policy_result` and `approval_status` fields. M4 is the logical source of those governance decisions (§10.1–10.2, pp18–19). **DERIVED:** any copied run fields must agree with M4 evidence; exact projection transaction/synchronization strategy is unresolved. Do not let two modules independently author incompatible statuses.

M5 owns `projects.required_approvals` (MVP: one decision), `projects.allow_self_approval` (per-project, PM-controlled, default false), the project run-approver list, role membership, `audit_events` and `notifications`. M4 reads settings and calls services; it does not maintain replacement tables. M1 artifacts are immutable and hold fingerprints/paths; M4 consumes references for review, not a newly compiled deployment artifact. (Updated Dec 2026 — RC-01, E-0070; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))

## Traceability and security

The evidence chain is commit SHA → M1 run → M4 scan/finding evidence and policy version/result → PM run decisions → M2 deployment transaction/Registry → M3 runtime evidence. The release report is an M5 aggregation of this chain. Run IDs, reviewer IDs, project IDs and artifact references must not be substituted across projects (**DERIVED from organization/project isolation and exact-run requirements**).

Password hashes, deployer private keys and RPC secrets are not M4 inputs. Scan logs/source lines may contain sensitive project information; authorization and M1 log masking must remain intact. Fine-grained encryption/retention policy for scan source snippets is unspecified. Historical finding storage and audit evidence must be designed without claiming that the overview list finalizes schema columns.

## Unresolved relationship detail

The overview `findings` table is project/history oriented, while each successful scan reports a set of finding observations. A per-scan observation association may be needed (**PROPOSED**) to support historical accurate comparisons; it is not a confirmed extra table. Cross-scan matching, acknowledgment-note/history storage and full explanatory finding data are not fully represented by the starting field list. Resolve these before final SQL design.
