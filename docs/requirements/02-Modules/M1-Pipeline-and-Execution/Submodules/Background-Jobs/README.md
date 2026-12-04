# M1.7 — Background Jobs

**DERIVED decomposition; underlying capabilities SPEC-CONFIRMED.**

Purpose: Durable shared work and cleanup recovery.

Boundary: owns jobs if non-pg-boss backend; uses PostgreSQL; worker; M2/M3/M5 job producers. Related capabilities in other modules retain their own data/decision ownership.

- [M1.7.F01 — Schedule durable background jobs](M1.7.F01.md)
- [M1.7.F02 — Recover orphan containers and bound run lifetime](M1.7.F02.md)

Relevant UI, workflows, contract and state details are specified per feature. Exact current frame mapping is added from the authorized page evidence only.
