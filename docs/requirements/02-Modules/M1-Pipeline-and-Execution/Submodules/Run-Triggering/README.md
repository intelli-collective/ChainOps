# M1.3 — Run Triggering

**DERIVED decomposition; underlying capabilities SPEC-CONFIRMED.**

Purpose: First-run, authenticated push and manual run scheduling.

Boundary: owns webhook_deliveries, pipeline_runs; uses GitHub access; configurations; durable queue. Related capabilities in other modules retain their own data/decision ownership.

- [M1.3.F01 — Create the automatic first run](M1.3.F01.md)
- [M1.3.F02 — Verify pushes and create exact-commit runs](M1.3.F02.md)
- [M1.3.F03 — Start a manual run](M1.3.F03.md)

Relevant UI, workflows, contract and state details are specified per feature. Exact current frame mapping is added from the authorized page evidence only.
