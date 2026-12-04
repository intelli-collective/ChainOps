# M2 module overview

**SPEC-CONFIRMED:** updated System Specification §§6, 10.1–10.4 and 11, PDF pp8–9, 18–22. M2 owns deployment wizard, cost/funding checks, submission/confirmation orchestration, every deployment attempt and Contract Registry. It verifies the recorded results of M1/M4 and never recompiles or scans. The problem is to preserve a trustworthy boundary between “validated code,” “requested transaction,” “submitted transaction,” and “confirmed deployed contract.”

## Boundary and ownership

| Boundary | Included | Excluded / owner |
|---|---|---|
| User input | Select run/Deployable artifact/environment, ABI constructor values, funding review | Pipeline configuration/build artifacts/environments/wallet generation: M1 |
| Governance | Read run approval/policy evidence and enforce at execution | Approve/reject/policy evaluation: M4 |
| Signing | Build transaction and request internal M1 signing | Private-key custody/decryption: M1; no key in M2 |
| Chain operations | RPC submission, receipt/confirmations, unknown outcome reconciliation | Mainnet, production assets, arbitrary networks: OUT-OF-SCOPE (§1, pp1–2) |
| Data | deployments, transactions, registry_entries | Runs/artifacts: M1; approvals: M4; watchers/events: M3 |
| Runtime context | Show M3 events/health on Registry contract page | Background monitoring/indexing/rules: M3 |
| Shared platform | Call M5 role checks, recordAudit, notification events and release report | Separate audit tables or custom roles: excluded by §§3/9.8 |

## Inputs, outputs and consumers

Inputs are selected project/actor, run/commit/outcome, immutable artifact/ABI/creation bytecode/fingerprint, environment/deploy rule, balance, constructor values and approval evidence. Output is a persistent attempt plus its transaction hash/receipt/status, eventual address and one Registry entry on confirmed success. M3 consumes Registry contract/network/ABI context; M5 consumes deployment/Registry context for dashboard, audit, notifications and release report; project users inspect history. GitHub is not queried by M2 to rebuild source.

The platform runs self-hosted or hosted from the same code. Local Hardhat is `http://hardhat-node:8545` inside the Compose stack, not the browser user’s laptop. Hosted Local is shared test infrastructure; Sepolia is the supported public test network. Environment funding uses test ETH supplied by users (§2, p2).

## Submodule responsibilities

M2.1 produces validated input context, not chain success. M2.2 owns execution and uncertainty until reconciled. M2.3 keeps all attempts, including failures, inspectable. M2.4 creates identity only from confirmed success and preserves version/reset provenance. Details and dependencies appear in each feature specification. Shared services are referenced rather than redefined.

## Readiness

The product invariants are usable for implementation and testing. Exact public endpoints, backend framework, signing/event payloads, nonce/idempotency algorithm, state vocabulary normalization, version family rules and reset detection remain open. All eight features are **PARTIALLY DEFINED**; a developer can implement contracts and validation scaffolding while these decisions are settled. No claim of production deployment or implementation verification is made.
