# Deployment models

**SPEC-CONFIRMED — PDF §2 p2.** Self-hosted and team-hosted installations run the same code; configuration changes, not product behavior or authorization rules. This is a deployment model, not evidence of an existing production deployment.

| Concern | Self-hosted | Team-hosted |
| --- | --- | --- |
| Operator | User's own team | ChainOps team |
| Location | Laptop localhost or user's VPS | Team VPS with public domain |
| Users | Operator's own team | Anyone signing up, isolated by organization |
| Deployer keys | Encrypted on operator's server | Encrypted per environment on team server |
| GitHub App | Install-specific app created during setup | Team's app |
| Database and queue | PostgreSQL in stack | Same PostgreSQL-backed design |
| Local chain | `hardhat-node` inside stack | Shared test chain inside stack |
| Public test network | Sepolia | Sepolia |
| Test ETH | User funds environment wallets | User funds environment wallets |

The stack consists of `web`, `api`, `worker`, `postgres` and `hardhat-node`, plus Docker access for worker-created execution containers. `hardhat-node` is reached at `http://hardhat-node:8545`; it is not an RPC process expected on the browser user's laptop. Shared Local Hardhat is for quick checks; the baseline directs real testing to Sepolia.

## Installation lifecycle

The setup page uses GitHub's app-manifest flow to create the installation's GitHub App. Callback and webhook addresses point to that installation. Laptop installs need an externally reachable webhook tunnel using smee.io or ngrok; a domain-based VPS install does not need that tunnel. The application then stores organization installation IDs and granted repository metadata. Separate per-repository webhooks are excluded by §5.1 p5.

`.env` holds the database password, wallet-key encryption key and GitHub App details. These never enter the repository. Every install has its own encryption key. Although `.env` is confirmed as install configuration, exact encryption algorithm and long-term master-key placement remain open in §12 p22; AES-GCM is only a proposal.

## Persistence and resets

Database metadata and file-backed logs/artifacts must survive execution-container cleanup (DERIVED from §§5.4–5.5 p7). Volume names, mount paths, object-storage adapters, backup schedules, restoration targets and PostgreSQL failover are not specified. Do not claim them as installed.

On a Local Hardhat restart the deployed contracts disappear; ChainOps detects this and marks affected Registry entries `Local network reset` (§2 p2; §6.5 p9). Detection criteria and coordination with watchers/deployment reconciliation are unresolved. A display-only status change cannot make a missing contract available again.

## Proposed operational completion work

**PROPOSED:** document required configuration with secret placeholders; persist database/files outside run containers; define backup/restore and encryption-key recovery together; isolate Docker control from public API inputs; health-check worker, queue, DB and RPC; provide startup migration and queue-reconciliation steps. Exact ports, TLS termination, host sizing, image tags and resource quotas require deployment decisions. No numerical availability or scale target is in the baseline.
