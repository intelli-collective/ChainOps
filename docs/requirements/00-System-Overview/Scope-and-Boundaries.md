# Scope and boundaries

| Classification | Boundary | Source |
|---|---|---|
| SPEC-CONFIRMED | Solidity/EVM; Local Hardhat and Sepolia; GitHub App; webhook/manual runs; isolated exact-commit build/test/Slither; run policy and approval; deployment/transaction tracking; Registry; events/rules/alerts; in-app notifications; audit/dashboard/report | §1 pp1–2 |
| OUT-OF-SCOPE | Mainnet/real funds; production asset custody; new compiler/analyzer/blockchain; general non-Solidity CI; cross-chain bridges; large-scale multi-tenant guarantees; contract upgrade framework; AI assistant | §1 pp1–2 |
| SPEC-CONFIRMED | Same code, configurable self-hosted or team-hosted; install-specific GitHub App/encryption key; user-funded test ETH | §2 p2 |
| UNRESOLVED | Backend/frontend framework choices, run quotas/retention, encryption algorithm, approval defaults and monitoring policies | §12 p22; module decisions |

The scope excludes large-scale multi-tenant guarantees while still requiring organization isolation. It does not authorize weakening membership checks. Test funds and encrypted server-held deployer keys are explicit scope; this document makes no mainnet custody claim.

Figma is the observable design, not implementation proof. No repository source was inspected and no code-level verification is claimed. Earlier proposals and CONTRIBUTING choices remain historical where final baseline leaves decisions open or overrides them.
