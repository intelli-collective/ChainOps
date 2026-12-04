# M1.4 — Run Execution

**DERIVED decomposition; underlying capabilities SPEC-CONFIRMED.**

Purpose: Isolated ordered stage execution and immutable evidence.

Boundary: owns pipeline_runs, pipeline_stages; uses M4 scan/policy; Docker; GitHub; shared queue. Related capabilities in other modules retain their own data/decision ownership.

- [M1.4.F01 — Execute the isolated six-stage pipeline](M1.4.F01.md)
- [M1.4.F02 — Observe run evidence and terminal outcomes](M1.4.F02.md)
- [M1.4.F03 — Cancel and re-run without rewriting history](M1.4.F03.md)

Relevant UI, workflows, contract and state details are specified per feature. Exact current frame mapping is added from the authorized page evidence only.
