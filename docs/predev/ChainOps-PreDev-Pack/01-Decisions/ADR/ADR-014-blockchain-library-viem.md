# ADR-014 — Blockchain client library: viem

Status: Accepted (owner, 2026-12-03, Gate 1) [Gate1 OQ-08]. Closes the "blockchain client library" OPEN item of S-CTX §4.

Terms used here:
- **Blockchain client library**: TypeScript code that talks to an Ethereum node over JSON-RPC, encodes and decodes contract data, and signs transactions.
- **RPC** (remote procedure call): here, the JSON-RPC HTTP endpoint of a chain node (`hardhat-node` or a Sepolia provider).
- **ABI**: the JSON description of a contract's functions and events, used to encode calls and decode events.
- **Local account** (viem): an account object built from a private key in memory, which signs without a wallet app.
- **Transport** (viem): the part of a viem client that sends JSON-RPC requests (for example `http()`).

## Context
- Needed for: deployer wallet address derivation and transaction signing (M1 signer, called only by M2's deployment worker; BR-010, NFR-010, FR-M1-070/071); constructor-argument encoding and broadcast (M2); receipts and confirmations (M2, NFR-013); event and transaction decoding, block reads (M3, NFR-015, NFR-017).
- Networks: Local Hardhat (chain 31337, `http://hardhat-node:8545`, account #0, 1 confirmation) and Sepolia (11155111, generated wallet, 2 confirmations). No mainnet, no key import, no MetaMask (master prompt §1.3).
- Gate 1: viem 2.x; key randomness from Node `crypto.randomBytes` [OQ-08]; two root keys, AES-256-GCM, wallet generation is a worker job [OQ-15 → ADR-016]; JSON numbers as decimal strings (ADR-005).
- The rest of the key work (generation, encryption, signer boundary, nonce coordination) is decided in ADR-016 and ADR-017; this ADR fixes the library only.

## Decision
1. Use **viem 2.x**, pinned exactly at **2.58.8** (npm `latest`, published 2026-11-26). Upgrades are deliberate PRs within 2.x. viem 3 exists only as a pre-release (`next` tag `3.0.0-next.16`); moving to 3.x needs a new ADR after its stable release.
2. **Where viem may be imported:**
   - `apps/api/src/modules/m1-pipeline/**` — signer, environment RPC client factory, wallet address derivation.
   - `apps/api/src/modules/m2-deployment/**` — deploy-data encoding, broadcast of signed bytes, receipts, confirmations.
   - `apps/api/src/modules/m3-monitoring/**` — logs, blocks, transactions, receipts, ABI decoding.
   - `packages/contracts` — types only (`Address`, `Hex`, `Abi`).
   - `apps/web` — pure utilities only (`formatUnits`, `getAddress`, `isAddress`). The browser never creates a viem client and never talks to an RPC.
   - Other modules call these modules' public interfaces instead.
3. **Key randomness does not come from viem.** Wallet generation (worker job, ADR-016) creates 32 bytes with Node `crypto.randomBytes(32)`, checks `0 < key < n` (the secp256k1 group order), and passes the hex key to viem's `privateKeyToAccount` only to derive the address. viem's `generatePrivateKey()` is **not** used (in 2.58.8 it calls `secp256k1.utils.randomPrivateKey()` from its noble dependency; we keep one randomness source, as decided).
4. **Signing**: the M1 signer builds the local account with `privateKeyToAccount(key)` only inside the signing call, signs with the account's transaction-signing method, and drops the reference immediately (plaintext lifetime rules in ADR-016/017). Accounts are never cached, logged or put in job payloads. No JSON-RPC wallet methods (`eth_sendTransaction`, `eth_accounts`) are used, not even on Local.
5. **RPC clients**: only M1 creates viem public clients, through one factory `m1.rpc.clientFor(ctx, environmentId, purpose)` (name aligned with ADR-016/017, lead 3 Dec). M2 and M3 receive the client object, never the URL (IMP-C-034, ADR-016/021). The factory applies the RPC rules of ADR-021 (https only for Sepolia, private-address refusal, timeouts, response-size cap, `eth_chainId` check). If viem's `http()` transport cannot host those checks, the factory uses viem's `custom()` transport around our own guarded fetch (spike item).
6. **Chains**: `viem/chains` definitions `hardhat` (31337) and `sepolia` (11155111), with RPC URLs supplied by the factory. No other chains are configured.
7. **Numbers**: viem returns native `bigint` for wei, gas and block numbers; code keeps `bigint`; JSON and the database follow ADR-005 (decimal strings / `numeric`).
8. **Addresses**: stored and compared in lowercase (ADR-005); displayed with `getAddress()` checksums.

Accepts: no discovery item (records Gate 1 OQ-08). The key-generation item is accepted in ADR-016, which owns key generation.

## Options considered
- **ethers 6.x**: mature and equally acceptable for security; weaker compile-time ABI typing for decoding events and encoding constructor arguments, which M2 and M3 rely on.
- Using viem's `generatePrivateKey()`: safe in itself, but Gate 1 fixed Node `crypto.randomBytes` as the single randomness source.

## Consequences
- Positive: strong TypeScript types for ABIs; native `bigint`; one library across M1, M2 and M3.
- Negative: viem moves fast (frequent 2.x releases; 3.x coming); exact pin and deliberate upgrades are needed.
- Follow-ups: week-1 check that the RPC guard fits viem's transport (rule 5); Phase 3 RPC client interface (IMP-C-034).

## Security notes
- Keys exist in plaintext only inside the worker's signing call (ADR-016/017); viem is a pure in-memory signer here.
- viem is a high-value supply-chain target: exact pin, lockfile, Dependabot security alerts, and review of every upgrade PR by the M1 owner.
- Untrusted ABIs (from repositories and users) are validated before viem decodes with them (ADR-021).

## Verification
- Unit test: generated keys come from `crypto.randomBytes` (spy) and the address matches `privateKeyToAccount(key).address`.
- Unit test: a signed Local transaction recovers to the expected address.
- Integration test against `hardhat-node`: deploy a fixture contract, wait 1 confirmation, decode its events.
- Lint rule: `viem` imports outside the allowed folders of rule 2 fail CI (ADR-001 boundary rules).

## Sources
- npm `viem`: latest 2.58.8 (published 2026-11-26T23:58Z), licence MIT, `next` = 3.0.0-next.16 — `npm view viem` (checked 2026-12-03).
- viem 2.58.8 package source `accounts/generatePrivateKey.ts`: `return toHex(secp256k1.utils.randomPrivateKey())` (checked 2026-12-03).
- `privateKeyToAccount` takes a `privateKey` (`Hex`); "A Private Key Account is an interface that has the ability to sign transactions and messages with a given private key" — https://viem.sh/docs/accounts/local/privateKeyToAccount (checked 2026-12-03).
- viem 3 pre-release docs exist at https://v3.viem.sh (seen in search, 2026-12-03).
- Owner-Questions-Log OQ-08; discovery `P1-Security.md` IMP-S-019.
