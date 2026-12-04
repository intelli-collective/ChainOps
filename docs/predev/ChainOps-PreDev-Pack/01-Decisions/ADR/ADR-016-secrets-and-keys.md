# ADR-016 — Secrets and keys: hierarchy, encryption, key generation, App secrets

Status: Accepted (owner, 2026-12-03, Gate 1). No OPEN parts. (Rotation CLI details are implementation work under these rules.) · **Amended by ADR-029 (3 Dec 2026)**

Terms used here:
- **Root key**: a 32-byte random secret stored in `.env`, from which other keys are derived.
- **HKDF**: a standard function that derives several independent keys from one root secret.
- **AES-256-GCM**: an encryption mode that also detects tampering (authenticated encryption).
- **IV**: a random value used once per encryption.
- **AAD** (additional authenticated data): data bound to a ciphertext but not encrypted. Decryption fails if it differs.
- **Envelope**: the stored text that holds version, key ID, IV, ciphertext and tag together.
- **CSPRNG**: a cryptographically secure random number generator.

## Context

- Requirements: FR-M1-017/019/020 (build secrets), FR-M1-059/062/063 (RPC URLs), FR-M1-064/065/071 (wallet generation, key never shown), FR-M1-005 (GitHub App), FR-M3-024 (alternative RPC — none in MVP, ADR-023 rule 8), BR-010, NFR-006, NFR-010; DEC-M1-006, DEC-M1-016, DEC-M1-020; INT-011, INT-022.
- S-REQ §2 p2 / Deployment-Models: each install has its own encryption key and `.env`; `.env` never goes into the repository. Security-Architecture: "Key boundary — M1-only decryption; signing only to M2 worker; no key enters run"; "master-key loss or rotation" risk.
- Gate 1: OQ-15 (two roots, wallet key worker-only, HKDF-SHA256, AES-256-GCM, AAD bound to row id + purpose, versioned envelopes, wallet generation is a worker job); OQ-16 / RCR-03 (GitHub App secrets encrypted in the DB with the data key, `.env` overrides, setup protected by `CHAINOPS_SETUP_TOKEN`); OQ-08 (viem 2.x; key randomness from Node `crypto.randomBytes`); OQ-04 (hosted DB = Compose PostgreSQL on the VPS; Neon for dev/demo) [Gate1 OQ-04/08/15/16, 2026-12-03].
- Key replacement while attempts are in flight (IMP-S-020) is in ADR-025, not here.

## Decision

### 1. Key hierarchy (IMP-S-016)
1.1 Two root keys in `.env`, each 32 random bytes, base64: `CHAINOPS_WALLET_KEY=<CHAINOPS_WALLET_KEY>` and `CHAINOPS_DATA_KEY=<CHAINOPS_DATA_KEY>`.
1.2 Compose passes `CHAINOPS_WALLET_KEY` to the **worker service only**. `CHAINOPS_DATA_KEY` goes to api and worker. Config validation (ADR-009) fails startup if the api process receives the wallet key.
1.3 Subkeys: `HKDF-SHA256(ikm=root, salt=<install_id>, info="chainops/v1/<purpose>", length=32)` using `crypto.hkdfSync`.

| Purpose | Root | Who may decrypt |
|---|---|---|
| `deployer-key` | wallet key | M1 signer and M1 wallet-generation job, worker only |
| `rpc-url` | data key | M1 code only (RPC client factory, rule 5); api for "Test connection", worker for broadcast and watchers |
| `build-secret` | data key | M1 run job in the worker (at Queued → Running) |
| `github-app` | data key | M1 GitHub integration code (api + worker) |

1.4 Wallet generation is an **M1 worker job** ("generate wallet"), enqueued when a Sepolia environment is created. Local Hardhat uses account #0, so it needs no job.

### 2. Encryption format (IMP-S-017)
2.1 AES-256-GCM from Node `crypto`, random 96-bit IV per encryption, 128-bit tag, `setAAD()` before `update()`.
2.2 AAD = `<table>|<column>|<row_id>|<purpose>`. A ciphertext copied to another row or purpose fails to decrypt.
2.3 Envelope: `v1.<kid>.<iv>.<ciphertext>.<tag>`, base64url parts. `kid` names the root-key version.
2.4 One shared crypto helper in a platform package (`encrypt(purpose, aadParts, plaintext)` / `decrypt(...)`). No module writes its own crypto.
2.5 Rotation: `.env` may also hold `<CHAINOPS_DATA_KEY_PREVIOUS>` / `<CHAINOPS_WALLET_KEY_PREVIOUS>`; `kid` selects the key. CLI `chainops keys rotate` re-encrypts every row, one transaction per table; then the previous key is removed.
2.6 Backup: `.env` is backed up **separately** from database backups. The database (and its backups, ADR-012) holds ciphertext only.
2.7 Loss of a root key: Sepolia deployer wallets become unusable (test ETH lost — accepted); RPC URLs, build secrets and GitHub App secrets must be re-entered or the App recreated. The operator guide says so.

### 3. What is encrypted, plaintext rules (IMP-S-018)
3.1 Encrypted: deployer private keys (including retired ones), Sepolia RPC URLs, secret build variables, GitHub App private key (PEM), webhook secret, client secret.
3.2 Not encrypted: chain ID, wallet address, explorer URL, non-secret build variables, GitHub App ID.
3.3 Decrypt only in the process that needs the value, at the moment it is needed. **No caching of decrypted deployer keys.** Decrypted RPC clients may be cached in worker memory (rule 5.3).
3.4 Secrets never appear in API responses (UI shows `•••• <last4>` for RPC URLs at most, nothing for keys), logs, error messages, audit details, notifications or job payloads. **Job payloads carry IDs only.**

### 4. Deployer key generation (IMP-S-019)
4.1 Randomness: `crypto.randomBytes(32)`, rejected and redrawn unless `1 ≤ k < n` (secp256k1 group order) [Gate1 OQ-08].
4.2 Address derivation and signing use viem 2.x (ADR-014).
4.3 The key is kept as a `Uint8Array` and zeroed after use (best effort; JavaScript cannot guarantee it). It becomes a hex string only inside the signing call if viem requires that.
4.4 The job encrypts the key with the `deployer-key` subkey and stores ciphertext + address + wallet generation number in one transaction.

### 5. Environment, wallet and RPC access for other modules (IMP-C-033, IMP-C-034)
5.1 Other modules never read the `environments` or wallet tables. M1 exports a safe descriptor:
```ts
m1.environments.getDescriptor(ctx, environmentId): Promise<{ id; projectId; name;
  network: 'local_hardhat' | 'sepolia'; chainId; confirmations; explorerUrl?;
  watcherAutoStart: boolean; walletAddress; walletGeneration; deploymentRulesSummary }>
m1.environments.listForProject(ctx, projectId)
m1.wallets.getBalance(ctx, environmentId): Promise<{ balanceWei: string; readAt }>
```
No `rpcUrl`, no key, no build secrets. Wei travels as a decimal string (ADR-005).
5.2 RPC URLs never leave M1. M1 provides an RPC client factory:
```ts
m1.rpc.clientFor(ctx, environmentId, purpose: 'deploy' | 'monitor'): Promise<RpcClient>
```
The URL stays inside M1's closure. Allowed JSON-RPC methods — `deploy`: chainId, blockNumber, getBalance, getTransactionCount, estimateGas, feeHistory/gasPrice, sendRawTransaction, getTransactionReceipt, getTransactionByHash, getCode. `monitor`: chainId, blockNumber, getBlockByNumber, getLogs, getTransactionByHash, getTransactionReceipt (traces OPEN, DEC-M3-006, ADR-023).
5.3 Errors are normalized with the URL masked: `RPC_TIMEOUT`, `RPC_RATE_LIMITED`, `RPC_UNREACHABLE`, `RPC_ERROR(code)`. Clients may be cached per worker process. The transport applies the SSRF rules of ADR-021.

### 6. GitHub App secrets and setup (IMP-S-024)
6.1 The setup page works only with a one-time `CHAINOPS_SETUP_TOKEN=<CHAINOPS_SETUP_TOKEN>` from `.env`, and turns itself off once an App exists [Gate1 OQ-16].
6.2 The manifest flow's `state` is random, bound to the setup session, single-use, and expires after 1 hour (GitHub's limit for the flow). The conversion code is treated as single-use (ASSUMPTION).
6.3 The returned App ID, PEM, webhook secret and client secret are stored **encrypted in the DB** (`github-app` purpose). If `.env` sets `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY=<GITHUB_APP_PRIVATE_KEY>`, `GITHUB_WEBHOOK_SECRET=<GITHUB_WEBHOOK_SECRET>` or `GITHUB_CLIENT_SECRET=<GITHUB_CLIENT_SECRET>`, those values override (hosted may pin them). Exact variable names are fixed in Configuration-List (ADR-009).
6.4 Only the App ID is ever logged.

## Accepts
IMP-S-016, IMP-S-017, IMP-S-018, IMP-S-019, IMP-S-024, IMP-C-033, IMP-C-034

## Options considered
- One master key for all purposes: simplest, but the api process could decrypt deployer keys [Gate1 OQ-15 chose B].
- Full per-row envelope encryption: more tables and code for little gain at this scale.
- libsodium XChaCha20-Poly1305: easier nonce story but a native/WASM dependency on arm64; AES-GCM is built in.
- AES-CBC + HMAC: old style, easy to get the order wrong.
- viem `generatePrivateKey` for randomness: fine, but the randomness source is not documented; `randomBytes` makes it explicit [Gate1 OQ-08].
- Returning decrypted RPC URLs to M2/M3: spreads the secret into logs and stack traces. A separate RPC proxy service: one more service.
- App secrets shown once and pasted into `.env`: matches old wording, but the PEM passes through the browser and copy-paste [Gate1 OQ-16 chose DB].
- First-visitor-wins setup: a stranger can claim a fresh public install.

## Consequences
- Positive: an api bug or api compromise can never decrypt a deployer key. A DB leak alone reveals no secret. One crypto helper, one RPC factory: one place to review.
- Negative: two secrets to back up; losing them loses Sepolia wallets. Wallet creation is asynchronous (the UI shows "generating" until the job finishes). `.env` wording in S-REQ changes (RCR-03, accepted).
- Follow-ups: operator guide for backup, rotation and recovery (Phase 4); `chainops keys rotate` CLI (development).

## Security notes
- Residual: worker remote code execution or a host memory read exposes keys (test ETH only). Random 96-bit IVs are safe for far more encryptions than this system will make per key (ASSUMPTION: NIST SP 800-38D bound of about 2^32 random-IV encryptions per key; not re-read). Operator leaking `.env` exposes everything — out of scope.
- `.env` file mode 600, owned by root; never in the repo (secret scanning, ADR-021).

## Verification
- Unit tests: encrypt/decrypt round trip; decrypt fails when AAD (row id or purpose) changes, when a tag byte flips, and when `kid` is unknown; rotation re-encrypts and old key removal still decrypts everything.
- Boot test: api refuses to start if `CHAINOPS_WALLET_KEY` is present in its environment; signer/wallet-generation providers do not resolve in the api app (ADR-017).
- Restore test: restore a DB backup + separate `.env` backup on a clean machine and sign a Sepolia test transaction (Security-Architecture verification row).
- e2e log grep: seeded fake secrets (RPC URL, PEM, build secret) never appear in logs, API responses, audit rows or job payloads.

## Sources
(checked 2026-12-02 unless noted; reused from P1-Security / P1-Contracts)
- Node `crypto.hkdfSync`, GCM `setAAD` order, tag rules (v26.0.0 change): https://nodejs.org/api/crypto.html (v26.14.0).
- viem `generatePrivateKey`: https://viem.sh/docs/accounts/privateKey (viem 2.58.8 on npm).
- GitHub manifest flow (1-hour limit, `state`, returned fields): https://docs.github.com/en/apps/sharing-github-apps/registering-a-github-app-from-a-manifest
