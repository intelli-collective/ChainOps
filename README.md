# ChainOps

An open-source DevSecOps platform for Solidity smart contracts.
A GitHub push starts a pipeline run (build, test, Slither, policy); after one approval the
contract is deployed (local Hardhat or Sepolia), registered, watched and audited.
Accounts, organizations, projects, roles and permissions sit underneath.

## Status

Scaffold in progress (Sprint 0). There is no runnable application yet.

## Quick start

You need Node (exact version in `.nvmrc`), Corepack, Git and Docker.

```bash
git clone https://github.com/intelli-collective/ChainOps.git
cd ChainOps
corepack enable && pnpm install
pnpm lint && pnpm typecheck && pnpm test
```

The full local stack (`pnpm chainops:init`, `pnpm dev`) arrives with the Compose tickets. See
[Local setup](docs/predev/02-Platform/Local-Setup-and-CI-Outline.md).

## Documentation

- [Pre-Development Pack](docs/predev/00-README.md): decisions, conventions, contracts and plan
- [Requirements](docs/requirements/)
- [Contributing](CONTRIBUTING.md) and [security policy](SECURITY.md)

## Licence

[Apache License 2.0](LICENSE). See [NOTICE](NOTICE).
